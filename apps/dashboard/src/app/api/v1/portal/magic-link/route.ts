import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { db } from '@saasfly/db';
import { projects, installedProducts, users, accessRequests, marketingLeads } from '@saasfly/db/schema';
import { eq, desc, or, sql } from "@saasfly/db-core";
import { generatePortalToken, normalizeProductKey } from '@saasfly/shared';
import { normalizeReturnPath, slugFromReturnPath } from '@/lib/portal/safe-return';
import { sendEmail } from '@/lib/email/client';

import { consumeMagicLinkQuota } from '@/lib/portal/magic-link-limiter';
import { listOrganizationProjectsForEmail, groupOrganizationCandidates } from '@/lib/portal/organization-access';

export async function POST(req: NextRequest) {
  try {
    const { email, return: returnPath } = await req.json();

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return NextResponse.json({ error: 'Proporciona un correo electrónico válido.' }, { status: 400 });
    }

    // Only allow internal relative redirects (anti open-redirect)
    const safeReturn = normalizeReturnPath(returnPath) ?? '';

    const cleanEmail = email.trim().toLowerCase();

    /**
     * Rate limiting: anti-spam y anti-enumeración.
     *
     * La cuota vive en Postgres (`portal_magic_link_limits`), no en memoria: en
     * serverless cada instancia tenía su propio contador, así que el límite real
     * era `3 × instancias` y se reiniciaba en cada deploy.
     */
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
    const quota = await consumeMagicLinkQuota({ email: cleanEmail, ip });

    if (!quota.ok) {
      if (quota.reason === 'EMAIL_LIMIT') {
        return NextResponse.json({ error: 'Demasiados intentos para este correo hoy. Intenta de nuevo mañana.' }, { status: 429 });
      }
      if (quota.reason === 'IP_LIMIT') {
        return NextResponse.json({ error: 'Demasiados intentos desde esta conexión hoy. Intenta de nuevo mañana.' }, { status: 429 });
      }
      // Sin base de datos no se puede garantizar el límite: no se envía el correo.
      return NextResponse.json({ error: 'No pudimos procesar la solicitud. Intenta de nuevo en unos minutos.' }, { status: 503 });
    }

    // Protected Project IDs and Slugs (S'Narai and flagship public tokenization projects)
    // NEVER grant portal access to these via generic B2C leads or without explicit operator authorization
    const PROTECTED_PROJECT_IDS = [2, 17, 15];
    const PROTECTED_PROJECT_SLUGS = ['snarai', 'snarai-protocol', 'narai', 'pandoras_access'];
    const PROTECTED_PROJECT_OPERATOR_EMAIL = (process.env.ADMIN_EMAIL || process.env.OPERATOR_EMAIL || '').toLowerCase();

    // 0. Organizaciones: un email puede ser miembro de una o varias orgs y
    //    acceder a todos los tenants vinculados (modelo estilo Stripe).
    const requestedTenantSlug = slugFromReturnPath(returnPath);
    const orgCandidates = await listOrganizationProjectsForEmail(cleanEmail);
    const orgProjectIds = new Set(orgCandidates.map((c) => c.projectId));
    const isProtectedAllowedForEmail = (projectId: number) =>
      cleanEmail === PROTECTED_PROJECT_OPERATOR_EMAIL || orgProjectIds.has(projectId);

    let selectedOrgCandidate = requestedTenantSlug
      ? orgCandidates.find((c) => c.projectSlug === requestedTenantSlug)
      : undefined;

    if (!selectedOrgCandidate && orgCandidates.length > 0 && !requestedTenantSlug) {
      const distinctProjectIds = new Set(orgCandidates.map((c) => c.projectId));
      if (distinctProjectIds.size > 1) {
        return NextResponse.json({
          success: true,
          requiresOrganizationSelection: true,
          selectedEmail: cleanEmail,
          organizations: groupOrganizationCandidates(orgCandidates),
          message: 'Este correo pertenece a varias organizaciones/tenants. Elige a cuál entrar.',
        });
      }
      selectedOrgCandidate = orgCandidates[0];
    }

    // 1. Find user or approved access request by email
    const [user] = await db.select().from(users).where(eq(users.email, cleanEmail)).limit(1);
    const [approvedRequest] = await db.select().from(accessRequests).where(eq(accessRequests.email, cleanEmail)).limit(1);

    // 2. Resolve the tenant's project strictly without cross-tenant leakage.
    let project: typeof projects.$inferSelect | undefined;
    let installedId: string | undefined;

    if (selectedOrgCandidate) {
      [project] = await db.select().from(projects).where(eq(projects.id, selectedOrgCandidate.projectId)).limit(1);
    }

    // Priority 0: Protected project operator resolution (e.g. Marco requesting S'Narai)
    if (!project && cleanEmail === PROTECTED_PROJECT_OPERATOR_EMAIL) {
      const requestedSlug = slugFromReturnPath(returnPath) || 'snarai';
      if (requestedSlug) {
        [project] = await db
          .select()
          .from(projects)
          .where(or(
            eq(projects.slug, requestedSlug),
            eq(projects.slug, 'snarai'),
            eq(projects.slug, 'snarai-protocol')
          ))
          .limit(1);
      }
    }

    // Priority 1: installedProducts where operator email matches
    if (!project) {
      const allInstalled = await db.select().from(installedProducts);
      const userProduct = allInstalled.find((p) => {
        const cfg = (p.config as any) || {};
        const manifest = (p.runtimeManifest as any) || {};
        const matchesEmail = (
          (cfg.email && String(cfg.email).trim().toLowerCase() === cleanEmail) ||
          (manifest.context?.adminEmail && String(manifest.context.adminEmail).trim().toLowerCase() === cleanEmail)
        );
        if (!matchesEmail) return false;
        // If matching a protected project (e.g. S'Narai), verify it's the verified admin
        if (PROTECTED_PROJECT_IDS.includes(p.projectId)) {
          return isProtectedAllowedForEmail(p.projectId);
        }
        return true;
      });

      if (userProduct?.projectId) {
        [project] = await db.select().from(projects).where(eq(projects.id, userProduct.projectId)).limit(1);
        if (project) installedId = userProduct.id;
      }
    }

    // Priority 2: projects.applicantEmail (Direct project owner)
    if (!project) {
      const [matchedProject] = await db.select().from(projects).where(eq(projects.applicantEmail, cleanEmail)).limit(1);
      if (matchedProject) {
        if (!PROTECTED_PROJECT_IDS.includes(matchedProject.id) || isProtectedAllowedForEmail(matchedProject.id)) {
          project = matchedProject;
        }
      }
    }

    // Priority 3: accessRequests with explicit approved status
    if (!project && approvedRequest) {
      const meta = (approvedRequest.metadata ?? {}) as { projectId?: number; projectSlug?: string };
      if (meta.projectId && (!PROTECTED_PROJECT_IDS.includes(Number(meta.projectId)) || isProtectedAllowedForEmail(Number(meta.projectId)))) {
        [project] = await db.select().from(projects).where(eq(projects.id, Number(meta.projectId))).limit(1);
      } else if (meta.projectSlug && (!PROTECTED_PROJECT_SLUGS.includes(String(meta.projectSlug).toLowerCase()) || orgCandidates.some((c) => c.projectSlug === String(meta.projectSlug).toLowerCase()) || cleanEmail === PROTECTED_PROJECT_OPERATOR_EMAIL)) {
        [project] = await db.select().from(projects).where(or(
          eq(projects.slug, String(meta.projectSlug)),
          eq(sql`lower(${projects.slug})`, String(meta.projectSlug).toLowerCase())
        )).limit(1);
      }
    }

    // Priority 4: B2B Growth OS leads (ONLY dedicated client workspaces, NEVER protected B2C projects)
    if (!project) {
      const leads = await db
        .select({ projectId: marketingLeads.projectId, metadata: marketingLeads.metadata })
        .from(marketingLeads)
        .where(eq(marketingLeads.email, cleanEmail))
        .orderBy(desc(marketingLeads.createdAt));
      
      const b2bLead = leads.find((l) => {
        const m = (l.metadata as any) || {};
        const isB2B = m.type === 'growth_os_signup' || m.tags?.includes('B2B_GROWTH_OS');
        const notProtected = l.projectId && !PROTECTED_PROJECT_IDS.includes(l.projectId);
        return isB2B && notProtected;
      });

      if (b2bLead?.projectId) {
        [project] = await db.select().from(projects).where(eq(projects.id, b2bLead.projectId)).limit(1);
      }
    }

    // Sólo entra quien tiene TENANT (proyecto resuelto) o una solicitud aprobada
    // CON proyecto. Tener una fila en `users` NO basta: antes eso auto-creaba un
    // workspace bootstrap y mandaba al onboarding a quien sólo quería el Portal.
    const isApproved =
      Boolean(project) ||
      Boolean(
        approvedRequest &&
          (approvedRequest.status === 'approved' || approvedRequest.status === 'granted')
      );

    if (!isApproved || !project) {
      return NextResponse.json(
        {
          error:
            'Este correo no está registrado como cliente (tenant). Si tu empresa ya fue dada de alta, pide que verifiquen el email de contacto. Si eres fundador/operador, entra con tu wallet.',
          code: 'NOT_PROVISIONED',
          alternative: '/auth',
        },
        { status: 403 }
      );
    }

    let token = '';
    // Producto con el que se firma la sesión: el del producto instalado real
    // (normalizado), nunca el literal 'hermes' en minúsculas.
    let portalProduct = 'HERMES';
    let activeProjectId = project?.id;
    let activeProjectSlug = project?.slug;

    if (activeProjectId && project && (!PROTECTED_PROJECT_IDS.includes(activeProjectId) || isProtectedAllowedForEmail(activeProjectId))) {
      // User has an explicit tenant workspace
      if (!installedId) {
        const products = await db.select().from(installedProducts).where(eq(installedProducts.projectId, activeProjectId));
        const preferred = products.find((p) => normalizeProductKey(p.product) === 'HERMES')
          ?? products.find((p) => Boolean(normalizeProductKey(p.product)))
          ?? products[0];
        if (preferred) {
          installedId = preferred.id;
          portalProduct = normalizeProductKey(preferred.product) ?? 'HERMES';
        } else {
          const [newProduct] = await db.insert(installedProducts).values({
            projectId: activeProjectId,
            product: 'HERMES',
            productFamily: 'GROWTH_OS',
            plan: 'sandbox',
            // Un tenant live no puede tener el producto en 'trial' (el portal lo
            // bloquea por boundary trial↔producción).
            status: project.status === 'live' ? 'active' : 'trial',
            config: { email: cleanEmail, companyName: project.title },
            runtimeManifest: { context: { adminEmail: cleanEmail } },
          }).returning({ id: installedProducts.id });
          installedId = newProduct!.id;
        }
      }
      
      token = generatePortalToken(installedId, activeProjectId, portalProduct.toLowerCase());

      // El token es de un solo uso, pero el producto NO: el flag se ponía a true
      // al consumir y nunca se reseteaba, así que el primer login dejaba el
      // producto marcado como usado para siempre y todos los enlaces siguientes
      // fallaban con "Portal token has already been consumed".
      await db
        .update(installedProducts)
        .set({ portalToken: token, portalTokenUsed: false, updatedAt: new Date() })
        .where(eq(installedProducts.id, installedId));
    }
    // Sin proyecto no se genera token: el flujo devuelve 403 NOT_PROVISIONED arriba.
    // (Antes se auto-creaba un workspace bootstrap y se mandaba al onboarding a
    // cualquiera que sólo quería entrar al Portal.)

    // 4. Generate Magic Link with proper return destination
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://dash.pandoras.finance';
    // Un tenant existente va DIRECTO al Portal (nunca al onboarding, que crearía
    // otra organización y chocaría con el slug). El onboarding queda sólo para
    // el workspace bootstrap recién creado.
    const destination = safeReturn || `/portal/${activeProjectSlug}/agora`;
    const magicLink = `${baseUrl}/portal/login?token=${token}&return=${encodeURIComponent(destination)}`;

    // Nunca se loguea el enlace: contiene un token válido de un solo uso.
    const linkFingerprint = crypto.createHash('sha256').update(token).digest('hex').slice(0, 12);
    console.info(
      `[MagicLink API] Magic link generado para ${cleanEmail} (destino: ${destination}, fingerprint: ${linkFingerprint})`
    );

    // Send the magic link via Resend with mobile-optimized email design
    try {
      const firstName = user?.name?.split(' ')[0] || (project?.title?.split(' ')[0]) || 'Cliente';
      const emailRes = await sendEmail({
        to: cleanEmail,
        from: `Pandora's Group <hello@pandoras.finance>`,
        subject: 'Hermes OS — Tu enlace de acceso está listo',
        html: `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Hermes OS — Acceso</title>
</head>
<body style="margin:0;padding:0;background-color:#08080C;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;-webkit-text-size-adjust:100%;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#08080C;margin:0 auto;">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:540px;background:#0F0F18;border:1px solid rgba(255,255,255,0.08);border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#1a0533 0%,#0a0a1a 100%);padding:28px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <div style="font-size:11px;letter-spacing:3px;text-transform:uppercase;color:rgba(160,120,255,0.8);margin-bottom:8px;font-weight:600;">PANDORA'S PLATFORM OS</div>
                    <div style="font-size:24px;font-weight:700;color:#ffffff;letter-spacing:-0.5px;line-height:1.2;">Hermes OS</div>
                    <div style="font-size:13px;color:rgba(255,255,255,0.5);margin-top:4px;">${project?.title || 'Centro de Operaciones'}</div>
                  </td>
                  <td align="right" valign="top">
                    <img src="https://dash.pandoras.finance/apple-touch-icon.png" alt="Pandora's" width="42" height="42" style="border-radius:8px;object-fit:contain;background:#111;display:block;padding:2px;"/>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;">
              <p style="margin:0 0 6px;font-size:14px;color:rgba(255,255,255,0.5);">Hola,</p>
              <p style="margin:0 0 20px;font-size:20px;font-weight:600;color:#ffffff;">${firstName}</p>
              <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:rgba(255,255,255,0.7);">
                Has solicitado acceso a tu consola operativa de 
                <strong style="color:#a78bfa;">Hermes OS</strong>.
                Haz clic en el siguiente botón para iniciar sesión de forma segura:
              </p>
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="padding:8px 0 16px;">
                    <a href="${magicLink}" target="_blank"
                       style="display:inline-block;background:linear-gradient(135deg,#7c3aed,#4f46e5);color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:14px 36px;border-radius:10px;letter-spacing:0.3px;">
                      Entrar a Hermes OS →
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:16px 0 0;font-size:12px;color:rgba(255,255,255,0.35);text-align:center;line-height:1.5;">
                Este enlace es de uso personal y expira en 7 días.<br/>
                Si no solicitaste este acceso, puedes ignorar este correo.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#080810;padding:18px 32px;border-top:1px solid rgba(255,255,255,0.05);">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <div style="font-size:11px;color:rgba(255,255,255,0.3);line-height:1.6;">
                      <strong style="color:rgba(255,255,255,0.5);">Pandora's Platform OS</strong><br/>
                      <a href="https://pandoras.finance" style="color:rgba(124,58,237,0.8);text-decoration:none;">pandoras.finance</a>
                    </div>
                  </td>
                  <td align="right">
                    <div style="font-size:10px;color:rgba(255,255,255,0.2);letter-spacing:2px;text-transform:uppercase;">HERMES OS</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
      });
      console.info(`[MagicLink API] Email dispatched for ${cleanEmail}:`, emailRes);
    } catch (e) {
      console.error('[MagicLink API] Email dispatch failed:', e);
      // Fail-closed: sin email no hay acceso. El enlace se genera pero no se entrega.
      if (process.env.NODE_ENV !== 'development') {
        return NextResponse.json(
          {
            error:
              'No se pudo enviar el correo de acceso. El servicio de email no está disponible; contacta a soporte.',
            code: 'EMAIL_DELIVERY_FAILED',
          },
          { status: 502 }
        );
      }
    }


    return NextResponse.json({
      success: true,
      message: `Enlace mágico enviado a ${cleanEmail}`,
      magicLink: process.env.NODE_ENV === 'development' ? magicLink : undefined,
    });
  } catch (err: any) {
    console.error('[MagicLink API Error]:', err);
    return NextResponse.json({ error: 'Error procesando la solicitud de acceso.' }, { status: 500 });
  }
}

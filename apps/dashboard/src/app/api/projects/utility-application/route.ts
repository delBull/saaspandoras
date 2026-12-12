import { NextResponse, after } from 'next/server';
import type { NextRequest } from 'next/server';
import { db } from '@saasfly/db';
import { projects, marketingLeads, marketingIdentities } from '@saasfly/db/schema';
import { eq, and, normalizeLeadSource, recordMissingLeadSource } from "@saasfly/db-core";
import { withRetry } from '@saasfly/db-core';
import crypto from 'crypto';
import { processGrowthEvent } from '@/lib/marketing/growth-engine/engine-service';
import { headers } from 'next/headers';
import { getAuth } from '@saasfly/auth-sdk';
import { WebhookService } from '@/lib/integrations/webhook-service';
import { integrationClients } from '@saasfly/db/schema';
import { resolvePlatformProject, type ProjectRef } from '@/lib/marketing/platform-project';

// ⚠️ EXPLICITAMENTE USAR Node.js RUNTIME para APIs que usan PostgreSQL
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const isProd = process.env.NODE_ENV === 'production';
  try {
    if (!isProd) {
      console.log('📥 Received utility application request');
    }

    const body = await request.json();
    const requestHeaders = await headers();
    const { session } = await getAuth(requestHeaders);
    const authenticatedWallet = session?.address ?? null;
    if (!isProd) {
      console.log('📦 Request body keys:', Object.keys(body));
    }

    // Validar campos requeridos
    if (!body.title || !body.description || !body.businessCategory) {
      console.error('❌ Missing required fields');
      return NextResponse.json(
        { message: 'Faltan campos requeridos: title, description, businessCategory' },
        { status: 400 }
      );
    }

    // Proyecto de plataforma resuelto por slug (el solicitud es de la plataforma,
    // no de un tenant). Si no existe, se falla antes de crear nada.
    let platformProject: ProjectRef | null;
    try {
      platformProject = await resolvePlatformProject();
    } catch (resolveErr: any) {
      console.error('💥 PLATFORM_PROJECT_UNAVAILABLE:', resolveErr?.message);
      return NextResponse.json(
        { message: 'No se pudo resolver el proyecto de plataforma', error: 'PLATFORM_PROJECT_UNAVAILABLE' },
        { status: 500 }
      );
    }
    if (!platformProject) {
      console.error('💥 PLATFORM_PROJECT_NOT_RESOLVED: falta el proyecto de plataforma (projects.slug)');
      return NextResponse.json(
        { message: 'Proyecto de plataforma no configurado', error: 'PLATFORM_PROJECT_NOT_RESOLVED' },
        { status: 500 }
      );
    }
    const platformProjectId = platformProject.id;

    // 1. Generar slug base y fallback
    const baseSlug = body.title
      ?.toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim() || `project-${Date.now().toString().slice(-6)}`;

    const safeNumber = (val: any) => {
      const n = Number(val);
      return isNaN(n) ? null : n;
    };

    // 2. Preparar datos para inserción (Sanitización de tipos)
    const projectData = {
      title: body.title,
      slug: baseSlug, 
      description: body.description,
      // Infrastructure is reserved for internal records, never public applications.
      businessCategory: body.businessCategory === 'infrastructure' ? 'other' : body.businessCategory,
      tagline: body.tagline || null,
      logoUrl: body.logoUrl || null,
      coverPhotoUrl: body.coverPhotoUrl || null,
      videoPitch: body.videoPitch || null,
      website: body.website || null,
      whitepaperUrl: body.whitepaperUrl || null,
      twitterUrl: body.twitterUrl || null,
      discordUrl: body.discordUrl || null,
      telegramUrl: body.telegramUrl || null,
      linkedinUrl: body.linkedinUrl || null,
      
      // ✅ TYPE SAFETY: Asegurar que los campos numéricos sean tratados correctamente
      targetAmount: body.targetAmount ? Number(body.targetAmount).toString() : "0.00",
      totalValuationUsd: body.totalValuationUsd ? Number(body.totalValuationUsd).toString() : null,
      tokenType: body.tokenType || null,
      totalTokens: safeNumber(body.totalTokens),
      tokensOffered: safeNumber(body.tokensOffered),
      tokenPriceUsd: body.tokenPriceUsd ? Number(body.tokenPriceUsd).toString() : null,
      estimatedApy: body.estimatedApy || null,
      yieldSource: body.yieldSource || null,
      fundUsage: body.fundUsage || null,
      lockupPeriod: body.lockupPeriod || null,
      teamMembers: body.teamMembers || null,
      advisors: body.advisors || null,
      tokenDistribution: body.tokenDistribution || null,
      treasuryAddress: body.treasuryAddress || null,
      legalStatus: body.legalStatus || null,
      fiduciaryEntity: body.fiduciaryEntity || null,
      valuationDocumentUrl: body.valuationDocumentUrl || null,
      dueDiligenceReportUrl: body.dueDiligenceReportUrl || null,
      // Sanitización explícitamente booleana
      stakingRewardsEnabled: body.stakingRewardsEnabled === true || body.stakingRewardsEnabled === 'true',
      revenueSharingEnabled: body.revenueSharingEnabled === true || body.revenueSharingEnabled === 'true',
      workToEarnEnabled: body.workToEarnEnabled === true || body.workToEarnEnabled === 'true',
      tieredAccessEnabled: body.tieredAccessEnabled === true || body.tieredAccessEnabled === 'true',
      discountedFeesEnabled: body.discountedFeesEnabled === true || body.discountedFeesEnabled === 'true',
      isMintable: body.isMintable === true || body.isMintable === 'true',
      isMutable: body.isMutable === true || body.isMutable === 'true',
      legalEntityHelp: body.legalEntityHelp === true || body.legalEntityHelp === 'true',
      updateAuthorityAddress: body.updateAuthorityAddress || null,
      applicantName: body.applicantName || null,
      applicantPosition: body.applicantPosition || null,
      applicantEmail: body.applicantEmail || null,
      applicantPhone: body.applicantPhone || null,
      applicantWalletAddress: body.applicantWalletAddress || authenticatedWallet,
      verificationAgreement: body.verificationAgreement === true || body.verificationAgreement === 'true',
      protoclMecanism: body.protoclMecanism || null,
      artefactUtility: body.artefactUtility || null,
      worktoearnMecanism: body.worktoearnMecanism || null,
      monetizationModel: body.monetizationModel || null,
      adquireStrategy: body.adquireStrategy || null,
      mitigationPlan: body.mitigationPlan || null,
      status: body.status || 'draft',
      featured: body.featured === true || body.featured === 'true',
      
      // ✅ FIX CRÍTICO: Columnas NOT NULL sin default garantizado en DB
      allowedDomains: [],
      isDeleted: false,
      raisedAmount: "0.00",
      returnsPaid: "0.00",
    };

    /**
     * 3. SOFT IDEMPOTENCY CHECK
     * Evita duplicados si el cliente reintenta tras un 504 (timeout).
     */
    if (body.applicantEmail) {
      const existing = await withRetry(() => 
        db.select()
          .from(projects)
          .where(eq(projects.applicantEmail, body.applicantEmail))
          .limit(1)
      );
      if (existing.length > 0 && existing[0]) {
        const proj = existing[0];
        if (!isProd) console.log('🔄 Idempotency hit: Project already exists for', body.applicantEmail);
        return NextResponse.json({
          message: 'Proyecto ya registrado con este email',
          project: proj,
          id: proj.id
        });
      }
    }

    /**
     * 4. ATOMIC INSERT WITH WAR-LEVEL SLUG COLLISION HANDLING
     * Triple retry inmutable con entropía criptográfica.
     */
    async function insertProjectAtomic(data: typeof projectData) {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const [inserted] = await db.insert(projects).values(data).returning();
          return inserted;
        } catch (err: any) {
          // Postgres 23505: unique_violation (Blindly assume slug if constraint unknown)
          if (err.code === '23505') {
            if (!isProd) console.warn(`⚠️ Slug collision (attempt ${attempt + 1}), retrying...`);
            data = { 
              ...data, 
              slug: `${baseSlug}-${crypto.randomUUID().slice(0, 6)}` 
            };
            continue; 
          }
          throw err;
        }
      }
      throw new Error('SLUG_GENERATION_FAILED');
    }

    /**
     * 5. EXECUTION WITH RETRY & AGGRESSIVE TIMEOUT (6s)
     */
    const newProject = await Promise.race([
      withRetry(() => insertProjectAtomic(projectData)),
      new Promise((_, reject) => setTimeout(() => reject(new Error('TIMEOUT_LIMIT_REACHED')), 6000))
    ]) as any;

    if (!newProject) {
      throw new Error('Failed to create project record');
    }

    if (!isProd) console.log('✅ Project created successfully:', newProject.id);

    // 6. GROWTH OS INTEGRATION (NEW) — Ejecutar en background tras la respuesta
    if (body.applicantEmail) {
      after(async () => {
        const applicantEmail = body.applicantEmail.toLowerCase().trim();
        try {
          console.log(`🚀 [utility-application] Syncing to Growth OS for ${applicantEmail} (project=${platformProject.slug})`);

          // 1. Resolve Identity
          let identity = await db.query.marketingIdentities.findFirst({
              where: eq(marketingIdentities.email, applicantEmail)
          });

          if (!identity) {
              const [newIdentity] = await db.insert(marketingIdentities).values({
                  email: applicantEmail,
                  walletAddress: body.applicantWalletAddress || null,
                  metadata: { source: 'utility_application' }
              }).returning();
              identity = newIdentity;
          }

          if (!identity) {
              throw new Error('IDENTITY_NOT_RESOLVED');
          }

          // 2. Resolve Lead for the platform project
          let lead = await db.query.marketingLeads.findFirst({
              where: and(
                  eq(marketingLeads.projectId, platformProjectId),
                  eq(marketingLeads.identityId, identity.id)
              )
          });

          if (!lead) {
              const [newLead] = await db.insert(marketingLeads).values({
                  projectId: platformProjectId,
                  identityId: identity.id,
                  email: applicantEmail,
                  walletAddress: body.applicantWalletAddress || null,
                  name: body.applicantName || null,
                  scope: 'b2b',
                  intent: 'explore',
                  origin: 'utility_application',
                  // La postulación no declara canal comercial: se registra así, sin inventarlo.
                  source: normalizeLeadSource(body.source),
                  metadata: {
                      source_api: '/api/projects/utility-application',
                      application_id: newProject.id
                  }
              }).returning();
              if (!newLead) {
                  throw new Error('LEAD_NOT_PERSISTED');
              }
              lead = newLead;
              await recordMissingLeadSource(db, {
                  leadId: newLead.id,
                  source: body.source,
                  projectId: platformProjectId,
                  origin: 'utility_application',
              });
          }

          // 3. Fire LEAD_CAPTURED Event (This triggers the B2B Welcome Flow)
          await processGrowthEvent('LEAD_CAPTURED', {
              id: lead.id,
              email: applicantEmail,
              projectId: platformProjectId,
              intent: 'explore',
              metadata: {
                  projectName: body.title,
                  applicantName: body.applicantName,
                  timestamp: Date.now()
              }
          });

          console.log(`✅ [utility-application] Growth OS Event Processed for ${applicantEmail}`);
        } catch (growthErr: any) {
          // Background: no hay respuesta que devolver, pero el fallo se registra con
          // código propio. El aviso al equipo de la postulación (`notifyNewApplication`)
          // sigue saliendo más abajo; esto es el lead, no el aviso.
          console.error(
            `❌ [utility-application] GROWTH_SYNC_FAILED para ${applicantEmail} (project=${platformProject.slug}):`,
            growthErr?.message || growthErr,
          );
          if (growthErr?.code) console.error(`   Code: ${growthErr.code}`);
          if (growthErr?.detail) console.error(`   Detail: ${growthErr.detail}`);
        }
      });
    }

    // 7. GAMIFICATION: FIRE & FORGET (NON-BLOCKING)
    if (body.applicantWalletAddress || authenticatedWallet) {
      import('@/lib/gamification/service').then(({ trackGamificationEvent }) => {
        trackGamificationEvent(
          body.applicantWalletAddress || authenticatedWallet,
          'project_application_submitted',
          {
            projectId: newProject.id.toString(),
            projectTitle: body.title,
            isPublicApplication: true,
            submissionType: 'utility_form_api'
          }
        ).catch(gErr => console.warn('⚠️ Gamification Fire&Forget failed:', gErr.message));
      }).catch(impErr => console.warn('⚠️ Failed to import gamification service:', impErr));
    }

    // Notify integrations and Discord for the same public application flow.
    try {
      const host = requestHeaders.get('host') || '';
      const isProduction = host === 'dash.pandoras.finance' || host === 'www.dash.pandoras.finance';
      const environment = isProduction ? 'production' : 'staging';
      const clients = await db.query.integrationClients.findMany({
        where: eq(integrationClients.environment, environment),
      });

      await Promise.all(clients.map((client) =>
        WebhookService.queueEvent(client.id, 'project.application_submitted', {
          projectId: newProject.id.toString(),
          title: newProject.title,
          category: newProject.businessCategory || 'other',
          applicantWallet: newProject.applicantWalletAddress || 'unknown',
          targetAmount: newProject.targetAmount,
          isSandbox: environment === 'staging',
        })
      ));

      const { notifyNewApplication, ensureNotificationServiceConfigured } = await import('@/lib/notifications');
      ensureNotificationServiceConfigured();
      await notifyNewApplication(newProject);
    } catch (notificationError) {
      console.warn('⚠️ Application notification failed:', notificationError);
    }

    return NextResponse.json({
      message: 'Proyecto creado exitosamente',
      project: newProject,
      id: newProject.id
    });

  } catch (error: any) {
    const isTimeout = error.message === 'TIMEOUT_LIMIT_REACHED';
    
    // 🔍 ENHANCED LOGGING: Capturar detalles quirúrgicos del error de base de datos
    console.error(`💥 ${isTimeout ? 'TIMEOUT' : 'CRASH'} creating utility application:`);
    console.error(`   Message: ${error.message}`);
    if (error.code) console.error(`   Code: ${error.code}`);
    if (error.detail) console.error(`   Detail: ${error.detail}`);
    if (error.stack) console.error(`   Stack: ${error.stack}`);
    
    return NextResponse.json(
      { 
        message: isTimeout ? 'La solicitud tardó demasiado, por favor intenta de nuevo.' : 'Error interno del servidor',
        debug: !isProd ? { 
          code: error.code, 
          detail: error.detail, 
          message: error.message 
        } : undefined
      },
      { status: isTimeout ? 504 : 500 }
    );
  }

}

export function GET() {
  return NextResponse.json(
    { message: 'Method not allowed' },
    { status: 405 }
  );
}

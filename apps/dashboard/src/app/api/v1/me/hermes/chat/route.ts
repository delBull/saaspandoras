import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuth } from '@saasfly/auth-sdk';
import { db } from '@saasfly/db';
import { projects, marketingLeads } from '@saasfly/db/schema';
import { eq } from '@saasfly/db-core';
import { OrganizationSDK } from '@saasfly/shared';
import {
  ActorIdentityBindingService,
  checkRateLimit,
  clientIpFromHeaders,
  getDefaultRuntime,
} from '@saasfly/hermes-core';
import { normalizePboxWallet } from '@/lib/pbox/config';
import { resolveCoreUser } from '@/lib/pbox/ledger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  message: z.string().trim().min(1).max(2000),
  conversationId: z.string().trim().max(80).optional(),
  /** Consentimiento explícito para guardar lead si el usuario deja email. */
  email: z.string().trim().email().max(200).optional(),
  name: z.string().trim().max(180).optional(),
  consent: z.boolean().optional(),
});

/**
 * POST /api/v1/me/hermes/chat
 *
 * Hermes Concierge in-app para consumidores Agora:
 * - Autoridad: sesión verificada (`getAuth`); nunca wallet en body.
 * - Scope: PUBLIC, permisos vacíos, organización pública Agora (`pandoras`).
 * - Sólo lectura/inteligencia: no ejecuta acciones ni pagos (las propuestas se
 *   confirman y ejecutan en endpoints gobernados existentes).
 * - Persistencia de lead sólo con consentimiento explícito.
 */
export async function POST(request: Request) {
  const auth = await getAuth(request.headers);
  if (!auth.isVerified || !auth.session?.address) {
    return NextResponse.json(
      { ok: false, error: 'UNAUTHORIZED', message: 'Inicia sesión para hablar con Hermes.' },
      { status: 401 },
    );
  }
  const wallet = normalizePboxWallet(auth.session.address);
  if (!wallet) {
    return NextResponse.json({ ok: false, error: 'INVALID_WALLET' }, { status: 401 });
  }

  const ip = clientIpFromHeaders(request.headers);
  const limit = checkRateLimit(wallet, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'RATE_LIMIT_EXCEEDED', message: 'Demasiadas preguntas seguidas; intenta en un minuto.' },
      { status: 429 },
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: 'INVALID_INPUT' }, { status: 400 });
  }
  const input = parsed.data;
  const conversationId = `agora:${wallet}:${input.conversationId || 'concierge'}`;

  try {
    const user = await resolveCoreUser({ walletAddress: wallet });
    const orgContext = await OrganizationSDK.resolve('pandoras', 'HERMES');
    const boundActorSession = ActorIdentityBindingService.createInternalSystemSession({
      actorId: user ? String(user.id) : wallet,
      tenantId: orgContext.organizationId,
      clearanceLevel: 'PUBLIC',
      ttlSeconds: 1800,
    });

    const restrictedScope: Record<string, unknown> = {
      organizationId: orgContext.organizationId,
      actorId: user ? String(user.id) : wallet,
      role: 'VIEWER',
      permissions: [],
      identity: { name: 'Agora Member' },
      boundActorSession,
    };

    const runtime = getDefaultRuntime();
    const response = await runtime.respond({
      organizationId: orgContext.organizationId,
      conversationId,
      message: {
        id: `msg_agora_${Date.now()}`,
        role: 'USER',
        content: input.message,
        createdAt: new Date(),
      },
      controlPlaneContext: restrictedScope as any,
    });

    // Lead consentido (opcional): reutiliza marketing_leads del proyecto Pandora's
    // con consentimiento explícito; si no hay consentimiento no se guarda nada.
    let leadId: string | null = null;
    if (input.consent === true && input.email) {
      try {
        const [project] = await db
          .select({ id: projects.id })
          .from(projects)
          .where(eq(projects.slug, 'pandoras'))
          .limit(1);
        if (project) {
          const [lead] = await db
            .insert(marketingLeads)
            .values({
              projectId: project.id,
              scope: 'b2c',
              leadType: 'visitor_chat',
              fingerprint: `agora_hermes_${wallet}`,
              email: input.email.toLowerCase(),
              name: input.name || null,
              source: 'agora_hermes_inapp',
              status: 'active',
              intent: 'explore',
              crmStage: 'LEAD',
              metadata: {
                wallet,
                conversationId,
                firstMessage: input.message.slice(0, 300),
                originIp: ip,
              },
              consent: true,
            })
            .returning({ id: marketingLeads.id });
          leadId = lead?.id ? String(lead.id) : null;
        }
      } catch (leadErr) {
        console.warn('[me/hermes/chat] lead persistence warning:', leadErr);
      }
    }

    return NextResponse.json(
      {
        ok: true,
        success: true,
        reply: response.content,
        conversationId,
        leadId,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[me/hermes/chat] runtime error:', error);
    return NextResponse.json(
      {
        ok: false,
        error: 'HERMES_UNAVAILABLE',
        message: 'Hermes no está disponible en este momento. Intenta de nuevo más tarde.',
      },
      { status: 503 },
    );
  }
}

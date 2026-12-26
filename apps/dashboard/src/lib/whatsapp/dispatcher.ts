/**
 * 🔀 Hermes OS — Omnichannel WhatsApp Dispatcher
 * lib/whatsapp/dispatcher.ts
 *
 * Separates Pandora's Institutional Acquisition Flow from Tenant Cognitive Engine:
 * 1. Deduplicates incoming Meta message IDs.
 * 2. Checks if conversation is currently paused by HumanHandoffProtocol.
 * 3. Enforces strict Tenant Isolation (no cross-tenant institutional fallbacks).
 * 4. Triggers automatic human handoff on low confidence (< 70) or explicit requests.
 */

import { db } from '@saasfly/db';
import { projects, whatsappMessages, nexusCollaborators, nexusTasks } from '@saasfly/db/schema';
import { and, eq, inArray } from "@saasfly/db-core";
import { HumanHandoffProtocol } from '@saasfly/hermes-core';
import { InteractionRouter } from '@saasfly/hermes-core';
import { sendWhatsAppMessage, whatsappInboundRateLimiter } from '@saasfly/shared';
import { resolveMasterPhoneNumberId, buildCanonicalWhatsAppConversationId, maskPhoneNumber } from '@saasfly/shared';
import { getDefaultRuntime, CommercialCloserService, ActorIdentityBindingService, getActiveNonceStore, FounderNotesService, FounderActionsService, EscalationService, parseContactSpec, parsePodContactCardSpec } from '@saasfly/hermes-core';
import { formatWhatsAppText } from './utils/formatter';
import { buildContactContextBlock, buildPodContactsDirectory, buildPodWelcome, findPodContactByPhone, markPodWelcomed, shouldWelcome } from './contact-welcome';
import { LeadContextResolver, buildLeadContextBlock, extractEmailFromMessage } from './lead-context';
import { transcribeWhatsAppAudio } from './audio-transcription';
import {
  advanceLeadQualification,
  buildQualificationWelcome,
  getLeadQualification,
  getOrCreateLeadQualification,
  hasPriorHermesConversation,
} from './lead-qualification';
import {
  ackPersonalReminder,
  cancelPersonalReminder,
  completePersonalReminder,
  createPersonalReminder,
  listPersonalReminders,
  parseAgendaCommand,
  parseReminderActionCommand,
  parseReminderCommand,
  parseReminderWhen,
  snoozePersonalReminder,
} from './personal-reminders';
import { buildCollaboratorDossier, withDossier } from '@/lib/nexus/collaborator-dossier';
import {
  handleInboundOptOut,
  pauseCloserForHandoff,
  recordInboundCloserEvent,
} from './closer-store';

export interface WhatsAppIncomingMessage {
  from: string;
  id: string;
  type: string;
  text?: { body: string };
  interactive?: {
    type: string;
    button_reply?: { id: string; title: string };
    list_reply?: { id: string; title: string; description?: string };
  };
  audio?: { id?: string; mime_type?: string; voice?: boolean; sha256?: string };
  contactName?: string | null;
}

export interface WhatsAppWebhookPayload {
  entry?: Array<{
    id?: string;
    changes?: Array<{
      value?: {
        messaging_product?: string;
        metadata?: {
          display_phone_number?: string;
          phone_number_id?: string;
        };
        contacts?: Array<{
          profile?: { name?: string };
          wa_id?: string;
        }>;
        messages?: Array<WhatsAppIncomingMessage>;
      };
      field?: string;
    }>;
  }>;
}

/**
 * Cryptographic evidence captured by the /api/whatsapp/simple route (raw request body +
 * Meta HMAC header). Required so the runtime can build a VERIFIED bound session via
 * createBoundSessionAsync() (WHATSAPP_CLOUD_WEBHOOK) — synchronous unverified session
 * creation is strictly forbidden in production (HermesAuthenticationError).
 */
export interface DispatchChannelEvidence {
  rawBody?: string;
  hubSignature?: string;
  appSecret?: string;
}

/**
 * Raised when the NonceStore reports the Meta message id was already consumed.
 * The caller must ACK without sending any fallback (Meta silently retries webhooks).
 */
export class WhatsAppReplayDetectedError extends Error {}

// In-memory message deduplication cache (10 minutes TTL)
const processedMessageIds = new Map<string, number>();

function isMessageDuplicate(messageId: string): boolean {
  const now = Date.now();
  // Clean old entries
  for (const [id, timestamp] of processedMessageIds.entries()) {
    if (now - timestamp > 600000) { // 10 min
      processedMessageIds.delete(id);
    }
  }

  if (processedMessageIds.has(messageId)) {
    return true;
  }

  processedMessageIds.set(messageId, now);
  return false;
}

export interface ResolvedPhoneTarget {
  kind: 'PANDORAS_HQ' | 'TENANT';
  id: number;
  slug: string;
  title: string;
  organizationId: string;
  secrets?: any;
}

export class WhatsAppDispatcher {
  /**
   * Resets the in-memory deduplication cache. Strictly for tests.
   */
  static resetDeduplicationForTesting(): void {
    processedMessageIds.clear();
  }

  /**
   * Builds a VERIFIED bound actor session for the WhatsApp channel.
   *
   * Constitution (HERMES_AUTH): synchronous unverified session creation is forbidden in
   * production. All sessions MUST be created via createBoundSessionAsync() with cryptographic
   * channel verification — Meta signs the webhook with X-Hub-Signature-256 (WHATSAPP_CLOUD_WEBHOOK).
   * The Meta message id acts as the anti-replay nonce (deduplicated upstream too).
   */
  private static async createVerifiedBoundSession(
    actorId: string,
    tenantId: string,
    messageId: string,
    clearanceLevel: 'PUBLIC' | 'TENANT_RESTRICTED' | 'CONFIDENTIAL',
    evidence: DispatchChannelEvidence
  ) {
    const proof = {
      actorId,
      tenantId,
      authProvider: 'WHATSAPP_CLOUD_WEBHOOK' as const,
      rawBody: evidence.rawBody,
      hubSignature: evidence.hubSignature,
      proofSignature: evidence.hubSignature || `wa_disp_sig_${Date.now()}_${actorId}`,
      issuedAt: Date.now(),
      nonce: messageId,
    };

        if (proof.rawBody && proof.hubSignature && evidence.appSecret) {
      try {
        return await ActorIdentityBindingService.createBoundSessionAsync(
          proof as any,
          clearanceLevel,
          3600,
          {
            nonceStore: getActiveNonceStore(),
            channelVerification: { metaAppSecret: evidence.appSecret },
          }
        );
      } catch (err: any) {
        if (err?.authCode === 'REPLAY_DETECTED' || (err?.message && String(err.message).toLowerCase().includes('replay'))) {
          throw new WhatsAppReplayDetectedError(err?.message || 'WhatsApp replay detected');
        }
        throw err;
      }
    }

    // Explicit non-production convenience ONLY: unverified sync creation (throws in prod).
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[WhatsAppDispatcher] DEV-only unverified session creation (no crypto evidence available).');
      return ActorIdentityBindingService.createBoundSession(
        {
          actorId,
          tenantId,
          authProvider: 'PORTAL_INTERNAL',
          proofSignature: proof.proofSignature,
          issuedAt: proof.issuedAt,
          nonce: proof.nonce,
        } as any,
        clearanceLevel,
        3600
      );
    }

    throw new Error(
      'CONFIGURATION_ERROR: WhatsApp channel evidence (rawBody + X-Hub-Signature-256 + WhatsApp app secret) is required to create a verified WhatsApp session in production.'
    );
  }
  /**
   * Resolves whether a phoneNumberId belongs to Pandora's Master or a provisioned Tenant.
   * Returns NULL for any unrecognized number, which must be strictly rejected fail-closed.
   */
  static async resolveTargetByPhoneNumberId(phoneNumberId?: string): Promise<ResolvedPhoneTarget | null> {
    if (!phoneNumberId) return null;

    const masterPhoneId = resolveMasterPhoneNumberId();

    // 1. Check if incoming message arrives on Pandora's Master WhatsApp Number
    if (masterPhoneId && String(phoneNumberId).trim() === masterPhoneId) {
      return {
        kind: 'PANDORAS_HQ',
        id: 1,
        slug: 'pandoras',
        title: "Pandora's Growth OS",
        organizationId: 'pandoras',
      };
    }

    // 2. Check dedicated tenant phone numbers (must be distinct from master number)
    try {
      const allProjects = await db.select({
        id: projects.id,
        slug: projects.slug,
        title: projects.title,
        tenantRuntimeConfig: projects.tenantRuntimeConfig,
        w2eConfig: projects.w2eConfig,
      }).from(projects);

      for (const p of allProjects) {
        const runtimeConfig = (p.tenantRuntimeConfig as any) || {};
        const w2e = (p.w2eConfig as any) || {};
        const envPhoneId = process.env[`META_PHONE_NUMBER_ID_${p.slug}`] || process.env[`META_PHONE_NUMBER_ID_${p.slug.toUpperCase()}`];
        const tenantPhoneId = runtimeConfig.secrets?.whatsappPhoneId || w2e.whatsappPhoneId || envPhoneId;
        
        if (
          tenantPhoneId && 
          String(tenantPhoneId).trim() === String(phoneNumberId).trim() && 
          String(tenantPhoneId).trim() !== masterPhoneId
        ) {
          return {
            kind: 'TENANT',
            id: p.id,
            slug: p.slug,
            title: p.title,
            organizationId: `org_${p.slug}`,
            secrets: {
              ...(runtimeConfig.secrets || {}),
              whatsappPhoneId: String(tenantPhoneId).trim(),
              whatsappToken: runtimeConfig.secrets?.whatsappToken || process.env[`META_WHATSAPP_TOKEN_${p.slug}`] || process.env[`META_WHATSAPP_TOKEN_${p.slug.toUpperCase()}`]
            }
          };
        }
      }
    } catch (err) {
      console.warn('[WhatsAppDispatcher] Error resolving tenant by phone ID:', err);
    }

    // 3. Fail-Closed: Unrecognized phone number ID
    return null;
  }

  /**
   * Backward-compatible alias for existing callers
   */
  static async resolveTenantByPhoneNumberId(phoneNumberId?: string): Promise<{ id: number; slug: string; title: string; secrets?: any } | null> {
    const target = await this.resolveTargetByPhoneNumberId(phoneNumberId);
    if (!target || target.kind === 'PANDORAS_HQ') return null;
    return target;
  }

  /**
   * Main dispatch entrypoint
   */
  static async dispatch(payload: WhatsAppWebhookPayload, channelEvidence: DispatchChannelEvidence = {}): Promise<{ status: string; handled: boolean; target: 'tenant_cognitive' | 'pandoras_acquisition' | 'boss_executive_runtime' | 'hermes_cognitive_runtime' | 'unrecognized'; response?: string }> {
    const changes = payload.entry?.[0]?.changes?.[0]?.value;
    const messages = changes?.messages;

    if (!messages || messages.length === 0 || !messages[0]) {
      return { status: 'no_messages', handled: false, target: 'pandoras_acquisition' };
    }

    const message = messages[0];
    const phone = message.from;
    const messageId = message.id;
    const messageType = message.type;
    
    // Fallback and branching for non-text messages (audio se transcribe con Ollama más abajo)
    if (messageType !== 'text' && messageType !== 'interactive' && messageType !== 'audio') {
      console.log(`[WhatsAppDispatcher] ⚠️ Unsupported message type: ${messageType} from ${phone}. Skipping LLM execution.`);
      return { status: 'unsupported_type', handled: true, target: 'unrecognized' };
    }

    let messageText = '';
    if (messageType === 'text') {
      messageText = message.text?.body?.trim() || '';
    } else if (messageType === 'interactive' && message.interactive) {
      if (message.interactive.type === 'button_reply') {
        const buttonId = message.interactive.button_reply?.id || '';
        // Los botones de recordatorio personal llevan la acción y el id
        // (`rem_done:<uuid>`); el título ("Listo") es solo presentación.
        messageText = /^rem_/i.test(buttonId)
          ? buttonId
          : message.interactive.button_reply?.title || buttonId;
      } else if (message.interactive.type === 'list_reply') {
        const listId = message.interactive.list_reply?.id || '';
        messageText = /^rem_/i.test(listId)
          ? listId
          : message.interactive.list_reply?.title || listId;
      }
    }
    const contactName = changes?.contacts?.[0]?.profile?.name || message.contactName || null;
    const phoneNumberId = changes?.metadata?.phone_number_id;

    // ── 0.5. Cyber Security: Strict Phone Registry Evaluation (Fail-Closed) ───
    const target = await this.resolveTargetByPhoneNumberId(phoneNumberId);

    if (!target) {
      console.warn(`🔒 [WhatsAppDispatcher] REJECT: Incoming message from ${maskPhoneNumber(phone)} targeted UNRECOGNIZED PhoneID: ${phoneNumberId}`);
      return {
        status: 'unrecognized_phone_number',
        handled: false,
        target: 'unrecognized',
      };
    }

    // ── 0.6. Cyber Security: Identity & Interlocutor Resolution ────────────────
    // Tenant scope is derived exclusively from the receiving phone_number_id:
    // Marco is FOUNDER_BOSS only on the platform/master channel; on a dedicated
    // tenant channel (e.g. S'Narai) he is TENANT_OWNER of that tenant.
    const cleanPhone = phone.replace(/\D/g, '');
    const channelTenantSlug = target.kind === 'TENANT' ? target.slug : 'pandoras';
    let resolvedRole = 'USER';
    let resolvedPermissions: string[] = [];
    let resolvedActorId = `wa_actor_${cleanPhone}`;
    let resolvedName = contactName || 'User';
    let resolvedInterlocutor: any = null;

    try {
      const { InterlocutorResolver } = await import('@saasfly/hermes-core');
      resolvedInterlocutor = await InterlocutorResolver.resolve({
        channel: 'whatsapp',
        phone: cleanPhone,
        nameHint: contactName || undefined,
        tenantSlug: channelTenantSlug,
      });

      resolvedName = resolvedInterlocutor.name;
      resolvedActorId = resolvedInterlocutor.actorId;
      resolvedRole = resolvedInterlocutor.isTenantOwner
        ? 'TENANT_OWNER'
        : resolvedInterlocutor.isBoss
          ? 'OWNER'
          : (resolvedInterlocutor.role || 'USER');
      resolvedPermissions = resolvedInterlocutor.isTenantOwner
        ? ['knowledge.read', 'runtime.respond', 'schedule.book', 'portal.view']
        : resolvedInterlocutor.isBoss
          ? ['governance.admin', 'knowledge.read', 'runtime.respond', 'platform.decrees']
          : (resolvedInterlocutor.isCollaborator ? ['knowledge.read', 'runtime.respond'] : []);

      console.log(
        `[WhatsAppDispatcher] 🛡️ Interlocutor Resolved: ${resolvedName} (${resolvedInterlocutor.role || resolvedRole}) | Boss: ${resolvedInterlocutor.isBoss} | TenantOwner: ${Boolean(resolvedInterlocutor.isTenantOwner)}`,
      );
    } catch (err) {
      console.warn('[WhatsAppDispatcher] Error resolving identity:', err);
      resolvedInterlocutor = {
        isBoss: false,
        name: resolvedName,
        role: resolvedRole,
        actorId: resolvedActorId,
      };
    }

    // ── 0.7. Cyber Security: Persistent Atomic Deduplication ────────────────
    if (isMessageDuplicate(messageId)) {
      console.log(`⚡ [WhatsAppDispatcher] Duplicate Meta message ID detected in memory (${messageId}), ignoring.`);
      return { status: 'duplicate_ignored', handled: true, target: 'pandoras_acquisition' };
    }

    // ── 0.8. Cyber Security: Inbound Rate Limit (per phone, per minute) ─────
    // Enforced after dedupe so Meta retries never consume budget. The limit comes
    // from the channel contract (CHANNEL_CONFIGS.WHATSAPP), not from the prompt:
    // flooding the number must not translate into unbounded LLM spend.
    try {
      const withinBudget = await whatsappInboundRateLimiter.isAllowed(`wa:${cleanPhone}`);
      if (!withinBudget) {
        console.warn(`🛑 [WhatsAppDispatcher] RATE LIMIT: ${maskPhoneNumber(phone)} exceeded inbound messages per minute. Dropping.`);
        return { status: 'rate_limited', handled: true, target: 'pandoras_acquisition' };
      }
    } catch (rlErr) {
      // Fail-open on limiter infrastructure failure: losing a legitimate customer
      // message is worse than absorbing spam, and the dedupe + atomic claim still
      // guarantee single processing.
      console.warn('[WhatsAppDispatcher] Rate limiter unavailable, continuing:', rlErr);
    }

    try {
      // Atomic Inbound Claim: INSERT with unique constraint on incoming_wamid.
      // Winner-take-all: only the first concurrent request successfully claims the record.
      const claimed = await db
        .insert(whatsappMessages)
        .values({
          direction: 'incoming',
          incomingWamid: messageId,
          body: messageText,
          messageType: messageType === 'audio' ? 'audio' : 'text',
        })
        .onConflictDoNothing()
        .returning({ id: whatsappMessages.id });

      if (claimed.length === 0) {
        console.log(`⚡ [WhatsAppDispatcher] Duplicate Meta message ID detected in DB (${messageId}), ignoring.`);
        return { status: 'duplicate_ignored', handled: true, target: 'pandoras_acquisition' };
      }
    } catch (dbErr: any) {
      if (dbErr?.code === '23505' || dbErr?.message?.includes('duplicate key') || dbErr?.message?.includes('unique constraint')) {
        console.log(`⚡ [WhatsAppDispatcher] Concurrent duplicate Meta message ID detected (${messageId}), ignoring.`);
        return { status: 'duplicate_ignored', handled: true, target: 'pandoras_acquisition' };
      }
      console.warn('[WhatsAppDispatcher] DB atomic deduplication check warning:', dbErr?.message || dbErr);
    }

    // ── 0.9 Audio entrante → texto con Ollama (lfm3-audio) ────────────────────
    // Si la transcripción falla se responde un fallback honesto; nunca se finge
    // haber entendido el audio ni se inventa contenido.
    if (messageType === 'audio') {
      const fallbackText = 'No pude escuchar tu audio. ¿Me lo puedes escribir por texto o intentar de nuevo?';
      const audioId = message.audio?.id || '';
      const accessToken =
        target.kind === 'TENANT' ? target.secrets?.whatsappToken : process.env.WHATSAPP_ACCESS_TOKEN;
      const fallbackTarget = (target.kind === 'TENANT' ? 'tenant_cognitive' : 'hermes_cognitive_runtime') as
        | 'tenant_cognitive'
        | 'hermes_cognitive_runtime';

      if (!audioId || !accessToken) {
        console.warn(`[WhatsAppDispatcher] Audio sin mediaId/token (${maskPhoneNumber(phone)})`);
        if (target.kind === 'TENANT') {
          await this.sendReply({ to: phone, text: fallbackText, replyToId: messageId, secrets: target.secrets, defaultPhoneId: phoneNumberId, tenantSlug: target.slug });
        } else {
          await sendWhatsAppMessage(phone, formatWhatsAppText(fallbackText), messageId);
        }
        return { status: 'audio_fallback', handled: true, target: fallbackTarget, response: fallbackText };
      }

      const transcription = await transcribeWhatsAppAudio(audioId, accessToken);
      if (!transcription.ok || !transcription.text) {
        console.warn(`[WhatsAppDispatcher] Transcripción de audio falló: ${transcription.error || 'unknown'} (${maskPhoneNumber(phone)})`);
        if (target.kind === 'TENANT') {
          await this.sendReply({ to: phone, text: fallbackText, replyToId: messageId, secrets: target.secrets, defaultPhoneId: phoneNumberId, tenantSlug: target.slug });
        } else {
          await sendWhatsAppMessage(phone, formatWhatsAppText(fallbackText), messageId);
        }
        return { status: 'audio_fallback', handled: true, target: fallbackTarget, response: fallbackText };
      }

      messageText = transcription.text.slice(0, 4000);
      console.log(`🎙️ [WhatsAppDispatcher] Audio transcrito (${messageText.length} chars) de ${maskPhoneNumber(phone)}`);
      // Persistir la transcripción en el mensaje entrante para auditoría y
      // para que el historial no quede con cuerpo vacío.
      try {
        await db
          .update(whatsappMessages)
          .set({ body: messageText })
          .where(eq(whatsappMessages.incomingWamid, messageId));
      } catch (persistTranscriptErr) {
        console.warn('[WhatsAppDispatcher] No se pudo guardar transcripción en whatsapp_messages:', persistTranscriptErr);
      }
    }

    console.log(`📱 [WhatsAppDispatcher] Inbound message from ${maskPhoneNumber(phone)} to PhoneID ${phoneNumberId} (len: ${messageText.length})`);

    // ── 2. Route to Specific Tenant ─────────────────────────────────────────
    if (target.kind === 'TENANT') {
      const tenant = target;
      console.log(`🏛️ [WhatsAppDispatcher] Routing message to TENANT COGNITIVE ENGINE: ${tenant.title} (${tenant.slug})`);

      const isOwnerOrCollaborator = Boolean(
        resolvedInterlocutor?.isBoss || resolvedInterlocutor?.isCollaborator,
      );

      // 2.0 Opt-out explícito (ALTO/STOP/BAJA/...): se registra antes de
      // cualquier otra rama, incluso si el hilo está pausado. Es pegajoso y
      // cancela los seguimientos pendientes; no se invoca al LLM.
      if (!isOwnerOrCollaborator) {
        let optedOut = false;
        try {
          optedOut = await handleInboundOptOut({
            tenantSlug: tenant.slug,
            phone: cleanPhone,
            messageText,
          });
        } catch (optOutErr) {
          console.error(
            `❌ [WhatsAppDispatcher] Error registrando opt-out para ${maskPhoneNumber(phone)} (${tenant.slug}); se suprime la respuesta IA.`,
            optOutErr,
          );
          return { status: 'opt_out_error', handled: true, target: 'tenant_cognitive' };
        }
        if (optedOut) {
          const optOutResponse = 'Listo. No te enviaremos más mensajes de seguimiento.';
          await this.sendReply({
            to: phone,
            text: optOutResponse,
            replyToId: messageId,
            secrets: tenant.secrets,
            defaultPhoneId: phoneNumberId,
            tenantSlug: tenant.slug,
          });
          return {
            status: 'opt_out_recorded',
            handled: true,
            target: 'tenant_cognitive',
            response: optOutResponse,
          };
        }
      }

      // 2.1 Check if conversation is PAUSED by an active human handoff (Boss never paused)
      const isPaused = !resolvedInterlocutor?.isBoss && await HumanHandoffProtocol.isPaused(tenant.id, phone);
      if (isPaused) {
        console.log(`⏸️ [WhatsAppDispatcher] Conversation with ${maskPhoneNumber(phone)} is currently PAUSED for ${tenant.slug}. AI response suppressed.`);
        return {
          status: 'paused_human_handling',
          handled: true,
          target: 'tenant_cognitive'
        };
      }

      // 1.2 Human handoff detection via keywords or low confidence (< 70) (Boss never handed off)
      const routeCheck = InteractionRouter.route(messageText);
      if (!resolvedInterlocutor?.isBoss && (routeCheck.requiresHuman || (routeCheck.confidence !== undefined && routeCheck.confidence < 70))) {
        await HumanHandoffProtocol.triggerHandoff({
          projectId: tenant.id,
          chatId: phone,
          reason: routeCheck.reason || 'Baja certeza o consulta no verificada en doctrina oficial',
          lastUserMessage: messageText,
        });
        try {
          await pauseCloserForHandoff({
            tenantSlug: tenant.slug,
            phone: cleanPhone,
            reason: 'HUMAN_HANDOFF',
          });
        } catch (closerHandoffErr) {
          console.error('[WhatsAppDispatcher] No se pudo pausar el cerrador en handoff:', closerHandoffErr);
        }

        const handoffResponse = "He notificado a nuestro equipo humano para que te atienda a la brevedad. Un asesor se comunicará contigo por este medio.";
        await this.sendReply({
          to: phone,
          text: handoffResponse,
          replyToId: messageId,
          secrets: tenant.secrets,
          defaultPhoneId: phoneNumberId,
          tenantSlug: tenant.slug
        });

        return {
          status: 'success',
          handled: true,
          target: 'tenant_cognitive',
          response: handoffResponse,
        };
      }

      // 2.3 Process via Governed Cognitive Runtime with Commercial Closer
      try {
        // Evaluar señales comerciales y doctrina Real Estate
        const closerResult = await CommercialCloserService.evaluateInbound({
          tenantSlug: tenant.slug,
          leadId: phone,
          messageText,
          channel: 'whatsapp',
          leadName: resolvedName,
        });

        // Si se generó un handoff ejecutivo, notificar al equipo
        if (closerResult.executiveHandoff) {
          const { notifyBrokerHandoff } = await import('@/lib/nexus/broker-alert');
          notifyBrokerHandoff(closerResult.executiveHandoff).catch((err) => {
            console.warn('[WhatsAppDispatcher] Error notifying sales team of handoff:', err);
          });
        }

        // 0.8 Enrich Interlocutor with Authoritative Tenant Context (F6 Capa 4)
        if (!resolvedInterlocutor?.tenantContext && tenant?.slug) {
          try {
            const { TenantContextResolver } = await import('@saasfly/hermes-core');
            const resolvedTc = await TenantContextResolver.resolveTenantContext(
              resolvedInterlocutor?.canonicalIdentity || resolvedActorId,
              tenant.slug
            );
            if (resolvedTc && resolvedInterlocutor) {
              resolvedInterlocutor.tenantContext = resolvedTc;
              resolvedInterlocutor.tenantSlug = tenant.slug;
            }
          } catch (tcErr) {
            console.warn('[WhatsAppDispatcher] Non-blocking warning resolving tenantContext:', tcErr);
          }
        }

        const runtime = getDefaultRuntime();
        const conversationId = buildCanonicalWhatsAppConversationId(tenant.slug, phone);

        const clearanceLevel1 = resolvedInterlocutor?.isTenantOwner
          ? 'TENANT_RESTRICTED'
          : resolvedInterlocutor?.isBoss
            ? 'CONFIDENTIAL'
            : (resolvedInterlocutor?.isCollaborator ? 'TENANT_RESTRICTED' : 'PUBLIC');
        let boundActorSession1;
        try {
          boundActorSession1 = await this.createVerifiedBoundSession(
            resolvedActorId,
            tenant.slug,
            messageId,
            clearanceLevel1,
            channelEvidence
          );
        } catch (bindErr) {
          if (bindErr instanceof WhatsAppReplayDetectedError) {
            console.log(`⚡ [WhatsAppDispatcher] Nonce replay for Meta message ${messageId}, ignoring (ACK without reply).`);
            return { status: 'duplicate_ignored', handled: true, target: 'tenant_cognitive' };
          }
          throw bindErr;
        }

        /**
         * Si quien escribe es un colaborador, Hermes recibe su contexto operativo
         * (pendientes, agentes, agenda, actividad) en el mismo bloque de sistema que
         * usa Nexus in-app. Sin esto tenía que preguntarle quién era.
         */
        const dossierTenant = resolvedInterlocutor?.collaboratorId
          ? await buildCollaboratorDossier({
              collaboratorId: resolvedInterlocutor.collaboratorId,
              email: resolvedInterlocutor.email ?? null,
              canonicalOrgId: tenant.slug,
            })
          : null;

        // Contexto del lead del CRM del tenant (landing, formulario social, etc.).
        // Enriquecimiento de sólo lectura: si no hay lead, el agente responde igual.
        // Así un usuario que dejó sus datos en una landing llega a WhatsApp con
        // su ficha real (nombre, interés, origen) y Hermes puede darle seguimiento.
        let tenantLeadContext = null;
        if (!resolvedInterlocutor?.isBoss && !resolvedInterlocutor?.isCollaborator) {
          try {
            tenantLeadContext = await LeadContextResolver.resolve({
              phone: cleanPhone,
              email: extractEmailFromMessage(messageText),
              projectSlug: tenant.slug,
            });
            if (
              tenantLeadContext?.name &&
              (!resolvedName || resolvedName === 'User' || resolvedName.startsWith('Contacto '))
            ) {
              resolvedName = tenantLeadContext.name;
            }
          } catch (leadCtxErr) {
            console.warn('[WhatsAppDispatcher] Non-blocking warning resolving tenant lead context:', leadCtxErr);
          }
        }
        const tenantLeadBlock = tenantLeadContext ? buildLeadContextBlock(tenantLeadContext) : '';
        const baseTenantMessage = dossierTenant
          ? withDossier(messageText, dossierTenant)
          : messageText;
        const enrichedTenantMessage = tenantLeadBlock
          ? `${tenantLeadBlock}\n\n${baseTenantMessage}`
          : baseTenantMessage;

        // Estado del cerrador + programación de seguimientos (2 toques dentro
        // de la ventana de 24 h). Sólo si hay lead del tenant con consentimiento;
        // si no, el intento se registra como bloqueado sin enviar nada.
        if (!isOwnerOrCollaborator) {
          try {
            await recordInboundCloserEvent({
              tenantSlug: tenant.slug,
              phone: cleanPhone,
              messageId,
              messageText,
              closer: closerResult,
              lead: tenantLeadContext
                ? {
                    id: tenantLeadContext.id,
                    name: tenantLeadContext.name,
                    email: tenantLeadContext.email,
                    consent: tenantLeadContext.consent,
                    crmStage: tenantLeadContext.crmStage,
                  }
                : null,
            });
          } catch (closerStateErr) {
            console.error('[WhatsAppDispatcher] Error persistiendo estado del cerrador:', closerStateErr);
          }
        }

        const runtimeResponse = await runtime.respond({
          organizationId: tenant.slug,
          conversationId,
          message: {
            id: messageId,
            role: 'USER',
            content: enrichedTenantMessage,
            createdAt: new Date(),
          },
          controlPlaneContext: {
            channel: 'WHATSAPP',
            actorId: resolvedActorId,
            organizationId: tenant.slug,
            role: resolvedRole as any,
            permissions: resolvedPermissions,
            sessionId: `wa_sess_${tenant.slug}_${cleanPhone}`,
            identity: {
              name: resolvedName,
              isBoss: resolvedInterlocutor?.isBoss,
              isTenantOwner: Boolean(resolvedInterlocutor?.isTenantOwner),
              isPlatformBoss: Boolean(resolvedInterlocutor?.isPlatformBoss),
              role: resolvedInterlocutor?.role,
              title: resolvedInterlocutor?.title,
              executivePrivilege: resolvedInterlocutor?.executivePrivilege,
            },
            interlocutor: resolvedInterlocutor,
            canonicalIdentity: resolvedInterlocutor?.canonicalIdentity,
            tenantContext: resolvedInterlocutor?.tenantContext,
            boundActorSession: boundActorSession1,
          }
        });

        let cognitiveAnswer = runtimeResponse.content || "Gracias por tu mensaje. Estamos procesando tu consulta con base en nuestra información oficial.";
        
        // Si el closer determinó un CTA prioritario (agenda o checkout) y no está en la respuesta, anexarlo
        if (closerResult.recommendedCallToAction && !cognitiveAnswer.includes(closerResult.recommendedCallToAction.url)) {
          if (closerResult.recommendedCallToAction.type === 'MEETING') {
            cognitiveAnswer += `\n\n📅 *Agenda tu sesión estratégica:* ${closerResult.recommendedCallToAction.url}`;
          } else if (closerResult.recommendedCallToAction.type === 'CHECKOUT') {
            cognitiveAnswer += `\n\n💳 *Checkout oficial:* ${closerResult.recommendedCallToAction.url}`;
          }
        }

        await this.sendReply({
          to: phone,
          text: formatWhatsAppText(cognitiveAnswer),
          replyToId: messageId,
          secrets: tenant.secrets,
          defaultPhoneId: phoneNumberId,
          tenantSlug: tenant.slug
        });

        return {
          status: 'success',
          handled: true,
          target: 'tenant_cognitive',
          response: cognitiveAnswer,
        };
      } catch (cognitiveErr: any) {
        console.error(`❌ [WhatsAppDispatcher] Cognitive runtime error for ${tenant.slug}:`, cognitiveErr);
        
        // Trigger handoff on unexpected error
        await HumanHandoffProtocol.triggerHandoff({
          projectId: tenant.id,
          chatId: phone,
          reason: 'Falla o baja confianza en motor cognitivo',
          lastUserMessage: messageText,
        });
        try {
          await pauseCloserForHandoff({
            tenantSlug: tenant.slug,
            phone: cleanPhone,
            reason: 'COGNITIVE_ERROR_HANDOFF',
          });
        } catch (closerHandoffErr) {
          console.error('[WhatsAppDispatcher] No se pudo pausar el cerrador tras error cognitivo:', closerHandoffErr);
        }

        const fallbackText = "Gracias por tu mensaje. Un asesor de nuestro equipo te responderá en breve.";
        await this.sendReply({
          to: phone,
          text: fallbackText,
          replyToId: messageId,
          secrets: tenant.secrets,
          defaultPhoneId: phoneNumberId,
          tenantSlug: tenant.slug
        });
        return {
          status: 'error_fallback_handoff',
          handled: true,
          target: 'tenant_cognitive',
          response: fallbackText,
        };
      }
    }

    // ── 2. Route to Pandora's Acquisition / Hermes Cognitive Engine ────────
    console.log(`🌐 [WhatsAppDispatcher] Routing message to PANDORA'S COGNITIVE RUNTIME`);

    // ALL messages directed to Pandora's Master WhatsApp (+52 MX) are governed by Hermes Cognitive Runtime
    try {
      const runtime = getDefaultRuntime();
      // SEGREGRATION: Append _hermes to isolate from Sofia's session memory (which defaults to conv_wa_pandoras_phone)
      const conversationId = buildCanonicalWhatsAppConversationId('pandoras', phone) + '_hermes';

      const isBoss = !!resolvedInterlocutor?.isBoss;
      const isCollaborator = !!resolvedInterlocutor?.isCollaborator;

      // ── 2.1 Bienvenida determinista para contactos de un Deal Pod ─────────
      // Sólo aplica al número maestro y a fichas de pod (`nexus_pod_contacts`).
      // No toca identidades de marketing, tenants ni su knowledge.
      const podContact = await findPodContactByPhone(cleanPhone, 'pandoras');
      if (podContact) resolvedName = podContact.name;

      // Contexto del lead del CRM (landing, trial o aplicación RWA). Es
      // enriquecimiento de solo lectura: si no hay lead, Hermes responde igual.
      const leadEmail = extractEmailFromMessage(messageText);
      // Boss y colaboradores ya tienen contexto autorizado; no gastamos una
      // consulta adicional al CRM por cada mensaje suyo.
      const leadContext =
        !isBoss && !isCollaborator
          ? await LeadContextResolver.resolve({
              phone: cleanPhone,
              email: leadEmail,
            })
          : null;
      if (leadContext?.name && (!contactName || resolvedName === 'User')) {
        resolvedName = leadContext.name;
      }

      if (!isBoss && podContact && shouldWelcome(podContact)) {
        const welcome = buildPodWelcome(podContact);
        await sendWhatsAppMessage(phone, formatWhatsAppText(welcome), messageId);
        await markPodWelcomed(podContact.id);
        console.log(`👋 [WhatsAppDispatcher] Bienvenida de pod enviada a ${maskPhoneNumber(phone)} (${podContact.name})`);
        return {
          status: 'success',
          handled: true,
          target: 'hermes_cognitive_runtime',
          response: welcome,
        };
      }

      // ── 2.1.b Bienvenida y calificación determinista para leads nuevos ─────
      // Sólo en el número maestro de Pandora's, para personas que no son Boss ni
      // colaboradoras y que no son fichas de Deal Pod. Si ya hay conversación
      // previa con Hermes, no se reinicia el flujo: sigue el runtime normal.
      if (!isBoss && !isCollaborator && !podContact) {
        try {
          const existing = await getLeadQualification(cleanPhone);
          if (existing?.status === 'in_progress') {
            const turn = await advanceLeadQualification(existing, messageText);
            await sendWhatsAppMessage(phone, formatWhatsAppText(turn.reply), messageId);
            return {
              status: turn.completed ? 'success' : 'qualification_in_progress',
              handled: true,
              target: 'hermes_cognitive_runtime',
              response: turn.reply,
            };
          }
          const conversationId = buildCanonicalWhatsAppConversationId('pandoras', phone) + '_hermes';
          const prior = await hasPriorHermesConversation(conversationId);
          if (!prior) {
            await getOrCreateLeadQualification({
              phone: cleanPhone,
              name: resolvedName !== 'User' ? resolvedName : contactName,
              source: /instagram|ig\b/i.test(messageText) ? 'instagram' : 'whatsapp',
            });
            const welcome = buildQualificationWelcome();
            await sendWhatsAppMessage(phone, formatWhatsAppText(welcome), messageId);
            return {
              status: 'success',
              handled: true,
              target: 'hermes_cognitive_runtime',
              response: welcome,
            };
          }
        } catch (qualErr) {
          console.error('[WhatsAppDispatcher] Error en calificación de lead; sigue runtime normal:', qualErr);
        }
      }

      console.log(`🌐 [WhatsAppDispatcher] Routing to Hermes Cognitive Runtime for ${resolvedName} (Boss: ${isBoss}, Collaborator: ${isCollaborator}, Role: ${resolvedRole})`);

      // ── 2.2 Notas/directivas persistentes del Fundador (solo Boss, número maestro) ──
      // El LLM no puede ejecutar tools por sí solo en este canal; estos comandos
      // deterministas sí persisten en DB (`hermes_knowledge` → founder_notes) y
      // quedan disponibles en turnos futuros como conocimiento del tenant.
      if (isBoss) {
        // Normalización única: quita invocación, signos y cortesías sin tocar el
        // contenido de la orden. Los handlers siguen siendo deterministas.
        const bossCommand = messageText
          .trim()
          .replace(/^hermes[,\s]+/i, '')
          .replace(/^[¿?¡!\s]+/, '')
          .replace(/^(?:por\s+favor|oye|disculpa|perd[oó]n)[,\s]+/i, '')
          .replace(/\s+por\s+favor[.?!]*$/i, '')
          .replace(/\s+/g, ' ')
          .trim();

        const sendBossReply = async (text: string, status = 'success') => {
          await sendWhatsAppMessage(phone, formatWhatsAppText(text), messageId);
          return { status, handled: true, target: 'boss_executive_runtime' as const, response: text };
        };

        // ── Acciones sobre recordatorios personales (botones o texto) ──
        const reminderAction = parseReminderActionCommand(bossCommand);
        if (reminderAction) {
          try {
            if (reminderAction.action === 'done') {
              const reminder = await completePersonalReminder(cleanPhone, reminderAction.ref, 'whatsapp');
              return reminder
                ? sendBossReply(`✅ Listo: "${reminder.title}" cerrado. Ya no vuelve a sonar.`)
                : sendBossReply('No encontré ese recordatorio activo, Jefe.', 'error_reminder_not_found');
            }
            if (reminderAction.action === 'ack') {
              const reminder = await ackPersonalReminder(cleanPhone, reminderAction.ref, 'whatsapp');
              return reminder
                ? sendBossReply(`👌 Entendido: "${reminder.title}" marcado como visto.`)
                : sendBossReply('No encontré ese recordatorio activo, Jefe.', 'error_reminder_not_found');
            }
            if (reminderAction.action !== 'snooze') {
              return sendBossReply('Acción de recordatorio no soportada.', 'error_reminder_action');
            }
            const reminder = await snoozePersonalReminder(cleanPhone, reminderAction.ref, reminderAction.until, 'whatsapp');
            if (!reminder) {
              return sendBossReply('No encontré ese recordatorio activo, Jefe.', 'error_reminder_not_found');
            }
            const when = new Date(reminder.remindAt).toLocaleString('es-MX', {
              dateStyle: 'medium',
              timeStyle: 'short',
              timeZone: 'America/Mexico_City',
            });
            return sendBossReply(`⏸ Reprogramado: "${reminder.title}". Nuevo aviso: ${when}.`);
          } catch (err) {
            console.error('[WhatsAppDispatcher] Error actualizando recordatorio personal:', err);
            return sendBossReply('No pude actualizar el recordatorio en este momento.', 'error_reminder_action');
          }
        }

        // ── Recordatorios personales del Fundador (independientes del tenant) ──
        if (/^(?:recu[eé]rdame|recordatorio)\b/i.test(bossCommand)) {
          const parsed = parseReminderCommand(bossCommand);
          if (parsed.ok) {
            try {
              const reminder = await createPersonalReminder({
                ownerPhone: cleanPhone,
                ownerName: resolvedName,
                title: parsed.title,
                notes: parsed.notes,
                remindAt: parsed.remindAt,
                channels: parsed.channels,
                recurrence: parsed.recurrence,
                source: 'whatsapp',
              });
              const when = new Date(reminder.remindAt).toLocaleString('es-MX', {
                dateStyle: 'full',
                timeStyle: 'short',
                timeZone: 'America/Mexico_City',
              });
              const repeat = reminder.recurrence === 'daily'
                ? '\nRepite: todos los días'
                : reminder.recurrence === 'weekly'
                  ? '\nRepite: cada semana'
                  : '';
              return sendBossReply(
                `Recordatorio guardado, Jefe.\nID: ${reminder.id}\n${reminder.title}\n${when}${repeat}\nCanales: ${reminder.channels.join(', ')}`,
              );
            } catch (err) {
              console.error('[WhatsAppDispatcher] Error creando recordatorio personal:', err);
              return sendBossReply(
                'No pude guardar el recordatorio en la base de datos. No se marcó como agendado.',
                'error_reminder_persist',
              );
            }
          }
          // "recuérdame que ..." sin fecha es una nota, no un recordatorio fallido.
          if (!/^recu[eé]rdame\s+que\b/i.test(bossCommand)) {
            return sendBossReply(parsed.error, 'error_reminder_format');
          }
        }

        if (/^(?:mis\s+recordatorios|qu[eé]\s+recordatorios\s+tengo|recordatorios\s+pendientes)\b/i.test(bossCommand)) {
          try {
            const reminders = await listPersonalReminders(cleanPhone, 10);
            if (!reminders.length) return sendBossReply('No tienes recordatorios pendientes, Jefe.');
            const lines = reminders.map((r, i) => {
              const when = new Date(r.remindAt).toLocaleString('es-MX', {
                dateStyle: 'short',
                timeStyle: 'short',
                timeZone: 'America/Mexico_City',
              });
              return `${i + 1}. ${r.title} — ${when} · ${r.channels.join(', ')} · ${r.id.slice(0, 8)}`;
            });
            return sendBossReply(`Tus recordatorios pendientes:\n\n${lines.join('\n')}`);
          } catch (err) {
            console.error('[WhatsAppDispatcher] Error listando recordatorios personales:', err);
            return sendBossReply('No pude leer tus recordatorios en este momento.', 'error_reminder_list');
          }
        }

        const cancelReminderMatch = bossCommand.match(
          /^(?:cancela(?:r)?|borra(?:r)?|elimina(?:r)?|quita(?:r)?)\s+(?:el\s+)?recordatorio\b[\s:,-]*(.*)$/i,
        );
        const naturalCancelReminder = !cancelReminderMatch
          ? bossCommand.match(/^(?:ya\s+no\s+hace\s+falta|olv[ií]dalo|olv[ií]dala|qu[ií]talo|cancela(?:r)?\s+(?:el|lo|la)\s+(?:de\s+)?)[\s:,-]*(.*)$/i)
          : null;
        if (cancelReminderMatch || naturalCancelReminder) {
          const cancelRef = cancelReminderMatch
            ? (cancelReminderMatch[1] ?? '').trim()
            : (naturalCancelReminder?.[1] ?? '').replace(/^(?:el|lo|la)\s+(?:de\s+)?/i, '').trim();
          try {
            const cancelled = await cancelPersonalReminder(cleanPhone, cancelRef);
            return cancelled
              ? sendBossReply(`Recordatorio cancelado, Jefe: ${cancelled.title} (${cancelled.id.slice(0, 8)}).`)
              : sendBossReply('No encontré ese recordatorio pendiente para tu número.', 'error_reminder_not_found');
          } catch (err) {
            console.error('[WhatsAppDispatcher] Error cancelando recordatorio personal:', err);
            return sendBossReply('No pude cancelar el recordatorio en este momento.', 'error_reminder_cancel');
          }
        }

        const listNotesCommand =
          /^(?:mis\s+notas|(?:qué|que)\s+notas\s+tengo|últimas\s+notas|dame\s+mis\s+notas|muéstrame\s+mis\s+notas|notas\s+guardadas)\b/i;
        if (listNotesCommand.test(bossCommand)) {
          let reply = 'No tengo notas del Fundador guardadas todavía. Para guardar una, escríbeme: "Hermes, anota: ...".';
          try {
            const notes = await FounderNotesService.listNotes(10);
            reply = FounderNotesService.formatNotesForWhatsApp(notes);
          } catch (notesErr) {
            console.error('[WhatsAppDispatcher] Error listing founder notes:', notesErr);
            reply = 'No pude leer tus notas guardadas en este momento. El error quedó registrado para revisión.';
          }
          await sendWhatsAppMessage(phone, formatWhatsAppText(reply), messageId);
          return {
            status: 'success',
            handled: true,
            target: 'boss_executive_runtime',
            response: reply,
          };
        }

        const saveNoteMatch = bossCommand.match(
          /^(?:an[oó]ta(?:me)?(?:\s+esto)?|gu[aá]rda(?:me)?(?:\s+esto)?|recu[eé]rda(?:me)?(?:\s+que)?|quiero\s+recordar(?:me)?(?:\s+que)?|directiva(?:\s+fundacional)?|nota)\b[:,\-\s]+([\s\S]+)$/i,
        );
        if (saveNoteMatch?.[1]) {
          const noteText = saveNoteMatch[1]
            .replace(/^para\s+pandora'?s\s*[:\-]?\s*/i, '')
            .replace(/^[:\-\s]+/, '')
            .trim()
            .slice(0, 4000);
          if (noteText.length >= 3) {
            try {
              const note = await FounderNotesService.addNote({
                text: noteText,
                source: 'WHATSAPP_BOSS',
                actorId: resolvedActorId,
                channel: 'whatsapp',
              });
              let nexusTaskId: string | null = null;
              try {
                const admins = await db
                  .select({ id: nexusCollaborators.id })
                  .from(nexusCollaborators)
                  .where(
                    and(
                      eq(nexusCollaborators.status, 'ACTIVE'),
                      inArray(nexusCollaborators.role, ['SUPER_ADMIN', 'ADMIN', 'ADMIN_OPERATIONS']),
                    ),
                  )
                  .orderBy(nexusCollaborators.id)
                  .limit(1);
                const createdBy = admins[0]?.id;
                if (createdBy) {
                  const title = `Nota fundador: ${noteText.split('\n')[0]!.slice(0, 120)}`;
                  const [task] = await db
                    .insert(nexusTasks)
                    .values({
                      canonicalOrgId: 'pandoras',
                      title,
                      description: noteText,
                      priority: 'NORMAL',
                      visibility: 'TEAM_VISIBLE',
                      category: 'GENERAL',
                      createdBy,
                      sourceRef: `founder_note:${note.id}`,
                    })
                    .returning({ id: nexusTasks.id });
                  nexusTaskId = task?.id ?? null;
                }
              } catch (taskErr) {
                console.warn('[WhatsAppDispatcher] Nota guardada, pero falló registro en Nexus:', taskErr);
              }
              const reply = nexusTaskId
                ? `Anotado, Jefe. Guardé la nota (${note.id}) en founder_notes y la registré en Nexus como tarea (${nexusTaskId}).`
                : `Anotado, Jefe. Guardé la nota (${note.id}) en founder_notes; no pude registrarla en Nexus en este intento.`;
              await sendWhatsAppMessage(phone, formatWhatsAppText(reply), messageId);
              return {
                status: 'success',
                handled: true,
                target: 'boss_executive_runtime',
                response: reply,
              };
            } catch (noteErr) {
              console.error('[WhatsAppDispatcher] Error persisting founder note:', noteErr);
              const reply = 'No pude guardar la nota en la base de datos. No la marqué como registrada; inténtalo de nuevo o revísalo en logs.';
              await sendWhatsAppMessage(phone, formatWhatsAppText(reply), messageId);
              return {
                status: 'error_note_persist',
                handled: true,
                target: 'boss_executive_runtime',
                response: reply,
              };
            }
          }
        }

        // ── Ficha completa de contacto de pod (sólo Jefe) ─────────────────
        // Formato estricto por líneas `campo: valor`; ver parsePodContactCardSpec.
        const podCardMatch = bossCommand.match(
          /^(?:registra(?:r)?|da\s+de\s+alta)\s+(?:ficha(?:\s+de\s+contacto)?|contacto\s+pod)\b[\s:\-]*([\s\S]+)$/i,
        );
        if (podCardMatch?.[1]) {
          const parsedCard = parsePodContactCardSpec(podCardMatch[1]);
          if (!parsedCard.ok) {
            const labels: Record<string, string> = {
              pod: '¿A qué pod pertenece? (pod: <código>)',
              nombre: '¿Cómo se llama el contacto? (nombre: <nombre>)',
              telefono: '¿Cuál es su teléfono? (telefono: <número>)',
              email: '¿Cuál es su correo? (email: <correo>)',
            };
            const missingQuestions = parsedCard.missing
              .map((field, index) => `${index + 1}) ${labels[field] ?? field}`)
              .join('\n');
            const partialHint = parsedCard.partialRequested
              ? 'Con datos limitados necesito al menos pod y nombre para crear la ficha.'
              : 'Si ya no tienes esos datos y son limitados, dímelo explícitamente ("solo tengo estos datos" o "datos limitados") y registro lo que tengo (necesito al menos pod y nombre).';
            const reply = missingQuestions
              ? `No registré la ficha todavía: ${parsedCard.error}\n\nMe falta que me confirmes:\n${missingQuestions}\n\n${partialHint}\n\nFormato: "Hermes, registra ficha:" y una línea por campo: pod, nombre, telefono, email, rol, relacion, empresa, contexto, bienvenida, siguiente, escalar.`
              : `No registré la ficha: ${parsedCard.error}\n\nFormato: "Hermes, registra ficha:" y una línea por campo: pod, nombre, telefono, email, rol, relacion, empresa, contexto, bienvenida, siguiente, escalar.`;
            return sendBossReply(reply, 'error_pod_card_format');
          }
          try {
            const result = await FounderActionsService.upsertPodContactCard(parsedCard.value);
            const missingLabels: Record<string, string> = {
              pod: 'pod',
              nombre: 'nombre',
              telefono: 'telefono',
              email: 'email',
            };
            const missingText = result.missingFields
              .map((field) => missingLabels[field] ?? field)
              .join(', ');
            const reply = result.partial
              ? `Ficha registrada parcialmente, Jefe. Pod: ${result.podCode}. Contacto: ${result.name}. ID: ${result.contactId}. Bienvenida: ${result.welcomeEnabled ? 'activa' : 'inactiva'}. Datos faltantes: ${missingText || 'no especificados'}. Puedes completarla después con otra ficha.`
              : `Ficha ${result.created ? 'registrada' : 'actualizada'}, Jefe. Pod: ${result.podCode}. Contacto: ${result.name}. ID: ${result.contactId}. Bienvenida: ${result.welcomeEnabled ? 'activa' : 'inactiva'}.`;
            return sendBossReply(reply);
          } catch (err) {
            console.error('[WhatsAppDispatcher] Error upserting pod contact card:', err);
            return sendBossReply(
              'No pude guardar la ficha en la base de datos. No se confirmó ningún cambio.',
              'error_pod_card_persist',
            );
          }
        }

        // ── Registro real de contacto ──────────────────────────────────────
        const registerContactMatch = bossCommand.match(
          /^(?:registra(?:r)?|da\s+de\s+alta)\s+(?:un\s+)?contacto\b(?!\s+pod\b)[\s:\-]+([\s\S]+)$/i,
        );
        if (registerContactMatch?.[1]) {
          const contact = parseContactSpec(registerContactMatch[1]);
          if (!contact || (!contact.phone && !contact.email)) {
            return sendBossReply(
              'Formato: "Hermes, registra contacto: Nombre | teléfono | email | nota". Necesito al menos nombre y teléfono o correo.',
              'error_contact_format',
            );
          }
          try {
            const result = await FounderActionsService.registerContact(contact);
            return sendBossReply(
              `Contacto registrado, Jefe. ID: ${result.contactId}. ${result.message}`,
            );
          } catch (err) {
            console.error('[WhatsAppDispatcher] Error registering contact:', err);
            return sendBossReply(
              'No pude registrar el contacto en la base de datos. El error quedó en logs; no se marcó como registrado.',
              'error_contact_persist',
            );
          }
        }

        // ── Promoción real de rol ─────────────────────────────────────────
        const promoteMatch = bossCommand.match(
          /^(?:promueve|promover|convierte|convertir)\s+(?:a\s+)?(.+?)\s+(?:a|como|en)\s+(?:el\s+)?(?:rol\s+)?([A-Za-z_][A-Za-z_ ]{2,30})(?:\s*[:\-]\s*([\s\S]+))?$/i,
        );
        if (promoteMatch?.[1] && promoteMatch?.[2]) {
          try {
            const result = await FounderActionsService.promoteContact({
              targetIdentifier: promoteMatch[1].trim(),
              targetRole: promoteMatch[2].trim(),
              notes: promoteMatch[3]?.trim(),
            });
            return sendBossReply(
              `${result.message} (${result.contactName} → ${result.assignedRole}).`,
            );
          } catch (err: any) {
            console.error('[WhatsAppDispatcher] Error promoting contact:', err);
            return sendBossReply(
              `No pude promover el contacto: ${err?.message || 'error desconocido'}. No se confirmó ningún cambio.`,
              'error_promote_contact',
            );
          }
        }

        // ── Consulta de agenda por día natural ("¿qué tengo mañana?") ──────
        const agendaDayQuery = bossCommand.match(
          /^(?:agenda|reuniones|qu[eé]\s+tengo|tengo\s+algo|qu[eé]\s+hay|qu[eé]\s+reuniones\s+tengo|ver\s+agenda)\s+(?:de\s+|para\s+|el\s+)?(hoy|ma[nñ]ana|pasado\s+ma[nñ]ana|ayer|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|\d{1,2}\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+(?:de\s+)?\d{4})?)(.*)$/i,
        );
        if (agendaDayQuery && !/\bcon\b|\|/i.test(agendaDayQuery[2] ?? '')) {
          const tail = (agendaDayQuery[2] ?? '').replace(/[?¿!¡.\s]+$/g, '').trim();
          const dayText = `${agendaDayQuery[1]}${tail ? ` ${tail}` : ''}`.trim();
          const target = parseReminderWhen(dayText);
          if (target) {
            try {
              const formatDayKey = (d: Date) =>
                new Intl.DateTimeFormat('en-CA', {
                  timeZone: 'America/Mexico_City',
                  year: 'numeric',
                  month: '2-digit',
                  day: '2-digit',
                }).format(d);
              const dayKey = formatDayKey(target);
              const dayLabel = new Intl.DateTimeFormat('es-MX', {
                timeZone: 'America/Mexico_City',
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              }).format(target);
              const meetingsList = await FounderActionsService.listUpcomingMeetings(50);
              const dayMeetings = meetingsList.filter(
                (m) => m.startsAt && !Number.isNaN(new Date(m.startsAt).getTime()) && formatDayKey(new Date(m.startsAt)) === dayKey,
              );
              if (!dayMeetings.length) return sendBossReply(`No tienes reuniones registradas para ${dayLabel}, Jefe.`);
              const lines = dayMeetings.map((m, i) => {
                const time = new Intl.DateTimeFormat('es-MX', {
                  timeZone: 'America/Mexico_City',
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: true,
                }).format(new Date(m.startsAt));
                return `${i + 1}. ${time} — ${m.title} · ${m.status}`;
              });
              return sendBossReply(`Agenda del ${dayLabel}:\n\n${lines.join('\n')}`);
            } catch (err) {
              console.error('[WhatsAppDispatcher] Error consultando agenda del día:', err);
              return sendBossReply('No pude leer la agenda en este momento. El error quedó en logs.', 'error_list_meetings');
            }
          }
        }

        // ── Reuniones reales en agenda (formato estricto o natural) ────────
        const scheduleMatch = bossCommand.match(
          /^(?:agenda(?:r)?|programa(?:r)?|crea(?:r)?\s+reuni[oó]n)\b(?!\s+de\s+(?:hoy|ma[nñ]ana)\b)[\s:\-]*([\s\S]+)$/i,
        );
        if (scheduleMatch?.[1]) {
          const parsedAgenda = parseAgendaCommand(scheduleMatch[1]);
          if (!parsedAgenda.ok) {
            return sendBossReply(parsedAgenda.error, 'error_schedule_format');
          }
          try {
            const meeting = await FounderActionsService.scheduleMeeting({
              title: parsedAgenda.title,
              scheduledFor: parsedAgenda.when,
              durationMinutes: parsedAgenda.durationMinutes,
              participantEmails: parsedAgenda.participantEmails,
            });
            return sendBossReply(
              `Reunión agendada, Jefe. ID: ${meeting.id}. Inicio: ${meeting.startsAt}${meeting.endsAt ? ` · Fin: ${meeting.endsAt}` : ''}. Sala: ${meeting.joinRoomId}.`,
            );
          } catch (err: any) {
            console.error('[WhatsAppDispatcher] Error scheduling meeting:', err);
            return sendBossReply(
              `No pude agendar la reunión: ${err?.message || 'error desconocido'}. No se creó nada.`,
              'error_schedule_meeting',
            );
          }
        }

        if (/^(?:mis\s+reuniones|reuniones\s+pr[oó]ximas|agenda\s+de\s+hoy|qu[eé]\s+reuniones\s+tengo)\b/i.test(bossCommand)) {
          try {
            const meetingsList = await FounderActionsService.listUpcomingMeetings(10);
            if (!meetingsList.length) return sendBossReply('No tienes reuniones próximas registradas en pandoras.');
            const lines = meetingsList.map(
              (m, i) => `${i + 1}. ${m.title} — ${m.startsAt} · ${m.status} · ${m.jitsiRoomId || 'sin sala'}`,
            );
            return sendBossReply(`Próximas reuniones:\n\n${lines.join('\n')}`);
          } catch (err) {
            console.error('[WhatsAppDispatcher] Error listing meetings:', err);
            return sendBossReply('No pude leer la agenda en este momento. El error quedó en logs.', 'error_list_meetings');
          }
        }

        // ── Pods: pulso, contacto, estado y nota ──────────────────────────
        if (/^(?:pulso\s+de\s+pods|mis\s+pods|lista\s+de\s+pods|pods)\b/i.test(bossCommand)) {
          try {
            const pods = await FounderActionsService.listPods(15);
            if (!pods.length) return sendBossReply('No hay Deal Pods activos en pandoras.');
            const lines = pods.map(
              (p) =>
                `• ${p.code} · ${p.displayName} · ${p.status} · ${p.contacts} contacto(s)${p.lastNote ? ` · nota: ${p.lastNote}` : ''}`,
            );
            return sendBossReply(`Pulso de pods:\n\n${lines.join('\n')}`);
          } catch (err) {
            console.error('[WhatsAppDispatcher] Error listing pods:', err);
            return sendBossReply('No pude leer los pods en este momento. El error quedó en logs.', 'error_list_pods');
          }
        }

        const addPodContactMatch = bossCommand.match(
          /^(?:agrega(?:r)?\s+contacto\s+al?\s+pod|contacto\s+en\s+el\s+pod)\s+([A-Za-z0-9_-]+)\s*(?::|-)\s*([\s\S]+)$/i,
        );
        if (addPodContactMatch?.[1] && addPodContactMatch?.[2]) {
          const contact = parseContactSpec(addPodContactMatch[2]);
          if (!contact || (!contact.phone && !contact.email)) {
            return sendBossReply(
              'Formato: "Hermes, agrega contacto al pod CODE: Nombre | teléfono | email | nota".',
              'error_pod_contact_format',
            );
          }
          try {
            const result = await FounderActionsService.addPodContact({
              podCode: addPodContactMatch[1],
              contact,
            });
            return sendBossReply(
              `Contacto ${result.created ? 'agregado' : 'actualizado'} en el pod ${result.podCode}. ID: ${result.contactId}.`,
            );
          } catch (err: any) {
            console.error('[WhatsAppDispatcher] Error adding pod contact:', err);
            return sendBossReply(
              `No pude agregar el contacto al pod: ${err?.message || 'error desconocido'}.`,
              'error_pod_contact',
            );
          }
        }

        const podStatusMatch = bossCommand.match(
          /^(pausa(?:r)?|activa(?:r)?)\s+(?:el\s+)?pod\s+([A-Za-z0-9_-]+)\b/i,
        );
        if (podStatusMatch?.[1] && podStatusMatch?.[2]) {
          const status = podStatusMatch[1].toLowerCase().startsWith('pausa') ? 'PAUSED' : 'ACTIVE';
          try {
            const result = await FounderActionsService.setPodStatus({
              podCode: podStatusMatch[2],
              status,
            });
            return sendBossReply(`Pod ${result.podCode} actualizado a ${result.status}.`);
          } catch (err: any) {
            console.error('[WhatsAppDispatcher] Error updating pod status:', err);
            return sendBossReply(`No pude actualizar el pod: ${err?.message || 'error desconocido'}.`, 'error_pod_status');
          }
        }

        const podNoteMatch = bossCommand.match(
          /^(?:actualiza(?:r)?|nota\s+(?:del|para\s+el)?)\s+pod\s+([A-Za-z0-9_-]+)\s*(?::|-)\s*([\s\S]+)$/i,
        );
        if (podNoteMatch?.[1] && podNoteMatch?.[2]) {
          try {
            const result = await FounderActionsService.updatePodNote({
              podCode: podNoteMatch[1],
              note: podNoteMatch[2],
            });
            return sendBossReply(`Nota guardada en el pod ${result.podCode}.`);
          } catch (err: any) {
            console.error('[WhatsAppDispatcher] Error updating pod note:', err);
            return sendBossReply(`No pude guardar la nota del pod: ${err?.message || 'error desconocido'}.`, 'error_pod_note');
          }
        }

        // ── Comando de acción no reconocido: no inventar ejecución ─────────
        // Si el mensaje parece una orden de acción pero ningún handler la tomó,
        // se responde el límite real y se registra escalación para revisión.
        const looksLikeActionCommand = /^(?:recu[eé]rdame|recordatorio|agenda(?:r)?\b|programa(?:r)?\b|an[oó]ta|gu[aá]rda|registra|da\s+de\s+alta|promueve|convierte|cancela\b|borra\b|elimina\b|quita\b|manda\b|env[ií]a\b|avisa\b|dile\b|mueve|mu[eé]velo|reprograma|cambia(?:lo)?\b|pospon)/i.test(bossCommand);
        if (looksLikeActionCommand) {
          try {
            await EscalationService.triggerEscalation({
              organizationId: 'pandoras',
              conversationId: buildCanonicalWhatsAppConversationId('pandoras', phone) + '_hermes',
              actorId: resolvedActorId,
              channel: 'WHATSAPP',
              reason: 'KNOWLEDGE_GAP',
              notes: `Comando no reconocido: ${bossCommand.slice(0, 300)}`,
            });
          } catch (escErr) {
            console.error('[WhatsAppDispatcher] No se pudo registrar escalación de comando no reconocido:', escErr);
          }
          return sendBossReply(
            `No entendí esa orden, Jefe; no ejecuté nada. Puedo: crear recordatorios ("recuérdame llamar a X mañana a las 9am", o recurrentes "todos los lunes a las 9am"), agendar y consultar agenda ("agenda con X el lunes a las 10am", "¿qué tengo mañana?"), guardar notas ("anota: ..."), y registrar contactos o pods. Si es una nota, escríbeme: "anota: ${bossCommand.slice(0, 140)}".`,
            'unrecognized_command',
          );
        }
      }

      const clearanceLevel2 = isBoss
        ? 'CONFIDENTIAL'
        : (isCollaborator ? 'TENANT_RESTRICTED' : 'PUBLIC');
      let boundActorSession2;
      try {
        boundActorSession2 = await this.createVerifiedBoundSession(
          resolvedActorId,
          'pandoras',
          messageId,
          clearanceLevel2,
          channelEvidence
        );
      } catch (bindErr) {
        if (bindErr instanceof WhatsAppReplayDetectedError) {
          console.log(`⚡ [WhatsAppDispatcher] Nonce replay for Meta message ${messageId}, ignoring (ACK without reply).`);
          return { status: 'duplicate_ignored', handled: true, target: 'hermes_cognitive_runtime' };
        }
        throw bindErr;
      }

      // Contexto del turno (no knowledge global):
      //  · jefe → directorio de contactos de pods (para responder "¿tienes a Luis?")
      //  · contacto de pod → su propia ficha
      const directorio = isBoss ? await buildPodContactsDirectory('pandoras') : '';
      const ficha = podContact ? buildContactContextBlock(podContact) : '';
      const leadBlock = leadContext ? buildLeadContextBlock(leadContext) : '';
      const dossierPlatform = resolvedInterlocutor?.collaboratorId
        ? await buildCollaboratorDossier({
            collaboratorId: resolvedInterlocutor.collaboratorId,
            email: resolvedInterlocutor.email ?? null,
            canonicalOrgId: 'pandoras',
          })
        : null;

      const messageForRuntime = [
        directorio,
        ficha,
        leadBlock,
        dossierPlatform?.text ? `[CONTEXTO DEL OPERADOR — Nexus]\n${dossierPlatform.text}` : '',
        messageText,
      ].filter(Boolean).join('\n\n');

      const runtimeResponse = await runtime.respond({
        organizationId: 'pandoras',
        conversationId,
        message: {
          id: messageId,
          role: 'USER',
          content: messageForRuntime,
          createdAt: new Date(),
        },
        controlPlaneContext: {
          channel: 'WHATSAPP',
          actorId: resolvedActorId,
          organizationId: 'pandoras',
          role: isBoss ? 'OWNER' : (resolvedRole as any),
          permissions: resolvedPermissions,
          sessionId: `wa_sess_pandoras_${cleanPhone}_hermes`,
          identity: {
            name: resolvedName,
            isBoss,
            isTenantOwner: Boolean(resolvedInterlocutor?.isTenantOwner),
            isPlatformBoss: Boolean(resolvedInterlocutor?.isPlatformBoss ?? isBoss),
            role: resolvedInterlocutor?.role,
            title: resolvedInterlocutor?.title,
            executivePrivilege: Boolean(isBoss || resolvedInterlocutor?.executivePrivilege),
          },
          interlocutor: resolvedInterlocutor,
          canonicalIdentity: resolvedInterlocutor?.canonicalIdentity,
          tenantContext: resolvedInterlocutor?.tenantContext,
          boundActorSession: boundActorSession2,
        }
      });

      const replyText = runtimeResponse.content || (
        isBoss 
          ? "A tus órdenes, Marco. ¿En qué te asisto hoy?"
          : `Hola ${resolvedName}, estoy procesando tu solicitud en Pandora's Growth OS.`
      );

      await sendWhatsAppMessage(phone, formatWhatsAppText(replyText), messageId);

      return {
        status: 'success',
        handled: true,
        target: isBoss ? 'boss_executive_runtime' : 'hermes_cognitive_runtime',
        response: replyText,
      };
    } catch (err) {
      console.error('[WhatsAppDispatcher] Error in Hermes cognitive runtime response:', err);
      const isBoss = !!resolvedInterlocutor?.isBoss;
      try {
        await EscalationService.triggerEscalation({
          organizationId: 'pandoras',
          conversationId: buildCanonicalWhatsAppConversationId('pandoras', phone) + '_hermes',
          actorId: resolvedActorId,
          channel: 'WHATSAPP',
          reason: 'MANUAL',
          notes: `runtime_error: ${(err as Error)?.message?.slice(0, 200) ?? 'unknown'}`,
        });
      } catch (escErr) {
        console.error('[WhatsAppDispatcher] No se pudo registrar escalación de error de runtime:', escErr);
      }
      const fallbackText = isBoss
        ? "Marco, he recibido tu instrucción. Hubo una breve intermitencia en el motor de respuesta, pero el enlace soberano sigue activo."
        : `Hola ${resolvedName}, he recibido tu mensaje en Pandora's Growth OS. Hubo una breve sincronización en el sistema; por favor envíame tu consulta nuevamente.`;
      
      await sendWhatsAppMessage(phone, fallbackText, messageId);
      return {
        status: 'error_runtime_fallback',
        handled: true,
        target: isBoss ? 'boss_executive_runtime' : 'hermes_cognitive_runtime',
        response: fallbackText,
      };
    }
  }

  /**
   * Helper to send WhatsApp reply strictly using tenant's token (no institutional cross-tenant leak).
   */
  private static async sendReply(opts: { 
    to: string; 
    text: string; 
    replyToId?: string; 
    secrets?: any; 
    defaultPhoneId?: string;
    tenantSlug?: string;
  }) {
    const { to, text, replyToId, secrets, defaultPhoneId, tenantSlug } = opts;
    const token = secrets?.whatsappToken;
    const phoneId = secrets?.whatsappPhoneId || defaultPhoneId;

    const formattedText = formatWhatsAppText(text);

    // Strict Tenant Isolation Guard:
    // If this is a tenant and they do NOT have WhatsApp API credentials configured,
    // we MUST NOT spoof/reply from Pandora's institutional phone number!
    if (!token || !phoneId) {
      if (tenantSlug && tenantSlug !== 'pandoras') {
        console.error(`❌ [WhatsAppDispatcher] Tenant "${tenantSlug}" does not have WhatsApp API token configured. Aborting reply to prevent cross-tenant number spoofing.`);
        return;
      }
      // Only for Pandora's master core
      return sendWhatsAppMessage(to, formattedText, replyToId);
    }

    try {
      console.log(`🚀 [WhatsAppDispatcher] Dispatching reply to ${maskPhoneNumber(to)} via PhoneID ${phoneId}...`);
      const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to,
          type: 'text',
          text: { body: formattedText },
          ...(replyToId ? { context: { message_id: replyToId } } : {}),
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        console.error(`❌ [WhatsAppDispatcher] Direct Meta dispatch failed (${res.status}):`, errorText);
      } else {
        const resultData = await res.json();
        console.log(`✅ [WhatsAppDispatcher] Direct Meta dispatch SUCCESS for ${maskPhoneNumber(to)}:`, resultData);
      }
    } catch (err) {
      console.error('❌ [WhatsAppDispatcher] sendReply error:', err);
    }
  }
}

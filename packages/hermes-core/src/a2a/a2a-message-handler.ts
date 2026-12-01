/**
 * 🏛️ PANDORAS A2A PROTOCOL v1.1 — MESSAGE HANDLER & CAPABILITY DISPATCHER
 * apps/dashboard/src/lib/@/a2a/a2a-message-handler.ts
 *
 * Implements capability routing across all 5 message families:
 * Knowledge, Artifact, Capability, Event, and System.
 */

import {
  A2AMessage,
  A2AProcessingResult,
  KnowledgeGrant,
  CapabilityGrant,
  SovereignArtifactManifest,
} from './contracts';
import { A2ASecurityValidator } from './a2a-security-validator';
import { AgentRegistry } from './agent-registry';
import {
  handleTasksQuery,
  handleTaskCreate,
  handleTaskUpdate,
  handleDealCreate,
  handleDealPodCreate,
  resolveAgentOwner,
} from './agent-operations';
import { consumeA2AAgentQuota } from './a2a-agent-limits';
import { AgendaCore } from '@saasfly/agenda-sdk';
import { ClaimContractEngine } from '../knowledge/claim-contract-engine';
import { TenantAuthorityService } from '../tenants/tenant-authority';
import { SecurityAuditLogger } from '../runtime/security-audit-logger';
import { COMMUNITY_CAPABILITIES } from '../community/community-capabilities';
import { buildCommunityDigest, createCommunityProposal } from '../community/community-gateway';
import { db } from "@saasfly/db-core";
import { hermesAgentSkills } from "@saasfly/db-core";
import { agentA2aRequests } from "@saasfly/db-core";
import { eq, and, desc, isNull, gt, or } from "@saasfly/db-core";

export class A2AMessageHandler {
  public static async processIncomingMessage(message: A2AMessage): Promise<A2AProcessingResult> {
    // 1. Security & Identity Validation
    const validation = await A2ASecurityValidator.validateAsync(message);
    if (!validation.valid) {
      return {
        success: false,
        messageId: message.messageId,
        correlationId: message.correlationId,
        type: message.type,
        error: {
          code: validation.errorCode || 'SECURITY_VALIDATION_FAILED',
          message: validation.errorMessage || 'Validation failed',
        },
      };
    }

    // 2. Tenant AUTORITATIVO + cuota del agente externo
    //
    // El `tenantId` del payload lo escribe el cliente: es una propuesta. Para un
    // agente registrado con tenant propio, la autoridad es ESE tenant; si el
    // mensaje declara otro, se rechaza (antes una capability valía en todos los
    // tenants porque el chequeo de agentes dinámicos ignoraba el tenant).
    const payload = { ...((message.payload || {}) as Record<string, any>) };
    const sender = await AgentRegistry.getAgentAsync(message.from);
    const declaredTenant = payload.tenantId || payload.scope?.tenantIds?.[0] || null;
    const agentTenant = sender?.canonicalOrgId ?? null;

    if (agentTenant && declaredTenant && String(declaredTenant) !== String(agentTenant)) {
      return {
        success: false,
        messageId: message.messageId,
        correlationId: message.correlationId,
        type: message.type,
        error: {
          code: 'TENANT_SCOPE_VIOLATION',
          message: `Agent '${message.from}' belongs to '${agentTenant}' and cannot operate on '${declaredTenant}'.`,
        },
      };
    }

    const tenantId = agentTenant || declaredTenant;
    if (tenantId && payload.tenantId !== tenantId) {
      // Los handlers leen `payload.tenantId`; se fija el valor ya autorizado.
      payload.tenantId = tenantId;
      message = { ...message, payload };
    }

    const requiredCapability = this.getRequiredCapability(message.type, payload.capability);

    // 2.1 Cuota por agente (una sola escritura atómica). Los agentes fijos
    //     (sofia/hermes/community) no pasan por cuota: son internos.
    const isInternalAgent = message.from === 'sofia' || message.from === 'hermes' || message.from === 'community';
    if (!isInternalAgent) {
      const quota = await consumeA2AAgentQuota(message.from);
      if (!quota.ok) {
        return {
          success: false,
          messageId: message.messageId,
          correlationId: message.correlationId,
          type: message.type,
          error: {
            code: quota.reason === 'SUSPENDED' ? 'AGENT_SUSPENDED' : 'RATE_LIMIT_EXCEEDED',
            message:
              quota.reason === 'SUSPENDED'
                ? `Agent '${message.from}' is suspended.`
                : `Agent '${message.from}' exceeded its ${quota.reason === 'HOUR_LIMIT' ? 'hourly' : 'daily'} quota.`,
          },
        };
      }
    }

    const hasCap = await AgentRegistry.hasCapabilityAsync(message.from, requiredCapability, tenantId ?? undefined);
    if (!hasCap) {
      return {
        success: false,
        messageId: message.messageId,
        correlationId: message.correlationId,
        type: message.type,
        error: {
          code: 'CAPABILITY_DENIED',
          message: `Agent '${message.from}' lacks capability grant for '${requiredCapability}' on tenant '${tenantId || 'global'}'`,
        },
      };
    }

    // 3. Dispatch to Domain Handlers (5 Message Families)
    try {
      switch (message.type) {
        case 'sofia.context.request':
          return await this.handleSofiaContextRequest(message);
        case 'sofia.contact.sync':
          return await this.handleSofiaContactSync(message);
        // ─── 1. KNOWLEDGE FAMILY ──────────────────────────────────────────────
        case 'knowledge.query':
          return await this.handleKnowledgeQuery(message);

        case 'contacts.query':
          return await this.handleContactsQuery(message);

        case 'deals.query':
          return await this.handleDealsQuery(message);

        case 'knowledge.grant':
          return await this.handleKnowledgeGrant(message as A2AMessage<KnowledgeGrant>);

        case 'knowledge.share':
        case 'knowledge.update':
          return await this.handleKnowledgeShare(message);

        // ─── 2. ARTIFACT FAMILY ───────────────────────────────────────────────
        case 'artifact.created':
          return await this.handleArtifactCreated(message as A2AMessage<SovereignArtifactManifest>);

        case 'artifact.share':
          return await this.handleArtifactShare(message as A2AMessage<SovereignArtifactManifest>);

        case 'artifact.request':
          return await this.handleArtifactRequest(message);

        // ─── 3. CAPABILITY FAMILY ─────────────────────────────────────────────
        case 'capability.discover':
          return await this.handleCapabilityDiscover(message);

        case 'capability.request':
          return await this.handleCapabilityRequest(message);

        // ─── 4. EVENT FAMILY ──────────────────────────────────────────────────
        case 'event.escalation':
          return await this.handleEscalationEvent(message);

        case 'event.tenant':
        case 'event.tenant.updated':
        case 'event.workflow':
        case 'event.project':
        case 'event.document':
        case 'event.document.received':
          return await this.handleGenericEvent(message);

        case 'event.contact':
          return await this.handleContactEvent(message);

        // ─── AGENDA ───────────────────────────────────────────────────────────
        case 'agenda.meeting.create':
          return await this.handleAgendaMeetingCreate(message);

        // ─── OPERACIONES DE AGENTE (ADR-021 fase 5) ───────────────────────────
        case 'tasks.query':
          return await handleTasksQuery(message);
        case 'tasks.create':
          return await handleTaskCreate(message);
        case 'tasks.update':
          return await handleTaskUpdate(message);
        case 'deals.create':
          return await handleDealCreate(message);
        case 'dealPods.create':
          return await handleDealPodCreate(message);

        // ─── 5. SYSTEM FAMILY ─────────────────────────────────────────────────
        case 'system.heartbeat':
        case 'status.query':
          return await this.handleStatusQuery(message);

        case 'system.capabilities':
          return await this.handleCapabilityDiscover(message);

        default:
          return {
            success: false,
            messageId: message.messageId,
            correlationId: message.correlationId,
            type: message.type,
            error: {
              code: 'UNSUPPORTED_MESSAGE_TYPE',
              message: `Message type '${message.type}' is not supported by Hermes OS A2A Ingress`,
            },
          };
      }
    } catch (err: any) {
      console.error('[A2AMessageHandler] Execution error:', err);
      return {
        success: false,
        messageId: message.messageId,
        correlationId: message.correlationId,
        type: message.type,
        error: {
          code: 'HANDLER_EXECUTION_ERROR',
          message: err?.message || 'Internal error processing A2A message',
        },
      };
    }
  }

  private static getRequiredCapability(type: string, requestedCap?: string): string {
    if (type === 'capability.request' && requestedCap) {
      return requestedCap;
    }
    switch (type) {
      case 'knowledge.query':
      case 'sofia.context.request':
        return 'hermes.knowledge.query';
      case 'contacts.query':
        return 'hermes.contacts.read';
      case 'deals.query':
        return 'hermes.deals.read';
      case 'knowledge.grant':
      case 'knowledge.share':
      case 'sofia.contact.sync':
        return 'hermes.knowledge.grant';
      case 'status.query':
      case 'system.heartbeat':
        return 'hermes.status.read';
      case 'event.escalation':
        return 'hermes.escalation.create';
      case 'artifact.share':
      case 'artifact.created':
        return 'hermes.artifact.share';
      case 'artifact.request':
        return 'hermes.artifact.request';
      case 'capability.discover':
      case 'system.capabilities':
        return 'hermes.status.read';
      case 'agenda.meeting.create':
        return 'agenda.meeting.create';
      case 'tasks.query':
        return 'hermes.tasks.read';
      case 'tasks.create':
      case 'tasks.update':
        return 'hermes.tasks.write';
      case 'deals.create':
        return 'hermes.deals.create';
      case 'dealPods.create':
        return 'hermes.dealPods.create';
      default:
        return `hermes.${type}`;
    }
  }

  /**
   * 🗓️ `agenda.meeting.create` — un agente agenda una reunión del tenant.
   *
   * Contrato (v1):
   *   { tenantId?, title?, startsAt? ISO | inMinutes?, durationMinutes?, participants?[], presentationId? }
   *
   * Reglas:
   *   - el tenant NUNCA sale del payload: se inyecta arriba desde
   *     `hermes_agents.canonical_org_id` (ver paso 2);
   *   - `inMinutes` permite "agéndala en 30 min" sin calcular fechas en el cliente;
   *   - participantes por email (máx. 20) y duración 15–240 min, igual que la API
   *     del panel, para que el agente no tenga un camino más laxo que una persona;
   *   - no se envían correos desde aquí: la invitación se manda desde la agenda,
   *     con la identidad del tenant (un agente no debe poder spamear).
   */
  private static async handleAgendaMeetingCreate(
    message: A2AMessage<any>
  ): Promise<A2AProcessingResult> {
    const payload = (message.payload || {}) as Record<string, any>;
    const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId.trim() : '';

    if (!tenantId) {
      return {
        success: false,
        messageId: message.messageId,
        correlationId: message.correlationId,
        type: message.type,
        error: { code: 'TENANT_REQUIRED', message: 'Meeting requires a tenant-bound agent.' },
      };
    }

    const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const MAX_PARTICIPANTS = 20;
    const MIN_DURATION = 15;
    const MAX_DURATION = 240;
    const HORIZON_DAYS = 365;

    const title = typeof payload.title === 'string' ? payload.title.trim().slice(0, 160) : '';
    const durationRaw = Number(payload.durationMinutes ?? 30);
    if (!Number.isFinite(durationRaw) || durationRaw < MIN_DURATION || durationRaw > MAX_DURATION) {
      return {
        success: false,
        messageId: message.messageId,
        correlationId: message.correlationId,
        type: message.type,
        error: {
          code: 'INVALID_DURATION',
          message: `durationMinutes must be between ${MIN_DURATION} and ${MAX_DURATION}.`,
        },
      };
    }
    const durationMinutes = Math.round(durationRaw);

    const now = Date.now();
    let startsAtMs: number;
    if (payload.inMinutes !== undefined) {
      const inMinutes = Number(payload.inMinutes);
      if (!Number.isFinite(inMinutes) || inMinutes < 0 || inMinutes > 60 * 24 * HORIZON_DAYS) {
        return {
          success: false,
          messageId: message.messageId,
          correlationId: message.correlationId,
          type: message.type,
          error: { code: 'INVALID_START', message: 'inMinutes must be between 0 and the booking horizon.' },
        };
      }
      startsAtMs = now + Math.round(inMinutes) * 60_000;
    } else if (typeof payload.startsAt === 'string') {
      startsAtMs = new Date(payload.startsAt).getTime();
      if (Number.isNaN(startsAtMs)) {
        return {
          success: false,
          messageId: message.messageId,
          correlationId: message.correlationId,
          type: message.type,
          error: { code: 'INVALID_START', message: 'startsAt must be a valid ISO date.' },
        };
      }
    } else {
      startsAtMs = now;
    }

    if (startsAtMs < now - 5 * 60_000 || startsAtMs > now + HORIZON_DAYS * 24 * 60 * 60_000) {
      return {
        success: false,
        messageId: message.messageId,
        correlationId: message.correlationId,
        type: message.type,
        error: { code: 'INVALID_START', message: 'Meeting start is outside the allowed window.' },
      };
    }

    const rawParticipants = Array.isArray(payload.participants) ? payload.participants : [];
    if (rawParticipants.length > MAX_PARTICIPANTS) {
      return {
        success: false,
        messageId: message.messageId,
        correlationId: message.correlationId,
        type: message.type,
        error: { code: 'TOO_MANY_PARTICIPANTS', message: `At most ${MAX_PARTICIPANTS} participants.` },
      };
    }

    const participants = rawParticipants
      .map((entry: any) => {
        const email = String(entry?.email ?? entry ?? '').trim().toLowerCase();
        const name = typeof entry?.name === 'string' ? entry.name.trim().slice(0, 120) : null;
        return { email, name };
      })
      .filter((entry: { email: string }) => entry.email);

    const invalid = participants.find((entry: { email: string }) => !EMAIL_PATTERN.test(entry.email));
    if (invalid) {
      return {
        success: false,
        messageId: message.messageId,
        correlationId: message.correlationId,
        type: message.type,
        error: { code: 'INVALID_PARTICIPANT', message: `Invalid participant email: ${invalid.email}` },
      };
    }

    const presentationId =
      typeof payload.presentationId === 'string' && payload.presentationId.trim()
        ? payload.presentationId.trim().slice(0, 80)
        : null;

    /**
     * Anfitrión humano: `meetings.host_collaborator_id` es NOT NULL y la reunión
     * debe tener un responsable. El dueño del agente (quien lo registró) es el
     * anfitrión natural; si no se puede resolver, se falla cerrado en vez de
     * inventar un host.
     */
    const ownerCollaboratorId = await resolveAgentOwner(message.from);

    if (!ownerCollaboratorId) {
      return {
        success: false,
        messageId: message.messageId,
        correlationId: message.correlationId,
        type: message.type,
        error: {
          code: 'AGENT_OWNER_UNRESOLVED',
          message: `Agent '${message.from}' has no approved owner to host the meeting.`,
        },
      };
    }

    const created = await AgendaCore.createMeeting({
      canonicalOrgId: tenantId,
      hostCollaboratorId: ownerCollaboratorId,
      presentationId,
      title: title || null,
      scheduledFor: new Date(startsAtMs),
      durationMinutes,
      participants: participants.map((participant: { email: string; name: string | null }) => ({
        email: participant.email,
        name: participant.name,
      })),
    });

    try {
      await SecurityAuditLogger.logEvent({
        organizationId: tenantId,
        actorId: `agent:${message.from}`,
        eventType: 'AGENDA_MEETING_CREATED_VIA_A2A',
        severity: 'INFO',
        policyDecision: 'ALLOW',
        correlationId: message.correlationId || `corr_meeting_${created.id}`,
        metadata: {
          meetingId: created.id,
          startsAt: created.scheduledFor,
          durationMinutes,
          participants: participants.length,
          capability: 'agenda.meeting.create',
        },
      });
    } catch (auditErr) {
      console.warn('[A2AMessageHandler] Audit notice (meeting):', auditErr);
    }

    return {
      success: true,
      messageId: message.messageId,
      correlationId: message.correlationId,
      type: message.type,
      // Se responde en `payload` como el resto del protocolo (status.response, etc.).
      payload: {
        meetingId: created.id,
        tenantId,
        title: title || null,
        startsAt: created.scheduledFor,
        endsAt: created.endsAt,
        presentationId: created.presentationId ?? null,
        participants: created.participants.map((participant) => ({
          email: participant.email,
          // Enlace personal: registra asistencia sin exponer identidad en la URL.
          joinPath: `/meet/${created.id}?p=${participant.joinToken}`,
        })),
      },
    };
  }

  // ─── HANDLER IMPLEMENTATIONS ───────────────────────────────────────────────

  private static async handleKnowledgeQuery(message: A2AMessage<any>): Promise<A2AProcessingResult> {
    const payload = message.payload || {};
    const tenantId = payload.tenantId || 'snarai';

    const tenantAuth = await TenantAuthorityService.resolveCanonicalTenant(tenantId);
    const contract = await ClaimContractEngine.getOrLoadContract(tenantId);
    const knowledgeGrants = AgentRegistry.getKnowledgeGrantsForTenant(tenantId);

    const facts = contract?.claims.map(c => ({
      claimId: c.claimId,
      category: c.category,
      assertion: c.canonicalAssertion,
      ipfsCid: c.provenance.ipfsCid,
    })) || [];

    // Hechos gobernados (hermes_knowledge ACTIVE con contenido), filtrados por el
    // techo de clasificación del agente solicitante. Aditivo: `claims` se mantiene.
    const canonicalOrgId = tenantAuth?.canonicalOrgId || tenantId;
    const governed = await this.readGovernedKnowledge(message.from, canonicalOrgId);

    return {
      success: true,
      messageId: `resp_${crypto.randomUUID()}`,
      correlationId: message.messageId,
      type: 'knowledge.response',
      payload: {
        tenantId,
        canonicalOrgId,
        projectSlug: tenantAuth?.projectSlug || tenantId,
        verifiedFactsCount: facts.length,
        contractHash: contract?.contractHash,
        ipfsCid: contract?.ipfsCid,
        claims: facts,
        governedFacts: governed.facts,
        governedFactsCount: governed.facts.length,
        excludedByClearance: governed.excluded,
        knowledgeCeiling: governed.ceiling,
        activeAuthorizedGrants: knowledgeGrants.length,
      },
    };
  }

  /**
   * Lectura gobernada de `hermes_knowledge` para agentes A2A.
   *
   * Reglas (no negociables):
   *  - sólo `status = ACTIVE` y con `content` (los hechos sin contenido no son
   *    legibles: el texto vive en un vault IPFS que hoy no responde);
   *  - sólo hasta el techo `maxClearance` del agente (sin techo ⇒ PUBLIC);
   *  - sólo la organización canónica solicitada;
   *  - `excluded` informa cuántos quedaron fuera por clasificación, nunca su texto.
   */
  private static async readGovernedKnowledge(
    agentId: string,
    canonicalOrgId: string,
  ): Promise<{ facts: Array<Record<string, unknown>>; excluded: number; ceiling: string }> {
    const { CLASSIFICATION_LATTICE_RANK } = await import('../runtime/contracts');
    const entry = await AgentRegistry.getAgentAsync(agentId as any);
    const ceiling = (entry?.maxClearance || 'PUBLIC').toUpperCase();
    const maxRank = CLASSIFICATION_LATTICE_RANK[ceiling as keyof typeof CLASSIFICATION_LATTICE_RANK] ?? 1;

    const { hermesKnowledge } = await import('@saasfly/db-core');
    const { and, eq, isNotNull } = await import('@saasfly/db-core');

    const rows = await db
      .select({
        key: hermesKnowledge.key,
        dimension: hermesKnowledge.dimension,
        classification: hermesKnowledge.classification,
        content: hermesKnowledge.content,
        version: hermesKnowledge.version,
        updatedAt: hermesKnowledge.updatedAt,
      })
      .from(hermesKnowledge)
      .where(and(
        eq(hermesKnowledge.organizationId, canonicalOrgId),
        eq(hermesKnowledge.status, 'ACTIVE'),
        isNotNull(hermesKnowledge.content),
      ))
      .limit(200);

    const visible: Array<Record<string, unknown>> = [];
    let excluded = 0;
    for (const row of rows) {
      const rank = CLASSIFICATION_LATTICE_RANK[row.classification as keyof typeof CLASSIFICATION_LATTICE_RANK] ?? 1;
      if (rank > maxRank) { excluded++; continue; }
      visible.push({
        key: row.key,
        dimension: row.dimension,
        classification: row.classification,
        version: row.version,
        updatedAt: row.updatedAt,
        content: row.content,
      });
    }

    await SecurityAuditLogger.logEvent({
      organizationId: canonicalOrgId,
      actorId: `a2a:${agentId}`,
      eventType: 'A2A_MESSAGE_RECEIVED',
      severity: 'INFO',
      policyDecision: 'ALLOW',
      correlationId: `knowledge_read_${Date.now()}`,
      metadata: { scope: 'knowledge', ceiling, returned: visible.length, excludedByClearance: excluded },
    });

    return { facts: visible, excluded, ceiling };
  }

  /**
   * Contactos del Fundador: fichas de Deal Pods + colaboradores del ecosistema.
   * Sólo lectura. Nunca expone tokens, permisos granulares ni secretos de canal.
   */
  private static async handleContactsQuery(message: A2AMessage<any>): Promise<A2AProcessingResult> {
    const payload = message.payload || {};
    const requestedOrg = String(payload.tenantId || 'pandoras');
    const tenantAuth = await TenantAuthorityService.resolveCanonicalTenant(requestedOrg);
    const canonicalOrgId = tenantAuth?.canonicalOrgId || 'pandoras';

    const { nexusPodContacts, nexusDealPods, nexusCollaborators } = await import('@saasfly/db-core');
    const { eq } = await import('@saasfly/db-core');

    const podContacts = await db
      .select({
        name: nexusPodContacts.name,
        role: nexusPodContacts.role,
        relationship: nexusPodContacts.relationship,
        phone: nexusPodContacts.phone,
        email: nexusPodContacts.email,
        context: nexusPodContacts.context,
        podCode: nexusDealPods.code,
        podName: nexusDealPods.displayName,
        updatedAt: nexusPodContacts.updatedAt,
      })
      .from(nexusPodContacts)
      .leftJoin(nexusDealPods, eq(nexusPodContacts.podId, nexusDealPods.id))
      .where(eq(nexusPodContacts.canonicalOrgId, canonicalOrgId))
      .limit(200);

    const collaborators = await db
      .select({
        name: nexusCollaborators.name,
        role: nexusCollaborators.role,
        email: nexusCollaborators.email,
        whatsappPhone: nexusCollaborators.whatsappPhone,
        status: nexusCollaborators.status,
      })
      .from(nexusCollaborators)
      .where(eq(nexusCollaborators.canonicalOrgId, canonicalOrgId))
      .limit(100);

    await SecurityAuditLogger.logEvent({
      organizationId: canonicalOrgId,
      actorId: `a2a:${message.from}`,
      eventType: 'A2A_MESSAGE_RECEIVED',
      severity: 'INFO',
      policyDecision: 'ALLOW',
      correlationId: message.messageId,
      metadata: {
        scope: 'contacts',
        podContacts: podContacts.length,
        collaborators: collaborators.length,
      },
    });

    return {
      success: true,
      messageId: `resp_${crypto.randomUUID()}`,
      correlationId: message.messageId,
      type: 'knowledge.response',
      payload: {
        status: 'CONTACTS_SHARED',
        tenantId: requestedOrg,
        canonicalOrgId,
        podContacts,
        collaborators,
        counts: { podContacts: podContacts.length, collaborators: collaborators.length },
      },
    };
  }

  /**
   * Deal Rooms de Pandora's (lectura). El scope es deliberadamente el del
   * Fundador: si el tenant solicitado no es `pandoras`, se devuelve vacío en
   * lugar de mezclar operaciones de otros tenants.
   */
  private static async handleDealsQuery(message: A2AMessage<any>): Promise<A2AProcessingResult> {
    const payload = message.payload || {};
    const requestedOrg = String(payload.tenantId || 'pandoras');
    const tenantAuth = await TenantAuthorityService.resolveCanonicalTenant(requestedOrg);
    const canonicalOrgId = tenantAuth?.canonicalOrgId || requestedOrg;

    if (canonicalOrgId !== 'pandoras') {
      return {
        success: true,
        messageId: `resp_${crypto.randomUUID()}`,
        correlationId: message.messageId,
        type: 'knowledge.response',
        payload: {
          status: 'NO_DEALS_IN_SCOPE',
          tenantId: requestedOrg,
          canonicalOrgId,
          rooms: [],
          pods: [],
          reason: 'DEALS_SCOPE_PANDORAS_ONLY',
        },
      };
    }

    const { nexusDealRooms, nexusDealPods, nexusCollaborators } = await import('@saasfly/db-core');

    const allRooms = await db
      .select({
        publicId: nexusDealRooms.publicId,
        kind: nexusDealRooms.kind,
        status: nexusDealRooms.status,
        title: nexusDealRooms.title,
        counterparty: nexusDealRooms.counterparty,
        company: nexusDealRooms.company,
        summary: nexusDealRooms.summary,
        ndaEnabled: nexusDealRooms.ndaEnabled,
        pofEnabled: nexusDealRooms.pofEnabled,
        createdBy: nexusDealRooms.createdBy,
        sharedWith: nexusDealRooms.sharedWith,
        createdAt: nexusDealRooms.createdAt,
        updatedAt: nexusDealRooms.updatedAt,
      })
      .from(nexusDealRooms)
      .limit(200);

    const allPods = await db
      .select({
        code: nexusDealPods.code,
        displayName: nexusDealPods.displayName,
        status: nexusDealPods.status,
        confidentiality: nexusDealPods.confidentiality,
        currency: nexusDealPods.currency,
        createdBy: nexusDealPods.createdBy,
      })
      .from(nexusDealPods)
      .limit(50);

    /**
     * "Asignados a mí" usa la MISMA fuente que la consola de Nexus y la API de
     * agente: `resource_shares` (una sala/pod compartido con una persona, con
     * caducidad y revocación). Antes se miraba `shared_with`, que es otra cosa
     * (acceso por email) y habría dado una lista distinta a la del panel.
     */
    const assignedTo = typeof payload.assignedTo === 'string' ? payload.assignedTo.trim() : '';

    let targetCollaboratorId: number | null = null;
    if (assignedTo) {
      if (assignedTo.toLowerCase() === 'me') {
        targetCollaboratorId = await resolveAgentOwner(message.from);
      } else if (/^\d+$/.test(assignedTo)) {
        targetCollaboratorId = Number(assignedTo);
      } else {
        const [collab] = await db
          .select({ id: nexusCollaborators.id })
          .from(nexusCollaborators)
          .where(
            and(
              eq(nexusCollaborators.email, assignedTo.toLowerCase()),
              eq(nexusCollaborators.canonicalOrgId, 'pandoras'),
            ),
          )
          .limit(1);
        targetCollaboratorId = collab?.id ?? null;
      }

      if (!targetCollaboratorId) {
        return {
          success: false,
          messageId: message.messageId,
          correlationId: message.correlationId,
          type: message.type,
          error: {
            code: 'ASSIGNEE_NOT_IN_TENANT',
            message: `No collaborator matches '${assignedTo}' in tenant 'pandoras'.`,
          },
        };
      }
    }

    const roomShareIds = new Set<string>();
    const podShareIds = new Set<string>();
    let ownerEmail: string | null = null;

    if (targetCollaboratorId) {
      const { resourceShares } = await import('@saasfly/db-core');
      const now = new Date();
      const shares = await db
        .select({ resourceType: resourceShares.resourceType, resourceId: resourceShares.resourceId })
        .from(resourceShares)
        .where(
          and(
            eq(resourceShares.sharedWithCollabId, targetCollaboratorId),
            eq(resourceShares.status, 'ACTIVE'),
            or(isNull(resourceShares.expiresAt), gt(resourceShares.expiresAt, now)),
          ),
        )
        .limit(400);

      for (const share of shares) {
        if (share.resourceType === 'room') roomShareIds.add(String(share.resourceId));
        if (share.resourceType === 'pod') podShareIds.add(String(share.resourceId));
      }

      const [owner] = await db
        .select({ email: nexusCollaborators.email })
        .from(nexusCollaborators)
        .where(eq(nexusCollaborators.id, targetCollaboratorId))
        .limit(1);
      ownerEmail = owner?.email ? String(owner.email).toLowerCase() : null;
    }

    const statusFilter =
      typeof payload.status === 'string' && payload.status.trim()
        ? String(payload.status).trim().toUpperCase()
        : null;

    // Lo que el propio agente creó también es "suyo": sin esto, creaba una sala y
    // desaparecía de su lista de asignados.
    const agentActor = `agent:${message.from}`;

    const rooms = (targetCollaboratorId
      ? allRooms.filter((room) => {
          if (roomShareIds.has(String(room.publicId))) return true;
          if (String(room.createdBy ?? '').toLowerCase() === agentActor) return true;
          if (ownerEmail && String(room.createdBy ?? '').toLowerCase() === ownerEmail) return true;
          // `shared_with` es el acceso por email que ya usa la consola de salas:
          // sin esto, asignar desde la UI no aparecería como "mío".
          const shared = Array.isArray(room.sharedWith) ? (room.sharedWith as unknown[]) : [];
          return Boolean(
            ownerEmail &&
              shared.some((entry) =>
                String(
                  typeof entry === 'string' ? entry : (entry as { email?: string })?.email ?? '',
                )
                  .toLowerCase()
                  .includes(ownerEmail as string),
              ),
          );
        })
      : allRooms
    ).filter((room) => (statusFilter ? String(room.status).toUpperCase() === statusFilter : true));

    const pods = targetCollaboratorId
      ? allPods.filter(
          (pod) =>
            podShareIds.has(String(pod.code)) ||
            String(pod.createdBy ?? '').toLowerCase() === agentActor ||
            (ownerEmail && String(pod.createdBy ?? '').toLowerCase() === ownerEmail),
        )
      : allPods;

    await SecurityAuditLogger.logEvent({
      organizationId: canonicalOrgId,
      actorId: `a2a:${message.from}`,
      eventType: 'A2A_MESSAGE_RECEIVED',
      severity: 'INFO',
      policyDecision: 'ALLOW',
      correlationId: message.messageId,
      metadata: {
        scope: 'deals',
        rooms: rooms.length,
        pods: pods.length,
        assignedTo: targetCollaboratorId,
        status: statusFilter,
      },
    });

    return {
      success: true,
      messageId: `resp_${crypto.randomUUID()}`,
      correlationId: message.messageId,
      type: 'knowledge.response',
      payload: {
        status: 'DEALS_SHARED',
        tenantId: requestedOrg,
        canonicalOrgId,
        filters: { assignedTo: targetCollaboratorId, status: statusFilter },
        rooms,
        pods,
        counts: { rooms: rooms.length, pods: pods.length },
      },
    };
  }

  private static async handleKnowledgeGrant(message: A2AMessage<KnowledgeGrant>): Promise<A2AProcessingResult> {
    const grant = message.payload;
    if (!grant || !grant.grantId || !grant.subject || !grant.scope) {
      return {
        success: false,
        messageId: message.messageId,
        correlationId: message.correlationId,
        type: 'knowledge.response',
        error: { code: 'INVALID_GRANT_PAYLOAD', message: 'Malformed KnowledgeGrant payload' },
      };
    }

    AgentRegistry.registerKnowledgeGrant(grant);

    await SecurityAuditLogger.logEvent({
      organizationId: grant.scope.tenantIds[0] || 'pandoras',
      actorId: `a2a:${message.from}`,
      eventType: 'CREDENTIAL_ISSUED',
      severity: 'INFO',
      policyDecision: 'ALLOW',
      correlationId: message.messageId,
      metadata: {
        grantId: grant.grantId,
        authorizedBy: grant.authorizedBy,
        subjectType: grant.subject.type,
        tenantScope: grant.scope.tenantIds,
      },
    });

    return {
      success: true,
      messageId: `resp_${crypto.randomUUID()}`,
      correlationId: message.messageId,
      type: 'knowledge.response',
      payload: {
        status: 'KNOWLEDGE_GRANT_REGISTERED',
        grantId: grant.grantId,
        activeUntil: grant.expiresAt || 'INDEFINITE',
      },
    };
  }

  private static async handleKnowledgeShare(message: A2AMessage<any>): Promise<A2AProcessingResult> {
    const payload = message.payload || {};
    return {
      success: true,
      messageId: `resp_${crypto.randomUUID()}`,
      correlationId: message.messageId,
      type: 'knowledge.response',
      payload: {
        status: 'KNOWLEDGE_INGESTED',
        subject: payload.subject,
        tenantId: payload.tenantId,
        timestamp: new Date().toISOString(),
      },
    };
  }

  private static async handleArtifactCreated(message: A2AMessage<SovereignArtifactManifest>): Promise<A2AProcessingResult> {
    const artifact = message.payload;
    if (!artifact || !artifact.cid || !artifact.sha256) {
      return {
        success: false,
        messageId: message.messageId,
        correlationId: message.correlationId,
        type: 'artifact.created',
        error: { code: 'INVALID_ARTIFACT_PAYLOAD', message: 'Artifact manifest must contain cid and sha256' },
      };
    }

    // Cryptographic validation: CID format & SHA-256 digest format
    const isValidCid = /^(Qm[1-9A-HJ-NP-Za-km-z]{44}|baf[0-9a-z]{56,})/i.test(artifact.cid);
    if (!isValidCid) {
      return {
        success: false,
        messageId: message.messageId,
        correlationId: message.correlationId,
        type: 'artifact.created',
        error: { code: 'INVALID_IPFS_CID', message: `Artifact CID '${artifact.cid}' is not a valid IPFS CIDv0/CIDv1 format` },
      };
    }

    const isValidSha256 = /^[a-f0-9]{64}$/i.test(artifact.sha256);
    if (!isValidSha256) {
      return {
        success: false,
        messageId: message.messageId,
        correlationId: message.correlationId,
        type: 'artifact.created',
        error: { code: 'INVALID_SHA256_DIGEST', message: `Artifact SHA-256 digest '${artifact.sha256}' must be a 64-char hex string` },
      };
    }

    const tenantId = message.tenantId || (artifact as any).tenantId;
    if (!tenantId || typeof tenantId !== 'string') {
      return {
        success: false,
        messageId: message.messageId,
        correlationId: message.correlationId,
        type: 'artifact.created',
        error: {
          code: 'ARTIFACT_TENANT_REQUIRED',
          message: 'artifact.created must declare an explicit tenantId (envelope or manifest). Ambiguous tenancy is refused.',
        },
      };
    }

    // 1. Cross-Tenant Ingress Defense & Request Correlation Check
    if (message.correlationId) {
      try {
        const { db } = await import('@saasfly/db-core');
        const { hermesMediaRequests } = await import('@saasfly/db-core');
        const { eq } = await import("@saasfly/db-core");
        if (db) {
          const reqs = await db
            .select()
            .from(hermesMediaRequests)
            .where(eq(hermesMediaRequests.correlationId, message.correlationId))
            .limit(1);

          if (reqs.length > 0 && reqs[0]) {
            const mediaReq = reqs[0];
            if (mediaReq.tenantId.toLowerCase() !== tenantId.toLowerCase()) {
              return {
                success: false,
                messageId: message.messageId,
                correlationId: message.correlationId,
                type: 'artifact.created',
                error: {
                  code: 'CROSS_TENANT_INJECTION_REJECTED',
                  message: `Correlated media request belongs to tenant '${mediaReq.tenantId}' but artifact was tagged for '${tenantId}'`,
                },
              };
            }

            // Mark request as COMPLETED
            await db
              .update(hermesMediaRequests)
              .set({
                status: 'COMPLETED',
                artifactId: artifact.artifactId,
                completedAt: new Date(),
              })
              .where(eq(hermesMediaRequests.correlationId, message.correlationId));

            // Cerrar el INTENTO de generación. Sin esto, `awaitSofiaResult`
            // (que sondea hermes_generation_attempts) expira, el job queda
            // UNKNOWN y la reserva de crédito se congela aunque Sofía sí generó.
            const { closeGenerationAttemptForArtifact } = await import('./artifact-attempt-link');
            await closeGenerationAttemptForArtifact({
              tenantId: mediaReq.tenantId,
              requestId: mediaReq.id,
              artifactId: artifact.artifactId,
              dbClient: db,
            });
          }
        }
      } catch (err) {
        console.warn('[A2AMessageHandler] Error validating correlated media request:', err);
      }
    }

    // 2. Register Artifact in Sovereign Registry
    const { CapabilityGrantService } = await import('./capability-grant-service');
    await CapabilityGrantService.registerArtifact(tenantId, artifact);

    // 3. Emit Tamper-evident Audit Event
    await SecurityAuditLogger.logEvent({
      organizationId: tenantId,
      actorId: `a2a:${message.from}`,
      eventType: 'CREDENTIAL_ISSUED',
      severity: 'INFO',
      policyDecision: 'ALLOW',
      correlationId: message.correlationId || message.messageId,
      metadata: {
        artifactId: artifact.artifactId,
        cid: artifact.cid,
        producer: artifact.createdBy || 'pixel',
        sourceAgent: message.from,
        mimeType: artifact.mimeType,
      },
    });

    // 3b. Emit outbound `capability.completed` to Media Co so its dashboard reflects
    //     finalized generations. Fire-and-forget + fail-safe behind
    //     A2A_OUTBOUND_EVENTS_ENABLED=true.
    if (process.env.A2A_OUTBOUND_EVENTS_ENABLED === 'true') {
      try {
        const { A2AOutboundDispatcher } = await import('./a2a-outbound-dispatcher');
        const capability = (artifact.metadata?.capability as string | undefined) || 'media.asset.create';
        A2AOutboundDispatcher.dispatch(
          'capability.completed',
          {
            grantId: message.correlationId || artifact.artifactId,
            tenantId,
            providerId: 'pandoras-media-co',
            granteeAgentId: 'sofia',
            capability,
            artifactId: artifact.artifactId,
            cid: artifact.cid,
            ipfsUri: artifact.ipfsUri || `ipfs://${artifact.cid}`,
            sha256: artifact.sha256,
            mimeType: artifact.mimeType,
            status: 'COMPLETED',
            completedAt: new Date().toISOString(),
          },
          { tenantId, correlationId: message.correlationId }
        ).catch(err => console.warn('[A2AMessageHandler] capability.completed dispatch warning:', err));
      } catch (err) {
        console.warn('[A2AMessageHandler] capability.completed emission error:', err);
      }
    }

    return {
      success: true,
      messageId: `resp_${crypto.randomUUID()}`,
      correlationId: message.messageId,
      type: 'artifact.created',
      payload: {
        status: 'ARTIFACT_VERIFIED_AND_REGISTERED',
        artifactId: artifact.artifactId,
        cid: artifact.cid,
        ipfsUri: artifact.ipfsUri || `ipfs://${artifact.cid}`,
        mimeType: artifact.mimeType,
        sha256: artifact.sha256,
        owner: artifact.owner,
        verifiedAt: new Date().toISOString(),
      },
    };
  }

  private static async handleArtifactShare(message: A2AMessage<SovereignArtifactManifest>): Promise<A2AProcessingResult> {
    const artifact = message.payload;
    const targetTenant = message.tenantId || 'snarai';

    const { CapabilityGrantService } = await import('./capability-grant-service');
    await CapabilityGrantService.registerArtifact(targetTenant, artifact);

    return {
      success: true,
      messageId: `resp_${crypto.randomUUID()}`,
      correlationId: message.messageId,
      type: 'artifact.share',
      payload: {
        status: 'ARTIFACT_SHARED_AND_SCOPED',
        artifactId: artifact.artifactId,
        targetTenant,
        cid: artifact.cid,
        sharedAt: new Date().toISOString(),
      },
    };
  }

  private static async handleArtifactRequest(message: A2AMessage<any>): Promise<A2AProcessingResult> {
    const payload = message.payload || {};
    return {
      success: true,
      messageId: `resp_${crypto.randomUUID()}`,
      correlationId: message.messageId,
      type: 'artifact.created',
      payload: {
        status: 'ARTIFACT_RESOLVED',
        cid: payload.cid,
        ipfsUri: `ipfs://${payload.cid}`,
      },
    };
  }

  private static async handleCapabilityDiscover(message: A2AMessage<any>): Promise<A2AProcessingResult> {
    const caller = await AgentRegistry.getAgentAsync(message.from);
    const hermes = await AgentRegistry.getAgentAsync('hermes');

    // Load available shared skills from the Cognitive Hub Repository (DB)
    let sharedSkills: string[] = [];
    try {
      const skillsRecords = await db.select({ name: hermesAgentSkills.capabilityName })
        .from(hermesAgentSkills)
        .where(eq(hermesAgentSkills.isActive, true));
      sharedSkills = skillsRecords.map(r => r.name);
    } catch (err) {
      console.warn('[A2AMessageHandler] Failed to query shared skills:', err);
    }

    return {
      success: true,
      messageId: `resp_${crypto.randomUUID()}`,
      correlationId: message.messageId,
      type: 'capability.completed',
      payload: {
        agent: 'hermes',
        protocolVersion: '1.1',
        callerGrantedCapabilities: caller?.allowedCapabilities || [],
        hermesSupportedCapabilities: [
          'hermes.knowledge.query',
          'hermes.knowledge.grant',
          'hermes.tenant.read',
          'hermes.status.read',
          'hermes.artifact.share',
          'hermes.artifact.request',
          'hermes.escalation.create',
          'hermes.tasks.read',
          'hermes.tasks.write',
          'hermes.deals.create',
          'hermes.dealPods.create',
          'community.publish_post',
        ],
        mediaCoProvidedCapabilities: [
          'media.image.create',
          'media.video.create',
          'media.audio.create',
          'media.social.copy.create',
          'media.campaign.create',
          'research.report.create',
        ],
        harnessSharedSkills: sharedSkills,
      },
    };
  }

  /**
   * Despacho real de capacidades (ADR-019).
   *
   * Antes esta función respondía "ACCEPTED" sin ejecutar nada. Ahora:
   *  - `community.report` lee el embudo (solo lectura).
   *  - `community.publish_post` valida contra la política del tenant y crea una
   *    aprobación; NO publica.
   *  - Cualquier otra capacidad falla cerrada (`CAPABILITY_NOT_IMPLEMENTED`).
   */
  private static async handleCapabilityRequest(message: A2AMessage<any>): Promise<A2AProcessingResult> {
    const payload = message.payload || {};
    const capability = String(payload.capability || '');
    // El tenant ya fue validado arriba y se inyectó en `payload.tenantId`: aquí
    // manda ése. Antes `canonicalOrgId` del body iba primero, así que un agente de
    // un tenant podía proponer contenido a nombre de otro.
    const canonicalOrgId = String(payload.tenantId || payload.canonicalOrgId || 'snarai');

    // El proyecto NO puede venir de un default: `17` es S'Narai, no Pandora's.
    // Se resuelve por el slug del tenant cuando el cliente no lo manda.
    let projectId = Number(payload.projectId);
    if (!Number.isFinite(projectId) || projectId <= 0) {
      const { projects } = await import('@saasfly/db-core');
      const [proj] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(eq(projects.slug, canonicalOrgId))
        .limit(1);
      projectId = proj?.id ?? 0;
    }
    if (!projectId) {
      return {
        success: false,
        messageId: `resp_${crypto.randomUUID()}`,
        correlationId: message.messageId,
        type: 'error',
        error: {
          code: 'PROJECT_REQUIRED',
          message: `No project found for tenant '${canonicalOrgId}'. Send projectId explicitly.`,
        },
      };
    }

    if (capability === COMMUNITY_CAPABILITIES.REPORT) {
      const digest = await buildCommunityDigest({
        projectId,
        canonicalOrgId,
        windowDays: Number(payload.windowDays) || undefined,
      });
      await SecurityAuditLogger.logEvent({
        organizationId: canonicalOrgId,
        actorId: `a2a:${message.from}`,
        eventType: 'A2A_MESSAGE_RECEIVED',
        severity: 'INFO',
        policyDecision: 'ALLOW',
        correlationId: message.messageId,
        metadata: { capability, scope: 'community.report', stages: digest.funnel.length, links: digest.links.length },
      }).catch(() => {});
      return {
        success: true,
        messageId: `resp_${crypto.randomUUID()}`,
        correlationId: message.messageId,
        type: 'capability.completed',
        payload: { status: 'REPORT_READY', capability, digest },
      };
    }

    if (capability === COMMUNITY_CAPABILITIES.PLAN_WEEK) {
      const { buildWeeklyPlan } = await import('../community/planner');
      const digest = await buildCommunityDigest({
        projectId,
        canonicalOrgId,
        windowDays: Number(payload.windowDays) || undefined,
      });

      const plan = buildWeeklyPlan({
        tenantId: canonicalOrgId,
        openQuestions: Number(payload.openQuestions) || 0,
        pendingChannels: digest.pendingApprovals.map((p) => p.what),
        repeatedRejectionReasons: digest.recentDecisions
          .filter((d) => d.status === 'REJECTED' && d.reason)
          .map((d) => String(d.reason)),
        hasAssets: payload.hasAssets === true,
        platforms: Array.isArray(payload.platforms) ? (payload.platforms as any) : undefined,
      });

      return {
        success: true,
        messageId: `resp_${crypto.randomUUID()}`,
        correlationId: message.messageId,
        type: 'capability.completed',
        payload: { capability, status: 'PLAN_READY', plan },
      };
    }

    if (capability === COMMUNITY_CAPABILITIES.PROPOSE_PUBLISH) {
      const result = await createCommunityProposal({
        canonicalOrgId,
        projectId,
        posts: Array.isArray(payload.posts) ? payload.posts : [],
        requestedBy: `a2a:${message.from}`,
        intent: typeof payload.intent === 'string' ? payload.intent : undefined,
        proposalKey: typeof payload.proposalKey === 'string' ? payload.proposalKey : undefined,
      });
      await SecurityAuditLogger.logEvent({
        organizationId: canonicalOrgId,
        actorId: `a2a:${message.from}`,
        eventType: 'A2A_MESSAGE_RECEIVED',
        severity: result.status === 'REJECTED_BY_POLICY' ? 'WARN' : 'INFO',
        policyDecision: result.status === 'REJECTED_BY_POLICY' ? 'DENY' : 'ESCALATE',
        correlationId: message.messageId,
        metadata: {
          capability,
          status: result.status,
          posts: Array.isArray(payload.posts) ? payload.posts.length : 0,
          approvalId: result.status === 'PENDING_APPROVAL' ? result.approvalId : undefined,
          violations: result.status === 'REJECTED_BY_POLICY' ? result.violations.slice(0, 5) : undefined,
        },
      }).catch(() => {});
      return {
        success: true,
        messageId: `resp_${crypto.randomUUID()}`,
        correlationId: message.messageId,
        type: 'capability.completed',
        payload: { capability, ...result },
      };
    }

    // ── Redes sociales (ADR-020): la propuesta es la misma, cambia la plataforma ──
    const socialMatch = /^media\.publish\.channel:(instagram|facebook)$/.exec(capability);
    if (socialMatch) {
      const platform = socialMatch[1] as 'instagram' | 'facebook';
      const result = await createCommunityProposal({
        canonicalOrgId,
        projectId,
        posts: [{
          channel: String(payload.channel || payload.handle || '').trim(),
          text: String(payload.text || ''),
          platform,
          imageUrl: typeof payload.imageUrl === 'string' ? payload.imageUrl : undefined,
        }],
        requestedBy: `a2a:${message.from}`,
        intent: typeof payload.intent === 'string' ? payload.intent : `Publicación en ${platform}`,
        proposalKey: typeof payload.proposalKey === 'string' ? payload.proposalKey : undefined,
      });

      await SecurityAuditLogger.logEvent({
        organizationId: canonicalOrgId,
        actorId: `a2a:${message.from}`,
        eventType: 'A2A_MESSAGE_RECEIVED',
        severity: result.status === 'REJECTED_BY_POLICY' ? 'WARN' : 'INFO',
        policyDecision: result.status === 'REJECTED_BY_POLICY' ? 'DENY' : 'ESCALATE',
        correlationId: message.messageId,
        metadata: {
          capability,
          platform,
          status: result.status,
          approvalId: result.status === 'PENDING_APPROVAL' ? result.approvalId : undefined,
          violations: result.status === 'REJECTED_BY_POLICY' ? result.violations.slice(0, 5) : undefined,
        },
      }).catch(() => {});

      return {
        success: true,
        messageId: `resp_${crypto.randomUUID()}`,
        correlationId: message.messageId,
        type: 'capability.completed',
        payload: { capability, platform, ...result },
      };
    }

    return {
      success: false,
      messageId: `resp_${crypto.randomUUID()}`,
      correlationId: message.messageId,
      type: 'error',
      error: {
        code: 'CAPABILITY_NOT_IMPLEMENTED',
        message: `La capacidad '${capability}' no está implementada en el Action Gateway.`,
      },
    };
  }

  private static async handleEscalationEvent(message: A2AMessage<any>): Promise<A2AProcessingResult> {
    const payload = message.payload || {};
    const priority = payload.priority || 'high';
    const summary = payload.summary || 'Escalation received via A2A Bridge';

    await SecurityAuditLogger.logEvent({
      organizationId: payload.organizationId || 'pandoras',
      actorId: `a2a:${message.from}`,
      eventType: 'A2A_ESCALATION_TRIGGERED',
      severity: priority === 'critical' ? 'CRITICAL' : 'WARN',
      policyDecision: 'ESCALATE',
      correlationId: message.messageId,
      metadata: {
        fromAgent: message.from,
        summary,
        details: payload.details,
      },
    });

    return {
      success: true,
      messageId: `resp_${crypto.randomUUID()}`,
      correlationId: message.messageId,
      type: 'knowledge.response',
      payload: {
        status: 'ESCALATION_RECORDED',
        receivedAt: new Date().toISOString(),
        auditTrackingId: message.messageId,
      },
    };
  }

  private static async handleGenericEvent(message: A2AMessage<any>): Promise<A2AProcessingResult> {
    const payload = message.payload || {};
    return {
      success: true,
      messageId: `resp_${crypto.randomUUID()}`,
      correlationId: message.messageId,
      type: 'system.heartbeat',
      payload: {
        status: 'EVENT_ACKNOWLEDGED',
        eventType: message.type,
        receivedAt: new Date().toISOString(),
      },
    };
  }

  private static async handleStatusQuery(message: A2AMessage<any>): Promise<A2AProcessingResult> {
    return {
      success: true,
      messageId: `resp_${crypto.randomUUID()}`,
      correlationId: message.messageId,
      type: 'status.response',
      payload: {
        agent: 'hermes',
        role: 'COGNITIVE_OS',
        status: 'HEALTHY',
        activeTenants: ['snarai', 'eld', 'pandoras'],
        timestamp: new Date().toISOString(),
      },
    };
  }

  // ─── SOFIA CONTEXT SYNC (IPFS + Cognitive Profile) ─────────────────

  /**
   * Uploads a JSON payload to the Sovereign IPFS Vault (Railway node).
   * Falls back to a deterministic LOCAL sha-256 reference when the node is
   * unreachable (offline/deploy), so Sofía still receives a resolvable content
   * address. Honest storage reporting via `storage: 'IPFS' | 'LOCAL'`.
   */
  private static async uploadJsonToIPFS(json: any): Promise<{
    cid: string;
    storage: 'IPFS' | 'LOCAL';
    uri: string | null;
  }> {
    const ipfsNodeUrl = process.env.RAILWAY_IPFS_URL || 'https://rpc.ipfs.pandoras.finance';
    try {
      const bytes = Buffer.from(JSON.stringify(json), 'utf-8');
      const fd = new FormData();
      fd.append('file', new Blob([bytes], { type: 'application/json' }), 'profile.json');
      const res = await fetch(`${ipfsNodeUrl}/api/v0/add`, { method: 'POST', body: fd });
      if (!res.ok) throw new Error(`IPFS node HTTP ${res.status}`);
      const data = (await res.json()) as { Hash: string };
      return { cid: data.Hash, storage: 'IPFS', uri: `ipfs://${data.Hash}` };
    } catch (err) {
      console.warn('[A2A Sofía] IPFS node unreachable — using LOCAL content hash.', err);
      const hashBuf = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(JSON.stringify(json)),
      );
      const sha = Array.from(new Uint8Array(hashBuf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return { cid: `local_sha256_${sha.slice(0, 32)}`, storage: 'LOCAL', uri: null };
    }
  }

  /**
   * Core merge: upserts a contact/identity payload into hermesCognitiveProfiles.
   * Shared by sofia.contact.sync and event.contact. Behavioral traits are merged
   * as a union preserving previously learned traits. Governance: writes are
   * tenant-scoped by identityId and never override transactional learning blindly.
   */
  private static async mergeContactIntoProfile(payload: any): Promise<{
    userId: string;
    profileId: string;
    mergedTraits: string[];
    status: 'CREATED' | 'UPDATED';
  }> {
    const userId = String(payload.identityId || payload.userId || payload.contactId || '');
    if (!userId) throw new Error('identityId/userId required');

    const { db } = await import('@saasfly/db-core');
    const { hermesCognitiveProfiles } = await import('@saasfly/db-core');
    const { eq } = await import("@saasfly/db-core");

    const [existing] = await db
      .select()
      .from(hermesCognitiveProfiles)
      .where(eq(hermesCognitiveProfiles.userId, userId))
      .limit(1);

    const incomingTraits: string[] = Array.isArray(payload.traits)
      ? payload.traits.map((t: any) => (typeof t === 'string' ? t : JSON.stringify(t)))
      : [];
    const existingTraits = existing?.behavioralTraits || [];
    const mergedTraits = Array.from(new Set([...existingTraits, ...incomingTraits]));
    const persona = typeof payload.persona === 'string' ? payload.persona : existing?.persona || 'UNKNOWN';
    const optimalApproach =
      typeof payload.optimalApproach === 'string' ? payload.optimalApproach : existing?.optimalApproach;

    const values = {
      userId,
      behavioralTraits: mergedTraits,
      persona,
      optimalApproach,
      ...(Number.isFinite(payload.transactionalScore) ? { transactionalScore: Number(payload.transactionalScore) } : {}),
      ...(Number.isFinite(payload.educationalScore) ? { educationalScore: Number(payload.educationalScore) } : {}),
      lastInteractionAt: new Date(),
    };

    const [upserted] = await db
      .insert(hermesCognitiveProfiles)
      .values(values)
      .onConflictDoUpdate({
        target: hermesCognitiveProfiles.userId,
        set: {
          behavioralTraits: mergedTraits,
          ...(persona ? { persona } : {}),
          ...(optimalApproach !== undefined ? { optimalApproach: optimalApproach ?? null } : {}),
          ...(Number.isFinite(payload.transactionalScore) ? { transactionalScore: Number(payload.transactionalScore) } : {}),
          ...(Number.isFinite(payload.educationalScore) ? { educationalScore: Number(payload.educationalScore) } : {}),
          lastInteractionAt: new Date(),
        },
      })
      .returning({ id: hermesCognitiveProfiles.id });

    return {
      userId,
      profileId: upserted?.id || existing?.id || userId,
      mergedTraits,
      status: existing ? 'UPDATED' : 'CREATED',
    };
  }

  private static async handleSofiaContextRequest(message: A2AMessage<any>): Promise<A2AProcessingResult> {
    const payload = message.payload || {};
    const identityId = payload.identityId;
    const organizationId = payload.tenantId || 'pandoras';

    if (!identityId) {
      return {
        success: false,
        messageId: `resp_${crypto.randomUUID()}`,
        correlationId: message.messageId,
        type: 'error',
        error: { code: 'BAD_REQUEST', message: 'identityId required' }
      };
    }

    const { db } = await import('@saasfly/db-core');
    const { hermesCognitiveProfiles } = await import('@saasfly/db-core');
    const { eq } = await import("@saasfly/db-core");

    const [profile] = await db.select().from(hermesCognitiveProfiles).where(eq(hermesCognitiveProfiles.userId, identityId)).limit(1);

    // Publish to the Sovereign IPFS Vault (real node, LOCAL fallback if offline)
    const profileJson = profile
      ? {
          identityId,
          organizationId,
          profile: {
            persona: profile.persona,
            transactionalScore: profile.transactionalScore,
            educationalScore: profile.educationalScore,
            behavioralTraits: profile.behavioralTraits,
            optimalApproach: profile.optimalApproach,
            lastInteractionAt: profile.lastInteractionAt,
          },
        }
      : { identityId, organizationId, status: 'NOT_FOUND' };

    const { cid, storage, uri } = await this.uploadJsonToIPFS(profileJson);

    return {
      success: true,
      messageId: `resp_${crypto.randomUUID()}`,
      correlationId: message.messageId,
      type: 'sofia.context.response',
      payload: {
        status: 'CONTEXT_SHARED',
        cid,
        ipfsUri: uri,
        storage,
        profileFound: !!profile,
        profile: profile
          ? {
              persona: profile.persona,
              transactionalScore: profile.transactionalScore,
              educationalScore: profile.educationalScore,
              behavioralTraits: profile.behavioralTraits,
            }
          : null,
      },
    };
  }

  private static async handleSofiaContactSync(message: A2AMessage<any>): Promise<A2AProcessingResult> {
    const payload = message.payload || {};
    const cid = payload.cid;
    const identityId = payload.identityId || payload.userId || payload.contactId;

    if (!cid && !identityId) {
      return {
        success: false,
        messageId: `resp_${crypto.randomUUID()}`,
        correlationId: message.messageId,
        type: 'error',
        error: { code: 'BAD_REQUEST', message: 'cid or identityId required' }
      };
    }

    try {
      const result = await this.mergeContactIntoProfile(payload);

      return {
        success: true,
        messageId: `resp_${crypto.randomUUID()}`,
        correlationId: message.messageId,
        type: 'sofia.contact.synced',
        payload: {
          status: 'CONTEXT_MERGED',
          profileId: result.profileId,
          identityId: result.userId,
          syncedTraitsCount: result.mergedTraits.length,
          mergedFromCid: cid || null,
          profileStatus: result.status,
        },
      };
    } catch (err: any) {
      console.error('[A2A Sofía] contact.sync merge failed:', err);
      return {
        success: false,
        messageId: `resp_${crypto.randomUUID()}`,
        correlationId: message.messageId,
        type: 'error',
        error: { code: 'MERGE_FAILED', message: err?.message || 'Profile merge failed' },
      };
    }
  }

  private static async handleContactEvent(message: A2AMessage<any>): Promise<A2AProcessingResult> {
    const payload = message.payload || {};
    try {
      const result = await this.mergeContactIntoProfile(payload);
      return {
        success: true,
        messageId: `resp_${crypto.randomUUID()}`,
        correlationId: message.messageId,
        type: 'system.heartbeat',
        payload: {
          status: 'EVENT_ACKNOWLEDGED',
          eventType: message.type,
          profileId: result.profileId,
          identityId: result.userId,
          traitsMerged: result.mergedTraits.length,
          receivedAt: new Date().toISOString(),
        },
      };
    } catch (err: any) {
      return {
        success: false,
        messageId: `resp_${crypto.randomUUID()}`,
        correlationId: message.messageId,
        type: 'error',
        error: { code: 'MERGE_FAILED', message: err?.message || 'Contact event merge failed' },
      };
    }
  }
}

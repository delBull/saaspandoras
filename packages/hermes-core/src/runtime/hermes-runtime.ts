// ──────────────────────────────────────────────────────────────────────────────
// Phase 6.11 + 6.12.6 + 6.12.7 — HermesCognitiveRuntime (Implementation)
//
// The single, canonical entry point for all governed cognitive interactions.
//
// Pipeline (shared by respond() and stream()):
//   RuntimeInput
//     → ControlPlaneContext validation
//     → Trace START
//     → CognitiveContextBuilder (load Effective Context from DB)
//     → ConversationMemoryProvider (load history)
//     → CognitiveContextAdapter (one-way trust boundary)
//     → HermesPromptBuilder (compile to provider format)
//     → ReasoningProvider (generate OR stream — buffered)
//     → RuntimePolicyValidator (Policy Boundary — EXPLICIT PolicyDecision)
//     → Atomic Memory Append (only on ALLOW/REWRITE)
//     → Trace COMPLETE
//     → RuntimeResponse / AsyncIterable<RuntimeStreamEvent>
//
// K11-A01: Runtime requires a valid ControlPlaneContext.
// K11-A02: organizationId alone is NOT sufficient for authorization.
// K11-A03: Runtime is independent of the LLM provider.
// K11-A05: Runtime does NOT access PostgreSQL/Drizzle directly.
// K12-A26: stream() executes the SAME pipeline as respond().
// K12-A29: No provider output escapes without passing PolicyBoundary.
// K12-A30: Policy decision is an explicit discriminated union.
// K12-A37: Policy BLOCK → no persistence, no content emitted.
// K12-A40: respond() and stream() produce the same governed decision.
// K12-A45: Trace failure does NOT affect cognitive decisions.
// ──────────────────────────────────────────────────────────────────────────────

import {
  HermesCognitiveRuntime,
  RuntimeInput,
  RuntimeResponse,
  RuntimeStreamEvent,
  RuntimeStreamOptions,
  ReasoningProvider,
  StreamingReasoningProvider,
  RuntimeTrace,
  RuntimeMessage,
  PolicyDecision,
  RuntimeTraceRecorder,
  RuntimeTraceHandle,
  ToolAuthorizationRequest,
  GovernedCapability,
} from './contracts';
import { HermesToolExecutor, ToolExecutionResponse } from './tool-executor';
import { CognitiveContextAdapter } from './context-adapter';
import { HermesPromptBuilder } from './prompt-builder';
import { CognitiveContextBuilder } from '../addons/context-merger';
import { JourneyEngine } from './journey-engine';
import { MockReasoningProvider, MockStreamingProvider, OllamaStreamingProvider, OllamaReasoningProvider } from './reasoning-providers';
import { ConversationMemoryProvider } from './memory/contracts';
import { PostgresConversationMemoryProvider } from './memory/postgres-memory-provider';
import { MemoryAdapter } from './memory/memory-adapter';
import { DefaultRuntimePolicyValidator } from './policy-validator';
import { ContextHygieneValidator } from './context-hygiene-validator';
import { FailSafeRuntimeTraceRecorder, NoOpRuntimeTraceRecorder, InMemoryRuntimeTraceStore, DefaultRuntimeTraceRecorder } from './trace/trace-recorder';
import { PromptHygieneEngine, ActorIdentityBindingService } from './prompt-hygiene-contract';
import { MemoryGovernanceEngine, type ConversationMessageItem } from './operational-governance-contract';
import { ClaimContractEngine, type ClaimProvenanceReceipt } from '../knowledge/claim-contract-engine';
import { HermesIdentitySigner } from '../identity/identity-signer';
import { SecurityAuditLogger } from './security-audit-logger';

import { TenantAuthorityService } from '../tenants/tenant-authority';
import { effectiveCeiling, normalizeHermesChannel } from '../channels/channel-mesh';

// ─── Internal shared types ────────────────────────────────────────────────────

interface CognitiveTurnSetup {
  runtimeId: string;
  organizationId: string;
  /** K27.1 Golden Invariant: canonical UUID resolved via TenantAuthorityService. */
  canonicalTenantId: string;
  conversationId: string;
  message: RuntimeMessage;
  controlPlaneContext: import('../knowledge/types').ControlPlaneContext;
  effectiveContext: Awaited<ReturnType<typeof CognitiveContextBuilder.buildEffectiveContext>>;
  memory: Awaited<ReturnType<ConversationMemoryProvider['load']>>;
  conversationHistory: RuntimeMessage[];
  reasoningContext: Parameters<typeof CognitiveContextAdapter.adapt>[0] extends never
    ? never
    : ReturnType<typeof CognitiveContextAdapter.adapt>['reasoningContext'];
  traceInfo: ReturnType<typeof CognitiveContextAdapter.adapt>['trace'];
  reasoningInput: { reasoningContext: ReturnType<typeof CognitiveContextAdapter.adapt>['reasoningContext']; hints: { temperature: number; maxTokens: number } };
  suggestedActions: string[];
  traceHandle: RuntimeTraceHandle;
}

// ─── Runtime Policy constant ──────────────────────────────────────────────────

const RUNTIME_POLICY = {
  allowUnverifiedClaims: false,
  allowRestrictedKnowledge: false,
  allowGovernanceOverrides: false,
  allowUnauthorizedCapabilities: false,
  allowFinancialPromises: false,
  allowRegulatoryClaims: false,
  allowExecutionClaims: false,
} as const;

// ─── HermesRuntime ────────────────────────────────────────────────────────────

export class HermesRuntime implements HermesCognitiveRuntime {
  private readonly provider: ReasoningProvider;
  private readonly memoryProvider: ConversationMemoryProvider;
  private readonly traceRecorder: RuntimeTraceRecorder;
  private readonly toolExecutor: HermesToolExecutor;

  constructor(
    provider?: ReasoningProvider,
    memoryProvider?: ConversationMemoryProvider,
    traceRecorder?: RuntimeTraceRecorder,
    toolExecutor?: HermesToolExecutor
  ) {
    this.provider = provider ?? new MockReasoningProvider();
    this.memoryProvider = memoryProvider ?? new PostgresConversationMemoryProvider();
    // K12-A45: trace recorder is always wrapped in a FailSafe to avoid cognitive failure
    this.traceRecorder = new FailSafeRuntimeTraceRecorder(traceRecorder ?? new NoOpRuntimeTraceRecorder());
    this.toolExecutor = toolExecutor ?? new HermesToolExecutor();

    // K11-EXEC: OWNER-gated ecosystem tools (executive_activate_tenant,
    // executive_assign_admin, executive_approve_payment) — Fail-closed gate
    // inside each handler; every call lands in the PlatformAuditLedger.
    import('./tools/executive-tool-registry')
      .then(({ registerExecutiveTools, registerCrmTools, registerNftTools, registerProjectInfoTools }) => {
        registerExecutiveTools(this.toolExecutor);
        registerCrmTools(this.toolExecutor);
        registerNftTools(this.toolExecutor);
        // Datos del proyecto (precios/fases/niveles) para consultar, no para
        // recitar: la fuente es la config del tenant, no el prompt.
        registerProjectInfoTools(this.toolExecutor);
      })
      .then(() => {
        console.log('[HermesRuntime] K11-EXEC executive + CRM + NFT tools registered.');
      })
      .catch((execErr: any) => {
        console.warn('[HermesRuntime] K11-EXEC registration warning:', execErr?.message);
      });
  }

  /**
   * Returns the underlying governed Tool Gateway executor.
   */
  public getToolExecutor(): HermesToolExecutor {
    return this.toolExecutor;
  }

  /**
   * Executes a governed tool through the Tool Gateway, enforcing ToolAuthorizationGate,
   * tenant capabilities, Anti-SSRF and quota boundaries.
   */
  public async executeTool(
    request: ToolAuthorizationRequest,
    activeCapabilities: GovernedCapability[] = []
  ): Promise<ToolExecutionResponse> {
    return this.toolExecutor.executeTool(request, activeCapabilities);
  }

  // ---------------------------------------------------------------------------
  // PRIVATE: Shared cognitive setup (K12-A26, K12-A40)
  // ---------------------------------------------------------------------------
  private async setupCognitiveTurn(input: RuntimeInput): Promise<CognitiveTurnSetup> {
    const runtimeId = `rt_${crypto.randomUUID()}`;
    const { controlPlaneContext, organizationId, conversationId, message } = input;

    // Trace START
    const traceHandle = await this.traceRecorder.start({
      runtimeId,
      organizationId,
      conversationId,
    });

    try {
      // K11-A01: Validate ControlPlaneContext
      if (!controlPlaneContext?.actorId || !controlPlaneContext?.organizationId) {
        throw new Error('[HermesRuntime] K11-A01: Invalid ControlPlaneContext — actorId and organizationId required.');
      }

      // K11-A11: Cross-tenant rejection
      if (controlPlaneContext.organizationId !== organizationId) {
        throw new Error(
          `[HermesRuntime] K11-A11: organizationId mismatch. ` +
          `Input=${organizationId}, ControlPlane=${controlPlaneContext.organizationId}`
        );
      }

      // K27.1 Golden Invariant: Resolve Canonical Tenant Identity
      const canonical = await TenantAuthorityService.resolveCanonicalTenant(organizationId);
      if (!canonical) {
        // H2 Hardening: Fail-closed on unresolved canonical tenant
        SecurityAuditLogger.logEvent({
          organizationId,
          actorId: controlPlaneContext.actorId,
          eventType: 'TENANT_UNRESOLVED',
          severity: 'CRITICAL',
          policyDecision: 'DENY',
          correlationId: `unresolved_${Date.now()}`,
          metadata: {
            action: 'AUDITED_CANONICAL_FAIL_CLOSED',
            rawIdentifier: organizationId,
            conversationId,
          },
        }).catch(() => undefined);
        throw new Error(`[HermesRuntime] TENANT_UNRESOLVED: Missing canonical tenant identity for ${organizationId}`);
      }
      const canonicalTenantId = canonical.canonicalOrgId;

      // Hydrate the sovereign claim contract under BOTH canonical identities so
      // synchronous Rule-18 coverage lookups resolve regardless of caller key.
      await ClaimContractEngine.getOrLoadContract(canonicalTenantId).catch(() => undefined);

      // Step 2: Load Effective Cognitive Context (DB layer)
      const rawInterlocutorInit = (controlPlaneContext as any).interlocutor || controlPlaneContext.identity;
      const effectiveContext = await CognitiveContextBuilder.buildEffectiveContext(
        canonicalTenantId,
        controlPlaneContext.actorId,
        {
          channel: (controlPlaneContext as any).channel,
          role: (controlPlaneContext as any).role,
          permissions: (controlPlaneContext as any).permissions,
          identity: (controlPlaneContext as any).identity,
          interlocutor: rawInterlocutorInit,
        }
      );

      // --- PROSPECT INTELLIGENCE INJECTION (P1-P5) ---
      try {
        const { IdentityResolver } = await import('@saasfly/shared');
        // Check if actorId is a valid UUID to avoid foreign key constraint error
        const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(controlPlaneContext.actorId);
        
        const identityId = await IdentityResolver.resolveIdentity({
          userId: isUUID ? controlPlaneContext.actorId : undefined,
          fingerprint: !isUUID ? controlPlaneContext.actorId : undefined
        });

        if (identityId) {
          const prospectIdentity = {
            marketingIdentityId: identityId,
            canonicalId: controlPlaneContext.actorId || identityId,
            resolvedAt: new Date()
          };

          const { ProspectIntelligenceService } = await import('@saasfly/hermes-core');
          const { ProspectStrategyService } = await import('@saasfly/hermes-core');
          
          const rawContext = await ProspectIntelligenceService.buildInitialContext(prospectIdentity as any);
          const prospectContext = ProspectIntelligenceService.applyPrivacyFilter(rawContext, {
              allowRestrictedFacts: false,
              allowCrossTenantFacts: false,
          });
          prospectContext.strategy = ProspectStrategyService.defineStrategy(prospectContext);
          
          const prospectSummary = ProspectStrategyService.generateContextSummary(prospectContext);

          // Inject as a virtual GovernedKnowledgeFact
          effectiveContext.knowledge.push({
             id: 'prospect_intelligence_summary',
             key: 'prospect_intelligence',
             content: prospectSummary,
             status: 'ACTIVE',
             visibility: 'INTERNAL_OPERATIONAL',
             dimension: 'strategy',
             classification: 'TENANT_RESTRICTED'
          } as any);

          // P7: Apply Knowledge Strategy Avoid Filters (RAG dynamic filtering)
          if (prospectContext.strategy.knowledgeStrategy.avoidTopics.length > 0) {
             const avoid = prospectContext.strategy.knowledgeStrategy.avoidTopics;
             effectiveContext.knowledge = effectiveContext.knowledge.filter(k => {
                 // Very basic text-based avoidance for MVP
                 return !avoid.some(topic => (k.content || '').toLowerCase().includes((topic || '').toLowerCase()));
             });
          }
        }
      } catch (e) {
        console.warn('[HermesRuntime] Failed to inject Prospect Intelligence:', e);
      }
      // --- END PROSPECT INTELLIGENCE ---

      // --- CHANNEL MESH CLEARANCE (K27.6) ---
      try {
        const { ChannelMeshService, normalizeHermesChannel, shouldEnforceChannelClearance } = await import('../channels/channel-mesh');
        const activeChannel = normalizeHermesChannel((controlPlaneContext as any).channel);
        const filteredKnowledge = [];
        
        const rawInterlocutor = (controlPlaneContext as any).interlocutor || controlPlaneContext.identity;
        const hasExecutivePrivilege = !Boolean((rawInterlocutor as any)?.isTenantOwner) &&
          Boolean((rawInterlocutor as any)?.isBoss || (rawInterlocutor as any)?.executivePrivilege);

        for (const k of effectiveContext.knowledge) {
          try {
            // Los hechos no-ACTIVE los excluye el ContextAdapter más abajo con su
            // traza; evaluarlos aquí solo producía DISCLOSURE_BLOCKED por turno.
            if (!shouldEnforceChannelClearance(k)) continue;
            // Resolve required clearance from item metadata, defaulting to PUBLIC if unset.
            const itemClearance = (k as any).classification || (k as any).governance?.visibility || (k as any).visibility || 'PUBLIC';
            
            // Incluso el jefe pasa por el mesh: en canales que salen del
            // perímetro su techo es ejecutivo, no ilimitado.
            const validation = await ChannelMeshService.validateDisclosureClearance({
              channelType: activeChannel as any, // HermesChannelType
              requiredClearance: itemClearance,
              tenantId: canonicalTenantId,
              artifactId: k.id,
              isExecutive: hasExecutivePrivilege,
            });
            
            if (validation.allowed) {
              filteredKnowledge.push(k);
            } else {
              // Drop it from the context
              console.log(`[HermesRuntime] K27.6 Dropping artifact ${k.id} due to Channel Mesh Ceiling on ${activeChannel}.`);
            }
          } catch (artifactErr) {
            // H5 Hardening: Channel Mesh fail-closed for disclosure
            console.log(`[HermesRuntime] K27.6 Dropping artifact ${k.id} because clearance could not be determined:`, artifactErr);
          }
        }
        
        effectiveContext.knowledge = filteredKnowledge;
      } catch (err) {
        // H5 Hardening: Channel Mesh fail-closed for disclosure (if module load fails entirely)
        console.error('[HermesRuntime] H5 Hardening: Channel Mesh unavailable -> UNKNOWN -> no restricted knowledge. Error:', err);
        effectiveContext.knowledge = []; // Fail closed entirely
      }
      // --- END CHANNEL MESH CLEARANCE ---

      // Forward interlocutor, Boss executive authority and Sovereign Canonical Identity Context (F6)
      const rawInterlocutor = (controlPlaneContext as any).interlocutor || controlPlaneContext.identity;
      
      // --- PHASE 2: SURFACE INTELLIGENCE ENGINES ---
      const surfaceNameForIntelligence = input.controlPlaneContext?.surfaceContext?.surface;
      if (surfaceNameForIntelligence) {
        try {
          // 1. Resolve Effective Capabilities via CapabilityResolver (done outside Intelligence)
          const { CapabilityResolver } = await import('./capability-resolver');
          const effectiveCapabilities = CapabilityResolver.resolveEffectiveCapabilities({
            role: controlPlaneContext.role,
            isBoss: (rawInterlocutor as any)?.isBoss,
            permissions: (rawInterlocutor as any)?.permissions || (controlPlaneContext as any)?.permissions,
            surface: surfaceNameForIntelligence
          });

          // 2. Build Strict Resource Scope
          // We extract this from the canonical identity/tenant context.
          const canonicalOrgId = (rawInterlocutor as any)?.tenantContext?.organizationId;
          const projectId = (rawInterlocutor as any)?.tenantContext?.projectId;
          const walletAddress = (rawInterlocutor as any)?.walletAddress;

          const { SurfaceRegistry } = await import('../context/surface-definition');
          const surfaceDef = SurfaceRegistry.getSurface(surfaceNameForIntelligence);

          if (input.controlPlaneContext.surfaceContext) {
            input.controlPlaneContext.surfaceContext.capabilities = effectiveCapabilities.map(c => ({ id: c, name: c, status: 'GRANTED', source: surfaceNameForIntelligence })) as any;
          }

          if (surfaceDef.getIntelligenceProvider) {
            const IntelligenceProviderClass = await surfaceDef.getIntelligenceProvider();
            
            // Build the generic resource scope for all surfaces
            // Specific engines can interpret or narrow this scope as needed.
            let genericScope: any = {
              canonicalOrgId,
              projectId,
              walletAddress,
              authorizedWallets: walletAddress ? [walletAddress] : [],
              scopeType: projectId ? 'PROJECT' : 'ORGANIZATION',
            };

            if (surfaceNameForIntelligence === 'NEXUS_OPERATOR') {
              const { NexusAuthorizationService } = await import('@saasfly/hermes-core');
              const trustedActorId = (controlPlaneContext as any).actorId || (rawInterlocutor as any)?.canonicalIdentity?.id;
              const telegramUserId = (controlPlaneContext as any).telegramUserId; // Optional contextual auth
              
              if (!canonicalOrgId) {
                console.error('[HermesRuntime] H2 Hardening: Missing canonicalOrgId for Nexus Surface. Enforcing fail-closed.');
                throw new Error('UNAUTHORIZED: canonicalOrgId is strictly required for Nexus Operations.');
              }

              const secureNexusScope = await NexusAuthorizationService.resolveCollaboratorScope(
                canonicalOrgId,
                trustedActorId,
                telegramUserId
              );
              
              if (!secureNexusScope) {
                // Fail-closed explicitly
                throw new Error('UNAUTHORIZED: Nexus resource scope resolution failed for this canonical identity.');
              }
              
              genericScope = secureNexusScope;
            } else {
              // Legacy generic scope fallback
              genericScope.collaboratorId = (rawInterlocutor as any)?.collaboratorId || null;
            }

            const context = await IntelligenceProviderClass.buildContext(genericScope, effectiveCapabilities);
            const facts = IntelligenceProviderClass.formatKnowledgeSummary(context);
            
            facts.forEach(fact => {
              effectiveContext.knowledge.push(fact as any);
            });
          }
        } catch (engineErr) {
          console.warn(`[HermesRuntime] Failed to inject Intelligence Engine for ${surfaceNameForIntelligence}:`, engineErr);
        }
      }
      // --- END SURFACE INTELLIGENCE ENGINES ---

      if (rawInterlocutor) {
        (effectiveContext as any).interlocutor = rawInterlocutor;
        if ((rawInterlocutor as any).canonicalIdentity) {
          (effectiveContext as any).canonicalIdentity = (rawInterlocutor as any).canonicalIdentity;
        }
        if ((rawInterlocutor as any).tenantContext) {
          (effectiveContext as any).tenantContext = (rawInterlocutor as any).tenantContext;
        }
      }
      if ((controlPlaneContext as any).canonicalIdentity) {
        (effectiveContext as any).canonicalIdentity = (controlPlaneContext as any).canonicalIdentity;
      }
      if ((controlPlaneContext as any).tenantContext) {
        (effectiveContext as any).tenantContext = (controlPlaneContext as any).tenantContext;
      }

      // Auto-resolución defensiva de TenantContext (F6 Zero-Trust Boundary):
      // Si effectiveContext aún carece de tenantContext, resolverlo usando TenantContextResolver
      if (!(effectiveContext as any).tenantContext && canonicalTenantId) {
        try {
          const { TenantContextResolver } = await import('@saasfly/hermes-core');
          const target = (effectiveContext as any).canonicalIdentity ||
            (rawInterlocutor as any)?.canonicalIdentity ||
            (rawInterlocutor as any)?.actorId ||
            controlPlaneContext.actorId;

          if (target) {
            const resolvedTc = await TenantContextResolver.resolveTenantContext(target, canonicalTenantId);
            if (resolvedTc) {
              (effectiveContext as any).tenantContext = resolvedTc;
              if (rawInterlocutor) {
                (rawInterlocutor as any).tenantContext = resolvedTc;
              }
            }
          }
        } catch (tcErr) {
          console.warn('[HermesRuntime] Non-blocking notice auto-resolving tenantContext in setupCognitiveTurn:', tcErr);
        }
      }


      await this.traceRecorder.record(traceHandle, {
        type: 'CONTEXT_LOADED',
        metadata: {}
      });

      // Step 1.5: Mandatory Actor Identity Cryptographic Session Verification (K23/Milestone 9.0)
      const boundSession = (controlPlaneContext as any)?.boundActorSession;
      if (!boundSession) {
        // H1 Hardening: Fail closed on missing bound actor session
        throw new Error('[HermesRuntime] REJECT: Missing bound actor session. Cannot bypass identity binding.');
      }
      const isSessionValid = ActorIdentityBindingService.validateSession(boundSession);
      if (!isSessionValid) {
        throw new Error('[HermesRuntime] Bound Actor Session is invalid or expired.');
      }
      // H1.1 Hardening: bind the session to the actual requesting actor/tenant so a
      // valid session minted for another actor/tenant cannot be replayed here.
      ActorIdentityBindingService.assertSessionMatchesRequest(boundSession, {
        actorId: controlPlaneContext.actorId,
        organizationId: controlPlaneContext.organizationId,
        canonicalTenantId,
        projectSlug: canonical.projectSlug,
      });

      // Step 2b: Load Conversation Memory (K12-A09, K12-A10)
      const memory = await this.memoryProvider.load({ organizationId, conversationId, controlPlaneContext });
      const rawConversationHistory = MemoryAdapter.adaptToMessages(memory);

      // Step 2c: Memory Governance & Sliding Window Compaction (Token Budget Enforcement)
      const memoryMessageItems: ConversationMessageItem[] = rawConversationHistory.map((m, idx) => ({
        id: `msg_${idx}`,
        role: m.role ? m.role.toLowerCase() as any : 'user',
        content: m.content || '',
        estimatedTokens: Math.ceil((m.content || '').length / 4),
        createdAt: new Date(),
      }));
      const compactionResult = MemoryGovernanceEngine.compactMemoryHistory(organizationId, memoryMessageItems);
      const conversationHistory: RuntimeMessage[] = compactionResult.compactedMessages.map((cm, idx) => ({
        id: cm.id || `msg_comp_${idx}`,
        role: cm.role.toUpperCase() as any,
        content: cm.content,
        createdAt: cm.createdAt || new Date(),
      }));

      await this.traceRecorder.record(traceHandle, {
        type: 'MEMORY_LOADED',
        metadata: {
          hygieneViolationsCount: compactionResult.evictedCount,
        } as any
      });

      // Step 2d: Load Canonical User Memory (Cross-Channel / Omni-Channel Memory)
      let canonicalMemory: any[] = [];
      const canonicalIdentity = (effectiveContext as any)?.canonicalIdentity ||
        (effectiveContext.core as any)?.canonicalIdentity ||
        ((effectiveContext as any)?.interlocutor as any)?.canonicalIdentity;
      
      const identityId = canonicalIdentity?.identityId || canonicalIdentity?.id;
      if (identityId) {
        try {
          const { CanonicalMemoryService } = await import('../memory/canonical-memory-service');
          canonicalMemory = await CanonicalMemoryService.getActiveMemory(organizationId, identityId);
        } catch (e) {
          console.warn('[HermesRuntime] Failed to load canonical memory:', e);
        }
      }

      // Step 3: Adapt to ReasoningContext (one-way trust boundary)
      const { reasoningContext: rawReasoningContext, trace: traceInfo } = CognitiveContextAdapter.adapt(
        effectiveContext,
        conversationHistory,
        message,
        canonicalMemory
      );

      // Step 3b: Pre-LLM Context Hygiene Validation (Phase 2.2 / 3.0 Gate T12)
      const actorRole = (controlPlaneContext as any)?.role || '';
      const interlocutorHygiene = (controlPlaneContext as any)?.interlocutor || (controlPlaneContext as any)?.identity;
      const isTenantOwnerHygiene = Boolean(
        interlocutorHygiene?.isTenantOwner ||
        String(interlocutorHygiene?.role || '').toUpperCase() === 'TENANT_OWNER' ||
        actorRole === 'TENANT_OWNER'
      );
      // A tenant owner is NOT a platform founder: no platform CONFIDENTIAL/HQ scope.
      const isBossOrOwner = !isTenantOwnerHygiene && Boolean(
        (controlPlaneContext as any)?.identity?.isBoss ||
        (controlPlaneContext as any)?.interlocutor?.isBoss ||
        actorRole === 'FOUNDER_BOSS' ||
        actorRole === 'OWNER' ||
        actorRole === 'SUPER_ADMIN'
      );
      const isInternalScope = canonicalTenantId === 'pandoras' || canonicalTenantId === 'master';
      const allowInternalOperationalUse = Boolean(
        isBossOrOwner ||
        (isInternalScope && ['ADMIN', 'OPERATOR'].includes(actorRole)) ||
        (controlPlaneContext as any)?.permissions?.includes('knowledge.read')
      );
      // CONFIDENTIAL (constitution, charters, treasury books) is reserved for the founder
      // and platform master-scope owners. SECRET stays unconditionally blocked in hygiene.
      const allowConfidentialUse = Boolean(
        isBossOrOwner ||
        (isInternalScope && ['OWNER', 'SUPER_ADMIN'].includes(actorRole))
      );

      const { sanitizedContext: reasoningContext, violations: hygieneViolations } =
        ContextHygieneValidator.validate(rawReasoningContext, { allowInternalOperationalUse, allowConfidentialUse });

      // Step 3d: Active Journey Skills (K11-HITO-2: Dynamic Skill Loader)
      // Pure read of the actor's current Journey Stage → procedure Markdown
      // injected into the prompt (Block 5.5). Fail-open: no journey/stage
      // simply yields no skills, never blocks the cognitive turn.
      try {
        const { HermesSkillResolver } = await import('./skill-resolver');
        const stageInfo = await new JourneyEngine().getActiveJourneyStageInfo(canonicalTenantId, controlPlaneContext.actorId);
        if (stageInfo) {
          const skill = await HermesSkillResolver.resolveSkillForStage(stageInfo.stageId, canonicalTenantId);
          if (skill) {
            reasoningContext.activeSkills = [skill];
          }
        }
      } catch (skillErr: any) {
        console.warn('[HermesRuntime] K11-HITO2 non-blocking skill resolution warning:', skillErr?.message);
      }

      // Step 3c: Pre-LLM Hygiene Contract (KNOW vs USE Delimiter Isolation & Injection Neutralization)
      const knowChunks = ((reasoningContext as any).activeKnowledge || []).map((k: any) => ({
        sourceId: k.key || k.id || 'unknown_doc',
        classification: k.classification || 'INTERNAL_OPERATIONAL',
        text: k.content || '',
      }));
      const useSlots = (reasoningContext.activeCapabilities || []).map((c: any) => ({
        toolId: c.id || c.name || 'unnamed_tool',
        description: c.description || '',
        authorizedForTier: 'TENANT_RESTRICTED' as const,
        schema: c.schema || {},
      }));
      const promptHygiene = PromptHygieneEngine.constructHygienePrompt(knowChunks, useSlots, 'Hermes Cognitive Persona');

      await this.traceRecorder.record(traceHandle, {
        type: 'CONTEXT_ADAPTED',
        metadata: {
          contextVersion: traceInfo.contextVersion,
          activeKnowledgeIds: traceInfo.activeKnowledgeIds,
          excludedKnowledgeIds: traceInfo.excludedKnowledgeReasons.map(r => r.id),
          activeCapabilityIds: reasoningContext.activeCapabilities.map((c: { id: string }) => c.id),
          governanceRestrictions: traceInfo.governanceRestrictionsApplied,
          hygieneViolationsCount: hygieneViolations.length + promptHygiene.sanitizationAudit.injectionsNeutralized,
        }
      });

      const reasoningInput = {
        reasoningContext,
        hints: { temperature: 0.15, maxTokens: 1024 },
      };

      const suggestedActions = effectiveContext.activeCapabilities.flatMap(c => c.suggestedActions || []);

      return {
        runtimeId, organizationId, canonicalTenantId, conversationId, message, controlPlaneContext,
        effectiveContext, memory, conversationHistory, reasoningContext, traceInfo,
        reasoningInput, suggestedActions, traceHandle,
      };
    } catch (error) {
      await this.traceRecorder.complete(traceHandle, {
        success: false,
        durationMs: 0,
        errorCode: error instanceof Error ? error.message : 'UNKNOWN_ERROR',
      });
      throw error;
    }
  }

  // ---------------------------------------------------------------------------
  // PRIVATE: Persist an atomic turn (K12-A11, K12-A37)
  // ---------------------------------------------------------------------------
  private async persistTurn(
    setup: CognitiveTurnSetup,
    assistantContent: string,
  ): Promise<RuntimeMessage> {
    const { organizationId, conversationId, controlPlaneContext, message, memory, runtimeId, traceHandle } = setup;
    
    await this.traceRecorder.record(traceHandle, {
      type: 'PERSISTENCE_STARTED',
      metadata: { persistence: { attempted: true, committed: false } }
    });

    const assistantMessage: RuntimeMessage = {
      id: `msg_${crypto.randomUUID()}`,
      role: 'ASSISTANT',
      content: assistantContent,
      createdAt: new Date(),
    };

    try {
      await this.memoryProvider.append({
        organizationId,
        conversationId,
        controlPlaneContext,
        turn: {
          userMessage: message,
          assistantMessage,
          responseId: runtimeId,
          createdAt: new Date(),
        },
        expectedVersion: memory.version,
        idempotencyKey: `turn_${runtimeId}_${message.id}`,
      });

      await this.traceRecorder.record(traceHandle, {
        type: 'PERSISTENCE_COMMITTED',
        metadata: { persistence: { attempted: true, committed: true } }
      });
    } catch (err) {
      await this.traceRecorder.record(traceHandle, {
        type: 'PERSISTENCE_FAILED',
        metadata: { persistence: { attempted: true, committed: false }, errorCode: err instanceof Error ? err.message : 'PERSIST_ERROR' }
      });
      throw err;
    }

    return assistantMessage;
  }

  // ---------------------------------------------------------------------------
  // PUBLIC: respond() — synchronous governed cognitive turn
  // ---------------------------------------------------------------------------
  async respond(input: RuntimeInput): Promise<RuntimeResponse> {
    const start = Date.now();
    let traceHandle: RuntimeTraceHandle | undefined;

    try {
      const setup = await this.setupCognitiveTurn(input);
      traceHandle = setup.traceHandle;
      const { runtimeId, organizationId, canonicalTenantId, conversationId, reasoningInput, traceInfo, suggestedActions } = setup;

      // 🛑 0. SURFACE ADVERSARIAL GATE (Pre-Intent Execution)
      const surfaceName = input.controlPlaneContext?.surfaceContext?.surface;
      if (surfaceName) {
        const { SurfaceRegistry } = await import('../context/surface-definition');
        const { UniversalSecurityGates } = await import('./universal-security-gates');
        
        const surfaceDef = SurfaceRegistry.getSurface(surfaceName);
        const rawUserMsg = input.message?.content?.trim() || '';
        
        const preIntentCheck = UniversalSecurityGates.evaluatePreIntentGate(rawUserMsg, surfaceDef);
        
        if (preIntentCheck.blocked) {
          await this.traceRecorder.complete(traceHandle, { success: true, durationMs: Date.now() - start });
          return {
            responseId: `blocked_surf_${crypto.randomUUID()}`,
            organizationId,
            conversationId,
            content: `🚫 **Acción Bloqueada (Surface Gate)**\n\nEn la superficie actual (\`${surfaceName}\`), no se permite la ejecución directa de comandos. (Razón: \`${preIntentCheck.blockReason}\`).\nSi deseas ejecutar acciones, por favor solicita un Handoff a la superficie correspondiente.`,
            suggestedActions: ['/briefing', 'Solicitar Handoff'],
            providerMeta: { provider: 'surface-gate', model: 'universal-enforcer', promptTokens: 0, completionTokens: 0, durationMs: Date.now() - start },
            trace: {
              ...traceInfo,
              runtimeId,
              organizationId,
              conversationId,
              createdAt: new Date(),
              policyValidation: { validatedAt: new Date(), policyVersion: '1.2', claimsChecked: 1, violationsDetected: 1 },
            },
            policyViolations: [{ code: 'UNAUTHORIZED_CAPABILITY', message: preIntentCheck.blockReason || 'SURFACE_VIOLATION', severity: 'BLOCK' }],
          };
        }
      }



      // 🚀 TENANT BUSINESS INTENT: Demand & Distribution (Sofia / Media Co bridge)
      const rawUserMsg = input.message?.content?.trim() || '';
      const { DemandIntentHandler } = await import('@saasfly/hermes-core');
      
      const pendingDemandProposal = DemandIntentHandler.getPendingProposal(organizationId);
      if (pendingDemandProposal && /^(?:confirmo|confirmar|aprobar|apruebo|ejecuta|ejecutar|procede|proceder|s[ií]|adelante|\/confirm)$/i.test(rawUserMsg)) {
        const confirmResult = await DemandIntentHandler.confirmProposal(organizationId);
        await this.traceRecorder.complete(traceHandle, { success: confirmResult.success, durationMs: Date.now() - start });
        return {
          responseId: `resp_demand_confirm_${Date.now()}`,
          organizationId,
          conversationId,
          content: confirmResult.content,
          suggestedActions: confirmResult.suggestedActions,
          providerMeta: {
            provider: 'demand-intent-handler',
            model: 'demand-distribution-v1',
            promptTokens: 0,
            completionTokens: 0,
            durationMs: Date.now() - start,
          },
          trace: {
            ...traceInfo,
            runtimeId,
            organizationId,
            conversationId,
            createdAt: new Date(),
            policyValidation: { validatedAt: new Date(), policyVersion: '1.1', claimsChecked: 1, violationsDetected: 0 },
          },
        };
      }

      if (pendingDemandProposal && /^(?:cancela|cancelar|descarta|descartar|aborta|abortar|no|\/cancel)$/i.test(rawUserMsg)) {
        const cancelResult = DemandIntentHandler.cancelProposal(organizationId);
        await this.traceRecorder.complete(traceHandle, { success: true, durationMs: Date.now() - start });
        return {
          responseId: `resp_demand_cancel_${Date.now()}`,
          organizationId,
          conversationId,
          content: cancelResult.content,
          suggestedActions: cancelResult.suggestedActions,
          providerMeta: {
            provider: 'demand-intent-handler',
            model: 'demand-distribution-v1',
            promptTokens: 0,
            completionTokens: 0,
            durationMs: Date.now() - start,
          },
          trace: {
            ...traceInfo,
            runtimeId,
            organizationId,
            conversationId,
            createdAt: new Date(),
            policyValidation: { validatedAt: new Date(), policyVersion: '1.1', claimsChecked: 1, violationsDetected: 0 },
          },
        };
      }

      if (DemandIntentHandler.isDemandIntent(rawUserMsg)) {
        const proposalResult = await DemandIntentHandler.handleDemandProposal(organizationId, rawUserMsg);
        await this.traceRecorder.complete(traceHandle, { success: true, durationMs: Date.now() - start });
        return {
          responseId: `resp_demand_prop_${Date.now()}`,
          organizationId,
          conversationId,
          content: proposalResult.content,
          suggestedActions: proposalResult.suggestedActions,
          providerMeta: {
            provider: 'demand-intent-handler',
            model: 'demand-distribution-v1',
            promptTokens: 0,
            completionTokens: 0,
            durationMs: Date.now() - start,
          },
          trace: {
            ...traceInfo,
            runtimeId,
            organizationId,
            conversationId,
            createdAt: new Date(),
            policyValidation: { validatedAt: new Date(), policyVersion: '1.1', claimsChecked: 1, violationsDetected: 0 },
          },
        };
      }

      // ── Deterministic Omnichannel Identity Handler (0 tokens LLM) ────────
      const { ExecutiveIntentClassifier } = await import('@saasfly/hermes-core');
      const generalIntent = ExecutiveIntentClassifier.classify(rawUserMsg, false);

      if (generalIntent.type === 'GENERAL_IDENTITY_QUERY') {
        const rawInterlocutor = (reasoningInput.reasoningContext as any).interlocutor;
        const orgName = setup.reasoningContext.tenantIdentity.organizationName || "Pandora's Growth OS";
        let generalReply = '';

        if (rawInterlocutor && rawInterlocutor.isVerified && rawInterlocutor.name && rawInterlocutor.name !== 'Usuario' && rawInterlocutor.name !== 'Visitante' && rawInterlocutor.name !== 'User') {
          const roleDesc = rawInterlocutor.title || (rawInterlocutor.role === 'INVESTOR' ? 'Inversionista Registrado' : (rawInterlocutor.isCollaborator ? 'Colaborador del Ecosistema' : 'Contacto Registrado'));
          generalReply = `¡Hola, **${rawInterlocutor.name}**! Por supuesto que te reconozco.\n\nTe tengo identificado/a como **${roleDesc}** en ${orgName}.\n\n¿En qué te puedo asistir el día de hoy?`;
        } else if (rawInterlocutor && rawInterlocutor.name && rawInterlocutor.name !== 'Usuario' && rawInterlocutor.name !== 'Visitante' && rawInterlocutor.name !== 'User' && !rawInterlocutor.name.startsWith('Contacto ') && !rawInterlocutor.name.startsWith('wa_') && !rawInterlocutor.name.startsWith('tg_')) {
          generalReply = `¡Hola, **${rawInterlocutor.name}**! Te tengo presente en nuestro canal de atención de ${orgName}.\n\n¿En qué proyecto u oportunidad puedo apoyarte hoy?`;
        } else {
          generalReply = `Todavía no tengo una identidad verificada con tu nombre para esta conversación en ${orgName}.\n\n¿Me podrías compartir tu nombre o correo para registrarte adecuadamente y brindarte atención personalizada?`;
        }

        await this.traceRecorder.complete(traceHandle, { success: true, durationMs: Date.now() - start });
        return {
          responseId: `resp_identity_${Date.now()}`,
          organizationId,
          conversationId,
          content: generalReply,
          suggestedActions: ['Explorar oportunidades', 'Agendar una reunión', 'Conocer proyectos'],
          providerMeta: {
            provider: 'deterministic-identity-handler',
            model: 'tier-0-general-recognition',
            promptTokens: 0,
            completionTokens: 0,
            durationMs: Date.now() - start,
          },
          trace: {
            ...traceInfo,
            runtimeId,
            organizationId,
            conversationId,
            createdAt: new Date(),
            policyValidation: { validatedAt: new Date(), policyVersion: '1.1', claimsChecked: 1, violationsDetected: 0 },
          },
        };
      }

      if (generalIntent.type === 'NAME_DISCLOSURE') {
        const declaredName = generalIntent.declaredName;
        const orgName = setup.reasoningContext.tenantIdentity.organizationName || "Pandora's Growth OS";

        // Non-blocking enrichment of lead with self-declared name (Zero privilege elevation)
        if (setup.controlPlaneContext.actorId && setup.controlPlaneContext.actorId.startsWith('lead_')) {
          const leadId = setup.controlPlaneContext.actorId.replace(/^lead_/, '');
          import('@saasfly/db-core')
            .then(async ({ db }) => {
              const { marketingLeads } = await import('@saasfly/db-core');
              const { eq } = await import("@saasfly/db-core");
              await db.update(marketingLeads)
                .set({ name: declaredName, updatedAt: new Date() })
                .where(eq(marketingLeads.id, leadId))
                .catch(() => undefined);
            })
            .catch(() => undefined);
        }

        const reply = `¡Mucho gusto, **${declaredName}**! Es un placer saludarte.\n\nHe tomado nota de tu nombre para dirigirme a ti en esta sesión de ${orgName}.\n\n¿En qué podemos colaborar o en qué proyecto estás interesado/a hoy?`;
        await this.traceRecorder.complete(traceHandle, { success: true, durationMs: Date.now() - start });
        return {
          responseId: `resp_name_disc_${Date.now()}`,
          organizationId,
          conversationId,
          content: reply,
          suggestedActions: ['Explorar proyectos', 'Agendar una reunión'],
          providerMeta: {
            provider: 'deterministic-identity-handler',
            model: 'tier-0-name-disclosure',
            promptTokens: 0,
            completionTokens: 0,
            durationMs: Date.now() - start,
          },
          trace: {
            ...traceInfo,
            runtimeId,
            organizationId,
            conversationId,
            createdAt: new Date(),
            policyValidation: { validatedAt: new Date(), policyVersion: '1.1', claimsChecked: 1, violationsDetected: 0 },
          },
        };
      }

      // ── Deterministic Tenant Pipeline Briefing (OWNER only, 0 tokens) ────
      // El dueño pregunta por ventas/leads/pipeline: se responde con datos
      // reales del CRM del tenant. Sin esto, el LLM inventa métricas o la
      // cobertura de claims bloquea una respuesta que nunca consultó el CRM.
      const isOwnerActor = Boolean(
        (input.controlPlaneContext as any)?.interlocutor?.isBoss ||
          (input.controlPlaneContext as any)?.identity?.isBoss ||
          input.controlPlaneContext.role === 'OWNER',
      );
      if (isOwnerActor) {
        const [{ ExecutiveIntentClassifier }, { TenantPipelineBriefingService }] = await Promise.all([
          import('../executive/intent-classifier'),
          import('../executive/tenant-pipeline-briefing'),
        ]);
        const lastAssistantText = [...(setup.conversationHistory || [])]
          .reverse()
          .find((msg) => msg.role === 'ASSISTANT')?.content || '';
        const isShortFollowUp =
          /^(?:si|sí)\s+(?:hazlo|extrae(?:los|las)?|dame(?:los|las)?|adelante)$/i.test(
            rawUserMsg.trim(),
          ) && /Pipeline\s+.+\s+—\s+CRM/i.test(lastAssistantText);
        const isPipelineQuery =
          ExecutiveIntentClassifier.isTenantPipelineQuery(rawUserMsg) || isShortFollowUp;

        if (isPipelineQuery) {
          const briefing = await TenantPipelineBriefingService.getBriefing({
            organizationId,
            canonicalTenantId,
            topLimit: 5,
          });
          const tenantName =
            setup.reasoningContext.tenantIdentity.organizationName || canonicalTenantId;
          const content = briefing.ok
            ? briefing.content
            : `No pude consultar el CRM de ${tenantName} en este momento (${briefing.error}). No voy a inventar cifras ni estados; revisa la conexión del CRM o inténtalo de nuevo.`;
          await this.traceRecorder.complete(traceHandle, {
            success: true,
            durationMs: Date.now() - start,
          });
          return {
            responseId: `resp_pipeline_${crypto.randomUUID()}`,
            organizationId,
            conversationId,
            content,
            suggestedActions: ['Ver portal', 'Actualizar etapa'],
            providerMeta: {
              provider: 'deterministic-tenant-crm',
              model: 'tenant-pipeline-briefing-v1',
              promptTokens: 0,
              completionTokens: 0,
              durationMs: Date.now() - start,
            },
            trace: {
              ...traceInfo,
              runtimeId,
              organizationId,
              conversationId,
              createdAt: new Date(),
              policyValidation: { validatedAt: new Date(), policyVersion: '1.1', claimsChecked: 1, violationsDetected: 0 },
            },
          };
        }
      }

      await this.traceRecorder.record(traceHandle, {
        type: 'PROVIDER_STARTED',
        metadata: {}
      });

      // Step 5: Invoke the Reasoning Provider
      const providerStartedAt = Date.now();
      const reasoningOutput = await this.provider.generate(reasoningInput);
      const providerMs = Date.now() - providerStartedAt;
      const activeKnowledgeCount = Array.isArray((reasoningInput.reasoningContext as any)?.activeKnowledge)
        ? (reasoningInput.reasoningContext as any).activeKnowledge.length
        : Array.isArray((reasoningInput.reasoningContext as any)?.knowledge)
          ? (reasoningInput.reasoningContext as any).knowledge.length
          : 0;

      await this.traceRecorder.record(traceHandle, {
        type: 'PROVIDER_COMPLETED',
        metadata: {
          provider: { name: reasoningOutput.meta?.provider ?? 'unknown', model: reasoningOutput.meta?.model ?? 'unknown' },
          metrics: {
            durationMs: Date.now() - start,
            providerMs: Number(reasoningOutput.meta?.durationMs ?? providerMs) || providerMs,
            promptTokens: Number(reasoningOutput.meta?.promptTokens ?? 0) || 0,
            completionTokens: Number(reasoningOutput.meta?.completionTokens ?? 0) || 0,
            knowledgeFacts: activeKnowledgeCount,
            outputChars: (reasoningOutput.content ?? '').length,
          },
        }
      });

      // Step 5.5: Surface Proposal Enforcement (Post-LLM Intent Gate)
      if (surfaceName && reasoningOutput.content) {
        const { ProposalEngine } = await import('../onboarding/proposal-engine');
        const { SurfaceRegistry } = await import('../context/surface-definition');
        const { UniversalSecurityGates } = await import('./universal-security-gates');
        
        const surfaceDef = SurfaceRegistry.getSurface(surfaceName);
        let parsedProposal = null;
        try {
          const match = reasoningOutput.content.match(/```json\s*(\{[\s\S]*?\})\s*```/);
          if (match && match[1]) {
            parsedProposal = JSON.parse(match[1]);
          } else {
            parsedProposal = JSON.parse(reasoningOutput.content);
          }
        } catch(e) {
          // If it's not JSON, it might just be conversational, but we should ensure it's not trying to execute.
        }

        if (parsedProposal && parsedProposal.proposalId && parsedProposal.action) {
          const validationResult = ProposalEngine.processProposal(parsedProposal, surfaceDef.allowedActions);
          const postIntentCheck = UniversalSecurityGates.evaluatePostIntentGate(parsedProposal.action, surfaceDef);
          
          if (validationResult.status === 'BLOCKED' || postIntentCheck.blocked) {
            const blockReason = postIntentCheck.blocked ? postIntentCheck.blockReason : validationResult.blockReason;
            await this.traceRecorder.complete(traceHandle, { success: true, durationMs: Date.now() - start });
            return {
              responseId: `blocked_prop_${crypto.randomUUID()}`,
              organizationId,
              conversationId,
              content: `🚫 **Propuesta Bloqueada (Adversarial Gate)**\n\nRazón: \`${blockReason}\`\n\nEl LLM intentó generar una propuesta no válida o fuera del alcance autorizado para esta superficie.`,
              suggestedActions,
              providerMeta: { ...reasoningOutput.meta, durationMs: Date.now() - start },
              trace: {
                ...traceInfo,
                runtimeId,
                organizationId,
                conversationId,
                createdAt: new Date(),
                policyValidation: { validatedAt: new Date(), policyVersion: '1.1', claimsChecked: 1, violationsDetected: 1 },
              },
              policyViolations: [{ code: 'UNAUTHORIZED_CAPABILITY', message: `Proposal Engine Block. Reason: ${validationResult.blockReason || 'PROPOSAL_BLOCKED'}`, severity: 'BLOCK' }],
            };
          }
        }
      }

      // Step 6: Policy Boundary (K12-A29, K12-A30)
      // El output gate usa el mismo techo de canal que el Channel Mesh, y
      // reporta el canal real en la auditoría (antes salía "unknown").
      const policyValidator = new DefaultRuntimePolicyValidator();
      const rawChannel = (input.controlPlaneContext as any)?.channel;
      const outputInterlocutor = (input.controlPlaneContext as any)?.interlocutor || (input.controlPlaneContext as any)?.identity;
      const isTenantOwnerOutput = Boolean(
        outputInterlocutor?.isTenantOwner ||
        String(outputInterlocutor?.role || '').toUpperCase() === 'TENANT_OWNER' ||
        input.controlPlaneContext.role === 'TENANT_OWNER' ||
        setup.reasoningContext.isPlatformTenant === false && Boolean(outputInterlocutor?.isBoss)
      );
      const isExecutiveOutput = !isTenantOwnerOutput && Boolean(
        outputInterlocutor?.isBoss ||
          outputInterlocutor?.isPlatformBoss ||
          input.controlPlaneContext.role === 'OWNER'
      );
      const channelMaxClassification = rawChannel
        ? effectiveCeiling(normalizeHermesChannel(String(rawChannel)), isExecutiveOutput)
        : undefined;
      const policyResult = await policyValidator.validate(
        reasoningOutput,
        setup.reasoningContext,
        RUNTIME_POLICY,
        {
          organizationId,
          controlPlaneContext: input.controlPlaneContext,
          correlationId: traceHandle.traceId,
          channel: rawChannel ? String(rawChannel) : undefined,
          channelMaxClassification,
        }
      );
      const decision: PolicyDecision = policyResult.decision;

      await this.traceRecorder.record(traceHandle, {
        type: decision.action === 'BLOCK' ? 'POLICY_BLOCKED' : (decision.action === 'REWRITE' ? 'POLICY_REWRITTEN' : 'POLICY_VALIDATED'),
        metadata: {
          policy: {
            version: '1.1',
            decision: decision.action,
            violations: decision.violations.map(v => v.code),
          }
        }
      });

      const trace: RuntimeTrace = {
        ...traceInfo,
        runtimeId,
        organizationId,
        conversationId,
        createdAt: new Date(),
        policyValidation: policyResult.trace,
      };

      // Step 7: BLOCK path — K12-A37: no persistence
      if (decision.action === 'BLOCK') {
        console.warn(`[HermesRuntime] POLICY BLOCKED: `, policyResult.violations);
        await this.traceRecorder.complete(traceHandle, { success: true, durationMs: Date.now() - start });
        const violationCodes = policyResult.violations.map(v => v.code);
        const isOperationalClaimBlock = violationCodes.includes('UNSUPPORTED_OPERATIONAL_STATUS');
        const isClaimCoverageBlock = violationCodes.some(
          code => code === 'UNSUPPORTED_CLAIM_COMPOSITION' || code === 'EPISTEMIC_MUTATION_TO_GUARANTEE'
        );
        const blockedContent = isOperationalClaimBlock
          ? 'No tengo datos verificados en este turno sobre el estado operativo, métricas, disponibilidad o incidencias, así que no puedo confirmarlo ni inventarlo. Si quieres, puedo indicarte qué dato hace falta o revisarlo cuando haya una consulta verificada disponible.'
          : isClaimCoverageBlock
            ? 'No puedo responderte con esa afirmación porque no está respaldada por el contrato de hechos vigente y no voy a inventarla. Si es un dato operativo o comercial, lo consulto por el canal autorizado (CRM/portal) o con el equipo.'
            : 'No puedo compartir esa información en este canal porque excede las reglas de divulgación vigentes. Puedo ayudarte con información pública verificada o canalizarte con el equipo.';
        return {
          responseId: `blocked_${crypto.randomUUID()}`,
          organizationId,
          conversationId,
          content: blockedContent,
          suggestedActions,
          providerMeta: { ...reasoningOutput.meta, durationMs: Date.now() - start },
          trace,
          policyViolations: policyResult.violations,
        };
      }

      // Step 8: Atomic persist (ALLOW or REWRITE)
      const assistantMessage = await this.persistTurn(setup, decision.output);

      // Step 8b: Emit Claim Provenance Receipt (Proof of Governed Response - Milestone K26.1)
      let claimProvenanceReceipt: ClaimProvenanceReceipt | undefined = undefined;
      let provenanceDegraded: boolean = false;
      try {
        const intentTier = ClaimContractEngine.determineIntentTier(decision.output);
        if (intentTier !== 'LEVEL_0_CONVERSATIONAL') {
          const signer = new HermesIdentitySigner();
          const receipt = await ClaimContractEngine.generateClaimProvenanceReceipt(
            decision.output,
            canonicalTenantId,
            signer,
            {
              conversationId,
              policyVersion: 'v1.0.4-k26.1',
              explicitTier: intentTier,
            }
          );
          if (receipt) {
            claimProvenanceReceipt = receipt;
          }
        }
      } catch (receiptErr: any) {
        provenanceDegraded = true;
        console.warn('[HermesRuntime] ⚠️ Claim provenance generation failed (audited degradation):', receiptErr?.message);

        // K26.1 Fail-closed security event recording in immutable audit hash-chain
        SecurityAuditLogger.logEvent({
          organizationId,
          eventType: 'PROVENANCE_RECEIPT_DEGRADED',
          severity: 'CRITICAL',
          policyDecision: 'DENY',
          correlationId: `deg_${Date.now()}`,
          metadata: {
            reason: 'HERMES_IDENTITY_SIGNER_FAILURE',
            error: receiptErr?.message || String(receiptErr),
            conversationId,
            action: 'AUDITED_PROVENANCE_DEGRADATION',
          },
        }).catch(err => {
          console.error('[HermesRuntime] Failed to record security event for degraded provenance:', err);
        });
      }

      // Step 8c: Attach to trace & record in trace recorder
      trace.claimProvenanceReceipt = claimProvenanceReceipt;
      if (provenanceDegraded) {
        trace.provenanceDegraded = true;
      }

      await this.traceRecorder.record(traceHandle, {
        type: 'POLICY_VALIDATED',
        metadata: {
          provenance: {
            receiptId: claimProvenanceReceipt?.receiptId,
            tier: claimProvenanceReceipt?.provenanceTier,
            claimsCount: claimProvenanceReceipt?.claims.length ?? 0,
            provenanceDegraded,
          },
        },
      });

      // Step 8d: Journey Auto-Navigation (Milestone K28 — executable journeys)
      // Fire-after-persist, fail-open for the response itself: a journey engine
      // failure NEVER blocks or degrades the governed reply.
      let journeyNavigation: RuntimeResponse['journeyNavigation'] = undefined;
      try {
        const journeyEngine = new JourneyEngine();
        const navResult = await journeyEngine.evaluateAndAdvance({
          organizationId: canonicalTenantId,
          actorId: input.controlPlaneContext.actorId,
          text: input.message?.content || '',
        });
        if (!navResult.skipped) {
          journeyNavigation = {
            advanced: navResult.success,
            journeyId: navResult.journeyId,
            previousStageId: navResult.previousStageId,
            currentStageId: navResult.currentStageId,
            reason: navResult.reason,
          };
          await this.traceRecorder.record(traceHandle, {
            type: 'JOURNEY_ADVANCED',
            metadata: { journeyNavigation },
          });
        }
      } catch (journeyErr: any) {
        console.warn('[HermesRuntime] Journey auto-navigation warning (non-blocking):', journeyErr?.message);
      }

      // Step 8e: Governed User Learning Loop (Asynchronous fire-and-forget)
      // Governed Boundary: Learns ONLY user communication traits into hermesCognitiveProfiles.
      // CANNOT alter, mutate, or inject into platform institutional truth or Claim Contracts.
      const actorUserId = input.controlPlaneContext.identity?.userId || input.controlPlaneContext.actorId;
      if (actorUserId && !actorUserId.startsWith('system_')) {
        const fullHistoryForLearning = [
          ...setup.conversationHistory.map((m: any) => ({
            role: (m.role || 'user').toLowerCase(),
            content: m.content || '',
          })),
          { role: 'user', content: input.message?.content || '' },
          { role: 'assistant', content: decision.output || '' },
        ];
        // Dynamic import to maintain strict architectural decoupling
        import('@saasfly/hermes-core')
          .then(({ HermesLearningLoop }) => {
            return HermesLearningLoop.triggerLearning(actorUserId, fullHistoryForLearning);
          })
          .catch(learnErr => {
            console.warn('[HermesRuntime] Governed learning loop background trigger warning:', learnErr?.message);
          });
      }

      await this.traceRecorder.complete(traceHandle, {
        success: true,
        durationMs: Date.now() - start,
        receiptSummary: claimProvenanceReceipt ? {
          responseHash: claimProvenanceReceipt.responseHash,
          tier: claimProvenanceReceipt.provenanceTier,
          contractVersion: claimProvenanceReceipt.claims[0]?.version,
          signerAddress: claimProvenanceReceipt.agentWalletAddress,
        } : undefined,
      });

      return {
        responseId: assistantMessage.id,
        organizationId,
        conversationId,
        content: decision.output,
        suggestedActions,
        providerMeta: {
          ...reasoningOutput.meta,
          durationMs: Date.now() - start,
          provenanceDegraded: provenanceDegraded || undefined,
        },
        trace,
        claimProvenanceReceipt,
        journeyNavigation,
      };
    } catch (err) {
      if (traceHandle) {
        await this.traceRecorder.complete(traceHandle, {
          success: false,
          durationMs: Date.now() - start,
          errorCode: err instanceof Error ? err.message : 'UNKNOWN',
        });
      }
      throw err;
    }
  }

  // ---------------------------------------------------------------------------
  // PUBLIC: stream() — governed cognitive streaming (K12-A26..A40)
  // ---------------------------------------------------------------------------
  async stream(
    input: RuntimeInput,
    options?: RuntimeStreamOptions,
  ): Promise<AsyncIterable<RuntimeStreamEvent>> {
    const start = Date.now();
    let traceHandle: RuntimeTraceHandle | undefined;

    try {
      const setup = await this.setupCognitiveTurn(input);
      traceHandle = setup.traceHandle;
      const { runtimeId, organizationId, canonicalTenantId, conversationId, reasoningInput, traceInfo, suggestedActions } = setup;

      const streamId = `stream_${crypto.randomUUID()}`;
      const signal = options?.signal;

      const streamingProvider = this.provider as Partial<StreamingReasoningProvider>;
      const canStream = typeof streamingProvider.stream === 'function';
      const self = this;
      const policyValidator = new DefaultRuntimePolicyValidator();

      let sequence = 0;
      const nextSeq = () => sequence++;
      const baseEvent = { streamId, organizationId, conversationId };

      async function* execute(): AsyncIterable<RuntimeStreamEvent> {
        yield { type: 'START', sequence: nextSeq(), responseId: runtimeId, ...baseEvent };
        
        await self.traceRecorder.record(traceHandle!, {
          type: 'STREAM_STARTED',
          metadata: { stream: { chunksReceived: 0, chunksEmitted: 0, cancelled: false, completed: false } }
        });

        let accumulatedContent = '';
        let providerMeta: Partial<RuntimeStreamEvent['providerMeta']> = {};
        let chunksReceived = 0;
        let chunksEmitted = 0;

        try {
          if (canStream && streamingProvider.stream) {
            const reasoningStream = await streamingProvider.stream(reasoningInput, signal);
            for await (const chunk of reasoningStream.chunks) {
              chunksReceived++;
              if (signal?.aborted) {
                await reasoningStream.cancel();
                await self.traceRecorder.record(traceHandle!, {
                  type: 'STREAM_CANCELLED',
                  metadata: { stream: { chunksReceived, chunksEmitted, cancelled: true, completed: false } }
                });
                yield {
                  type: 'ERROR',
                  sequence: nextSeq(),
                  responseId: runtimeId,
                  ...baseEvent,
                  error: { code: 'CANCELLED', message: 'Stream cancelled by client.' },
                };
                return;
              }

              if (chunk.type === 'error') {
                await self.traceRecorder.record(traceHandle!, {
                  type: 'PROVIDER_FAILED',
                  metadata: { errorCode: chunk.error?.code ?? 'UNKNOWN_ERROR' }
                });
                yield {
                  type: 'ERROR',
                  sequence: nextSeq(),
                  responseId: runtimeId,
                  ...baseEvent,
                  error: chunk.error ?? { code: 'PROVIDER_ERROR', message: 'Unknown provider error.' },
                };
                return;
              }

              if (chunk.type === 'delta' && chunk.content) {
                accumulatedContent += chunk.content;
              }

              if (chunk.type === 'done') {
                if (chunk.meta) providerMeta = chunk.meta;
                break;
              }
            }
          } else {
            const output = await self.provider.generate(reasoningInput);
            accumulatedContent = output.content;
            providerMeta = output.meta;
            chunksReceived = 1;
          }
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          await self.traceRecorder.record(traceHandle!, {
            type: 'PROVIDER_FAILED',
            metadata: { errorCode: msg }
          });
          yield {
            type: 'ERROR',
            sequence: nextSeq(),
            responseId: runtimeId,
            ...baseEvent,
            error: { code: 'PROVIDER_ERROR', message: msg },
          };
          return;
        }

        const fakeOutput = { content: accumulatedContent, meta: { provider: 'stream', model: '', promptTokens: 0, completionTokens: 0, durationMs: Date.now() - start } };
        const streamRawChannel = (input.controlPlaneContext as any)?.channel;
        const streamInterlocutor = (input.controlPlaneContext as any)?.interlocutor || (input.controlPlaneContext as any)?.identity;
        const streamTenantOwner = Boolean(
          streamInterlocutor?.isTenantOwner ||
          String(streamInterlocutor?.role || '').toUpperCase() === 'TENANT_OWNER' ||
          input.controlPlaneContext.role === 'TENANT_OWNER' ||
          setup.reasoningContext.isPlatformTenant === false && Boolean(streamInterlocutor?.isBoss)
        );
        const streamIsExecutive = !streamTenantOwner && Boolean(
          streamInterlocutor?.isBoss ||
            streamInterlocutor?.isPlatformBoss ||
            input.controlPlaneContext.role === 'OWNER'
        );
        const streamChannelMax = streamRawChannel
          ? effectiveCeiling(normalizeHermesChannel(String(streamRawChannel)), streamIsExecutive)
          : undefined;
        const policyResult = await policyValidator.validate(
          fakeOutput,
          setup.reasoningContext,
          RUNTIME_POLICY,
          {
            organizationId,
            controlPlaneContext: input.controlPlaneContext,
            correlationId: traceHandle!.traceId,
            channel: streamRawChannel ? String(streamRawChannel) : undefined,
            channelMaxClassification: streamChannelMax,
          }
        );
        const decision: PolicyDecision = policyResult.decision;

        await self.traceRecorder.record(traceHandle!, {
          type: decision.action === 'BLOCK' ? 'POLICY_BLOCKED' : (decision.action === 'REWRITE' ? 'POLICY_REWRITTEN' : 'POLICY_VALIDATED'),
          metadata: {
            policy: {
              version: '1.1',
              decision: decision.action,
              violations: decision.violations.map(v => v.code),
            }
          }
        });

        const trace: Partial<RuntimeTrace> = {
          ...traceInfo,
          runtimeId,
          organizationId,
          conversationId,
          createdAt: new Date(),
          policyValidation: policyResult.trace,
        };

        if (decision.action === 'BLOCK') {
          console.warn(`[HermesRuntime] STREAM POLICY BLOCKED:`, policyResult.violations);
          yield {
            type: 'BLOCKED',
            sequence: nextSeq(),
            responseId: runtimeId,
            ...baseEvent,
            policyViolations: policyResult.violations,
            trace,
          };
          await self.traceRecorder.complete(traceHandle!, { success: true, durationMs: Date.now() - start });
          return;
        }

        const governedContent = decision.output;
        const words = governedContent.split(' ');
        for (let i = 0; i < words.length; i++) {
          chunksEmitted++;
          yield {
            type: 'DELTA',
            sequence: nextSeq(),
            responseId: runtimeId,
            ...baseEvent,
            content: (i === 0 ? '' : ' ') + words[i],
          };
        }

        await self.traceRecorder.record(traceHandle!, {
          type: 'STREAM_COMPLETED',
          metadata: { stream: { chunksReceived, chunksEmitted, cancelled: false, completed: true } }
        });

        const assistantMessage = await self.persistTurn(setup, governedContent);

        yield {
          type: 'COMPLETE',
          sequence: nextSeq(),
          responseId: assistantMessage.id,
          ...baseEvent,
          content: governedContent,
          providerMeta,
          trace,
        };
        await self.traceRecorder.complete(traceHandle!, { success: true, durationMs: Date.now() - start });
      }

      return execute();
    } catch (err) {
      if (traceHandle) {
        await this.traceRecorder.complete(traceHandle, {
          success: false,
          durationMs: Date.now() - start,
          errorCode: err instanceof Error ? err.message : 'UNKNOWN',
        });
      }
      throw err;
    }
  }
}

// ─── Singleton factory for portal/conversation routes ─────────────────────────

let _defaultRuntime: HermesRuntime | null = null;
let _defaultTraceStore: InMemoryRuntimeTraceStore | null = null;

export function getDefaultTraceStore(): InMemoryRuntimeTraceStore {
  if (!_defaultTraceStore) {
    _defaultTraceStore = new InMemoryRuntimeTraceStore();
  }
  return _defaultTraceStore;
}

/**
 * G1 Kill Switch: Check HERMES_ENABLED before invoking any cognitive turn.
 * Returns true if Hermes is allowed to respond.
 *
 * Usage in route handlers:
 *   if (!isHermesEnabled()) return NextResponse.json({ error: 'Hermes is currently unavailable.' }, { status: 503 });
 */
export function isHermesEnabled(): boolean {
  return process.env.HERMES_ENABLED !== 'false';
}

/**
 * G2 Provider Factory:
 * HERMES_REASONING_PROVIDER controls which provider is loaded at runtime.
 *
 * Values:
 *   'ollama'        → OllamaStreamingProvider (production default)
 *   'ollama-stream' → OllamaStreamingProvider (alias, backward-compatible)
 *   'ollama-sync'   → OllamaReasoningProvider (non-streaming, legacy)
 *   'mock'          → MockStreamingProvider (explicit test/dev only)
 *   (unset / unknown) → FATAL throw (Fail-Closed — never silently degrade to mock in production)
 */
export function getDefaultRuntime(): HermesRuntime {
  if (!_defaultRuntime) {
    const providerType = process.env.HERMES_REASONING_PROVIDER as string | undefined;

    let provider: ReasoningProvider;
    if (providerType === 'ollama' || providerType === 'ollama-stream') {
      // Production: streaming provider — supports both respond() and stream()
      provider = new OllamaStreamingProvider({
        baseUrl: process.env.OLLAMA_BASE_URL,
        model: process.env.OLLAMA_MODEL,
      });
    } else if (providerType === 'ollama-sync') {
      // Legacy sync (no streaming) — useful for debugging
      provider = new OllamaReasoningProvider({
        baseUrl: process.env.OLLAMA_BASE_URL,
        model: process.env.OLLAMA_MODEL,
      });
    } else if (providerType === 'mock') {
      // Explicit test/dev mock — must be set intentionally, never a default
      provider = new MockStreamingProvider();
    } else {
      // FAIL-CLOSED: unset or unknown provider is a FATAL configuration error.
      // This was sealed in commit 24b1b0db and must not be reverted.
      // An unknown providerType (including undefined) must never silently degrade.
      throw new Error(`[HermesRuntime] FATAL: HERMES_REASONING_PROVIDER is not configured or invalid (got: ${providerType ?? 'undefined'}). Must be 'ollama', 'ollama-stream', 'ollama-sync', or 'mock'.`);
    }

    const traceRecorder = new DefaultRuntimeTraceRecorder(getDefaultTraceStore());
    _defaultRuntime = new HermesRuntime(provider, undefined, traceRecorder);

  }
  return _defaultRuntime;
}

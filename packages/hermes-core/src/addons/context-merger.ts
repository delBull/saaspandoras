import { HermesAddOnManifest } from './contracts';
import { db } from "@saasfly/db-core";
import { hermesAddonInstallations, hermesKnowledge, hermesKnowledgeRegistry, projects, installedProducts, nexusCollaborators } from "@saasfly/db-core";
import { eq, and, or } from "@saasfly/db-core";
import { KnowledgeDimensionDefinitionRegistry } from '../knowledge/registry';
import { KnowledgeDimension, GovernedKnowledgeItem } from '../knowledge/types';
import { ExecutiveScopeValidator } from '@saasfly/academy-sdk';
import { RuntimeExecutionContext, ClassifiedKnowledgeDocument } from '@saasfly/academy-sdk';
import { SecurityAuditLogger } from '../runtime/security-audit-logger';
import { TenantIpfsVaultService } from '../knowledge/ipfs-vault';
import { ClaimContractEngine } from '../knowledge/claim-contract-engine';
import { SovereignIpfsAlerting } from '../knowledge/ipfs/ipfs-alerting';

/**
 * Tiers que el runtime puede hidratar desde el vault soberano.
 *
 * PUBLIC y TENANT_RESTRICTED: diseñado originalmente (K25 Phase C).
 * INTERNAL_OPERATIONAL: autorizado por el Fundador el 24 nov 2026 para que
 * Hermes pueda explicar su propia arquitectura, límites y academia.
 *
 * CONFIDENTIAL y SECRET quedan FUERA a propósito: son los tiers legales,
 * patrimoniales y de tesorería. No se sirven al LLM (remoto) hasta que exista
 * una ruta de modelo local o una decisión explícita del Fundador.
 */
const HYDRATABLE_KNOWLEDGE_TIERS = new Set(['PUBLIC', 'TENANT_RESTRICTED', 'INTERNAL_OPERATIONAL']);

/**
 * Fail-closed availability check for hydration:
 * If the tenant has ACTIVE hydratable vault artifacts but none could be
 * hydrated, and there is no substantive non-policy DB knowledge, the tenant
 * knowledge must be marked unavailable so the runtime refuses material claims
 * instead of answering from policy/empty rows only.
 */
export function computeKnowledgeUnavailable(params: {
  hydratableRegistryCount: number;
  hydratedCount: number;
  unpurgedRecords: Array<{ content?: unknown; dimension?: unknown }>;
  activePacks: Array<{ content?: unknown; dimension?: unknown; type?: unknown }>;
}): boolean {
  const hasUnpurgedNonPolicy = params.unpurgedRecords.some(
    (r) =>
      typeof r.content === 'string' &&
      r.content.trim().length > 0 &&
      String(r.dimension ?? '').toLowerCase() !== 'policy'
  );
  const hasActiveNonPolicy = params.activePacks.some(
    (p) =>
      typeof p.content === 'string' &&
      p.content.trim().length > 0 &&
      String(p.dimension ?? p.type ?? '').toLowerCase() !== 'policy'
  );
  const hasSubstantive = params.hydratedCount > 0 || hasUnpurgedNonPolicy || hasActiveNonPolicy;
  return params.hydratableRegistryCount > 0 && !hasSubstantive;
}


export interface CoreSecurityContext {
  organizationId: string;
  organizationName?: string;
  projectSlug?: string;
  tenantId: string;
  projectId: string;
  authorizedChannels: string[];
  llmConfig?: {
    baseUrl?: string;
    model?: string;
    apiKey?: string;
  };
}

export interface TenantKnowledge {
  soul: {
    mode: string;
    warmth: string;
    exclusivity: string;
    directness: string;
    informality: string;
  };
  activePacks: any[];
}

export interface DimensionIntelligenceScore {
  dimension: KnowledgeDimension;
  title: string;
  totalClaims: number;
  activeClaims: number;
  pendingClaims: number;
  completenessPercent: number;
}

export interface ConversationContext {
  core: CoreSecurityContext;
  knowledge: any[];
  style: any;
  activeCapabilities: any[];
  intelligenceScores: DimensionIntelligenceScore[];
  /** K27.1 Invariant: True when registered sovereign claim contracts failed retrieval from IPFS */
  knowledgeUnavailable?: boolean;
  diagnostics?: {
    activeAddOns: string[];
    excludedAddOns: { id: string; status: string }[];
  };
}

import { isUuid } from '@saasfly/shared';

export class CognitiveContextBuilder {
  /**
   * Cache corto de hidratación verificada del vault IPFS. La verificación
   * (fetch + sha256 ciphertext + AAD GCM + sha256 plaintext) se repetía en cada
   * turno del mismo tenant aunque el artefacto no hubiera cambiado. La clave
   * incluye cid/ciphertextHash/version/classification: cualquier cambio de
   * artefacto invalida la entrada.
   */
  private static readonly ipfsVerificationCache = new Map<string, { plaintext: string; contentHash: string; expiresAt: number }>();
  private static readonly IPFS_VERIFICATION_TTL_MS = 60_000;

  static async buildEffectiveContext(tenantId: string, contactId: string, inputContext?: { channel?: string; role?: string; permissions?: string[]; identity?: any; interlocutor?: any }): Promise<ConversationContext> {
    const coreContext = await this.buildCoreSecurityContext(tenantId);
    if (inputContext) {
      if (inputContext.channel) (coreContext as any).channel = inputContext.channel;
      if (inputContext.role) (coreContext as any).role = inputContext.role;
      if (inputContext.permissions) (coreContext as any).permissions = inputContext.permissions;
      if (inputContext.identity) (coreContext as any).identity = inputContext.identity;
      if (inputContext.interlocutor) (coreContext as any).interlocutor = inputContext.interlocutor;
      const isTenantOwnerActor = Boolean(
        inputContext.identity?.isTenantOwner || inputContext.interlocutor?.isTenantOwner
      );
      // Tenant owners do NOT inherit platform CONFIDENTIAL clearance; the
      // adapter computes their ceiling from role + permissions within the tenant.
      if (!isTenantOwnerActor && (inputContext.identity?.isBoss || inputContext.interlocutor?.isBoss)) {
        (coreContext as any).clearance = 'CONFIDENTIAL';
      }
    }
    
    // Resolve project identifiers for multi-tenant resilience with org_ normalization
    const cleanSlug = tenantId.replace(/^org_/, '').trim();
    const tenantIsUuid = isUuid(tenantId);
    const [project] = await db
      .select({
        id: projects.id,
        slug: projects.slug,
        title: projects.title,
        orgId: projects.organizationId,
      })
      .from(projects)
      .where(
        or(
          eq(projects.slug, cleanSlug),
          eq(projects.slug, tenantId),
          ...(tenantIsUuid ? [eq(projects.organizationId, tenantId)] : []),
          ...(isUuid(cleanSlug) ? [eq(projects.organizationId, cleanSlug)] : [])
        )
      )
      .limit(1);

    const resolvedSlug = project?.slug || cleanSlug;
    const resolvedOrgId = project?.orgId || tenantId;

    // 1. Fetch Tenant Knowledge (ACTIVE) from hermesKnowledge
    const rawRecords = await db
      .select()
      .from(hermesKnowledge)
      .where(
        or(
          eq(hermesKnowledge.organizationId, tenantId),
          eq(hermesKnowledge.organizationId, cleanSlug),
          eq(hermesKnowledge.organizationId, resolvedSlug),
          ...(isUuid(resolvedOrgId) ? [eq(hermesKnowledge.organizationId, resolvedOrgId)] : [])
        )
      );

    // 1b. Fetch Sovereign IPFS knowledge artifacts from hermesKnowledgeRegistry
    const ipfsRecords = await db
      .select()
      .from(hermesKnowledgeRegistry)
      .where(
        or(
          eq(hermesKnowledgeRegistry.tenantId, tenantId),
          eq(hermesKnowledgeRegistry.tenantId, cleanSlug),
          eq(hermesKnowledgeRegistry.tenantId, resolvedSlug),
          ...(isUuid(resolvedOrgId) ? [eq(hermesKnowledgeRegistry.tenantId, resolvedOrgId)] : [])
        )
      );

    const ipfsVault = new TenantIpfsVaultService();
    const mappedIpfsKnowledge: Array<{
      id: string;
      organizationId: string;
      dimension: string;
      key: string;
      content: string;
      status: string;
      visibility: string;
      classification: string;
      version: number;
    }> = [];

    /** Artefactos hidratados del vault: evita duplicar los que también están en BD. */
    const hydratedArtifactIds = new Set<string>();

    for (const r of ipfsRecords) {
      if (
        r.governanceStatus !== 'ACTIVE' ||
        !HYDRATABLE_KNOWLEDGE_TIERS.has(String(r.classification || '').toUpperCase())
      ) {
        continue;
      }

      let decryptedContent: string | null = null;

      try {
        if (r.backupIpfsCid && r.backupIpfsCid !== r.ipfsCid) {
          ipfsVault.ipfsOrchestrator.registerCidAlias(r.ipfsCid, r.backupIpfsCid);
        }

        // Hidratación verificada: identidad del blob (ciphertext_hash), AAD del
        // artefacto e integridad del plaintext (envelope.contentHash).
        const verificationKey = [
          r.tenantId,
          r.artifactId,
          r.version,
          r.classification || 'PUBLIC',
          r.ipfsCid,
          r.ciphertextHash || '',
        ].join('|');
        const cachedVerification = CognitiveContextBuilder.ipfsVerificationCache.get(verificationKey);
        let verified: { plaintext: string; contentHash: string };
        if (cachedVerification && cachedVerification.expiresAt > Date.now()) {
          verified = { plaintext: cachedVerification.plaintext, contentHash: cachedVerification.contentHash };
        } else {
          verified = await ipfsVault.retrieveVerifiedFromIpfs(
            r.ipfsCid,
            {
              tenantId: r.tenantId,
              artifactId: r.artifactId,
              version: r.version,
              classification: (r.classification || 'PUBLIC') as any,
            },
            r.ciphertextHash,
          );
          if (CognitiveContextBuilder.ipfsVerificationCache.size > 200) {
            const nowMs = Date.now();
            for (const [key, entry] of CognitiveContextBuilder.ipfsVerificationCache.entries()) {
              if (entry.expiresAt <= nowMs) CognitiveContextBuilder.ipfsVerificationCache.delete(key);
            }
          }
          CognitiveContextBuilder.ipfsVerificationCache.set(verificationKey, {
            plaintext: verified.plaintext,
            contentHash: verified.contentHash,
            expiresAt: Date.now() + CognitiveContextBuilder.IPFS_VERIFICATION_TTL_MS,
          });
        }

        // Guarda: un "plaintext" que en realidad es otro sobre cifrado es contenido
        // corrupto (doble cifrado de una migración). Nunca debe llegar al prompt.
        const looksLikeEnvelope =
          verified.plaintext.trimStart().startsWith('{"artifactId"') && verified.plaintext.includes('"ciphertext"');
        if (looksLikeEnvelope) {
          console.warn(`[ContextMerger] ${r.artifactId}: contenido corrupto (sobre anidado). Se omite.`);
          SecurityAuditLogger.logEvent({
            organizationId: r.tenantId,
            eventType: 'RESOURCE_MISMATCH_BLOCKED',
            severity: 'WARN',
            policyDecision: 'DENY',
            correlationId: `nested_envelope_${Date.now()}`,
            artifactId: r.artifactId,
            metadata: { reason: 'NESTED_ENVELOPE_CONTENT', cid: r.ipfsCid },
          }).catch(() => {});
          continue;
        }

        decryptedContent = verified.plaintext;
        hydratedArtifactIds.add(r.artifactId);
      } catch (err: any) {
        const reason = String(err?.message || '');
        const isIntegrityFailure =
          reason.includes('KNOWLEDGE_CIPHERTEXT_HASH_MISMATCH') ||
          reason.includes('KNOWLEDGE_CONTENT_HASH_MISMATCH') ||
          reason.includes('KNOWLEDGE_ENVELOPE_MISMATCH');

        if (isIntegrityFailure) {
          console.warn(`[ContextMerger] 🚨 KNOWLEDGE_INTEGRITY_MISMATCH: ${r.artifactId}. Failing closed.`);
          SecurityAuditLogger.logEvent({
            organizationId: r.tenantId,
            eventType: 'RESOURCE_MISMATCH_BLOCKED',
            severity: 'CRITICAL',
            policyDecision: 'DENY',
            correlationId: `integ_${Date.now()}`,
            artifactId: r.artifactId,
            metadata: {
              reason: 'KNOWLEDGE_INTEGRITY_MISMATCH',
              detail: reason,
              cid: r.ipfsCid,
            },
          }).catch(() => {});

          SovereignIpfsAlerting.notifyIntegrityMismatch({
            tenantId: r.tenantId,
            artifactId: r.artifactId,
            cid: r.ipfsCid,
            expectedHash: r.contentHash,
            receivedHash: 'MISMATCHED',
          }).catch(() => {});
        } else {
          // Fallback fail-closed: exclude pack if IPFS retrieval fails, never fall back to plaintext
          console.warn(`[ContextMerger] 🚨 IPFS_FETCH_FAILED for "${r.artifactId}":`, err?.message);
          SecurityAuditLogger.logEvent({
            organizationId: r.tenantId,
            eventType: 'RESOURCE_MISMATCH_BLOCKED',
            severity: 'WARN',
            policyDecision: 'DENY',
            correlationId: `ipfs_fail_${Date.now()}`,
            artifactId: r.artifactId,
            metadata: {
              reason: 'IPFS_FETCH_FAILED',
              ipfsCid: r.ipfsCid,
              error: err?.message,
              action: 'FAIL_CLOSED_EXCLUSION',
            },
          }).catch((e) => console.error('[ContextMerger] Failed to record audit:', e));
        }

        decryptedContent = null;
      }

      if (decryptedContent) {
        mappedIpfsKnowledge.push({
          id: `ipfs_${r.id}`,
          organizationId: r.tenantId,
          dimension: 'IPFS_SOVEREIGN_VAULT',
          key: `${r.domain || 'DOCUMENT'}: ${r.artifactId}`,
          content: `[IPFS Sovereign Verified: ${r.ipfsCid}]\n${decryptedContent}`,
          status: 'ACTIVE',
          // La visibilidad refleja el tier real: hardcodear PUBLIC degradaba el
          // gate de visibilidad del ContextAdapter para TENANT_RESTRICTED.
          visibility: r.classification || 'PUBLIC',
          classification: r.classification || 'PUBLIC',
          version: r.version,
        });
      }
    }

    // Unión de fuentes: el vault (hidratado y verificado) + los hechos que viven
    // en BD con contenido. Antes se reemplazaba uno por otro, así que hidratar el
    // vault habría ocultado los hechos operativos que ya funcionan.
    const unpurgedRecords = rawRecords.filter(
      (r) =>
        typeof r.content === 'string' &&
        r.content.trim().length > 0 &&
        !hydratedArtifactIds.has(r.key),
    );
    const hydratableRegistryRecords = ipfsRecords.filter(
      (r) =>
        r.governanceStatus === 'ACTIVE' &&
        HYDRATABLE_KNOWLEDGE_TIERS.has(String(r.classification || '').toUpperCase()),
    );

    const knowledgeRecords = mappedIpfsKnowledge.length > 0
      ? [...mappedIpfsKnowledge, ...unpurgedRecords]
      : unpurgedRecords;
    // 1.1 Calculate Intelligence Scores
    const intelligenceScores = this.calculateIntelligenceScores(knowledgeRecords as unknown as any[]);

    // For context-merger, pass ALL records so the ContextAdapter can enforce
    // the ACTIVE-only filter with proper exclusion tracing.
    const tenantKnowledge = await this.getTenantKnowledge(tenantId, knowledgeRecords as unknown as any[], project?.title);

    const hasActiveContract = Boolean(
      ClaimContractEngine.getContract(tenantId) || 
      ClaimContractEngine.getContract(cleanSlug) ||
      ClaimContractEngine.getContract(resolvedSlug)
    );

    const isKnowledgeUnavailable = computeKnowledgeUnavailable({
      hydratableRegistryCount: hydratableRegistryRecords.length,
      hydratedCount: mappedIpfsKnowledge.length,
      unpurgedRecords: unpurgedRecords as unknown as Array<{ content?: unknown; dimension?: unknown }>,
      activePacks: tenantKnowledge.activePacks as unknown as Array<{ content?: unknown; dimension?: unknown; type?: unknown }>,
    });
    
    // 2. Fetch ALL Add-Ons for Tenant from the DB (to determine ACTIVE vs EXCLUDED)
    const records = await db
      .select()
      .from(hermesAddonInstallations)
      .where(
        or(
          eq(hermesAddonInstallations.organizationId, tenantId),
          eq(hermesAddonInstallations.organizationId, cleanSlug),
          eq(hermesAddonInstallations.organizationId, resolvedSlug),
          ...(isUuid(resolvedOrgId) ? [eq(hermesAddonInstallations.organizationId, resolvedOrgId)] : [])
        )
      );

    const activeRecords = records.filter(r => r.status === 'ACTIVE');
    const excludedRecords = records.filter(r => r.status !== 'ACTIVE');

    // Filter and map active add-ons, ensuring capabilities are populated even if snapshot was minimal
    const activeAddOns = activeRecords.map(r => {
      const snap = (r.manifestSnapshot || {}) as unknown as HermesAddOnManifest;
      if (!snap.capabilities || snap.capabilities.length === 0) {
        const capId = r.addonId.replace(/^hermes\.(capability|channel|composite)\./, '');
        return {
          ...snap,
          id: r.addonId,
          name: snap.name || r.addonId,
          version: snap.version || '1.0.0',
          capabilities: [
            {
              id: capId,
              name: r.addonId,
              description: `Capability for ${r.addonId}`
            }
          ]
        } as unknown as HermesAddOnManifest;
      }
      return snap;
    });

    // 3. Resolve Overlays
    const styleOverlay = this.resolveStyleConflicts(tenantKnowledge.soul, activeAddOns);
    const knowledgeOverlay = this.resolveKnowledgeConflicts(tenantKnowledge, activeAddOns);
    
    // 4. Build Effective Runtime (Multi-Tenant Baseline Intelligence Mesh)
    const BASELINE_SEARCH_CAPABILITIES = [
      { id: 'web.extract', description: 'Extracción segura de contenido web' },
      { id: 'web.search', description: 'Búsqueda web estructurada' },
      { id: 'web.crawl', description: 'Rastreo web acotado (máx 50 páginas)' },
      { id: 'seo.audit', description: 'Auditoría SEO técnica y Health Score' },
      { id: 'seo.content', description: 'Análisis de legibilidad y contenido' },
      { id: 'seo.schema', description: 'Validación de Schema.org' },
      { id: 'seo.competitor', description: 'Benchmarking y análisis de competidores' },
      { id: 'seo.geo', description: 'Auditoría de robots AI y visibilidad de IA' },
      { id: 'seo.llms_txt', description: 'Generación canónica de llms.txt' },
      { id: 'research.run_mission', description: 'Misiones de investigación autónoma de mercado' },
      { id: 'communication.whatsapp.dispatch', description: 'Despacho de mensajes y notificaciones operativas vía WhatsApp a colaboradores y leads' },
      { id: 'nexus.tasks.manage', description: 'Coordinación y gestión de tareas y aprobaciones en Nexus Command Center' },
    ];

    const capabilityMap = new Map<string, any>();
    for (const baseCap of BASELINE_SEARCH_CAPABILITIES) {
      capabilityMap.set(baseCap.id, { ...baseCap, requiresHumanApproval: false });
    }

    for (const a of activeAddOns) {
      for (const cap of (a.capabilities || [])) {
        capabilityMap.set(cap.id, {
          ...cap,
          requiresHumanApproval: a.governanceRequirements?.requiresHumanApproval ?? false,
        });
      }
    }

    const allCapabilities = Array.from(capabilityMap.values());

    return {
      core: coreContext,
      knowledge: [...tenantKnowledge.activePacks, ...knowledgeOverlay],
      style: styleOverlay,
      activeCapabilities: allCapabilities,
      intelligenceScores,
      knowledgeUnavailable: isKnowledgeUnavailable,
      diagnostics: {
        activeAddOns: activeRecords.map(r => r.addonId),
        excludedAddOns: excludedRecords.map(r => ({ id: r.addonId, status: r.status }))
      }
    };
  }

  static async getIntelligenceScores(tenantId: string): Promise<DimensionIntelligenceScore[]> {
    // Canonical tenant resolution (fail-closed): accepts slug, 'org_'-prefixed slug or numeric projectId
    const canonical = tenantId?.replace(/^org_/, '').trim();
    let orgKey = canonical;
    if (canonical && /^\d+$/.test(canonical)) {
      const [proj] = await db
        .select({ slug: projects.slug })
        .from(projects)
        .where(eq(projects.id, Number(canonical)))
        .limit(1);
      if (!proj) return this.calculateIntelligenceScores([]);
      orgKey = proj.slug.replace(/^org_/, '').trim();
    }

    const knowledgeRecords = orgKey
      ? await db.select().from(hermesKnowledge).where(eq(hermesKnowledge.organizationId, orgKey))
      : [];

    return this.calculateIntelligenceScores(knowledgeRecords as unknown as any[]);
  }

  private static calculateIntelligenceScores(records: any[]): DimensionIntelligenceScore[] {
    const definitions = KnowledgeDimensionDefinitionRegistry.getAllDefinitions();
    return definitions.map(def => {
      const dimensionRecords = records.filter(r => r.dimension === def.id);
      
      const activeClaimsCount = new Set(dimensionRecords.filter(r => r.status === 'ACTIVE').map(r => r.key)).size;
      const pendingClaimsCount = new Set(dimensionRecords.filter(r => r.status === 'PENDING_REVIEW').map(r => r.key)).size;
      const expectedCount = def.expectedClaims.length;

      let completenessPercent = expectedCount === 0 ? 100 : Math.round((activeClaimsCount / expectedCount) * 100);
      if (completenessPercent > 100) completenessPercent = 100; // Cap at 100%

      return {
        dimension: def.id,
        title: def.title,
        totalClaims: dimensionRecords.length,
        activeClaims: activeClaimsCount,
        pendingClaims: pendingClaimsCount,
        completenessPercent
      };
    });
  }

  private static async buildCoreSecurityContext(tenantId: string): Promise<CoreSecurityContext> {
    if (tenantId === 'pandoras' || tenantId === 'pandoras-core') {
      return {
        organizationId: 'pandoras',
        organizationName: "Pandora's Growth OS",
        projectSlug: 'pandoras',
        tenantId: 'pandoras',
        projectId: 'pandoras_core',
        authorizedChannels: ['whatsapp', 'telegram', 'portal'],
        llmConfig: undefined
      };
    }

    const cleanSlug = tenantId.replace(/^org_/, '').trim();
    const tenantIsUuid = isUuid(tenantId);
    const [project] = await db
      .select()
      .from(projects)
      .where(
        or(
          eq(projects.slug, cleanSlug),
          eq(projects.slug, tenantId),
          ...(tenantIsUuid ? [eq(projects.organizationId, tenantId)] : []),
          ...(isUuid(cleanSlug) ? [eq(projects.organizationId, cleanSlug)] : [])
        )
      )
      .limit(1);

    let llmConfig: any = undefined;

    if (project) {
      const productRecords = await db
        .select()
        .from(installedProducts)
        .where(and(
           eq(installedProducts.projectId, project.id),
           eq(installedProducts.product, 'HERMES')
        ))
        .limit(1);
      const firstProduct = productRecords[0];
      if (firstProduct && firstProduct.config) {
         llmConfig = (firstProduct.config as any).llm;
      }
    }

    const isPandoras = tenantId.toLowerCase() === 'pandoras' || tenantId.toLowerCase() === 'pandoras-core';
    const orgName = project?.title || (tenantId.toLowerCase().includes('snarai') ? "S'Narai" : (isPandoras ? "Pandora's Growth OS" : tenantId));

    return {
      organizationId: project?.organizationId || tenantId,
      organizationName: orgName,
      projectSlug: project?.slug || (!tenantIsUuid ? cleanSlug : (tenantId.toLowerCase().includes('snarai') ? 'snarai' : undefined)),
      tenantId,
      projectId: project?.id?.toString() || 'project_1',
      authorizedChannels: ['telegram', 'whatsapp', 'portal'],
      llmConfig
    };
  }

  private static async getTenantKnowledge(tenantId: string, activeKnowledge: any[], orgName?: string): Promise<TenantKnowledge> {
    const isPandorasCore = tenantId === 'pandoras' || tenantId === 'pandoras-core';
    const finalOrgName = orgName || (tenantId.toLowerCase().includes('snarai') ? "S'Narai" : (isPandorasCore ? "Pandora's Growth OS" : tenantId));

    // ── Build Team Directory (Identity Resolution & Contacts) ──
    let directoryFact: any = null;
    try {
      // Tenant isolation: the global Nexus collaborator directory is platform-scoped data.
      // Never build it for third-party tenants (e.g. snarai), even for a Boss actor.
      const collabs = isPandorasCore ? await db.select().from(nexusCollaborators) : [];
      if (collabs.length > 0) {
        const lines = collabs.map(c => `- ${c.name} (Rol: ${c.role}, Email: ${c.email}, WhatsApp: ${c.whatsappPhone || 'No registrado'}, Discord: ${c.discordUserId || 'No vinculado'})`);
        directoryFact = {
          id: 'tenant_team_directory',
          key: 'directorio_equipo',
          content: 'Directorio oficial de colaboradores del equipo de Pandora:\n' + lines.join('\n'),
          status: 'ACTIVE',
          dimension: 'identity',
          visibility: 'INTERNAL_OPERATIONAL'
        };
      }
    } catch (e) {
      console.warn('[ContextMerger] Failed to fetch team directory:', e);
    }

    const pandorasCorePacks = isPandorasCore ? [
      {
        id: 'pandoras_ecosystem_overview',
        key: 'ecosistema_pandoras_overview',
        content: `DOCTRINA Y ECOSISTEMA DE PANDORA'S GROWTH OS:
1. ¿Qué es Pandora's Growth OS?: Es el sistema operativo soberano institucional para la tokenización de activos del mundo real (RWA), Deal Rooms con firmas notarizadas, gobernanza descentralizada de tesorerías y orquestación cognitiva multi-canal.
2. Fundador y Creador: Creado y liderado por Marco (Fundador, Creador y Jefe Supremo de Pandora's Growth OS, Hermes OS y Nexus).
3. Componentes Fundacionales del Ecosistema:
   - Hermes Cognitive OS: Kernel de inteligencia soberana multi-canal que opera en WhatsApp Business (+52 Master), Telegram Bot, Webhooks y el Portal, con memoria episódica, Sovereign Knowledge Vault en IPFS (K25) y defensas deterministas post-LLM.
   - Nexus Command Center (nexus.pandoras.finance): Consola operativa interna del equipo para coordinar tareas, roles RBAC, aprobación de colaboradores y observabilidad.
   - Deal Rooms (/nexus/rooms): Salas de estructuración y cierre de acuerdos institucionales, generación de contratos con firma digital EIP-191/EIP-712 y emisión de Títulos de Participación notarizados en IPFS.
   - Protocolos y Proyectos RWA: Infraestructura para activos tangibles como S'Narai (Riviera Nayarit), donde cada Título de Propiedad documenta participación económica y derechos según el contrato; no opera bajo fideicomiso ni NOM-151.
   - Channel Mesh & Despachador Multicanal: Integración en vivo con WhatsApp Cloud API y Telegram para interacción con inversionistas, leads y colaboradores.`,
        status: 'ACTIVE',
        dimension: 'overview',
        visibility: 'PUBLIC',
      },
      {
        id: 'hermes_whatsapp_messaging_capability',
        key: 'hermes_capacidades_mensajeria_whatsapp',
        content: `CAPACIDAD OPERATIVA DE MENSAJERÍA POR WHATSAPP:
Hermes está conectado a la API de WhatsApp Cloud de Pandora's (+52 Master) para atender mensajes entrantes.
Límites reales:
1. Hermes puede redactar y PROPONER mensajes para colaboradores o contactos, pero el envío saliente a terceros requiere el Action Gateway / aprobación humana y una herramienta que confirme el despacho.
2. Nunca afirmes que un mensaje fue enviado a un colaborador si no tienes confirmación explícita de la herramienta.
3. En el WhatsApp del número maestro, las órdenes de Marco con prefijo "Anota:", "Guarda:" o "Directiva:" se persisten como notas del Fundador en hermes_knowledge (dimension founder_notes) y quedan disponibles para retomarse en turnos posteriores.`,
        status: 'ACTIVE',
        dimension: 'capabilities',
        visibility: 'INTERNAL_OPERATIONAL',
      },
      {
        id: 'pandoras_developer_suite_overview',
        key: 'pandoras_developer_suite_doctrina',
        content: `SUITE DE DESARROLLADORES Y BIFURCACIÓN DE ONBOARDING:
1. Hub de Desarrolladores Oficial: https://dash.pandoras.finance/developers (también accesible en /developers).
2. Bifurcación Inteligente de Prospectos y Leads:
   - Si el interlocutor es un inversionista, comprador o cliente final: guíalo al Portal Inversor o al Deal Room del proyecto (ej. https://snarai.com o /portal).
   - Si el interlocutor es un desarrollador, agencia, CTO o equipo técnico que busca integrar APIs, SDKs o Webhooks: invítalo de inmediato a la Consola de Desarrolladores en https://dash.pandoras.finance/developers y preséntale la suite:
     * Sandbox Keys automáticas (pk_grow_test_...) para pruebas seguras.
     * Webhook Processor con verificación HMAC SHA-256 en header X-Pandoras-Signature.
     * Hermes A2A (Agent-to-Agent) Interface en /api/v1/hermes/a2a/chat para orquestar bots.
     * Ingestión de eventos en /api/v1/integrations/events y SDK @pandoras/sdk.
     * Hermes Drawer Copilot integrado directamente en la consola web para asistirlos en vivo.`,
        status: 'ACTIVE',
        dimension: 'developers',
        visibility: 'PUBLIC',
      },
    ] : [];

    const activePacks = [
      { id: 'base_faq' },
      { 
        id: 'tenant_identity_header', 
        key: 'tenant_organization_name', 
        content: finalOrgName, 
        status: 'ACTIVE', 
        dimension: 'identity',
        visibility: 'PUBLIC'
      },
      ...pandorasCorePacks,
      ...activeKnowledge.map(k => ({
        id: k.id,
        type: k.dimension,
        key: k.key,
        content: k.content,
        status: k.status,
        visibility: k.visibility || 'PUBLIC',
        dimension: k.dimension,
        classification: k.classification || 'PUBLIC',
      }))
    ];

    if (directoryFact) {
      activePacks.push(directoryFact);
    }

    return {
      soul: {
        mode: isPandorasCore ? 'institutional' : 'standard',
        warmth: isPandorasCore ? 'high' : 'medium',
        exclusivity: isPandorasCore ? 'high' : 'high',
        directness: 'high',
        informality: isPandorasCore ? 'low' : 'low'
      },
      activePacks
    };
  }

  private static resolveStyleConflicts(tenantSoul: any, addOns: HermesAddOnManifest[]) {
    let effectiveStyle: Record<string, any> = { ...(tenantSoul || {}) };

    // Collect all active modes and traits
    const activeModes: string[] = [];
    let highestWarmth: string | null = null;
    let highestExclusivity: string | null = null;
    let lowestPressure: string | null = null;
    let highestDirectness: string | null = null;

    for (const addon of addOns) {
      if (addon.styleOverlay) {
        effectiveStyle = {
          ...effectiveStyle,
          ...addon.styleOverlay,
        };

        if (addon.styleOverlay.mode && !activeModes.includes(addon.styleOverlay.mode)) {
          activeModes.push(addon.styleOverlay.mode);
        }
        if (addon.styleOverlay.warmth === 'high') highestWarmth = 'high';
        if (addon.styleOverlay.exclusivity === 'ultra') highestExclusivity = 'ultra';
        else if (addon.styleOverlay.exclusivity === 'high' && highestExclusivity !== 'ultra') highestExclusivity = 'high';

        if (addon.styleOverlay.pressure === 'none') lowestPressure = 'none';
        else if (addon.styleOverlay.pressure === 'low' && lowestPressure !== 'none') lowestPressure = 'low';

        if (addon.styleOverlay.directness === 'high') highestDirectness = 'high';
      }
    }

    // Synthesize descriptive communication tone composed across all active modes
    const modeLabels: Record<string, string> = {
      institutional_concierge: 'Concierge Patrimonial Institucional VIP',
      family_office_advisor: 'Asesor Patrimonial Especializado (Family Office & Sindicación)',
      trusted_advisor: 'Asesor de Confianza & Educación Patrimonial',
    };

    const toneDescriptors: string[] = [];
    if (activeModes.length > 0) {
      const renderedModes = activeModes.map(m => modeLabels[m] || m).join(' & ');
      toneDescriptors.push(renderedModes);
    } else if (effectiveStyle.mode) {
      toneDescriptors.push(modeLabels[effectiveStyle.mode] || effectiveStyle.mode);
    }

    const warmth = highestWarmth || effectiveStyle.warmth;
    if (warmth === 'high') toneDescriptors.push('calidez alta y empática');

    const exclusivity = highestExclusivity || effectiveStyle.exclusivity;
    if (exclusivity === 'ultra') toneDescriptors.push('máximo nivel de exclusividad y discreción fiduciaria');
    else if (exclusivity === 'high') toneDescriptors.push('alto nivel de exclusividad y discreción');

    const pressure = lowestPressure || effectiveStyle.pressure;
    if (pressure === 'none' || pressure === 'low') toneDescriptors.push('sin presión comercial');

    const directness = highestDirectness || effectiveStyle.directness;
    if (directness === 'high') toneDescriptors.push('comunicación directa y transparente');

    if (toneDescriptors.length > 0) {
      effectiveStyle.tone = toneDescriptors.join(', ');
    }

    return effectiveStyle;
  }

  private static resolveKnowledgeConflicts(tenantKnowledge: any, addOns: HermesAddOnManifest[]) {
    return addOns.flatMap(a => a.knowledgeOverlays || []);
  }
}

export { CognitiveContextBuilder as ContextMerger };

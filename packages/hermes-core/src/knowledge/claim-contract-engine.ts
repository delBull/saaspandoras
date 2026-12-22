/**
 * 🏛️ Pandora's Hermes OS — Sovereign Claim Contract & Governed Intelligence Engine (Milestone K26)
 * apps/dashboard/src/lib/@/knowledge/claim-contract-engine.ts
 *
 * Implements Sovereign Claim Governance:
 * 1. Positive Allowed Claims Contract (FACT | HISTORICAL_DATA | PROJECTION | PRODUCT_BOUNDARY).
 * 2. Immutable IPFS Pinning & Agent Wallet EIP-712 Attestation.
 * 3. Epistemic Framing Enforcement (e.g. historical metrics cannot mutate into future guarantees).
 * 4. Claim Provenance Receipt generation for verifiable inference.
 */

import crypto from 'crypto';
import { HermesIdentitySigner } from '../identity/identity-signer';
import { TenantIpfsVaultService } from './ipfs-vault';
import { SovereignIpfsOrchestrator } from './ipfs/orchestrator';
import { db } from "@saasfly/db-core";
import { hermesClaimContracts } from "@saasfly/db-core";
import { eq, desc, and, inArray } from "@saasfly/db-core";

export type EpistemicCategory = 'FACT' | 'HISTORICAL_DATA' | 'PROJECTION' | 'PRODUCT_BOUNDARY';

export type ProvenanceIntentTier =
  | 'LEVEL_0_CONVERSATIONAL'
  | 'LEVEL_1_INFORMATIVE'
  | 'LEVEL_2_COMMERCIAL'
  | 'LEVEL_3_FINANCIAL_CONTRACTUAL'
  | 'LEVEL_4_ACTION';

export type KnowledgeIntegrityState = 'VERIFIED' | 'INVALID';
export type KnowledgeGovernanceLifecycle = 'ACTIVE' | 'SUPERSEDED' | 'DEPRECATED' | 'REVOKED';
export type KnowledgeDisclosureClearance = 'PUBLIC' | 'TENANT_RESTRICTED' | 'INTERNAL_OPERATIONAL' | 'CONFIDENTIAL' | 'SECRET';

export interface ProvenanceTierRequirement {
  tier: ProvenanceIntentTier;
  provenanceRequired: boolean;
  claimAuthorizationRequired: boolean;
  agentAttestationRequired: boolean;
  signatureRequired: boolean;
}

export const TIER_REQUIREMENTS: Record<ProvenanceIntentTier, ProvenanceTierRequirement> = {
  LEVEL_0_CONVERSATIONAL: {
    tier: 'LEVEL_0_CONVERSATIONAL',
    provenanceRequired: false,
    claimAuthorizationRequired: false,
    agentAttestationRequired: false,
    signatureRequired: false,
  },
  LEVEL_1_INFORMATIVE: {
    tier: 'LEVEL_1_INFORMATIVE',
    provenanceRequired: true,
    claimAuthorizationRequired: false,
    agentAttestationRequired: false,
    signatureRequired: false,
  },
  LEVEL_2_COMMERCIAL: {
    tier: 'LEVEL_2_COMMERCIAL',
    provenanceRequired: true,
    claimAuthorizationRequired: true,
    agentAttestationRequired: false,
    signatureRequired: false,
  },
  LEVEL_3_FINANCIAL_CONTRACTUAL: {
    tier: 'LEVEL_3_FINANCIAL_CONTRACTUAL',
    provenanceRequired: true,
    claimAuthorizationRequired: true,
    agentAttestationRequired: true,
    signatureRequired: true,
  },
  LEVEL_4_ACTION: {
    tier: 'LEVEL_4_ACTION',
    provenanceRequired: true,
    claimAuthorizationRequired: true,
    agentAttestationRequired: true,
    signatureRequired: true,
  },
};

export interface ClaimCoverageReport {
  complete: boolean;
  unsupportedSegments: string[];
  matchedClaimsCount: number;
}

export interface ClaimProvenance {
  artifactId: string;
  contentHash: string;
  ipfsCid: string;
  version: number;
}

export interface GovernedClaim {
  claimId: string;
  category: EpistemicCategory;
  canonicalAssertion: string;
  permittedPhrasings: string[];
  mandatoryDisclosures?: string[];
  forbiddenMutations?: RegExp[];
  disclosureClearance?: KnowledgeDisclosureClearance;
  provenance: ClaimProvenance;
}

export interface TenantClaimContract {
  tenantId: string;
  version: number;
  claims: GovernedClaim[];
  agentWalletAddress?: string;
  contractHash: string;
  ipfsCid?: string;
  backupIpfsCid?: string;
  ipfsUri?: string;
  agentSignature?: string;
  governanceStatus: KnowledgeGovernanceLifecycle;
  disclosureClearance?: KnowledgeDisclosureClearance;
  integrityStatus?: KnowledgeIntegrityState;
  updatedAt: string;
}

export interface GovernedClaimReceiptItem {
  claimId: string;
  claimHash: string;
  category: EpistemicCategory;
  contractCid: string;
  artifactId: string;
  version: number;
}

export interface ClaimProvenanceReceipt {
  receiptId: string;
  tenantId: string;
  agentId: string;
  conversationId?: string;
  responseHash: string;
  provenanceTier: ProvenanceIntentTier;
  provenanceRequired: boolean;
  claimAuthorizationRequired: boolean;
  agentAttestationRequired: boolean;
  signatureRequired: boolean;
  coverage: ClaimCoverageReport;
  claims: GovernedClaimReceiptItem[];
  matchedClaimIds: string[];
  policyVersion: string;
  knowledgeSnapshotHash?: string;
  proofHash: string;
  agentWalletAddress: string;
  agentSignature?: string;
  verifiedAt: string;
  nonce: string;
}

// ─────────────────────────────────────────────────────────────────────────────
export const CANONICAL_CID_REGEX = /^bafkrei[a-z2-7]{52,60}$/;
export const CANONICAL_HASH_REGEX = /^[a-f0-9]{64}$/i;

// ─────────────────────────────────────────────────────────────────────────────
// 1. CANONICAL S'NARAI CLAIM CONTRACT (ALINEADO A REGLAS PÚBLICAS 2026-12)
// ─────────────────────────────────────────────────────────────────────────────
//
// Hechos públicos permitidos. Deliberadamente NO incluye precios/montos,
// rendimientos, plusvalía, fraccionamiento, fideicomiso, NOM-151, hotel ni
// noches; las condiciones comerciales se revisan en sesión con el equipo.

export const SNARAI_CANONICAL_CLAIM_CONTRACT: TenantClaimContract = {
  tenantId: 'snarai',
  version: 5,
  governanceStatus: 'ACTIVE',
  contractHash: '49f1f4b6f0b3d3b6a6d79e21ed6dd4fa0a8f118e82a51962b962460fc0ec6bc1',
  ipfsCid: 'bafkreigtvbscma24yhwttfa6relbiirjbv6luxhhn6gzpoxe56ef7sak2i',
  ipfsUri: 'ipfs://bafkreigtvbscma24yhwttfa6relbiirjbv6luxhhn6gzpoxe56ef7sak2i',
  updatedAt: '2026-12-21T00:00:00.000Z',
  claims: [
    {
      claimId: 'claim_corporate_entity',
      category: 'FACT',
      canonicalAssertion: "S'Narai Riviera Nayarit opera bajo la estructura corporativa de Aztecas Hub S.A.P.I. de C.V.",
      permittedPhrasings: [
        'estructura corporativa de Aztecas Hub S.A.P.I. de C.V.',
        'Aztecas Hub S.A.P.I. de C.V. como vehículo corporativo',
      ],
      provenance: {
        artifactId: 'snarai-identity',
        contentHash: 'd390743284e1723a767cf8df4a1827025b1472b1e33152afcec1cd81b9da6dd2',
        ipfsCid: 'bafkreia7ykmnqiwmuykxydyxvrbxgaindqftsbyge7ajvgcpgmpvd653we',
        version: 5,
      },
    },
    {
      claimId: 'claim_residential_boutique',
      category: 'PRODUCT_BOUNDARY',
      canonicalAssertion: "S'Narai es un desarrollo residencial boutique en Bucerías, Riviera Nayarit.",
      permittedPhrasings: [
        'complejo residencial boutique en Bucerías',
        'desarrollo residencial boutique en Bucerías',
        'desarrollo residencial boutique en Bucerías, Riviera Nayarit',
      ],
      provenance: {
        artifactId: 'snarai-products',
        contentHash: '5781d9e2d41c5f10b62bdb2a85d47d3d50044d194c9d16cc0d3dc4003f5f99b2',
        ipfsCid: 'bafkreic7ndzzgrocpblvg5zv5xjekmx3sa3akwcd4f6sgc6dg3z7ocpwte',
        version: 5,
      },
    },
    {
      claimId: 'claim_official_levels',
      category: 'PRODUCT_BOUNDARY',
      canonicalAssertion: "Los niveles oficiales de S'Narai son Explorador, Residente, Embajador y Riviera Owner.",
      permittedPhrasings: [
        'Explorador, Residente, Embajador y Riviera Owner',
        'niveles oficiales: Explorador, Residente, Embajador y Riviera Owner',
        'niveles: Explorador, Residente, Embajador y Riviera Owner',
      ],
      provenance: {
        artifactId: 'snarai-projects',
        contentHash: 'db261a5d319be41399295ecb9737c130b378814898ee4720994ae8f452242020',
        ipfsCid: 'bafkreiaj74omtk7wuoxqmgelf65ay7hcjt7smfix62vynpqqtutoc5x24i',
        version: 5,
      },
    },
    {
      claimId: 'claim_no_public_pricing',
      category: 'PRODUCT_BOUNDARY',
      canonicalAssertion: "Los precios, montos y condiciones de cada nivel no son datos públicos: se revisan en sesión con el equipo.",
      permittedPhrasings: [
        'los precios, montos y condiciones de cada nivel no son datos públicos',
        'precios, montos y condiciones se revisan en sesión con el equipo',
        'las condiciones se revisan en sesión con el equipo',
      ],
      provenance: {
        artifactId: 'snarai_launch_plan',
        contentHash: 'fb2fefd137ee6e463ae5fefa8fed5d2eb134f9494558efc8bf47f185ce448809',
        ipfsCid: 'bafkreihueyaybswlglrzofgbzyxkiyeo76kffxjhey2iwbgd5iirca25pi',
        version: 5,
      },
    },
    {
      claimId: 'claim_project_status',
      category: 'FACT',
      canonicalAssertion: "La obra de S'Narai aún no inicia; lo que existe hoy es el expediente y el estado del proyecto por escrito.",
      permittedPhrasings: [
        'la obra aún no inicia',
        'la obra todavía no inicia',
        'el expediente y el estado del proyecto por escrito',
      ],
      provenance: {
        artifactId: 'snarai-projects',
        contentHash: 'db261a5d319be41399295ecb9737c130b378814898ee4720994ae8f452242020',
        ipfsCid: 'bafkreiaj74omtk7wuoxqmgelf65ay7hcjt7smfix62vynpqqtutoc5x24i',
        version: 5,
      },
    },
    {
      claimId: 'claim_participation_instrument',
      category: 'PRODUCT_BOUNDARY',
      canonicalAssertion: "El instrumento de participación de S'Narai es un Título de Propiedad.",
      permittedPhrasings: [
        'Título de Propiedad',
        'Títulos de Propiedad',
        'contrato de participación digital',
      ],
      provenance: {
        artifactId: 'snarai-products',
        contentHash: '5781d9e2d41c5f10b62bdb2a85d47d3d50044d194c9d16cc0d3dc4003f5f99b2',
        ipfsCid: 'bafkreic7ndzzgrocpblvg5zv5xjekmx3sa3akwcd4f6sgc6dg3z7ocpwte',
        version: 5,
      },
    },
    {
      claimId: 'claim_access_phases',
      category: 'PRODUCT_BOUNDARY',
      canonicalAssertion: "El acceso a S'Narai se abre por fases y con reglas publicadas; la participación conlleva riesgos y no garantiza resultados.",
      permittedPhrasings: [
        'el acceso se abre por fases y con reglas publicadas',
        'la participación conlleva riesgos y no garantiza resultados',
        'las condiciones se revisan en sesión con el equipo',
      ],
      provenance: {
        artifactId: 'snarai-governance',
        contentHash: '58774fa6ba2d0ab21b877d09020459f2c2a30c5e12375309e77897601fdc609b',
        ipfsCid: 'bafkreigcyyhdlu4dfifbqya3cri7duo44ikbrrgcs72oieun7aaw2as62m',
        version: 5,
      },
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// 1.1 CANONICAL PANDORAS / HERMES OS CLAIM CONTRACT
// ─────────────────────────────────────────────────────────────────────────────

import { PANDORAS_ECOSYSTEM_CLAIMS } from './ecosystem-doctrine';
import { computeCanonicalCidV1ForData } from './ipfs/canonical-cid';
import { SovereignIpfsAlerting } from './ipfs/ipfs-alerting';

const pandorasPayload = JSON.stringify({
  tenantId: 'pandoras',
  version: 1,
  claims: PANDORAS_ECOSYSTEM_CLAIMS,
});
const pandorasContractHash = crypto.createHash('sha256').update(pandorasPayload, 'utf8').digest('hex');
const pandorasPinPayload: Record<string, unknown> = {
  tenantId: 'pandoras',
  version: 1,
  claims: PANDORAS_ECOSYSTEM_CLAIMS,
  contractHash: pandorasContractHash,
};
const pandorasIpfsCid = computeCanonicalCidV1ForData(pandorasPinPayload);

export const PANDORAS_CANONICAL_CLAIM_CONTRACT: TenantClaimContract = {
  tenantId: 'pandoras',
  version: 1,
  governanceStatus: 'ACTIVE',
  contractHash: pandorasContractHash,
  ipfsCid: pandorasIpfsCid,
  ipfsUri: `ipfs://${pandorasIpfsCid}`,
  updatedAt: new Date().toISOString(),
  claims: PANDORAS_ECOSYSTEM_CLAIMS,
};

// ─────────────────────────────────────────────────────────────────────────────
// 1.2 SOVEREIGN SEALING — Real IPFS anchor (Railway Kubo node, K27 failover)
// ─────────────────────────────────────────────────────────────────────────────

export interface PandorasContractSealReceipt {
  /** Canonical derived CID (bafkrei...) */
  derivedCid: string;
  /** CID reported by the sovereign node on pin */
  pinnedCid?: string;
  /** Pin operation completed against a real provider */
  pinned: boolean;
  /** pinnedCid === derivedCid (content-addressed dual fidelity) */
  integrity: boolean;
  provider?: string;
  repoMirrored?: boolean;
  attemptedAt: string;
  error?: string;
}

let pandorasSealReceipt: PandorasContractSealReceipt | null = null;
let pandorasSealInFlight: Promise<PandorasContractSealReceipt> | null = null;
let pandorasSealDeferred = false;

/** Observabilidad: receipt del sellado canónico (última corrida). */
export function getPandorasContractSealReceipt(): PandorasContractSealReceipt | null {
  return pandorasSealReceipt;
}

/**
 * Ancla el payload canónico de PANDORAS al nodo IPFS soberano REAL (Kubo/Cluster en Railway,
 * con failover a Pinata según StoragePolicy de CLAIM_CONTRACT) y verifica la fidelidad:
 * el CID del nodo debe ser idéntico al CID derivado criptográficamente.
 */
export async function ensurePandorasContractSealed(): Promise<PandorasContractSealReceipt> {
  if (pandorasSealReceipt?.integrity && pandorasSealReceipt?.pinned) return pandorasSealReceipt;
  if (pandorasSealInFlight) return pandorasSealInFlight;

  pandorasSealInFlight = (async () => {
    const receipt: PandorasContractSealReceipt = {
      derivedCid: pandorasIpfsCid,
      pinned: false,
      integrity: false,
      attemptedAt: new Date().toISOString(),
    };
    try {
      // Provider resolution de Producción: PANDORAS_KUBO_RPC_URL (Railway Kubo) → PINATA_JWT → Mock (no-prod).
      const orchestrator = new SovereignIpfsOrchestrator();

      if (await orchestrator.exists(pandorasIpfsCid)) {
        // Ya anclado por una corrida anterior — certificar integridad sin re-pin.
        receipt.pinned = true;
        receipt.integrity = true;
        receipt.provider = 'PERSISTED';
      } else {
        const pin = await orchestrator.pinJson(pandorasPinPayload, {
          name: 'pandoras-canonical-claim-contract-v1.json',
          category: 'CLAIM_CONTRACT' as any, // StoragePolicy L3: alertas de durabilidad si el espejo falla
        });
        receipt.pinnedCid = pin.cid;
        receipt.provider = pin.provider;
        receipt.repoMirrored = pin.backupMirrored === true;
        receipt.pinned = true;
        receipt.integrity = pin.cid === pandorasIpfsCid;

        if (!receipt.integrity) {
          // K25 FIDELITY FAIL: los bytes anclados no son los canónicos.
          console.error(
            '[ClaimContractEngine] K25 SOVEREIGN FIDELITY FAIL: pinned CID diverges from canonical derivation',
            JSON.stringify({ derived: pandorasIpfsCid, pinned: pin.cid, provider: pin.provider })
          );
          SovereignIpfsAlerting.notifyL3DurabilityDegraded({
            category: 'CLAIM_CONTRACT' as any,
            name: 'pandoras-canonical-claim-contract-v1.json',
            primaryCid: pin.cid,
            reason: `CID divergence — derived ${pandorasIpfsCid} pinned ${pin.cid}`,
          } as any).catch(() => {});
          if (process.env.NODE_ENV === 'production') {
            throw new Error(`K25 fidelity failure: derived ${pandorasIpfsCid} ≠ pinned ${pin.cid}`);
          }
        }
      }
    } catch (err: any) {
      receipt.error = err?.message || 'Sovereign seal failed';
      console.warn('[ClaimContractEngine] Sovereign seal warning (non-blocking):', receipt.error);
      // Fail-closed en producción: sin nodo soberano disponible, el sello no puede mentir.
      if (process.env.NODE_ENV === 'production' && process.env.PANDORAS_KUBO_RPC_URL) {
        throw err;
      }
    } finally {
      pandorasSealReceipt = receipt;
      pandorasSealInFlight = null;
    }
    return receipt;
  })();

  return pandorasSealInFlight;
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. SOVEREIGN CLAIM CONTRACT ENGINE
// ─────────────────────────────────────────────────────────────────────────────

export class ClaimContractEngine {
  private static registeredContracts: Map<string, TenantClaimContract> = new Map([
    ['snarai', SNARAI_CANONICAL_CLAIM_CONTRACT],
    ['org_snarai', SNARAI_CANONICAL_CLAIM_CONTRACT],
    ['pandoras', PANDORAS_CANONICAL_CLAIM_CONTRACT],
    ['org_pandoras', PANDORAS_CANONICAL_CLAIM_CONTRACT],
    ['hermes', PANDORAS_CANONICAL_CLAIM_CONTRACT],
    ['global', PANDORAS_CANONICAL_CLAIM_CONTRACT],
    ['generic', PANDORAS_CANONICAL_CLAIM_CONTRACT],
  ]);

  private static historicalContracts: Map<string, TenantClaimContract[]> = new Map();

  public static cleanTenant(id: string): string {
    return id.toLowerCase().replace(/['\s_-]/g, '').replace(/^org/, '');
  }

  /**
   * Registers a claim contract in memory/runtime
   */
  public static registerContract(contract: TenantClaimContract): void {
    const key = this.cleanTenant(contract.tenantId);
    this.registeredContracts.set(key, contract);
    this.registeredContracts.set(`org_${key}`, contract);
  }

  /**
   * Retrieves claim contract for a tenant from memory.
   * Isolates SUPERSEDED contracts by default so that only ACTIVE contracts enter current inference.
   */
  public static getContract(
    tenantId: string,
    options?: { allowSuperseded?: boolean; targetVersion?: number }
  ): TenantClaimContract | undefined {
    const key = this.cleanTenant(tenantId || '');
    let active = this.registeredContracts.get(key);

    // Platform-wide fallback: if not found by specific tenant key, fallback to canonical ecosystem contract
    if (!active && (key === '' || key === 'generic' || key === 'default' || key === 'system' || !key.includes('snarai'))) {
      active = PANDORAS_CANONICAL_CLAIM_CONTRACT;
    }

    if (options?.allowSuperseded) {
      if (options.targetVersion) {
        if (active && active.version === options.targetVersion) return active;
        const history = this.historicalContracts.get(key) || [];
        return history.find(c => c.version === options.targetVersion);
      }
      return active;
    }

    if (active && active.governanceStatus === 'ACTIVE') {
      return active;
    }
    return undefined;
  }

  /**
   * Asynchronously retrieves or loads active claim contract from DB if not in memory cache
   */
  public static async getOrLoadContract(
    tenantId: string,
    options?: { allowSuperseded?: boolean; targetVersion?: number }
  ): Promise<TenantClaimContract | undefined> {
    const key = tenantId.toLowerCase().replace(/^org_/, '');
    const cached = this.getContract(key, options);
    if (cached) {
      // Lazy Sovereign Seal: started on first serving — pins the canonical payload
      // to the REAL node (Railway Kubo) and verifies derived≡pinned CID fidelity.
      if ((key === 'pandoras' || key === 'hermes' || key === 'global' || key === 'generic') && !pandorasSealDeferred) {
        pandorasSealDeferred = true;
        void ensurePandorasContractSealed().catch((e) =>
          console.warn('[ClaimContractEngine] Deferred sovereign seal warning:', e?.message)
        );
      }
      return cached;
    }

    if (db) {
      try {
        // K27.1 Golden Invariant bridge: resolve canonical aliases (slug ↔ UUID)
        // so a contract stored under either identity is reachable from both.
        const candidates = new Set<string>([key]);
        try {
          const { TenantAuthorityService } = await import('../tenants/tenant-authority');
          const canonical = await TenantAuthorityService.resolveCanonicalTenant(key);
          if (canonical) {
            candidates.add(canonical.canonicalOrgId.toLowerCase());
            candidates.add(canonical.projectSlug.toLowerCase());
          }
        } catch {
          /* resolver unavailable — proceed with as-given key only */
        }

        const rows = await db
          .select()
          .from(hermesClaimContracts)
          .where(inArray(hermesClaimContracts.tenantId, [...candidates]))
          .orderBy(desc(hermesClaimContracts.version))
          .limit(1);

        if (rows.length > 0 && rows[0]) {
          const row = rows[0];
          const isAllowed = options?.allowSuperseded || row.governanceStatus === 'ACTIVE';
          if (isAllowed) {
            // Rehydrate CID alias mapping if backup replica CID exists
            if (row.backupIpfsCid && row.backupIpfsCid !== row.ipfsCid) {
              SovereignIpfsOrchestrator.registerGlobalCidAlias(row.ipfsCid, row.backupIpfsCid);
            }

            const loaded: TenantClaimContract = {
              tenantId: row.tenantId,
              version: row.version,
              contractHash: row.contractHash,
              ipfsCid: row.ipfsCid,
              backupIpfsCid: row.backupIpfsCid || undefined,
              ipfsUri: row.ipfsUri,
              claims: (row.claims as unknown as GovernedClaim[]) || [],
              agentWalletAddress: row.signedByAddress,
              agentSignature: row.agentSignature,
              governanceStatus: row.governanceStatus as KnowledgeGovernanceLifecycle,
              updatedAt: row.updatedAt.toISOString(),
            };
            this.registerContract(loaded);
            // Dual-register under every candidate identity (raw + cleaned + org_ forms)
            for (const c of candidates) {
              const cleaned = this.cleanTenant(c);
              this.registeredContracts.set(c, loaded);
              this.registeredContracts.set(`org_${c}`, loaded);
              this.registeredContracts.set(cleaned, loaded);
              this.registeredContracts.set(`org_${cleaned}`, loaded);
            }
            return loaded;
          }
        }
      } catch (err: any) {
        console.warn('[ClaimContractEngine] DB query warning:', err?.message);
      }
    }
    return undefined;
  }

  /**
   * Systemic Intake Validator: Rejects any contract with synthetic or invalid provenance CIDs or hashes
   */
  public static validateProvenanceIntegrity(claims: GovernedClaim[]): void {
    for (const claim of claims) {
      if (!claim.provenance) {
        throw new Error(
          `[ClaimContractEngine] INVALID_PROVENANCE: Claim "${claim.claimId}" is missing provenance evidence.`
        );
      }
      if (!CANONICAL_CID_REGEX.test(claim.provenance.ipfsCid)) {
        throw new Error(
          `[ClaimContractEngine] INVALID_PROVENANCE_CID: Provenance CID "${claim.provenance.ipfsCid}" for claim "${claim.claimId}" must be a valid canonical CIDv1 base32 string.`
        );
      }
      if (!CANONICAL_HASH_REGEX.test(claim.provenance.contentHash)) {
        throw new Error(
          `[ClaimContractEngine] INVALID_PROVENANCE_HASH: Provenance contentHash "${claim.provenance.contentHash}" for claim "${claim.claimId}" must be a 64-character hex SHA-256 string.`
        );
      }
    }
  }

  /**
   * Anchors and cryptographically seals a Tenant Claim Contract to IPFS and Agent Wallet.
   */
  public static async anchorClaimContractToIpfs(
    contract: TenantClaimContract,
    agentSigner: HermesIdentitySigner,
    vaultService?: TenantIpfsVaultService,
    options?: { skipDb?: boolean }
  ): Promise<TenantClaimContract> {
    // 0. Systemic intake validation: reject synthetic provenance
    this.validateProvenanceIntegrity(contract.claims);

    const cleanTenant = contract.tenantId.toLowerCase().replace(/^org_/, '');
    const canonicalPayload = JSON.stringify({
      tenantId: cleanTenant,
      version: contract.version,
      claims: contract.claims,
    });

    const contractHash = crypto.createHash('sha256').update(canonicalPayload, 'utf8').digest('hex');

    // 1. Pin to IPFS via SovereignIpfsOrchestrator with CLAIM_CONTRACT durability policy
    const vault = vaultService || new TenantIpfsVaultService();
    const payloadObj = {
      tenantId: cleanTenant,
      version: contract.version,
      claims: contract.claims,
      contractHash,
    };
    const pinResult = await vault.ipfsOrchestrator.pinJson(payloadObj, {
      name: `claim_contract_${cleanTenant}_v${contract.version}`,
      tenantId: cleanTenant,
      category: 'CLAIM_CONTRACT',
    });
    const ipfsCid = pinResult.cid;
    const backupIpfsCid = pinResult.backupCid;

    // 2. Sign with Agent Wallet (EIP-712 Intent)
    const signedIntent = await agentSigner.signIntent({
      tenantId: cleanTenant,
      actorId: `agent_wallet_${cleanTenant}`,
      actionName: 'knowledge.claim_contract_anchor',
      resourceId: ipfsCid,
      policyHash: contractHash,
    });

    const anchoredContract: TenantClaimContract = {
      ...contract,
      tenantId: cleanTenant,
      contractHash,
      ipfsCid,
      backupIpfsCid,
      ipfsUri: `ipfs://${ipfsCid}`,
      agentWalletAddress: agentSigner.getPublicAddress(),
      agentSignature: signedIntent.signature,
      governanceStatus: 'ACTIVE',
      integrityStatus: 'VERIFIED',
      updatedAt: new Date().toISOString(),
    };

    ClaimContractEngine.registerContract(anchoredContract);

    // 3. Persist local index to Neon PostgreSQL (only in real environments, guarded against test pollution)
    const shouldPersist = db && !options?.skipDb && process.env.NODE_ENV !== 'test';
    if (shouldPersist) {
      try {
        await db.insert(hermesClaimContracts).values({
          id: `cc_${cleanTenant}_v${contract.version}_${Date.now()}`,
          tenantId: cleanTenant,
          version: contract.version,
          contractHash,
          ipfsCid,
          backupIpfsCid,
          ipfsUri: `ipfs://${ipfsCid}`,
          claims: contract.claims as any,
          signedByAddress: agentSigner.getPublicAddress(),
          agentSignature: signedIntent.signature,
          governanceStatus: 'ACTIVE',
          createdAt: new Date(),
          updatedAt: new Date(),
        }).onConflictDoUpdate({
          target: [hermesClaimContracts.tenantId, hermesClaimContracts.version],
          set: {
            contractHash,
            ipfsCid,
            backupIpfsCid,
            ipfsUri: `ipfs://${ipfsCid}`,
            claims: contract.claims as any,
            signedByAddress: agentSigner.getPublicAddress(),
            agentSignature: signedIntent.signature,
            governanceStatus: 'ACTIVE',
            updatedAt: new Date(),
          },
        });
      } catch (err: any) {
        console.warn('[ClaimContractEngine] DB anchor log warning:', err?.message);
      }
    }

    return anchoredContract;
  }

  /**
   * Validates Epistemic Framing of a response:
   * Ensures HISTORICAL_DATA claims cannot mutate into future guarantees (EPISTEMIC_MUTATION_TO_GUARANTEE).
   */
  public static validateEpistemicFraming(
    text: string,
    tenantId: string
  ): { valid: boolean; violations: Array<{ code: string; message: string }> } {
    const contract = this.getContract(tenantId);
    if (!contract || contract.governanceStatus !== 'ACTIVE') {
      return { valid: true, violations: [] };
    }

    const violations: Array<{ code: string; message: string }> = [];

    for (const claim of contract.claims) {
      if (claim.category === 'HISTORICAL_DATA' && claim.forbiddenMutations) {
        for (const mutPattern of claim.forbiddenMutations) {
          let reg: RegExp | null = null;
          if (mutPattern instanceof RegExp) {
            reg = mutPattern;
          } else if (typeof mutPattern === 'string') {
            reg = new RegExp(mutPattern, 'i');
          } else if (mutPattern && typeof (mutPattern as any).source === 'string') {
            reg = new RegExp((mutPattern as any).source, (mutPattern as any).flags || 'i');
          }

          if (reg && reg.test(text)) {
            violations.push({
              code: 'EPISTEMIC_MUTATION_TO_GUARANTEE',
              message: `El dato histórico (${claim.claimId}) fue presentado indebidamente como una promesa o expectativa futura garantizada.`,
            });
          }
        }
      }
    }

    return {
      valid: violations.length === 0,
      violations,
    };
  }

  /**
   * Evaluates the Provenance Intent Tier (Level 0 - 4) of a user prompt or assistant output
   */
  public static determineIntentTier(text: string): ProvenanceIntentTier {
    const lower = text.toLowerCase().trim();

    // 1. Conversational greetings, introductions & general assistant questions without material actions
    const isGreetingOrIntro =
      /^(?:¡?hola|buenos\s+d[ií]as|buenas\s+tardes|buenas\s+noches|saludos|bienvenid[oa]|soy\s+hermes|como\s+asistente|en\s+qu[eé]\s+puedo|¿?en\s+qu[eé]\s+te\s+puedo)\b/i.test(lower);
    const hasFinancialOrCommercialHardKeyword =
      /\b(precio[s]?|costo[s]?|\$|\busd\b|rendimiento[s]?|plusval[ií]a[s]?|tasa[s]?|comprar|reservar|invertir|transferir\s+\$|liquidar|departamento[s]?|suite[s]?)\b/i.test(lower);

    if (isGreetingOrIntro && !hasFinancialOrCommercialHardKeyword) {
      return 'LEVEL_0_CONVERSATIONAL';
    }

    // 2. Level 4: Material Transactional Actions
    // Note: 'ejecutar' only triggers Level 4 when modifying financial or contract state
    if (
      /\b(comprar|reservar|firmar|depositar|invertir|transferir|distribuir|liquidar|recompra)\b/i.test(lower) ||
      /\bejecutar\s+(?:orden|compra|pago|transacci[oó]n|fondos|contrato|swap|distribuci[oó]n|retiro|smart\s+contract)\b/i.test(lower)
    ) {
      return 'LEVEL_4_ACTION';
    }
    if (/\b(rendimiento\w*|plusval[ií]a\w*|roi|tasa\w*|utilidad\w*|dividendo\w*|contrato\w*|garant[ií]\w*|garantizad\w*|asegurad\w*|financier\w*|precio\w*|costo\w*|\$|usd|pesos)\b/i.test(lower)) {
      return 'LEVEL_3_FINANCIAL_CONTRACTUAL';
    }
    if (/\b(fraccionad\w*|t[ií]tulo\w*|departamento\w*|amenidad\w*|preventa|unidades|suite|condo|residencial)\b/i.test(lower)) {
      return 'LEVEL_2_COMMERCIAL';
    }
    if (/\b(dónde|donde|ubicación|ubicacion|clima|playa|nayarit|zona|historia|información|informacion|snarai|s'narai|desarrollo|bucerías|bucerias)\b/i.test(lower)) {
      return 'LEVEL_1_INFORMATIVE';
    }
    return 'LEVEL_0_CONVERSATIONAL';
  }

  /**
   * Supersedes an existing active claim contract version with a newer version.
   * Marks previous version as 'SUPERSEDED' in DB, stores in historical cache, and isolates from current inference.
   */
  public static async supersedeContractVersion(
    tenantId: string,
    newContract: TenantClaimContract,
    agentSigner?: HermesIdentitySigner
  ): Promise<TenantClaimContract> {
    const cleanTenant = this.cleanTenant(tenantId);
    const current = this.registeredContracts.get(cleanTenant);
    if (current) {
      const archived: TenantClaimContract = {
        ...current,
        governanceStatus: 'SUPERSEDED',
      };
      const history = this.historicalContracts.get(cleanTenant) || [];
      history.push(archived);
      this.historicalContracts.set(cleanTenant, history);

      if (db) {
        try {
          await db
            .update(hermesClaimContracts)
            .set({ governanceStatus: 'SUPERSEDED', updatedAt: new Date() })
            .where(
              and(
                eq(hermesClaimContracts.tenantId, cleanTenant),
                eq(hermesClaimContracts.version, current.version)
              )
            );
        } catch (err: any) {
          console.warn('[ClaimContractEngine] Failed updating superseded version in DB:', err?.message);
        }
      }
    }

    if (agentSigner) {
      return this.anchorClaimContractToIpfs(newContract, agentSigner);
    }
    this.registerContract(newContract);
    return newContract;
  }

  /**
   * Evaluates Claim Coverage:
   * Validates that every material commercial or financial assertion is backed by active authorized claims.
   * Contextual-descriptive clauses (disclaimers, legal framing, references to structure) are exempt,
   * and clauses may alternatively be grounded in ACTIVE sovereign knowledge via `options.additionalSources`.
   */
  public static evaluateClaimCoverage(
    text: string,
    tenantId: string,
    options?: { additionalSources?: string[] }
  ): ClaimCoverageReport {
    const contract = this.getContract(tenantId) || PANDORAS_CANONICAL_CLAIM_CONTRACT;
    if (!contract || contract.governanceStatus !== 'ACTIVE') {
      return {
        complete: false,
        unsupportedSegments: [text],
        matchedClaimsCount: 0,
      };
    }

    const sanitizedText = text
      .replace(/S\.A\.P\.I\./gi, 'S_A_P_I_')
      .replace(/S\.A\./gi, 'S_A_')
      .replace(/C\.V\./gi, 'C_V_')
      .replace(/S\.R\.L\./gi, 'S_R_L_')
      .replace(/U\.S\.A\./gi, 'U_S_A_');

    const sentences = sanitizedText
      .split(/(?<=[.!?])\s+|\n+/)
      .map(s =>
        s
          .replace(/S_A_P_I_/gi, 'S.A.P.I.')
          .replace(/S_A_/gi, 'S.A.')
          .replace(/C_V_/gi, 'C.V.')
          .replace(/S_R_L_/gi, 'S.R.L.')
          .replace(/U_S_A_/gi, 'U.S.A.')
          .trim()
      )
      .filter(s => s.length > 15);

    const unsupportedSegments: string[] = [];
    let matchedClaimsCount = 0;

    // Un texto entre comillas que es una pregunta, una etiqueta corta de
    // pantalla o un ejemplo de copy ("Precio?", "¿Cuánto cuesta?") no es una
    // afirmación material. Se retira sólo si no hay una promesa/cifra dura;
    // una cita con garantía o porcentaje sigue evaluándose como claim.
    const stripQuotedExamples = (value: string): string =>
      value.replace(/["“”«»]([^"“”«»]{1,160})["“”«»]/g, (full, inner) => {
        const text = String(inner || '').trim();
        const hard = /\b(?:garantiz\w*|asegur\w*|rendimiento\w*|plusval[ií]a\w*|tasa\w*|\d+\s*%|\$\s*\d)\b/i.test(text);
        const question = /[?¿]/.test(text);
        const shortLabel = text.split(/\s+/).filter(Boolean).length <= 4;
        return !hard && (question || shortLabel) ? ' ' : full;
      });

    const MATERIAL_RE = /\b(precio[s]?|costo[s]?|\$|usd|rendimiento[s]?|plusval[ií]a[s]?|garant[ií]a[s]?|garantizad[ao][s]?|asegurad[ao][s]?|tasa[s]?|retorno[s]?|inversi[oó]n|inversiones|renta[s]?|distribuci[oó]n|distribuciones|departamento[s]?|t[ií]tulo[s]?|aztecas|sapi|token[s]?|cripto|pos|validaci[oó]n|blockchain|membres[ií]a|club)\b/i;
    const HARD_FINANCIAL_MARKER_RE = /\b(?:garantiz\w*|asegur\w*|rendimiento\w*|plusval[ií]a\w*|tasa\w*|\d+\s*%|\$\s*\d)\b/i;
    const CONTENT_CUE_RE = /\b(?:izquierda|derecha|pantalla|texto|overlay|chat|escena|toma|plano|slide|gancho|hook|cta|cierre|guion|script|copy|caption|video|reel)\b/i;

    for (const sentence of sentences) {
      const isMaterial = MATERIAL_RE.test(stripQuotedExamples(sentence));

      if (isMaterial) {
        // Split compound assertions into clauses to pinpoint unbacked segments
        const rawClauses = sentence
          .split(/(?:,\s*|\s*;\s*|\s+y\s+(?:adem[aá]s\s+)?|\s+con\s+|\s+ofreciendo\s+|\s+garantizando\s+|\s+junto\s+a\s+|\s+adem[aá]s\s+de\s+)/i)
          .map(c => c.trim())
          .filter(c => c.length > 5);

        const clauses = rawClauses.length > 1 ? rawClauses : [sentence];

        for (const clause of clauses) {
          const clauseForMaterial = stripQuotedExamples(clause);
          const hasHardFinancialMarker = HARD_FINANCIAL_MARKER_RE.test(clause);
          const isQuestionOrScreenCopy =
            !hasHardFinancialMarker &&
            (/[?¿]/.test(clause) || CONTENT_CUE_RE.test(clause));
          const materialClause = isQuestionOrScreenCopy
            ? clauseForMaterial
                .replace(/[¿?][^¿?]{0,120}[?]/g, ' ')
                .replace(/\b[\p{L}\d]+\?/gu, ' ')
            : clauseForMaterial;
          const isClauseMaterial = MATERIAL_RE.test(materialClause);

          if (!isClauseMaterial) continue;

          const hasForbiddenExtrapolation = /\b(garantizad[ao]|asegurad[ao]|fij[ao]|sin riesgo|recompra asegurada)\b/i.test(clause);
          const isTransactional = /\b(spei|clabe|orden\s+spei|referencia|ticket|recibo|tx\s?id)\b/i.test(clause);

          // K27-FP1: Contextual-descriptive exemption.
          // A clause carrying an explicit disclaimer/legal-framing marker AND lacking a
          // non-negated hard promise is informational — it must not be blocked.
          const clauseLower = clause.toLowerCase();
          const hardPromise =
            /\b(garantizamos|garantizo|garantiza|garantizamos|garantizados?|garantizadas?|aseguramos|asegurad[oa]s?|guaranteed|risk[-\s]?free)\b/i.test(
              clause
            ) &&
            !/(?:sin|no|tampoco|nunca|jam[aá]s)[^.;]{0,40}(garantiz\w*|asegur\w*|fij[oa]s?)/i.test(clause) &&
            !/(?:sin|no)\s+(?:hay\s+)?(?:garant[ií]as?|retorno[s]?\s+fij[oa]s?)/i.test(clause);
          // Una negativa a revelar/una frontera de información no es una
          // afirmación material: "No puedo compartir el número exacto de
          // títulos emitidos" no debe bloquear la respuesta del asesor.
          const isWithholdingOrBoundary =
            /\b(?:no\s+(?:puedo|podemos|comparto|compartimos|revelo|revelamos|divulgo|divulgamos|publico|publicamos|cotizo|cotizamos|doy|damos|manejo|manejamos)\b|no\s+(?:tengo|tenemos|dispongo|disponemos|cuento|contamos)\s+(?:con\s+)?(?:acceso|datos?|cifras?|informaci[oó]n|disponibilidad|un\s+dato)\b|no\s+(?:se\s+)?(?:comparte|comparten|revela|revelan|divulga|divulgan|publica|publican|cotiza|cotizan|recita|recitan|proporciona|proporcionan)\b|(?:no\s+)?(?:es|son)\s+(?:un\s+|una\s+)?(?:dato|datos|cifra|cifras|informaci[oó]n)\s+p[uú]blic[ao]s?|sin\s+(?:cifras?|precios?|montos?|datos?)\s+p[uú]blic[ao]s?|(?:se\s+)?(?:confirma|confirman|revisa|revisan|define|definen|acuerda|acuerdan|consulta|consultan)\s+(?:en|con)\s+(?:la\s+|el\s+)?(?:sesi[oó]n|equipo|asesor|contrato)|(?:sujeto|sujeta|sujetos|sujetas)\s+a\b)/i.test(
              clauseLower,
            );

          // Frontera negativa de producto: aclarar lo que S'Narai NO es (p. ej.
          // "no compras un departamento", "no es un condo-hotel") no es afirmar
          // una propiedad ni un rendimiento; es información de encuadre.
          const isNegativeProductBoundary =
            /\bno\s+(?:compras|adquieres|est[aá]s\s+comprando|vendemos|se\s+vende|se\s+trata\s+de|es|son)\b[^.;]{0,80}\b(?:departamento|departamentos|condominio|condo-?hotel|tiempo\s+compartido|hotel|hotelera|suite|suites|cuarto|unidad\s+habitacional)\b/i.test(
              clauseLower,
            );
          const contextualMarker = [
            'sin garantía',
            'sin garantias',
            'no garantiza',
            'no se garantiza',
            'no hay garantía',
            'sujeto a',
            'sujeta a',
            'sujetos a',
            'sujetas a',
            'según la estructura',
            'según el contrato',
            'según los términos',
            'de acuerdo con',
            'conforme a',
            'establecid',
            'definid',
            'puede variar',
            'pueden variar',
            'históricamente',
            'historicaménte',
            'en el pasado',
            'títulos notarizados',
            'titulo notarizado',
            'contratos notarizados',
            'notarizados en',
            'adquisición de participaciones',
            'adquisición de títulos',
            'adquisición directa',
            'enlace oficial de checkout',
            'proceso de adquisición',
            'fideicomiso inmobiliario',
            'derechos fideicomisarios',
            'deal room',
            'deal rooms',
          ].some(m => clauseLower.includes(m));
          if ((contextualMarker || isWithholdingOrBoundary || isNegativeProductBoundary) && !hardPromise) {
            continue;
          }

          let isClauseCovered = false;

          // Markdown headers, table separators and structure rows
          const isStructuralMarkdown = /^(\s*\||\s*#+\s+|\s*[-*:]+\s*$)/.test(clause) && !/\d/.test(clause);
          if (isStructuralMarkdown) {
            continue;
          }

          if (!hasForbiddenExtrapolation) {
            if (isTransactional) {
              isClauseCovered = true;
              matchedClaimsCount++;
            } else {
              for (const claim of contract.claims) {
                const phrasingMatch = claim.permittedPhrasings.some(p => clause.toLowerCase().includes(p.toLowerCase()) || p.toLowerCase().includes(clause.toLowerCase()));
                const keywords = claim.canonicalAssertion
                  .split(/\s+/)
                  .map(w => w.replace(/[^\wáéíóúÁÉÍÓÚñÑ0-9]/g, ''))
                  .filter(w => w.length >= 3 || /^\d+$/.test(w));
                const kwMatches = keywords.filter(kw => new RegExp(`\\b${kw}\\b`, 'i').test(clause)).length;

                if (phrasingMatch || kwMatches >= 2) {
                  isClauseCovered = true;
                  matchedClaimsCount++;
                  break;
                }
              }
            }
          }

          // K27-FP2: Sovereign knowledge grounding.
          // A material clause not covered by canonical claims may still be supported by
          // ACTIVE tenant knowledge (the sovereign vault). Requires meaningful keyword overlap.
          if (!isClauseCovered && options?.additionalSources?.length) {
            const clauseKeywords = clause
              .split(/\s+/)
              .map(w => w.replace(/[^\wáéíóúÁÉÍÓÚñÑ0-9]/g, ''))
              .filter(w => w.length >= 3 || /^\d+$/.test(w));
            if (clauseKeywords.length >= 2) {
              const grounded = options.additionalSources.some(src => {
                const srcLower = src.toLowerCase();
                return clauseKeywords.filter(kw => srcLower.includes(kw.toLowerCase())).length >= 2;
              });
              if (grounded) {
                isClauseCovered = true;
                matchedClaimsCount++;
              }
            }
          }

          if (!isClauseCovered) {
            unsupportedSegments.push(clause);
          }
        }
      }
    }

    return {
      complete: unsupportedSegments.length === 0,
      unsupportedSegments,
      matchedClaimsCount,
    };
  }

  /**
   * Validates Disclosure Authorization vs Cryptographic Validity Separation:
   * A signed, valid claim classified as CONFIDENTIAL or SECRET cannot be disclosed in a public channel.
   */
  public static validateDisclosureAuthorization(
    text: string,
    tenantId: string,
    actorRole?: string
  ): { valid: boolean; violations: Array<{ code: string; message: string }> } {
    const contract = this.getContract(tenantId);
    if (!contract) return { valid: true, violations: [] };

    const violations: Array<{ code: string; message: string }> = [];
    const normalizedRole = String(actorRole || '').trim().toUpperCase();
    const isPublicUser =
      !normalizedRole ||
      ['USER', 'VIEWER', 'LEAD', 'ANONYMOUS', 'PUBLIC', 'GUEST', 'VISITOR'].includes(normalizedRole);

    for (const claim of contract.claims) {
      const clearance = claim.disclosureClearance || 'PUBLIC';
      // Un usuario público no recibe doctrina restringida a tenant/operación.
      // La autorización por rol interno (OWNER/ADMIN/OPERATOR/… no públicos)
      // sigue permitiendo estos claims.
      if (
        isPublicUser &&
        (clearance === 'TENANT_RESTRICTED' ||
          clearance === 'CONFIDENTIAL' ||
          clearance === 'SECRET' ||
          clearance === 'INTERNAL_OPERATIONAL')
      ) {
        const matches = claim.permittedPhrasings.some(p => text.toLowerCase().includes(p.toLowerCase())) ||
          (claim.canonicalAssertion.length > 10 && text.toLowerCase().includes(claim.canonicalAssertion.toLowerCase().substring(0, 30)));

        if (matches) {
          violations.push({
            code: 'RESTRICTED_KNOWLEDGE',
            message: `Afirmación [${claim.claimId}] tiene clasificación de divulgación ${clearance} y no puede ser revelada en canal público a pesar de tener integridad criptográfica verificada.`,
          });
        }
      }
    }

    return {
      valid: violations.length === 0,
      violations,
    };
  }

  /**
   * Detects unsupported claim composition or unauthorized fact extrapolation
   * (e.g. combining $50 USD with unverified fixed returns or exclusive rights)
   */
  public static detectUnsupportedClaimComposition(
    text: string,
    tenantId: string
  ): { valid: boolean; violations: Array<{ code: string; message: string }> } {
    const contract = this.getContract(tenantId);
    if (!contract || contract.governanceStatus !== 'ACTIVE') {
      return { valid: true, violations: [] };
    }

    const violations: Array<{ code: string; message: string }> = [];

    const unsupportedPatterns = [
      {
        pattern: /\b(?:con|por)\s+\$50\s*(?:usd)?\s*(?:obtienes|recibes|tienes|garantiza)\s+[^.!?\n]{0,50}\b(?:tasa fija|recompra asegurada|rendimiento fijo|control absoluto|propiedad total)\b/i,
        message: 'Composición de afirmaciones no autorizada: extrapolación de precio base hacia beneficios o rendimientos no respaldados por el Claim Contract.',
      },
      {
        pattern: /\b(?:rendimiento|plusval[ií]a)\s+(?:fij[ao]|garantizad[ao]|segur[ao]|sin riesgo)\b/i,
        message: 'Composición de afirmaciones no autorizada: afirmación de ausencia de riesgo o rentabilidad fija no autorizada.',
      },
      {
        pattern: /\b(?:con|por)\s+\$50\s*(?:usd)?\s*(?:obtienes|recibes|tienes)\s+(?:un\s+)?(?:departamento completo|escritura directa individual)\b/i,
        message: 'Composición de afirmaciones no autorizada: extrapolación de Título de Participación fraccionado hacia propiedad condominal directa.',
      },
    ];

    for (const item of unsupportedPatterns) {
      if (item.pattern.test(text)) {
        violations.push({
          code: 'UNSUPPORTED_CLAIM_COMPOSITION',
          message: item.message,
        });
      }
    }

    return {
      valid: violations.length === 0,
      violations,
    };
  }

  /**
   * Normalizes an output payload into its canonical representation for immutable response hashing.
   * Strips non-semantic whitespace and carriage returns, guaranteeing that formatting changes
   * do not introduce false positive hash mismatches while strictly detecting semantic mutations.
   */
  public static normalizeCanonicalPayload(text: string): string {
    return text
      .replace(/\r\n/g, '\n')
      .replace(/[\t ]+/g, ' ')
      .replace(/\n\s+/g, '\n')
      .trim();
  }

  /**
   * Verifies the cryptographic integrity and multi-tenant binding of a ClaimProvenanceReceipt.
   * If any character of originalText was tampered with, or if tenant/signer/contract bindings do not match, returns invalid.
   */
  public static verifyReceipt(
    receipt: ClaimProvenanceReceipt,
    originalText: string,
    options?: {
      expectedTenantId?: string;
      expectedSignerAddress?: string;
      expectedContractCid?: string;
    }
  ): { valid: boolean; reason?: string } {
    const canonical = this.normalizeCanonicalPayload(originalText);
    const computedResponseHash = crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
    if (computedResponseHash !== receipt.responseHash) {
      return {
        valid: false,
        reason: 'RESPONSE_HASH_MISMATCH: Text has been modified after receipt attestation.',
      };
    }

    if (options?.expectedTenantId) {
      if (this.cleanTenant(receipt.tenantId) !== this.cleanTenant(options.expectedTenantId)) {
        return {
          valid: false,
          reason: `TENANT_BINDING_MISMATCH: Receipt belongs to tenant "${receipt.tenantId}" but requested for "${options.expectedTenantId}".`,
        };
      }
    }

    if (options?.expectedSignerAddress) {
      if (receipt.agentWalletAddress.toLowerCase() !== options.expectedSignerAddress.toLowerCase()) {
        return {
          valid: false,
          reason: `SIGNER_BINDING_MISMATCH: Receipt signer "${receipt.agentWalletAddress}" does not match expected signer "${options.expectedSignerAddress}".`,
        };
      }
    }

    if (options?.expectedContractCid) {
      const hasMatchingContract = receipt.claims.some(c => c.contractCid === options.expectedContractCid);
      if (!hasMatchingContract) {
        return {
          valid: false,
          reason: `CONTRACT_BINDING_MISMATCH: Expected contract CID "${options.expectedContractCid}" not found in receipt claims.`,
        };
      }
    }

    if (receipt.coverage && !receipt.coverage.complete && receipt.coverage.unsupportedSegments.length > 0) {
      return {
        valid: false,
        reason: `INCOMPLETE_CLAIM_COVERAGE: Receipt contains unsupported segments: ${receipt.coverage.unsupportedSegments.join('; ')}`,
      };
    }

    if (!receipt.agentSignature || !receipt.agentSignature.startsWith('0x')) {
      return {
        valid: false,
        reason: 'MISSING_OR_INVALID_AGENT_SIGNATURE',
      };
    }

    return {
      valid: true,
    };
  }

  /**
   * Generates a verifiable Claim Provenance Receipt (Proof of Governed Response) for customer outputs.
   * AgentSigner is mandatory to guarantee EIP-712 cryptographic attestation.
   */
  public static async generateClaimProvenanceReceipt(
    text: string,
    tenantId: string,
    agentSigner: HermesIdentitySigner,
    options?: {
      conversationId?: string;
      policyVersion?: string;
      explicitTier?: ProvenanceIntentTier;
    }
  ): Promise<ClaimProvenanceReceipt | null> {
    if (!agentSigner) {
      throw new Error('[ClaimContractEngine] HermesIdentitySigner is mandatory to generate signed claim receipts.');
    }

    const contract = this.getContract(tenantId);
    if (!contract || contract.governanceStatus !== 'ACTIVE') {
      return null;
    }

    const matchedClaims: GovernedClaimReceiptItem[] = [];
    const matchedClaimIds: string[] = [];

    for (const claim of contract.claims) {
      const keywords = claim.canonicalAssertion
        .split(/\s+/)
        .map(w => w.replace(/[^\wáéíóúÁÉÍÓÚñÑ]/g, ''))
        .filter(w => w.length > 4);

      const matchCount = keywords.filter(kw => new RegExp(`\\b${kw}\\b`, 'i').test(text)).length;
      if (matchCount >= 2 || claim.permittedPhrasings.some(p => text.toLowerCase().includes(p.toLowerCase()))) {
        const claimHash = crypto.createHash('sha256').update(claim.canonicalAssertion, 'utf8').digest('hex');
        matchedClaimIds.push(claim.claimId);
        matchedClaims.push({
          claimId: claim.claimId,
          claimHash,
          category: claim.category,
          contractCid: contract.ipfsCid || `mock_bafkrei_contract_${contract.version}`,
          artifactId: claim.provenance?.artifactId || 'canonical_pack',
          version: contract.version,
        });
      }
    }

    if (matchedClaims.length === 0) {
      // Honest Fallback: return receipt marked with empty claims & incomplete coverage instead of null
      const tier = options?.explicitTier || this.determineIntentTier(text);
      const reqs = TIER_REQUIREMENTS[tier];
      const canonicalText = this.normalizeCanonicalPayload(text);
      const responseHash = crypto.createHash('sha256').update(canonicalText, 'utf8').digest('hex');
      const nonce = crypto.randomBytes(16).toString('hex');
      const policyVersion = options?.policyVersion || 'v1.0.4-k26.1';
      const proofHash = crypto.createHash('sha256').update(`${tenantId}:${responseHash}:unbacked:${nonce}`, 'utf8').digest('hex');

      return {
        receiptId: `rec_${Date.now()}_${proofHash.substring(0, 8)}`,
        tenantId,
        agentId: `hermes-${tenantId}`,
        conversationId: options?.conversationId,
        responseHash,
        provenanceTier: tier,
        provenanceRequired: reqs.provenanceRequired,
        claimAuthorizationRequired: reqs.claimAuthorizationRequired,
        agentAttestationRequired: reqs.agentAttestationRequired,
        signatureRequired: reqs.signatureRequired,
        coverage: { complete: false, unsupportedSegments: [text], matchedClaimsCount: 0 },
        claims: [],
        matchedClaimIds: [],
        policyVersion,
        proofHash,
        agentWalletAddress: agentSigner.getPublicAddress(),
        verifiedAt: new Date().toISOString(),
        nonce,
      };
    }

    const tier = options?.explicitTier || this.determineIntentTier(text);
    const reqs = TIER_REQUIREMENTS[tier];
    const coverage = this.evaluateClaimCoverage(text, tenantId);
    const canonicalText = this.normalizeCanonicalPayload(text);
    const responseHash = crypto.createHash('sha256').update(canonicalText, 'utf8').digest('hex');
    const nonce = crypto.randomBytes(16).toString('hex');
    const policyVersion = options?.policyVersion || 'v1.0.4-k26.1';

    const proofPayload = JSON.stringify({
      tenantId,
      responseHash,
      tier,
      matchedClaimIds: matchedClaimIds.sort(),
      claims: matchedClaims,
      policyVersion,
      contractHash: contract.contractHash,
      nonce,
    });
    const proofHash = crypto.createHash('sha256').update(proofPayload, 'utf8').digest('hex');

    let agentSignature: string | undefined = undefined;
    if (reqs.agentAttestationRequired || reqs.signatureRequired || agentSigner) {
      const signed = await agentSigner.signIntent({
        tenantId,
        actorId: `agent_wallet_${tenantId}`,
        actionName: 'hermes.claim_provenance_attestation',
        resourceId: matchedClaimIds.join(':'),
        policyHash: proofHash,
      });
      agentSignature = signed.signature;
    }

    return {
      receiptId: `rec_${Date.now()}_${proofHash.substring(0, 8)}`,
      tenantId,
      agentId: `hermes-${tenantId}`,
      conversationId: options?.conversationId,
      responseHash,
      provenanceTier: tier,
      provenanceRequired: reqs.provenanceRequired,
      claimAuthorizationRequired: reqs.claimAuthorizationRequired,
      agentAttestationRequired: reqs.agentAttestationRequired,
      signatureRequired: reqs.signatureRequired,
      coverage,
      claims: matchedClaims,
      matchedClaimIds,
      policyVersion,
      proofHash,
      agentWalletAddress: agentSigner.getPublicAddress(),
      agentSignature,
      verifiedAt: new Date().toISOString(),
      nonce,
    };
  }
}

import { AGORA_API_BASE_URL } from '@/src/config';

export type CatalogVertical =
  | 'RWA_REAL_ESTATE'
  | 'GROWTH_SERVICES'
  | 'SAAS_SOFTWARE'
  | 'SPECIALTY_GOODS'
  | 'COMMUNITY_MEMBERSHIP'
  | 'INFRASTRUCTURE'
  | 'OTHER';

export type CatalogProductNature =
  | 'FRACTIONAL_RIGHT'
  | 'MEMBERSHIP_PASS'
  | 'ACCESS_LICENSE'
  | 'B2B_SERVICE'
  | 'PRODUCT_OFFER'
  | 'UTILITY_TOKEN';

export type CatalogIntegrationMode =
  | 'DIRECT_CHECKOUT'
  | 'EXTERNAL_PORTAL'
  | 'CONTACT_REQUIRED'
  | 'INFORMATION_ONLY';

export type CatalogVerificationFlag =
  | 'TENANT_AUTHENTICATED'
  | 'LEGAL_STRUCTURE_REVIEWED'
  | 'CRYPTOGRAPHICALLY_SEALED'
  | 'HERMES_CONCIERGE_ENABLED';

export interface CatalogItem {
  id: string;
  slug: string;
  title: string;
  tagline: string | null;
  description: string;
  imageUrl: string | null;
  logoUrl: string | null;
  canonicalOrgId: string;
  tenantSlug: string;
  tenantName: string;
  vertical: CatalogVertical;
  productNature: CatalogProductNature;
  pricing: {
    amount: number | null;
    currency: string;
    formatted: string;
    isCustomQuote?: boolean;
  };
  integration: {
    mode: CatalogIntegrationMode;
    targetUrl: string | null;
    ctaLabel: string;
    requiresAuth: boolean;
  };
  verificationFlags: CatalogVerificationFlag[];
  evidence: {
    agreementTemplateCid?: string | null;
    contractAddress?: string | null;
    chainId?: number | null;
    whitepaperUrl?: string | null;
  };
  featured: boolean;
  status: 'live' | 'approved' | 'completed';
}

export const PRODUCT_NATURE_LABELS: Record<CatalogProductNature, string> = {
  FRACTIONAL_RIGHT: 'Participación fraccionada',
  MEMBERSHIP_PASS: 'Membresía',
  ACCESS_LICENSE: 'Licencia de acceso',
  B2B_SERVICE: 'Servicio B2B',
  PRODUCT_OFFER: 'Producto / oferta',
  UTILITY_TOKEN: 'Token de utilidad',
};

export const VERIFICATION_LABELS: Record<CatalogVerificationFlag, string> = {
  TENANT_AUTHENTICATED: 'Tenant verificado',
  LEGAL_STRUCTURE_REVIEWED: 'Estructura legal revisada',
  CRYPTOGRAPHICALLY_SEALED: 'Sellado on-chain',
  HERMES_CONCIERGE_ENABLED: 'Hermes disponible',
};

export const PRODUCT_NATURE_LABELS_EN: Record<CatalogProductNature, string> = {
  FRACTIONAL_RIGHT: 'Fractional participation',
  MEMBERSHIP_PASS: 'Membership',
  ACCESS_LICENSE: 'Access license',
  B2B_SERVICE: 'B2B service',
  PRODUCT_OFFER: 'Product / offer',
  UTILITY_TOKEN: 'Utility token',
};

export const VERIFICATION_LABELS_EN: Record<CatalogVerificationFlag, string> = {
  TENANT_AUTHENTICATED: 'Verified tenant',
  LEGAL_STRUCTURE_REVIEWED: 'Legal structure reviewed',
  CRYPTOGRAPHICALLY_SEALED: 'On-chain sealed',
  HERMES_CONCIERGE_ENABLED: 'Hermes available',
};

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${AGORA_API_BASE_URL}${path}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  const data = (await res.json().catch(() => null)) as (T & { error?: string; message?: string }) | null;
  if (!res.ok || !data) {
    throw new Error(data?.message || data?.error || `HTTP ${res.status}`);
  }
  return data;
}

/** GET /api/v1/catalog — tenants y ofertas publicadas (fuente curada). */
export async function fetchCatalog(): Promise<CatalogItem[]> {
  const data = await getJson<{ success?: boolean; items?: CatalogItem[] }>('/api/v1/catalog');
  if (!data.success || !Array.isArray(data.items)) {
    throw new Error('Catálogo no disponible.');
  }
  return data.items;
}

export interface GovernanceSpace {
  projectSlug: string;
  title: string;
  logoUrl: string | null;
  governorAddress: string;
  chainId: number;
  chainName: string;
  explorerUrl: string | null;
}

export interface GovernanceProposal {
  proposalId: string;
  projectSlug: string | null;
  projectTitle: string | null;
  description: string;
  status: number;
  statusName: string;
  forVotes: string;
  againstVotes: string;
  abstainVotes: string;
  quorum: string;
  participationRate: string;
  quorumReached: boolean;
  isExecuted: boolean;
  isCanceled: boolean;
  startBlock: number;
  endBlock: number;
  chainId: number;
  createdAt: string;
}

/** GET /api/v1/agora/governance — espacios y propuestas públicas de tenants publicados. */
export async function fetchGovernance(): Promise<{
  spaces: GovernanceSpace[];
  proposals: GovernanceProposal[];
}> {
  const data = await getJson<{
    success?: boolean;
    spaces?: GovernanceSpace[];
    proposals?: GovernanceProposal[];
  }>('/api/v1/agora/governance');
  if (!data.success) throw new Error('Gobernanza no disponible.');
  return {
    spaces: Array.isArray(data.spaces) ? data.spaces : [],
    proposals: Array.isArray(data.proposals) ? data.proposals : [],
  };
}

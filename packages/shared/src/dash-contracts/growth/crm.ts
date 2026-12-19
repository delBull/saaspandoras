/**
 * 📦 Dash Contracts — Growth CRM & Lead Pipeline
 * src/lib/dash-contracts/growth/crm.ts
 */

export type LeadStage = 'DISCOVERY' | 'QUALIFIED' | 'PRESENTATION' | 'NEGOTIATION' | 'CLOSED_WON' | 'CLOSED_LOST';

export interface TenantLeadDTO {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  stage: LeadStage;
  source: string;
  assignedAgent?: string;
  score: number;
  tags: string[];
  /** Vertical de captura normalizada (`HERMES` | `GROWTH` | `RWA`) si se conoce. */
  vertical?: string | null;
  estimatedValue?: number;
  lastInteractionAt?: string;
  createdAt: string;
  /** Consentimiento para contacto comercial (LFPDPPP). */
  consent?: boolean;
  quality?: string;
  lastAction?: string | null;
  nextStep?: string | null;
  nextStepDueAt?: string | null;
  ownerCollaboratorId?: number | null;
  ownerName?: string | null;
  /** Notas libres del seguimiento (metadata.notes). */
  notes?: string | null;
}

export interface GetPipelineResponseDTO {
  leads: TenantLeadDTO[];
  stages: Array<{ id: LeadStage; label: string; count: number; totalValue: number }>;
}

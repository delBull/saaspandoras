-- ════════════════════════════════════════════════════════════════════════════════
-- 0133 · Auto-aprobación de agentes A2A por política (variante A)
--
-- Contexto: cada alta de agente requería una intervención del owner. La política
-- `a2a-auto-approval` aprueba SOLO el primer agente de un colaborador ya vetado
-- (permiso `developer`), con wallet verificada y capacidades de lectura/acción
-- acotada. Todo lo demás sigue pasando por la bandeja humana.
--
-- Aditivo: no reescribe filas existentes.
-- ════════════════════════════════════════════════════════════════════════════════

-- 1. Los agentes A2A ahora caducan (90 días por defecto). Antes vivían para siempre.
ALTER TABLE hermes_agents ADD COLUMN IF NOT EXISTS expires_at timestamptz;
CREATE INDEX IF NOT EXISTS hermes_agents_expires_idx ON hermes_agents (expires_at)
  WHERE is_active = true;

-- 2. Wallet verificada del colaborador (prueba de control de la llave).
ALTER TABLE nexus_collaborators ADD COLUMN IF NOT EXISTS verified_wallet_address varchar(64);
ALTER TABLE nexus_collaborators ADD COLUMN IF NOT EXISTS wallet_verified_at timestamptz;

-- 3. Trazabilidad de la decisión: quién la tomó y bajo qué política.
ALTER TABLE agent_a2a_requests ADD COLUMN IF NOT EXISTS policy_version varchar(32);
-- 'AGENT' = alta de agente · 'EXPANSION' = petición de más agentes / más días.
ALTER TABLE agent_a2a_requests ADD COLUMN IF NOT EXISTS kind varchar(16) NOT NULL DEFAULT 'AGENT';
ALTER TABLE agent_a2a_requests ADD COLUMN IF NOT EXISTS escalation jsonb;

-- Una sola ampliación viva por persona (evita spam de solicitudes).
CREATE UNIQUE INDEX IF NOT EXISTS agent_a2a_requests_pending_escalation_unique
  ON agent_a2a_requests (collaborator_id)
  WHERE status = 'PENDING' AND kind = 'EXPANSION';

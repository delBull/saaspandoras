-- ════════════════════════════════════════════════════════════════════════════════
-- 0131 · Identidad A2A autoservicio (ADR-021 fase 4)
--
-- Contexto: el Developer Hub sólo emitía claves `nxk_` (delegación de Nexus).
-- Un agente A2A externo necesita OTRA identidad: `hermes_agents` (agent_id +
-- wallet + secreto HMAC propio + capacidades). Sin esto, cualquier mensaje moría
-- en CAPABILITY_DENIED porque `capabilities` nacía vacío.
--
-- Aditivo y reversible: no toca filas existentes.
-- ════════════════════════════════════════════════════════════════════════════════

-- 1. Tenant del agente: sin esto una capability valía en TODOS los tenants.
ALTER TABLE hermes_agents ADD COLUMN IF NOT EXISTS canonical_org_id varchar(256);

CREATE INDEX IF NOT EXISTS hermes_agents_org_idx
  ON hermes_agents (canonical_org_id, is_active);

-- 2. Solicitudes de alta de agente (las aprueba el owner/admin).
CREATE TABLE IF NOT EXISTS agent_a2a_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collaborator_id integer NOT NULL,
  canonical_org_id varchar(256) NOT NULL,
  agent_id varchar(255) NOT NULL,
  name varchar(255) NOT NULL,
  wallet_address varchar(255) NOT NULL,
  capabilities jsonb NOT NULL DEFAULT '[]'::jsonb,
  status varchar(16) NOT NULL DEFAULT 'PENDING',
  requested_by varchar(255) NOT NULL,
  decided_by varchar(255),
  decided_at timestamptz,
  decision_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS agent_a2a_requests_collab_idx
  ON agent_a2a_requests (collaborator_id, created_at);
CREATE INDEX IF NOT EXISTS agent_a2a_requests_status_idx
  ON agent_a2a_requests (status, created_at);

-- Una sola solicitud viva por persona y agentId (evita spam de solicitudes).
CREATE UNIQUE INDEX IF NOT EXISTS agent_a2a_requests_pending_unique
  ON agent_a2a_requests (collaborator_id, lower(agent_id))
  WHERE status = 'PENDING';

-- 3. Límites por agente A2A (ventanas fijas con reinicio perezoso).
CREATE TABLE IF NOT EXISTS a2a_agent_limits (
  agent_id varchar(255) PRIMARY KEY,
  max_messages_per_hour integer NOT NULL DEFAULT 120,
  max_messages_per_day integer NOT NULL DEFAULT 1000,
  used_this_hour integer NOT NULL DEFAULT 0,
  used_today integer NOT NULL DEFAULT 0,
  hour_window_start timestamptz,
  day_window_start timestamptz,
  suspended_at timestamptz,
  suspend_reason text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

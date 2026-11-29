-- ════════════════════════════════════════════════════════════════════════════════
-- 0134 · Cupo de agentes A2A por colaborador
--
-- Base: 2 agentes activos (variante A). Una ampliación aprobada por un humano
-- sube el cupo; nunca se sube solo. Aditivo.
-- ════════════════════════════════════════════════════════════════════════════════

ALTER TABLE nexus_collaborators ADD COLUMN IF NOT EXISTS agent_quota integer NOT NULL DEFAULT 2;

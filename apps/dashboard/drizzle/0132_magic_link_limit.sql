-- ════════════════════════════════════════════════════════════════════════════════
-- 0132 · Cuota de magic link compartida entre instancias
--
-- El endpoint `/api/v1/portal/magic-link` limitaba en memoria del proceso:
-- 3/correo/día y 10/IP/día. En serverless cada instancia tiene su propio mapa,
-- así que el límite real se multiplicaba por el número de instancias (y se
-- reiniciaba en cada deploy).
--
-- Aditivo: nadie más escribe en esta tabla.
-- ════════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS portal_magic_link_limits (
  -- 'email:<sha256>' | 'ip:<valor>'
  limit_key varchar(120) PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS portal_magic_link_limits_updated_idx
  ON portal_magic_link_limits (updated_at);

-- Configuración de publicación por pieza y por plataforma.
-- Aditivo: agrega una columna, no toca las existentes.
ALTER TABLE "content_calendar_items"
  ADD COLUMN IF NOT EXISTS "publish_config" jsonb;

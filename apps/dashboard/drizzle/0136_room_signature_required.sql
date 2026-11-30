-- Documentos de lectura (pitch, memorándum): se abren con NDA pero no se firman.
-- Sin esto, un inversionista podía "aceptar la propuesta" y la sala pasaba a
-- SIGNED por una firma que no era un contrato.
ALTER TABLE "nexus_deal_rooms"
  ADD COLUMN IF NOT EXISTS "signature_required" boolean NOT NULL DEFAULT true;

-- Rol por tenant: una persona puede tener distinto rol en cada proyecto sin
-- duplicar su fila en nexus_collaborators (email único global).
ALTER TABLE "project_collaborators"
  ADD COLUMN IF NOT EXISTS "role" varchar(32);

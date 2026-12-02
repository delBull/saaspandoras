-- Seguimiento comercial: responsable, próximo paso y su fecha.
-- Sin esto el pipeline no se puede operar (ni recordar) desde Nexus.
ALTER TABLE "marketing_leads"
  ADD COLUMN IF NOT EXISTS "owner_collaborator_id" integer REFERENCES "nexus_collaborators"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "next_step" varchar(255),
  ADD COLUMN IF NOT EXISTS "next_step_due_at" timestamp with time zone;

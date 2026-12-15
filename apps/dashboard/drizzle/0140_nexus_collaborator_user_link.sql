-- Puente explícito entre un colaborador de Nexus y su usuario de la app.
--
-- Por qué: la Agenda Soberana (`scheduling_slots` + `scheduling_bookings`) y
-- Nexus (`meetings`) son dos almacenes distintos. El puente que usaba el código
-- era el correo, y falla cuando la persona existe en `users` con un id de wallet
-- y sin correo —que es justo el caso de la agenda pública (/schedule/pandoras).
--
-- Aditivo y nullable: ninguna consulta existente cambia de comportamiento y la
-- resolución del código cae al correo cuando la columna está vacía.
ALTER TABLE "nexus_collaborators"
  ADD COLUMN IF NOT EXISTS "user_id" varchar(255) REFERENCES "users"("id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "nexus_collaborators_user_id_idx"
  ON "nexus_collaborators" ("user_id");

-- Watchlist LinkedIn para comentarios asistidos (Pandora's).
-- Aditivo: tabla nueva, sin tocar engagement_targets/drafts.
CREATE TABLE IF NOT EXISTS "engagement_watchlist" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "canonical_org_id" text NOT NULL,
  "kind" text NOT NULL DEFAULT 'account' CHECK ("kind" IN ('account','search')),
  "name" text NOT NULL,
  "segment" text,
  "company" text,
  "role" text,
  "profile_url" text,
  "search_url" text,
  "topics" text,
  "priority" text NOT NULL DEFAULT 'media' CHECK ("priority" IN ('alta','media','baja')),
  "status" text NOT NULL DEFAULT 'active' CHECK ("status" IN ('active','paused')),
  "last_checked_at" timestamptz,
  "last_comment_url" text,
  "notes" text,
  "created_by" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("canonical_org_id", "kind", "name")
);

CREATE INDEX IF NOT EXISTS "engagement_watchlist_org_status_idx"
  ON "engagement_watchlist" ("canonical_org_id", "status", "priority", "created_at");

-- Búsquedas guardadas (URLs reales de búsqueda de contenido de LinkedIn con
-- filtro de última semana). No son cuentas inventadas: son las consultas que
-- Marco abre para encontrar el hilo semanal.
INSERT INTO "engagement_watchlist"
  (canonical_org_id, kind, name, segment, search_url, topics, priority, created_by, notes)
VALUES
  ('pandoras', 'search', 'Family office · reporting a comité',
   'Family office / multi-family office',
   'https://www.linkedin.com/search/results/content/?keywords=family%20office%20portfolio%20reporting%20committee&datePosted=%22past-week%22&sortBy=%22date_posted%22',
   'reporteo, comité, consolidación', 'alta', 'seed:pandoras',
   'Abrir en desktop. Buscar autor persona, conversación real y algo que añadir con dato propio.'),
  ('pandoras', 'search', 'Multi-family office · consolidación multi-activo',
   'Multi-family office',
   'https://www.linkedin.com/search/results/content/?keywords=multi-family%20office%20consolidated%20reporting&datePosted=%22past-week%22&sortBy=%22date_posted%22',
   'reporteo multi-activo, reconciliación', 'alta', 'seed:pandoras',
   'Criterio: autor persona, no página de marca; últimos 7 días.'),
  ('pandoras', 'search', 'Wealth management · cambio de administrador',
   'RIA / wealth management',
   'https://www.linkedin.com/search/results/content/?keywords=wealth%20management%20operations%20reconciliation&datePosted=%22past-week%22&sortBy=%22date_posted%22',
   'operaciones, reconciliación, cambio de administrador', 'media', 'seed:pandoras',
   'Buscar operaciones/reporting, no captación.'),
  ('pandoras', 'search', 'RIA operations · client reporting',
   'RIA operations',
   'https://www.linkedin.com/search/results/content/?keywords=RIA%20operations%20client%20reporting&datePosted=%22past-week%22&sortBy=%22date_posted%22',
   'reporteo al cliente, procesos', 'media', 'seed:pandoras',
   'Evitar anuncios de contratación y posts de eventos.'),
  ('pandoras', 'search', 'Asset manager · due diligence y expediente',
   'Asset manager / fondo',
   'https://www.linkedin.com/search/results/content/?keywords=asset%20manager%20due%20diligence%20reporting&datePosted=%22past-week%22&sortBy=%22date_posted%22',
   'due diligence, evidencia, riesgo', 'media', 'seed:pandoras',
   'Si el hilo habla de dinero o riesgo, separar lo que se sabe de lo que se supone.'),
  ('pandoras', 'search', 'Head of operations · family office technology',
   'Head of operations / family office tech',
   'https://www.linkedin.com/search/results/content/?keywords=head%20of%20operations%20family%20office%20reporting&datePosted=%22past-week%22&sortBy=%22date_posted%22',
   'operaciones, sistemas, datos', 'baja', 'seed:pandoras',
   'Complemento para semanas sin candidato en las búsquedas principales.')
ON CONFLICT (canonical_org_id, kind, name) DO NOTHING;

-- Cuentas iniciales: organizaciones reales citadas en
-- docs/PROSPECCION-PRIMER-CONTACTO.md (Form ADV público). Sin perfil LinkedIn
-- inventado; el formulario del portal permite pegar la URL real al verificarla.
INSERT INTO "engagement_watchlist"
  (canonical_org_id, kind, name, segment, company, role, search_url, topics, priority, created_by, notes)
VALUES
  ('pandoras', 'account', 'Custos Family Office',
   'Family office · Austin, TX', 'Custos Family Office, LLC',
   'Chief Compliance Officer: Mitchell Herr',
   'https://www.linkedin.com/search/results/people/?keywords=Custos%20Family%20Office',
   'reporteo, compliance, operaciones', 'alta', 'seed:pandoras',
   'Fuente pública: Form ADV Parte 2A (14 mar 2026), CRD 294025. Verificar perfil antes de conectar o comentar.'),
  ('pandoras', 'account', 'Journey Wealth Management · FSM Wealth Advisors',
   'RIA / family office externalizado · Cleveland, OH', 'FSM Wealth Advisors, LLC',
   'family office de sus clientes',
   'https://www.linkedin.com/search/results/people/?keywords=Journey%20Wealth%20Management%20FSM%20Wealth%20Advisors',
   'operaciones, reporteo al cliente', 'media', 'seed:pandoras',
   'Form ADV Parte 2A (30 mar 2026), CRD 298904; no asigna capital propio.'),
  ('pandoras', 'account', 'Bourke Wealth Management',
   'RIA con family office concierge · Santa Barbara, CA', 'Bourke Wealth Management',
   'servicio administrativo',
   'https://www.linkedin.com/search/results/people/?keywords=Bourke%20Wealth%20Management',
   'operaciones, administración', 'baja', 'seed:pandoras',
   'Form ADV público (CRD 297957); servicio de family office concierge, no asignación de capital.')
ON CONFLICT (canonical_org_id, kind, name) DO NOTHING;

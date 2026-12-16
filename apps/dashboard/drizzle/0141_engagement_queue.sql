-- ════════════════════════════════════════════════════════════════════════════════
-- 0141 · Cola de engagement: comentarios preparados, nunca publicados
--
-- Un comentario en LinkedIn, Hacker News o X no se automatiza: no hay una vía
-- estable para publicar como una persona y hacerlo por API se sale de los
-- términos del canal (ver `docs/LINKEDIN-ESTRATEGIA-MANUAL.md`). Lo que sí se
-- puede automatizar es el trabajo previo: recordar el hilo, proponer el texto
-- con el criterio de la organización y guardar qué se publicó y dónde.
--
-- Esta migración sólo crea almacenamiento. Nada aquí publica en ninguna red.
--
-- Aditivo: tres tablas nuevas, ningún `alter` sobre tablas existentes, ningún
-- enum nuevo (`status` va con `check`, igual que `launch_events`).
--
-- El runtime también crea estas tablas (`lib/marketing/engagement.ts`,
-- `ensureEngagementSchema`) con las MISMAS definiciones, para que el módulo no
-- dependa de que la migración se haya corrido. Si cambias una, cambia la otra:
-- `create table if not exists` no reconcilia columnas ya creadas.
-- ════════════════════════════════════════════════════════════════════════════════

-- ── Candidatos: el hilo que alguien decidió trabajar ────────────────────────────
create table if not exists engagement_targets (
  id               uuid primary key default gen_random_uuid(),
  canonical_org_id text not null,
  platform         text not null check (platform in ('linkedin','hn','x')),
  url              text,
  author           text,
  topic            text,
  -- Texto pegado del post o nota de la captura. Es la materia prima del
  -- borrador: sin esto el sistema no puede proponer nada y no lo inventa.
  context          text,
  -- Palabra clave del catálogo de entregables (`docs/PROMESAS-Y-RESPUESTAS.md`).
  -- Nullable: la mayoría de los hilos no promete nada.
  promise_keyword  text,
  status           text not null default 'new'
                   check (status in ('new','drafted','posted','skipped')),
  posted_url       text,
  -- Motivo por el que se salta un candidato. La columna no estaba en el diseño
  -- original: `skipTarget(id, motivo)` recibe el motivo y sin columna se perdía.
  skip_reason      text,
  created_by       text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists engagement_targets_org_status_idx
  on engagement_targets (canonical_org_id, status, created_at desc);

-- ── Borradores: el texto propuesto, editable, con su estado ─────────────────────
create table if not exists engagement_drafts (
  id         uuid primary key default gen_random_uuid(),
  target_id  uuid not null references engagement_targets(id) on delete cascade,
  text       text not null,
  status     text not null default 'draft'
             check (status in ('draft','edited','posted','discarded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists engagement_drafts_target_idx
  on engagement_drafts (target_id, created_at desc);

-- Un solo borrador vivo por candidato: dos clics simultáneos no pueden dejar dos
-- textos propuestos. `posted` y `discarded` salen del índice, así que la fila
-- histórica no estorba.
create unique index if not exists engagement_drafts_live_idx
  on engagement_drafts (target_id)
  where status in ('draft','edited');

-- ── Control del aviso diario (anti-duplicado) ──────────────────────────────────
-- Una fila por organización, tipo de aviso y día. El cron **reclama** la fila
-- antes de enviar y sólo sigue si el `insert` devolvió fila: si otra corrida ya
-- la reclamó hoy, este tick no manda nada. Un intento fallido deja la fila en
-- `failed`, y sólo ese estado permite reintentar el mismo día
-- (`on conflict do update ... where status = 'failed'`): lo enviado no se repite,
-- lo que no salió no se pierde.
create table if not exists engagement_notice_log (
  id               uuid primary key default gen_random_uuid(),
  canonical_org_id text not null,
  notice_kind      text not null default 'daily',
  notice_date      date not null,
  status           text not null default 'claimed'
                   check (status in ('claimed','sent','failed')),
  attempts         integer not null default 1,
  delivered        integer,
  payload          jsonb not null default '{}'::jsonb,
  error            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (canonical_org_id, notice_kind, notice_date)
);

-- ── Semilla de Hacker News: diez hilos donde comentar ──────────────────────────
-- `url` va vacía a propósito: la URL es el resultado de buscar el tema, no un
-- enlace inventado. `context` dice qué buscar y con qué criterio entrar.
-- `created_by = 'seed:hn'` marca estas filas, y el índice único parcial de abajo
-- las hace idempotentes sin impedir que una persona cree dos candidatos con el
-- mismo tema a mano.
create unique index if not exists engagement_targets_hn_seed_idx
  on engagement_targets (canonical_org_id, platform, topic)
  where created_by = 'seed:hn';

insert into engagement_targets (canonical_org_id, platform, topic, context, created_by)
values
  ('pandoras', 'hn', 'coste de build y CI',
   'Hilos sobre minutos de CI, caché de build o por qué un monorepo se volvió caro. Buscar «Ask HN: how much do you spend on CI» y discusiones de monorepo con gráficas de tiempo. Entrar con un número propio: minutos por pipeline antes y después de una caché.',
   'seed:hn'),

  ('pandoras', 'hn', 'Postgres y migraciones',
   'Hilos de migraciones que duelen en producción: bloqueos, DDL dentro de transacción, `alter table` sobre tablas grandes, migraciones sin downtime. Buscar «Show HN: migration tool» y postmortems de lock. Entrar con el caso de una migración aditiva que nunca se aplicó a mano.',
   'seed:hn'),

  ('pandoras', 'hn', 'SQLite y consultas en vivo',
   'Hilos sobre SQLite en producción, WAL, lectura concurrente o por qué alguien dejó Postgres. Buscar «SQLite is all you need» y sus contrarios. Entrar con qué se mide antes de mover una carga a SQLite: escrituras por segundo, tamaño, quién más escribe.',
   'seed:hn'),

  ('pandoras', 'hn', 'arquitecturas de datos personales',
   'Hilos de «local-first», notas propias, soberanía de datos, exportar y salir de un SaaS. Buscar «Show HN: local-first» y «personal knowledge». Entrar con la pregunta que casi nadie contesta: qué pasa con los datos cuando el producto cierra.',
   'seed:hn'),

  ('pandoras', 'hn', 'seguridad y máquinas weird',
   'Hilos de homelabs, servidores baratos, dispositivos raros, SSH expuesto, secretos en un repo. Buscar «Ask HN: how do you secure your homelab» y postmortems de credenciales filtradas. Entrar con la regla que aplica de verdad: el secreto fuera del código, y el acceso con nombre y fecha.',
   'seed:hn'),

  ('pandoras', 'hn', 'agentes y contexto',
   'Hilos de LLM que actúan (no que escriben): herramientas, permisos, contexto que se pierde, cuánto cuesta un bucle. Buscar «Ask HN: are agents useful yet». Entrar con la separación que casi ningún demo hace: proponer, autorizar y ejecutar son tres pasos distintos.',
   'seed:hn'),

  ('pandoras', 'hn', 'economía del open source',
   'Hilos de mantenimiento sin dinero, licencias, empresas que consumen y no pagan, burnout de mantenedores. Buscar «Ask HN: how do you fund your OSS». Entrar con una cifra honesta: horas de mantenimiento al mes frente a lo recaudado.',
   'seed:hn'),

  ('pandoras', 'hn', 'observabilidad',
   'Hilos de logs que nadie lee, métricas que nadie mira, alertas que se silencian, coste de retención. Buscar «Ask HN: what do you actually monitor». Entrar con qué alerta se borró y por qué, no con la herramienta nueva.',
   'seed:hn'),

  ('pandoras', 'hn', 'latencia y edge',
   'Hilos de funciones edge, p50 contra p99, cold starts, regiones y bases de datos que no viven donde corre el código. Buscar «Show HN: edge» y quejas de latencia. Entrar con el número que importa: cuánto tarda la consulta a la base, no el render.',
   'seed:hn'),

  ('pandoras', 'hn', 'herramientas de dev',
   'Hilos de «Show HN» con editores, CLIs, linters, agentes de terminal. Buscar los Show HN de la última semana y elegir el que tenga comentarios técnicos, no el más votado. Entrar probando la herramienta y contando qué se rompió al usarla en un repo real.',
   'seed:hn')
on conflict (canonical_org_id, platform, topic) where created_by = 'seed:hn' do nothing;

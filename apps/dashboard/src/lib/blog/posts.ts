import { sql } from '@/lib/marketing/launches';

/**
 * 📝 Blog público: la tabla `blog_posts` es la fuente de verdad.
 *
 * Invariantes:
 *  - Todo cuelga de `canonical_org_id`. La administración pasa siempre
 *    `pandoras`; la API pública acota por el `?org=` normalizado, y un slug de
 *    otra organización no lee ni escribe nada.
 *  - La lectura pública sólo ve `status = 'published'`. Un borrador no sale de
 *    aquí ni por id ni por slug.
 *  - Un fallo de escritura se propaga o devuelve `{ ok: false, error }`; nunca
 *    se convierte en éxito ni en lista vacía.
 *  - El esquema lo crean tanto la migración `drizzle/0142_blog_posts.sql` +
 *    `drizzle/0143_blog_i18n.sql` como `ensureBlogSchema()` con las MISMAS
 *    definiciones. `create table if not exists` no reconcilia columnas: si
 *    cambias una, cambia la otra.
 *  - Bilingüe: una pieza lógica son filas con el mismo `group_id` y distinto
 *    `lang` ('en' | 'es'). La unicidad es (canonical_org_id, lang, slug), así
 *    que ambos idiomas comparten slug. `translation_of` apunta a la fila
 *    original y `translated_auto` marca las traducciones de Gemini. Una
 *    traducción nunca se publica sola: nace y se actualiza como borrador.
 *  - La semilla de los tres posts originales vive **sólo** en la migración.
 *    Este módulo no siembra filas en runtime: un post borrado no resucita.
 */

export const BLOG_DEFAULT_ORG = 'pandoras' as const;
export const BLOG_DEFAULT_AUTHOR = 'Marco Del Toro' as const;
export const BLOG_STATUSES = ['draft', 'published'] as const;
export type BlogPostStatus = (typeof BLOG_STATUSES)[number];
export const BLOG_LANGUAGES = ['en', 'es'] as const;
export type BlogPostLang = (typeof BLOG_LANGUAGES)[number];
export const BLOG_DEFAULT_LANG: BlogPostLang = 'en';

export function isBlogLanguage(value: unknown): value is BlogPostLang {
  return typeof value === 'string' && (BLOG_LANGUAGES as readonly string[]).includes(value);
}

export type BlogPostRow = {
  id: string;
  canonical_org_id: string;
  slug: string;
  title: string;
  summary: string | null;
  body_md: string;
  author: string;
  status: BlogPostStatus;
  lang: BlogPostLang;
  group_id: string;
  translation_of: string | null;
  translated_auto: boolean;
  /** `timestamptz` llega como `Date`: se pide `::text` para tipar la verdad. */
  published_at: string | null;
  /** Fecha objetivo de publicación (opcional). Si pasa sin publicarse, el draft queda "expirado". */
  scheduled_for?: string | null;
  /** Marca manual para sacar un borrador expirado de la cola sin borrarlo. */
  skipped_at?: string | null;
  created_by: string | null;
  created_at: string | null;
  updated_at: string | null;
};

/** Lo que expone la lista pública: sin cuerpo. */
export type BlogPostSummary = {
  slug: string;
  title: string;
  summary: string | null;
  published_at: string | null;
  author: string;
  lang: BlogPostLang;
};

const SCHEMA_STATEMENTS = [
  `create table if not exists blog_posts (
     id               uuid primary key default gen_random_uuid(),
     canonical_org_id text not null default 'pandoras',
     slug             text not null,
     title            text not null,
     summary          text,
     body_md          text not null,
     author           text not null default 'Marco Del Toro',
     status           text not null default 'draft'
                      check (status in ('draft','published')),
     lang             text not null default 'en'
                      check (lang in ('en','es')),
     group_id         uuid not null default gen_random_uuid(),
     translation_of   uuid references blog_posts(id) on delete set null,
     translated_auto  boolean not null default false,
     published_at     timestamptz,
     created_by       text,
     created_at       timestamptz default now(),
     updated_at       timestamptz default now(),
     unique (canonical_org_id, lang, slug))`,
  // Reconciliación aditiva para tablas creadas con 0142 (create table if not
  // exists no añade columnas nuevas).
  `alter table blog_posts add column if not exists lang text not null default 'en'`,
  `do $$ begin
     if not exists (select 1 from pg_constraint
                    where conname = 'blog_posts_lang_check'
                      and conrelid = 'blog_posts'::regclass) then
       alter table blog_posts add constraint blog_posts_lang_check check (lang in ('en','es'));
     end if;
   end $$`,
  `alter table blog_posts add column if not exists group_id uuid`,
  `update blog_posts set group_id = id where group_id is null`,
  `alter table blog_posts alter column group_id set not null`,
  `alter table blog_posts alter column group_id set default gen_random_uuid()`,
  `alter table blog_posts add column if not exists translation_of uuid references blog_posts(id) on delete set null`,
  `alter table blog_posts add column if not exists translated_auto boolean not null default false`,
  `alter table blog_posts add column if not exists scheduled_for timestamptz`,
  `alter table blog_posts add column if not exists skipped_at timestamptz`,
  `alter table blog_posts drop constraint if exists blog_posts_canonical_org_id_slug_key`,
  `do $$ begin
     if not exists (select 1 from pg_constraint
                    where conname = 'blog_posts_canonical_org_id_lang_slug_key'
                      and conrelid = 'blog_posts'::regclass) then
       alter table blog_posts add constraint blog_posts_canonical_org_id_lang_slug_key
         unique (canonical_org_id, lang, slug);
     end if;
   end $$`,
  `create index if not exists blog_posts_org_status_published_idx
     on blog_posts (canonical_org_id, status, published_at desc)`,
  `create index if not exists blog_posts_org_lang_status_published_idx
     on blog_posts (canonical_org_id, lang, status, published_at desc)`,
];

let ready: Promise<void> | null = null;

/** Crea el esquema aditivo una vez por proceso. Idempotente. */
export async function ensureBlogSchema(): Promise<void> {
  if (!ready) {
    const db = sql();
    ready = (async () => {
      for (const statement of SCHEMA_STATEMENTS) await db.unsafe(statement);
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

const cleanText = (value: string | null | undefined, max = 4000): string | null => {
  const text = String(value ?? '').trim();
  return text ? text.slice(0, max) : null;
};

/** Lista pública: sólo publicados de ese idioma, lo más reciente primero. */
export async function listPublishedPosts(
  orgId: string,
  lang: BlogPostLang = BLOG_DEFAULT_LANG,
  limit = 100,
): Promise<BlogPostSummary[]> {
  await ensureBlogSchema();
  const db = sql();
  return db<BlogPostSummary[]>`
    select slug,
           title,
           summary,
           published_at::text as published_at,
           scheduled_for::text as scheduled_for,
           skipped_at::text as skipped_at,
           author,
           lang
    from blog_posts
    where canonical_org_id = ${orgId}
      and lang = ${lang}
      and status = 'published'
    order by published_at desc nulls last, created_at desc, slug asc
    limit ${limit}
  `;
}

/** Un post publicado completo (con markdown). Un borrador devuelve null. */
export async function getPublishedPost(
  orgId: string,
  slug: string,
  lang: BlogPostLang = BLOG_DEFAULT_LANG,
): Promise<BlogPostRow | null> {
  await ensureBlogSchema();
  const db = sql();
  const rows = await db<BlogPostRow[]>`
    select id, canonical_org_id, slug, title, summary, body_md, author, status,
           lang, group_id, translation_of, translated_auto,
           published_at::text as published_at,
           scheduled_for::text as scheduled_for,
           skipped_at::text as skipped_at,
           created_by,
           created_at::text as created_at,
           updated_at::text as updated_at
    from blog_posts
    where canonical_org_id = ${orgId}
      and lang = ${lang}
      and slug = ${slug}
      and status = 'published'
    limit 1
  `;
  return rows[0] ?? null;
}

/** Lista del admin: todos los estados e idiomas, publicados primero. */
export async function listAdminPosts(orgId: string, limit = 200): Promise<BlogPostRow[]> {
  await ensureBlogSchema();
  const db = sql();
  return db<BlogPostRow[]>`
    select id, canonical_org_id, slug, title, summary, body_md, author, status,
           lang, group_id, translation_of, translated_auto,
           published_at::text as published_at,
           scheduled_for::text as scheduled_for,
           skipped_at::text as skipped_at,
           created_by,
           created_at::text as created_at,
           updated_at::text as updated_at
    from blog_posts
    where canonical_org_id = ${orgId}
    order by case status when 'published' then 0 else 1 end,
             published_at desc nulls last,
             updated_at desc,
             slug asc
    limit ${limit}
  `;
}

/** Un post del admin por id (cualquier estado/idioma), acotado a la org. */
export async function getAdminPost(orgId: string, id: string): Promise<BlogPostRow | null> {
  await ensureBlogSchema();
  const db = sql();
  const rows = await db<BlogPostRow[]>`
    select id, canonical_org_id, slug, title, summary, body_md, author, status,
           lang, group_id, translation_of, translated_auto,
           published_at::text as published_at,
           scheduled_for::text as scheduled_for,
           skipped_at::text as skipped_at,
           created_by,
           created_at::text as created_at,
           updated_at::text as updated_at
    from blog_posts
    where canonical_org_id = ${orgId}
      and id = ${id}::uuid
    limit 1
  `;
  return rows[0] ?? null;
}

/** Pieza hermana (mismo group_id) en otro idioma, en cualquier estado. */
export async function findTranslationPost(
  orgId: string,
  groupId: string,
  lang: BlogPostLang,
): Promise<BlogPostRow | null> {
  await ensureBlogSchema();
  const db = sql();
  const rows = await db<BlogPostRow[]>`
    select id, canonical_org_id, slug, title, summary, body_md, author, status,
           lang, group_id, translation_of, translated_auto,
           published_at::text as published_at,
           scheduled_for::text as scheduled_for,
           skipped_at::text as skipped_at,
           created_by,
           created_at::text as created_at,
           updated_at::text as updated_at
    from blog_posts
    where canonical_org_id = ${orgId}
      and group_id = ${groupId}::uuid
      and lang = ${lang}
    limit 1
  `;
  return rows[0] ?? null;
}

export type BlogPostInput = {
  slug: string;
  title: string;
  summary?: string | null;
  body_md: string;
  author: string;
  lang?: BlogPostLang;
  scheduled_for?: string | null;
};

/** Normaliza la fecha programada: `YYYY-MM-DD` se guarda como fin de día CDMX. */
function normalizeScheduledFor(value: string | null | undefined): string | null {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return `${raw}T23:59:59-06:00`;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

export type BlogMutationResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

const isUniqueViolation = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  return code === '23505';
};

/** Crea un post. El slug es único por organización e idioma: un duplicado se dice, no se pisa. */
export async function createPost(
  orgId: string,
  input: BlogPostInput & { status: BlogPostStatus },
  createdBy: string | null,
): Promise<BlogMutationResult> {
  await ensureBlogSchema();
  const db = sql();
  const summary = cleanText(input.summary, 2000);
  const lang = isBlogLanguage(input.lang) ? input.lang : BLOG_DEFAULT_LANG;
  const publishedAt = input.status === 'published' ? new Date() : null;
  const scheduledFor = normalizeScheduledFor(input.scheduled_for);

  // id y group_id compartidos: una pieza original es su propio grupo.
  const rows = await db<{ id: string }[]>`
    with new_id as (select gen_random_uuid() as id)
    insert into blog_posts
      (id, group_id, canonical_org_id, slug, lang, title, summary, body_md, author, status, published_at, scheduled_for, created_by)
    select new_id.id, new_id.id, ${orgId}, ${input.slug}, ${lang}, ${input.title}, ${summary},
           ${input.body_md}, ${input.author}, ${input.status}, ${publishedAt},
           ${scheduledFor}::timestamptz,
           ${cleanText(createdBy, 200)}
    from new_id
    on conflict (canonical_org_id, lang, slug) do nothing
    returning id
  `;

  const row = rows[0];
  if (!row) {
    return { ok: false, error: `Ya existe un post con el slug "${input.slug}" en ${lang.toUpperCase()}.` };
  }
  return { ok: true, id: row.id };
}

/** Edita el contenido. No cambia el estado: eso es `setPostStatus`. */
export async function updatePost(
  orgId: string,
  id: string,
  input: BlogPostInput,
): Promise<BlogMutationResult> {
  await ensureBlogSchema();
  const db = sql();
  const summary = cleanText(input.summary, 2000);
  const lang = isBlogLanguage(input.lang) ? input.lang : BLOG_DEFAULT_LANG;
  const scheduledFor = normalizeScheduledFor(input.scheduled_for);

  try {
    const rows = await db<{ id: string }[]>`
      update blog_posts
         set slug = ${input.slug},
             lang = ${lang},
             title = ${input.title},
             summary = ${summary},
             body_md = ${input.body_md},
             author = ${input.author},
             scheduled_for = ${scheduledFor}::timestamptz,
             updated_at = now()
       where id = ${id}::uuid
         and canonical_org_id = ${orgId}
      returning id
    `;
    const row = rows[0];
    if (!row) return { ok: false, error: 'El post no existe en esta organización.' };
    return { ok: true, id: row.id };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, error: `Ya existe un post con el slug "${input.slug}" en ${lang.toUpperCase()}.` };
    }
    throw error;
  }
}

export type BlogTranslationInput = {
  groupId: string;
  slug: string;
  lang: BlogPostLang;
  title: string;
  summary: string | null;
  body_md: string;
  author: string;
  translationOf: string;
  /** Si ya existe una fila en ese idioma/grupo, su id; se actualiza como borrador. */
  overwriteId?: string;
  createdBy: string | null;
};

/**
 * Guarda una traducción automática. Nace SIEMPRE como borrador y con
 * `translated_auto = true`; el admin la revisa y la publica con el flujo normal.
 * En sobrescritura vuelve a `draft` para forzar revisión humana: nunca se
 * publica sola una traducción nueva.
 */
export async function saveTranslationPost(
  orgId: string,
  input: BlogTranslationInput,
): Promise<BlogMutationResult> {
  await ensureBlogSchema();
  const db = sql();
  const summary = cleanText(input.summary, 2000);

  if (input.overwriteId) {
    try {
      const rows = await db<{ id: string }[]>`
        update blog_posts
           set slug = ${input.slug},
               title = ${input.title},
               summary = ${summary},
               body_md = ${input.body_md},
               author = ${input.author},
               status = 'draft',
               translation_of = ${input.translationOf}::uuid,
               translated_auto = true,
               updated_at = now()
         where id = ${input.overwriteId}::uuid
           and canonical_org_id = ${orgId}
           and group_id = ${input.groupId}::uuid
           and lang = ${input.lang}
        returning id
      `;
      const row = rows[0];
      if (!row) return { ok: false, error: 'La traducción existente no está en esta organización.' };
      return { ok: true, id: row.id };
    } catch (error) {
      if (isUniqueViolation(error)) {
        return { ok: false, error: `Ya existe un post con el slug "${input.slug}" en ${input.lang.toUpperCase()}.` };
      }
      throw error;
    }
  }

  const rows = await db<{ id: string }[]>`
    insert into blog_posts
      (canonical_org_id, slug, lang, group_id, translation_of, translated_auto,
       title, summary, body_md, author, status, published_at, created_by)
    values
      (${orgId}, ${input.slug}, ${input.lang}, ${input.groupId}::uuid,
       ${input.translationOf}::uuid, true,
       ${input.title}, ${summary}, ${input.body_md}, ${input.author},
       'draft', null, ${cleanText(input.createdBy, 200)})
    on conflict (canonical_org_id, lang, slug) do nothing
    returning id
  `;
  const row = rows[0];
  if (!row) {
    return { ok: false, error: `Ya existe un post con el slug "${input.slug}" en ${input.lang.toUpperCase()}.` };
  }
  return { ok: true, id: row.id };
}

/** Publica o despublica. Publicar fija `published_at` la primera vez y lo conserva. */
export async function setPostStatus(
  orgId: string,
  id: string,
  status: BlogPostStatus,
): Promise<BlogMutationResult> {
  await ensureBlogSchema();
  if (!(BLOG_STATUSES as readonly string[]).includes(status)) {
    return { ok: false, error: `Estado inválido: ${String(status)}` };
  }
  const db = sql();

  const rows =
    status === 'published'
      ? await db<{ id: string }[]>`
          update blog_posts
             set status = 'published',
                 published_at = coalesce(published_at, now()),
                 skipped_at = null,
                 updated_at = now()
           where id = ${id}::uuid
             and canonical_org_id = ${orgId}
          returning id
        `
      : await db<{ id: string }[]>`
          update blog_posts
             set status = 'draft',
                 updated_at = now()
           where id = ${id}::uuid
             and canonical_org_id = ${orgId}
          returning id
        `;

  const row = rows[0];
  if (!row) return { ok: false, error: 'El post no existe en esta organización.' };
  return { ok: true, id: row.id };
}

/** Marca/desmarca un borrador como skipped (no se borra ni se publica). */
export async function skipPost(
  orgId: string,
  id: string,
  skipped: boolean,
): Promise<BlogMutationResult> {
  await ensureBlogSchema();
  const db = sql();
  const rows = await db<{ id: string }[]>`
    update blog_posts
       set skipped_at = ${skipped ? new Date() : null},
           updated_at = now()
     where id = ${id}::uuid
       and canonical_org_id = ${orgId}
       and status = 'draft'
    returning id
  `;
  const row = rows[0];
  if (!row) return { ok: false, error: 'El borrador no existe en esta organización.' };
  return { ok: true, id: row.id };
}

/**
 * Publica los borradores cuya `scheduled_for` ya venció (y no están skipped).
 * Lo llama el cron `blog-publish`; devuelve sólo los que sí se publicaron.
 */
export async function publishDueScheduledPosts(
  now = new Date(),
  limit = 20,
): Promise<Array<{ id: string; orgId: string; title: string }>> {
  await ensureBlogSchema();
  const db = sql();
  const due = await db<Array<{ id: string; canonical_org_id: string; title: string }>>`
    select id, canonical_org_id, title
      from blog_posts
     where status = 'draft'
       and skipped_at is null
       and scheduled_for is not null
       and scheduled_for <= ${now}
     order by scheduled_for asc
     limit ${limit}
  `;
  const published: Array<{ id: string; orgId: string; title: string }> = [];
  for (const row of due) {
    const result = await setPostStatus(row.canonical_org_id, row.id, 'published');
    if (result.ok) {
      published.push({ id: row.id, orgId: row.canonical_org_id, title: row.title });
    }
  }
  return published;
}

/** Borra un post. Lo saca del blog y de la tabla; queda la evidencia en el log. */
export async function deletePost(orgId: string, id: string): Promise<BlogMutationResult> {
  await ensureBlogSchema();
  const db = sql();
  const rows = await db<{ id: string }[]>`
    delete from blog_posts
     where id = ${id}::uuid
       and canonical_org_id = ${orgId}
    returning id
  `;
  const row = rows[0];
  if (!row) return { ok: false, error: 'El post no existe en esta organización.' };
  return { ok: true, id: row.id };
}

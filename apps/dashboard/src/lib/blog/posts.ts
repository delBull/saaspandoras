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
 *  - El esquema lo crean tanto la migración `drizzle/0142_blog_posts.sql` como
 *    `ensureBlogSchema()` con las MISMAS definiciones. `create table if not
 *    exists` no reconcilia columnas: si cambias una, cambia la otra.
 *  - La semilla de los tres posts originales vive **sólo** en la migración.
 *    Este módulo no siembra filas en runtime: un post borrado no resucita.
 */

export const BLOG_DEFAULT_ORG = 'pandoras' as const;
export const BLOG_DEFAULT_AUTHOR = 'Marco Del Toro' as const;
export const BLOG_STATUSES = ['draft', 'published'] as const;
export type BlogPostStatus = (typeof BLOG_STATUSES)[number];

export type BlogPostRow = {
  id: string;
  canonical_org_id: string;
  slug: string;
  title: string;
  summary: string | null;
  body_md: string;
  author: string;
  status: BlogPostStatus;
  /** `timestamptz` llega como `Date`: se pide `::text` para tipar la verdad. */
  published_at: string | null;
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
     published_at     timestamptz,
     created_by       text,
     created_at       timestamptz default now(),
     updated_at       timestamptz default now(),
     unique (canonical_org_id, slug))`,
  `create index if not exists blog_posts_org_status_published_idx
     on blog_posts (canonical_org_id, status, published_at desc)`,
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

/** Lista pública: sólo publicados, lo más reciente primero. */
export async function listPublishedPosts(
  orgId: string,
  limit = 100,
): Promise<BlogPostSummary[]> {
  await ensureBlogSchema();
  const db = sql();
  return db<BlogPostSummary[]>`
    select slug,
           title,
           summary,
           published_at::text as published_at,
           author
    from blog_posts
    where canonical_org_id = ${orgId}
      and status = 'published'
    order by published_at desc nulls last, created_at desc, slug asc
    limit ${limit}
  `;
}

/** Un post publicado completo (con markdown). Un borrador devuelve null. */
export async function getPublishedPost(
  orgId: string,
  slug: string,
): Promise<BlogPostRow | null> {
  await ensureBlogSchema();
  const db = sql();
  const rows = await db<BlogPostRow[]>`
    select id, canonical_org_id, slug, title, summary, body_md, author, status,
           published_at::text as published_at,
           created_by,
           created_at::text as created_at,
           updated_at::text as updated_at
    from blog_posts
    where canonical_org_id = ${orgId}
      and slug = ${slug}
      and status = 'published'
    limit 1
  `;
  return rows[0] ?? null;
}

/** Lista del admin: todos los estados, publicados primero. */
export async function listAdminPosts(orgId: string, limit = 200): Promise<BlogPostRow[]> {
  await ensureBlogSchema();
  const db = sql();
  return db<BlogPostRow[]>`
    select id, canonical_org_id, slug, title, summary, body_md, author, status,
           published_at::text as published_at,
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

export type BlogPostInput = {
  slug: string;
  title: string;
  summary?: string | null;
  body_md: string;
  author: string;
};

export type BlogMutationResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

const isUniqueViolation = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  return code === '23505';
};

/** Crea un post. El slug es único por organización: un duplicado se dice, no se pisa. */
export async function createPost(
  orgId: string,
  input: BlogPostInput & { status: BlogPostStatus },
  createdBy: string | null,
): Promise<BlogMutationResult> {
  await ensureBlogSchema();
  const db = sql();
  const summary = cleanText(input.summary, 2000);
  const publishedAt = input.status === 'published' ? new Date() : null;

  const rows = await db<{ id: string }[]>`
    insert into blog_posts
      (canonical_org_id, slug, title, summary, body_md, author, status, published_at, created_by)
    values
      (${orgId}, ${input.slug}, ${input.title}, ${summary}, ${input.body_md},
       ${input.author}, ${input.status}, ${publishedAt}, ${cleanText(createdBy, 200)})
    on conflict (canonical_org_id, slug) do nothing
    returning id
  `;

  const row = rows[0];
  if (!row) {
    return { ok: false, error: `Ya existe un post con el slug "${input.slug}".` };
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

  try {
    const rows = await db<{ id: string }[]>`
      update blog_posts
         set slug = ${input.slug},
             title = ${input.title},
             summary = ${summary},
             body_md = ${input.body_md},
             author = ${input.author},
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
      return { ok: false, error: `Ya existe un post con el slug "${input.slug}".` };
    }
    throw error;
  }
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

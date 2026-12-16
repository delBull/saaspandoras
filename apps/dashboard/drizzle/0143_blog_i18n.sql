-- ════════════════════════════════════════════════════════════════════════════════
-- 0143 · Blog bilingüe (es/en)
--
-- Aditivo sobre blog_posts (0142):
--   - lang: idioma de la pieza ('en' | 'es'), default 'en'.
--   - group_id: misma pieza en los dos idiomas. Las filas existentes y los posts
--     originales nuevos usan group_id = id.
--   - translation_of: de qué fila se tradujo esta (nullable).
--   - translated_auto: marca de traducción automática (Gemini), default false.
--   - unicidad pasa de (org, slug) a (org, lang, slug): el mismo slug puede
--     existir en ambos idiomas.
--   - índice de lectura pública por idioma.
--
-- La semilla de los tres posts actuales queda en lang='en' y group_id=id.
-- Idempotente: se puede correr más de una vez sin efecto adicional.
--
-- El runtime también reconcilia este esquema en lib/blog/posts.ts
-- (ensureBlogSchema). Si cambias una definición aquí, cámbiala también allá.
-- ════════════════════════════════════════════════════════════════════════════════

alter table blog_posts
  add column if not exists lang text not null default 'en';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'blog_posts_lang_check'
      and conrelid = 'blog_posts'::regclass
  ) then
    alter table blog_posts
      add constraint blog_posts_lang_check check (lang in ('en','es'));
  end if;
end $$;

alter table blog_posts
  add column if not exists group_id uuid;

-- Filas existentes y semilla: misma pieza, group_id = id, lang = 'en'.
update blog_posts set lang = 'en' where lang is null;
update blog_posts set group_id = id where group_id is null;

alter table blog_posts
  alter column group_id set not null;
alter table blog_posts
  alter column group_id set default gen_random_uuid();

alter table blog_posts
  add column if not exists translation_of uuid references blog_posts(id) on delete set null;

alter table blog_posts
  add column if not exists translated_auto boolean not null default false;

-- Unicidad por idioma: el mismo slug convive en 'en' y 'es'.
alter table blog_posts
  drop constraint if exists blog_posts_canonical_org_id_slug_key;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'blog_posts_canonical_org_id_lang_slug_key'
      and conrelid = 'blog_posts'::regclass
  ) then
    alter table blog_posts
      add constraint blog_posts_canonical_org_id_lang_slug_key
      unique (canonical_org_id, lang, slug);
  end if;
end $$;

create index if not exists blog_posts_org_lang_status_published_idx
  on blog_posts (canonical_org_id, lang, status, published_at desc);

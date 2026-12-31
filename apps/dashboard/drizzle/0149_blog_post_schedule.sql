-- Blog: fecha objetivo de publicación y marca manual de skipped.
-- Aditiva e idempotente: el runtime también la aplica en ensureBlogSchema().
alter table if exists blog_posts
  add column if not exists scheduled_for timestamptz;

alter table if exists blog_posts
  add column if not exists skipped_at timestamptz;

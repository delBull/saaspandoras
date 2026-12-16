-- ════════════════════════════════════════════════════════════════════════════════
-- 0142 · Blog público (blog.pandoras.finance) gestionado desde el admin
--
-- La tabla es la fuente de verdad de los posts del blog. El admin del portal
-- crea, edita, publica y borra filas aquí; el blog lee la API pública
-- (/api/blog/posts) en runtime y sólo ve las filas con status = 'published'.
--
-- Aditivo: una tabla nueva, ningún alter sobre tablas existentes, ningún enum
-- nuevo (status va con check, igual que launch_events y engagement_targets).
--
-- Siembra los tres posts que vivían como markdown en apps/blog (que quedan como
-- respaldo/archivo). Idempotente: on conflict do nothing. Este seed vive SÓLO en
-- esta migración; el runtime no resiembra filas borradas a propósito.
--
-- El runtime también crea esta tabla (lib/blog/posts.ts, ensureBlogSchema) con
-- las MISMAS definiciones para no depender de que la migración se haya corrido.
-- Si cambias una, cambia la otra: create table if not exists no reconcilia
-- columnas ya creadas.
-- ════════════════════════════════════════════════════════════════════════════════

create table if not exists blog_posts (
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
  unique (canonical_org_id, slug)
);

create index if not exists blog_posts_org_status_published_idx
  on blog_posts (canonical_org_id, status, published_at desc);

-- ── Semilla: los tres posts originales de apps/blog/src/pages/posts/*.md ────────
insert into blog_posts
  (canonical_org_id, slug, title, summary, body_md, author, status, published_at, created_by)
values
  ('pandoras',
   '25-databases-one-setting',
   'We moved 25 Postgres databases and the hard part was one setting',
   'Twenty-five small databases, one weekend, and a restore that returned a 404 in production. The data was never the problem: the search_path was empty and the pooler remembered it.',
   'We had twenty-five Postgres projects on a managed platform, twenty-three of them on a
paid plan, and we had never counted them until the invoice made us. Fifteen of the
twenty-five were not referenced by any `.env` in any repository. Total data: about
300 MB. Total compute billed: 237 hours, almost all of it in four projects.

That is the shape of a problem that is not about data. It is about inventory.

## The constraint that decided the plan

The platform''s API refused to delete or move anything: `organization is managed by
Vercel`. Removing the integration per project does not help — the restriction lives on
the organization, not on the project. The only documented exit is to migrate data into
new projects.

So: dump, restore, verify. Twenty-three times.

## Verification is not "the dump exists"

The first pass printed `revisar` on six projects. One of them said `14,627 → 77,939
rows`, which looked like sixty thousand duplicate rows. It was not: the source was
reporting stale `pg_stat_user_tables` estimates. The real count was 77,938, and after
a `count(*)` per table on both sides the difference was zero.

That taught us the rule for the whole operation: **a comparison between an estimate and
an exact count is not a comparison**. Every project was checked table by table with
`count(*)`, not with statistics.

## The bug that took production down for four minutes

The restore ran clean, the deploy went out, and the agenda page returned 404.

```
relation "users" does not exist
```

The table existed. `public.users` had 70 rows. What was empty was `search_path`:

```
-- new database
search_path = ''''
-- old database
search_path = "$user", public
```

A PostgreSQL 18 dump starts with `set_config(''search_path'', '''', false)`. Restoring it
leaves the database without a default schema, so every unqualified query fails.

And there is a second layer that took another ten minutes to find: after fixing the
database setting, queries **through the pooler** still failed while the direct
connection worked. The pooler holds open connections, and those connections were
created before the setting changed. Fixing it required restarting the compute so the
pooler reconnected.

```
ALTER DATABASE neondb SET search_path TO "$user", public;
-- then restart the compute: the pooler keeps the old value otherwise
```

## What the bill looks like now

One project on the paid plan, the rest on the free one. The single biggest lever was
not the migration at all: it was `autoscaling_limit_max_cu`, which was set to 8 on
almost every project. At $0.106 per CU-hour, one active hour at 8 CU is $0.85. With 36
minutes of real compute per day, 1 CU is enough.

Migration is the interesting part of the story. The saving came from a number nobody
had opened.',
   'Marco Del Toro',
   'published',
   '2026-12-17T12:00:00Z'::timestamptz,
   'seed:blog-md'),

  ('pandoras',
   '79-cpu-hours',
   '79 CPU-hours in a week because one build flag was a workaround',
   '202 deploys, 4.3 hours of wall-clock build time, 79 hours of Build CPU billed. Three mundane causes, one boring fix, and a real tradeoff.',
   'Our Vercel invoice showed 79 hours of Build CPU for a week in which our builds spent
4.3 hours on the wall clock. Same 202 deployments (162 production, 40 preview). The
ratio did not make sense until we read the build config.

Three things were true at the same time:

1. The dashboard project was building on a ~30 vCPU machine, because Vercel escalates
   the machine when builds run long.
2. The build command carried `--concurrency=1`, added two weeks earlier to stop a
   SIGKILL on a 6 GB build. So we used one core and paid for thirty.
3. No remote cache, so every deploy rebuilt 26 packages from scratch.

The fix was boring: pin the machine to 4 vCPU, turn on Turborepo remote caching, and
stop building on Vercel at all. We run `vercel build` locally and `vercel deploy
--prebuilt`. Vercel no longer bills us for builds.

## The tradeoff is real

A deploy now needs a machine we control, and there is one operator: me. If that laptop
is unavailable, nothing ships. We accepted that because our deploys are deliberate
events, not 20-a-day pushes. If you deploy on merge, this trade does not work for you.

## The part that bothered me more

The same week, scheduled posts were going out 7–9 hours late. The scheduler was GitHub
Actions, cron every 15 minutes. GitHub returns success even when it delays the run, so
nothing looked broken. We only noticed when a scheduled post went out the next day.

We moved it to a Vercel cron that reads a table of due publications and takes each row
with `for update skip locked`, so a retry cannot publish twice. The lesson is not
"Vercel cron good, Actions bad". The lesson is:

> Scheduled workflows are best effort. If the timing matters, do not depend on them.

## How the measurement was done

Vercel''s API, not the dashboard. Two numbers matter and they are not the same:

- **wall-clock build time** — what you wait for
- **Build CPU** — what you pay for

The ratio between them is your effective parallelism, and nobody looks at it because the
dashboard shows them in different places. Ours was 18:1 while running a single-threaded
build, which is the signature of a big machine executing one core.

## Two things I did not expect

The expensive part of our stack was compile time, not traffic, database, or bandwidth.
And the mistake was not a mistake: `--concurrency=1` did exactly what it was added to do.
It just did it on a machine that had quietly grown to thirty times the size needed.

If you want the measurement script, ask. It is about forty lines against the Vercel API
and it will tell you your own ratio.',
   'Marco Del Toro',
   'published',
   '2026-12-16T12:00:00Z'::timestamptz,
   'seed:blog-md'),

  ('pandoras',
   'we-do-not-automate-linkedin',
   'Why we do not automate LinkedIn',
   'We automate our own infrastructure, our calendar and our delivery. The one thing we do by hand is the thing people see: the posts and the comments.',
   'We run a small operation and most of it is automated: content gets queued, published
and measured by a cron; the calendar tells us what goes out at 07:00; when someone
comments a keyword, a document is sent.

The comment itself — the reply to another person''s post — we write by hand. Every
time.

## Two reasons, and only one of them is legal

The first is the obvious one: LinkedIn''s terms prohibit automated activity on
accounts. That is the reason the calendar has a manual column and a manual checklist.

The second is the one that actually matters: **a comment written by a model reads like
a comment written by a model.** It is polite, it is structurally perfect, and it says
nothing you could not have predicted. On a platform that runs on replies, that is the
fastest way to be ignored — or worse, to be seen as a bot.

What we do automate is the part before and after: the queue of posts worth answering,
the criteria for choosing one, and the draft that a person edits. The moment of
publishing stays with a person.

## Where the line sits

```
automatic   queues · reminders · drafts · measurement · delivery
manual      the post · the comment · the reply · the decision to say it
```

The draft is not a finished comment. It is a starting point, and in practice we change
most of it. The value of the draft is not the words: it is that it forces a specific
point of view — a number, a counterexample, or a real question — instead of "great
post".

## The rule we ended up with

> The machine proposes. A person authorises. The operation executes.

That is not only how we run content. It is how we run the whole system: agents
propose actions, permissions and policy decide, and the execution is recorded. The
same boundary applies whether the action is a database migration or a comment under
someone else''s post.

We could automate it. We have the pieces. We choose not to, and I think that is the
part that makes the rest worth reading.',
   'Marco Del Toro',
   'published',
   '2026-12-17T12:00:00Z'::timestamptz,
   'seed:blog-md')
on conflict (canonical_org_id, slug) do nothing;

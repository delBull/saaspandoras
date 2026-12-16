---
layout: ../../layouts/Post.astro
title: "We moved 25 Postgres databases and the hard part was one setting"
date: "2026-12-17"
summary: "Twenty-five small databases, one weekend, and a restore that returned a 404 in production. The data was never the problem: the search_path was empty and the pooler remembered it."
---

We had twenty-five Postgres projects on a managed platform, twenty-three of them on a
paid plan, and we had never counted them until the invoice made us. Fifteen of the
twenty-five were not referenced by any `.env` in any repository. Total data: about
300 MB. Total compute billed: 237 hours, almost all of it in four projects.

That is the shape of a problem that is not about data. It is about inventory.

## The constraint that decided the plan

The platform's API refused to delete or move anything: `organization is managed by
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
search_path = ''
-- old database
search_path = "$user", public
```

A PostgreSQL 18 dump starts with `set_config('search_path', '', false)`. Restoring it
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
had opened.

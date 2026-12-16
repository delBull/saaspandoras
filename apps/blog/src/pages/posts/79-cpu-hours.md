---
layout: ../../layouts/Post.astro
title: "79 CPU-hours in a week because one build flag was a workaround"
date: "2026-12-16"
summary: "202 deploys, 4.3 hours of wall-clock build time, 79 hours of Build CPU billed. Three mundane causes, one boring fix, and a real tradeoff."
---

Our Vercel invoice showed 79 hours of Build CPU for a week in which our builds spent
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

Vercel's API, not the dashboard. Two numbers matter and they are not the same:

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
and it will tell you your own ratio.

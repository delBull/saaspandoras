# Borrador para Hacker News

Publicable cuando quieras. Título, cuerpo y respuestas preparadas.

---

## Título (elige uno)

```text
1. We spent 79 CPU-hours in a week because one build flag was a workaround
2. Our GitHub cron ran every 8 hours instead of every 15 minutes
3. Verifying real-estate ownership with a wallet signature and a table
```

El 1 es el más fuerte: es un número, un error y una lección.

## Cuerpo (formato HN: directo, sin marketing)

```text
Last week we burned through our Vercel credit in six days. The invoice
showed 79 hours of Build CPU. We had deployed more before without this
happening, so we went looking.

Three things were true at once:

1. A 30-vCPU build machine was auto-selected because our builds were
   "long duration". A feedback loop: slow build → bigger machine → more
   billed CPU.
2. The build ran with --concurrency=1, added weeks earlier to avoid an
   out-of-memory kill. So we used one core and paid for thirty.
3. No remote cache, so every deploy rebuilt 26 packages from scratch.

Fix: pin the machine to 4 vCPU, enable Turborepo remote cache, and stop
building on Vercel entirely. We now run `vercel build` locally and
`vercel deploy --prebuilt`. Build cost: zero. The tradeoff is that a
deploy needs a machine we control.

The same week we found our GitHub Actions cron was running every 7-9
hours instead of every 15 minutes. Silently. No error, no warning — just
late posts. We moved the scheduler into a Vercel cron that reads a table
and publishes what is due, idempotently.

Two lessons we did not expect:

- Scheduled workflows are best-effort. If the timing matters, do not
  depend on them.
- The expensive part of our stack was not traffic, DB or bandwidth. It
  was compile time.

Happy to share the measurement scripts if useful.
```

## Respuestas preparadas

**"Why not just use a bigger machine?"**
Because that is what caused it. The metric escalates the machine when builds
are long, and we were paying for 30 cores to run one.

**"Why prebuilt instead of CI?"**
We tried CI first. The dashboard build needs ~6 GB and gets OOM-killed on the
standard runner. Building locally with more RAM and uploading the output was
cheaper than buying a bigger runner for a project that deploys a few times a
week.

**"Isn't deploying from a laptop risky?"**
It is a tradeoff we accepted explicitly: one operator, one machine, and a
script with a pre-flight check. If we grow, it moves to a self-hosted runner.

**"What about the cron?"**
Vercel cron every 15 minutes, reading a table with `for update skip locked`.
Costs about $0.002/month in invocations.

## Lo que NO se pone

- Enlaces al producto en el cuerpo (HN penaliza).
- Adjetivos: "revolucionario", "líder", "disruptivo".
- Métricas de negocio o tracción.
- Capturas con marca.

El enlace al repo o a la demo va en el primer comentario, no en el post.

## Cuándo publicar

Martes o miércoles, 08:00–10:00 hora del Este. Es cuando hay más tráfico de
lectores. Si no sube en la primera hora, no se insiste: se guarda para otro mes
con otro ángulo.


---

## 10. Para enviar (copiar y pegar)

**Campo título:**

```
We spent 79 CPU-hours in a week because one build flag was a workaround
```

**Campo URL:** vacío.

**Campo texto:** pegar el cuerpo de §"Cuerpo" tal cual.

**Primer comentario, tuyo, al publicar:**

```
Two things I left out of the post because they were tangential:

- The measurement came from Vercel's API, not the dashboard: 202
  deployments in 7 days, 261 minutes of wall build time.
- The cron delay was invisible because GitHub returns success. We only
  noticed when a scheduled post went out the next day.

Happy to answer anything about the prebuilt flow or the Neon side.
```

**Después de publicar:** quédate 90 minutos respondiendo. Sin respuestas, el post
muere. Si en la primera hora no pasa de 5 puntos, se deja; no se reenvía.

# HN: post final

Versión definitiva. Reemplaza a `docs/HN-BORRADOR.md` para publicar: título
cerrado, cuerpo para pegar tal cual, datos verificables y checklist.

Tono: ingeniero contando lo que midió. Sin adjetivos, sin promesas, sin producto.

---

## 1. Título

```text
We spent 79 CPU-hours in a week because one build flag was a workaround
```

71 caracteres. Dice el número, la causa y que fue un parche: nada más.

Alternativas descartadas y por qué:

| Título | Por qué no |
|---|---|
| "Our GitHub cron ran every 8 hours instead of every 15 minutes" | cierto, pero el hallazgo grande es el build |
| "How we cut our build bill by 100%" | clickbait y porcentaje sin base |
| "Verifying real-estate ownership with a wallet signature" | otro tema; este post es sobre coste de build |

Campo URL: **vacío** (Ask HN-style text post). Los enlaces van en el primer
comentario, no en el cuerpo.

---

## 2. Cuerpo (pegar tal cual, 271 palabras)

```text
Our Vercel invoice showed 79 hours of Build CPU for a week in which our
builds spent 4.3 hours on the wall clock. Same 202 deployments (162
production, 40 preview). The ratio did not make sense until we read the
build config.

Three things were true at the same time:

1. The dashboard project was building on a ~30 vCPU machine, because
   Vercel escalates the machine when builds run long.
2. The build command carried --concurrency=1, added two weeks earlier to
   stop a SIGKILL on a 6 GB build. So we used one core and paid for thirty.
3. No remote cache, so every deploy rebuilt 26 packages from scratch.

The fix was boring: pin the machine to 4 vCPU, turn on Turborepo remote
caching, and stop building on Vercel at all. We run `vercel build` locally
and `vercel deploy --prebuilt`. Vercel no longer bills us for builds. The
tradeoff is real: a deploy now needs a machine we control, and there is one
operator.

The same week, scheduled posts were going out 7-9 hours late. The scheduler
was GitHub Actions, cron every 15 minutes. GitHub returns success even when
it delays the run, so nothing looked broken. We moved it to a Vercel cron
that reads a table of due publications and takes each row with
`for update skip locked`, so a retry cannot publish twice.

Two things I did not expect:

- Scheduled workflows are best effort. If the timing matters, do not
  depend on them.
- The expensive part of our stack was compile time, not traffic, database,
  or bandwidth.

Happy to share the measurement script if useful.
```

---

## 3. Tres datos concretos y verificables

| # | Dato | Dónde se comprueba |
|---|---|---|
| 1 | 202 deployments en 7 días (162 producción, 40 preview), **261 min** de build en pared y **79 h** de Build CPU facturadas. Ratio ≈ 18:1, que sólo cuadra con una máquina de ~30 vCPU ejecutando un build de un solo núcleo. | API de Vercel (token del CLI), ventana de 7 días al 5 dic 2026. El desglose por proyecto está en `docs/VERCEL-COSTO-2026-12.md` §1–2. |
| 2 | El build del dashboard corre con `--concurrency=1` en un monorepo de **26 paquetes** (`packages/`). | `apps/dashboard/vercel.json`, línea 4: `bunx turbo run build --filter=@saasfly/dashboard... --concurrency=1`. Los 26 paquetes: `ls packages | wc -l`. |
| 3 | El publicador de contenido toma cada fila con `for update skip locked` y corre por cron de Vercel, no por el scheduler de GitHub, que llegaba a retrasarse horas. | `apps/dashboard/src/lib/content/publisher.ts` (comentario y consulta) y `apps/dashboard/vercel.json` (`/api/cron/publish-content`). |

Si alguien pregunta en los comentarios, estos tres son los que se pueden
responder con una ruta de archivo o una consulta, no con una opinión.

---

## 4. Primer comentario (publicarlo tú, al publicar)

```text
Two things I left out of the post because they were tangential:

- The measurement came from Vercel's API, not the dashboard: 202
  deployments in 7 days, 261 minutes of wall build time.
- The cron delay was invisible because GitHub returns success. We only
  noticed when a scheduled post went out the next day.

Happy to answer anything about the prebuilt flow or the scheduler change.
```

Sin enlaces: si alguien pide el script, se responde en el hilo con el fragmento,
no con un enlace al producto.

---

## 5. Checklist de publicación

**Antes**

- [ ] Título pegado exacto, ≤ 80 caracteres, sin signos de exclamación.
- [ ] Campo URL vacío.
- [ ] Cuerpo pegado desde §2, sin markdown que HN no renderice (bloques con
      backticks en línea sí; listas con `-` sí).
- [ ] Tener abierto el primer comentario (§4) para pegar en cuanto publique.
- [ ] 90 minutos libres por delante. Sin eso, no se publica.

**Horario**

- [ ] Martes o miércoles, **08:00–10:00 hora del Este** (06:00–08:00 CDMX).
      Es la ventana con más lectores despiertos en la costa este.
- [ ] Evitar viernes, fin de semana y días de anuncio de otra big tech.
- [ ] Publicar desde la cuenta personal, no desde una cuenta de marca.

**Primeros 90 minutos**

- [ ] Pegar el primer comentario (§4) en el minuto 1.
- [ ] Responder **todo** lo que llegue, en menos de 30 minutos cada respuesta.
- [ ] Responder con el dato o la ruta de archivo; si no se sabe, decir que no se
      sabe y qué habría que medir.
- [ ] No discutir con quien critique el enfoque: dar el contexto y seguir.

**Qué NO decir**

- [ ] Ningún enlace al producto en el cuerpo ni en el primer comentario.
- [ ] Nada de importes, planes ni facturación propia.
- [ ] Nada de tracción: usuarios, ingresos, crecimiento, lista de espera.
- [ ] Nada de promesas ("vamos a open sourcear", "pronto habrá X").
- [ ] Nada de "revolucionario", "líder", "disruptivo", "el primero en".
- [ ] No pedir upvotes, ni compartir el enlace en otros sitios para inflar puntos.
- [ ] No editar el cuerpo para añadir un enlace después; HN lo penaliza.

**Después**

- [ ] Si en la primera hora no pasa de 5 puntos, se deja. No se reenvía ni se
      borra: se guarda para otro mes con otro ángulo.
- [ ] Guardar el hilo en `docs/` con lo que preguntaron; las preguntas repetidas
      son el mejor texto para el siguiente post.

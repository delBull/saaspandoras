# Publicaciones del 15 y 16 de diciembre · texto para pegar

Dos publicaciones manuales. Ninguna se automatiza: se pegan a mano.
Todo el copy de este documento está listo para copiar tal cual.

---

## 1 · Hacker News · martes 15 de diciembre · 06:00–08:00 CDMX

**Estado:** el evento (07:00) ya pasó y sigue como `planned`. Decidir: publicar
mañana miércoles 16 en la misma ventana, o el martes 22.

**Dónde:** `https://news.ycombinator.com/submit` desde la cuenta **personal**.
Campo URL: **vacío**.

### Título (71 caracteres, pegar exacto)

```text
We spent 79 CPU-hours in a week because one build flag was a workaround
```

### Cuerpo (271 palabras, pegar tal cual)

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

### Primer comentario (pegarlo en el minuto 1, sin enlaces)

```text
Two things I left out of the post because they were tangential:

- The measurement came from Vercel's API, not the dashboard: 202
  deployments in 7 days, 261 minutes of wall build time.
- The cron delay was invisible because GitHub returns success. We only
  noticed when a scheduled post went out the next day.

Happy to answer anything about the prebuilt flow or the scheduler change.
```

### Los cuatro «no»

```
sin enlaces al producto, ni en el cuerpo ni en el primer comentario
sin importes ni planes ni facturación propia
sin tracción: usuarios, ingresos, lista de espera
sin superlativos ni promesas
```

Detalle completo y checklist en `docs/HN-POST-FINAL.md`.

---

## 2 · LinkedIn · miércoles 16 de diciembre · 08:30 CDMX

**Dónde:** tu perfil personal, no una página de empresa.
**Canal:** `linkedin_post` · evento `83d3fad4`

### Copy (pegar tal cual, sin enlaces)

```text
Esta semana revisé una factura de Vercel y encontré algo que no cuadraba.

202 despliegues en siete días. 261 minutos de build contados en reloj de
pared. Y 79 horas de Build CPU facturadas.

La proporción solo tiene una explicación: el build corría en una máquina de
unos 30 vCPU y usaba un solo núcleo.

La causa era simple y la había puesto yo dos semanas antes: --concurrency=1,
para evitar un SIGKILL en un build de 6 GB. Funcionó. Y durante dos semanas
pagamos treinta núcleos para usar uno.

El arreglo no fue elegante: fijar la máquina en 4 vCPU, activar caché remota
de Turborepo y dejar de compilar en Vercel. Ahora el build corre en una
máquina nuestra y se sube ya compilado.

El costo real de ese cambio no es técnico. Es que un despliegue deja de ser
un botón y pasa a necesitar a alguien con una laptop que funcione.

Lo escribí completo, con las mediciones y el script, por si a alguien le
sirve revisar su propia factura.
```

### Después de publicar

```text
bun scripts/launch-events.ts publish "LinkedIn post 01 · 79 horas de build por una bandera" "<URL del post>"
```

Responder comentarios la primera hora. Sin vender, con el dato.

### Variante en inglés (si el alcance que buscas es Estados Unidos)

Mismo contenido, misma longitud. Se publica **una sola** de las dos versiones: el
mismo día ambas compite consigo misma en el feed de tus contactos.

```text
This week I went through a Vercel invoice and found something that did not add up.

202 deployments in seven days. 261 minutes of build time on the wall clock.
And 79 hours of Build CPU billed.

There is only one explanation for that ratio: the build was running on a ~30 vCPU
machine and using a single core.

The cause was simple, and I had put it there two weeks earlier: --concurrency=1,
to stop a SIGKILL on a 6 GB build. It worked. And for two weeks we paid for thirty
cores to use one.

The fix was not elegant: pin the machine to 4 vCPU, turn on Turborepo remote
caching, and stop building on Vercel at all. The build now runs on a machine we
control and ships prebuilt.

The real cost of that change is not technical. It is that a deploy stops being a
button and starts needing someone with a laptop that works.

I wrote the whole thing down, with the measurements and the script, in case it
helps someone look at their own invoice.
```

**Cuál usar:** si en los próximos meses vas a buscar family offices de EE. UU.,
publica la inglesa. Si el perfil sigue siendo México y LatAm, la española.

---

## 3 · Qué sigue en el calendario

```
16 dic 08:30   LinkedIn post 01        este documento
17 dic 09:30   LinkedIn comentario 01  buscar publicación de family office, últimos 7 días
22 dic 10:00   LinkedIn invitación 01  ≤200 caracteres, sin adjuntos
30 dic 08:30   LinkedIn post 02        el formulario de un campo
```

Los avisos salen del cron `/api/cron/launches`, T-24 h y T-1 h. Si no llega,
el problema está en el canal, no en el calendario: ver
`docs/CANAL-DE-AVISOS.md`.

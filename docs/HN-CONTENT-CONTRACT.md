# HN: post final — contenido como contrato verificable

Versión para la Ruta Santa Claus (storytelling). Reemplaza el ángulo de build-cost para esta tanda; el anterior sigue en `docs/HN-POST-FINAL.md`.

Tono: ingeniero contando lo que cambió en su sistema. Sin adjetivos, sin promesas, sin producto al frente.

---

## 1. Título

```text
Every promise in our content had to become a real deliverable
```

62 caracteres. Dice la regla y el costo de incumplirla.

Campo URL: **vacío** (text post). Los enlaces van en el primer comentario.

---

## 2. Cuerpo (pegar tal cual, ~250 palabras)

```text
We publish short videos and posts that end with "comment KEYWORD and I'll
send you the template". A promise like that is easy to write and easy to
break. So we turned it into a database contract.

Each keyword maps to one row in project config: public PDF URL, landing
page, and the DM template that references {{deliverableUrl}}. The comment
webhook matches the keyword, looks up that row, and sends the DM. If the
row is missing or the URL is empty, the event is marked
SKIPPED_NO_DELIVERABLE instead of sending a broken promise. Before a piece
is scheduled we check the PDF and the landing return HTTP 200.

The part that bit us: for months the promise lived in the caption while
the asset lived in someone's head. When we finally wired it, we also had
to verify the other side — the delivery. We check the DM result per
delivery, and publishing is a separate cron that claims rows with
`for update skip locked`, so a retry cannot double-publish.

Three small rules came out of it:

1. No reel promises a deliverable that is not a row in config.
2. A scheduled post is data, not a calendar reminder; if the row is not
   due, nothing publishes.
3. Failed delivery is an alert, not a silent success.

We also stopped printing numbers we could not show from our own
dashboard. That was harder than the code.

Curious how small teams enforce "the gift is real" in content without
turning marketing into a QA department.
```

---

## 3. Datos verificables

| # | Dato | Dónde se comprueba |
|---|---|---|
| 1 | Las keywords viven en `projects.extra_config.community.keywords` y sus entregables en `deliverables` + `dmTemplatesByKeyword`; el webhook de Instagram resuelve el `deliverableUrl` o marca `SKIPPED_NO_DELIVERABLE`. | `apps/dashboard/src/lib/social/instagram.ts` (`matchCommunityKeyword`, `SKIPPED_NO_DELIVERABLE`) |
| 2 | El publicador reclama filas con `for update skip locked` y anuncia en Discord cada publicación. | `apps/dashboard/src/lib/content/publisher.ts`, `announce.ts` |
| 3 | Cada landing `/r/<org>/<keyword>` sirve el PDF público y la captura de correo; el estado 200 se verificó antes de programar la tanda. | `apps/dashboard/src/app/r/[tenant]/[deliverable]/page.tsx` |

---

## 4. Primer comentario (publicarlo tú, al publicar)

```text
A few details I left out:

- The keyword table is plain JSONB in project config, not a new service.
  Adding a deliverable is an additive edit, and the landing reads the
  same row.
- The failure path was the useful part: an event log with
  SKIPPED_NO_DELIVERABLE tells us which promise had no asset before a
  user discovers it.
- We still review scheduled drafts by hand before they publish; the
  automation only removes broken promises, not judgement.
```

Sin enlaces al producto.

---

## 5. Checklist de publicación

**Antes**
- [ ] Título pegado exacto (≤ 80 caracteres, sin exclamaciones).
- [ ] Campo URL vacío.
- [ ] Cuerpo pegado desde §2.
- [ ] Primer comentario listo para pegar.
- [ ] 90 minutos disponibles para responder.

**Horario**
- [ ] Martes o miércoles, 08:00–10:00 ET (06:00–08:00 CDMX).
- [ ] Cuenta personal de Marco, no cuenta de marca.
- [ ] Evitar viernes, fin de semana y anuncios de otra big tech.

**Después**
- [ ] Responder cada comentario técnico con datos verificables.
- [ ] Marcar publicado en `/admin/launch-events` con la URL del hilo.

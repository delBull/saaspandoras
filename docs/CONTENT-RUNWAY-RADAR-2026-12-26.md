# Radar de agotamiento de contenido (2026-12-26)

**Estado:** implementado en código y validado localmente; pendiente de deploy.

Avisa con tiempo cuando la cola de contenido de un canal está por agotarse para
ponerse a producir antes de quedarse sin publicaciones.

## 1. Qué mide

| Canal | Fuente | Cálculo | Umbrales |
|---|---|---|---|
| Instagram | `content_publications` (pending + approved + futuras; reels/carruseles) | piezas ÷ ritmo (`content_settings.reels_per_week`, default 3/sem) × 7 | ámbar ≤ 14 días · rojo ≤ 7 días |
| X | `x_posts` (pending + approved + futuros) | piezas ÷ 3/sem × 7 | ámbar < 6 piezas o ≤ 7 días · rojo < 3 o ≤ 3 días |
| Blog | `blog_posts` (`draft`) | borradores ÷ 1/sem × 7 | ámbar ≤ 7 días (1 borrador) · rojo ≤ 3 días (0 borradores) |
| Newsletter | `blog_posts` publicados − `newsletter_campaigns` enviadas + `email_consents` activos | ediciones pendientes ÷ 2/mes | ámbar ≤ 7 días · rojo ≤ 3 días; sin suscriptores queda `unknown` (no alerta) |
| Aprobaciones | `content_publications` + `x_posts` pending sin aprobar | conteo | ámbar si hay piezas esperando aprobación humana |

Nota: las historias de Instagram se muestran informativas en el detalle, pero
no definen el nivel de alerta (el runway se calcula con reels + carruseles).

## 2. Dónde llega la alerta

1. **Telegram del equipo** (principal): `notifyTeamTelegram` a roles
   `SUPER_ADMIN`, `ADMIN`, `ADMIN_OPERATIONS`, `ADMIN_MARKETING`. Si Telegram no
   entrega, el helper hace fallback automático al webhook de Discord de alertas.
   Se manda **un mensaje por organización** con todos sus canales en ámbar/rojo.
2. **Tarjeta en la app:** `ContentRunwayPanel` en `/admin/content`,
   `/admin/blog` y `/portal/[organizationSlug]/media` (portal bilingüe ES/EN).
3. **Resumen semanal por correo:** lunes 08:00 CDMX a `ADMIN_EMAILS` /
   `ADMIN_EMAIL` (Resend), idempotente por fecha (`weekly:YYYY-MM-DD`).

No se envía nada al WhatsApp de clientes/leads.

## 3. Cron y deduplicación

- Ruta: `GET /api/cron/content-runway`
  - Auth fail-closed `Authorization: Bearer $CRON_SECRET`.
  - `?dry=1` no escribe ni envía; `?org=<slug>` acota; `?weekly=1` fuerza el
    digest semanal para pruebas.
- Horarios en `apps/dashboard/vercel.json`:
  - `0 14 * * *` → 08:00 CDMX (primera corrida + digest de lunes)
  - `0 20 * * *` → 14:00 CDMX (segunda corrida)
- Dedupe en `content_runway_alerts` (creada de forma aditiva con advisory lock):
  - cambio de nivel (ámbar↔rojo) avisa de inmediato;
  - mismo nivel: cooldown 48 h para ámbar, 24 h para rojo;
  - solo se registra estado si el aviso se entregó (2xx real); si falla, se
    reintenta en la siguiente corrida.

## 4. Costo de recursos (revisión solicitada)

- **Cron:** ejecuta un número fijo de consultas agregadas (`GROUP BY`) sobre
  tablas existentes (settings, publications, x_posts, blog_posts,
  email_consents, approvals y chequeo `to_regclass` de newsletter_campaigns).
  No hace loops por organización en DB, no usa LLM, no llama APIs externas si no
  hay alerta. Sólo 2 invocaciones al día, `maxDuration=30s`.
- **Escrituras:** únicamente filas de dedupe en `content_runway_alerts` cuando
  una alerta se entrega; DDL idempotente una vez por proceso.
- **Correo:** un solo resumen semanal (lunes) a administración.
- **En la app:** la tarjeta usa las mismas consultas agregadas acotadas a la
  organización al renderizar la página (sólo 3 rutas server-side, sin polling ni
  llamadas desde el cliente).
- **Índices:** se apoyan en índices existentes (`content_publications` por
  org/fecha y status/fecha, `content_calendar_items` por org/fecha, unique de
  `x_posts`/`blog_posts`/`email_consents`, etc.).

## 5. Snapshot real al 2026-12-26 (solo lectura)

- **pandoras:** Instagram 21 piezas → 49 días (ok); X 16 posts → 37.3 días
  (ok); Blog 0 borradores → **crítico**; Newsletter sin suscriptores → `unknown`.
- **snarai:** Instagram 64 piezas → 149.3 días (ok); X 28 posts → 65.3 días
  (ok); Newsletter 0 ediciones pendientes con 1 suscriptor activo → **crítico**.

## 6. Fase siguiente (no incluida)

Cuando el radar esté estable: extender `content-draft` para generar borradores
de blog/newsletter/redes al cruzar ámbar, con aprobación humana antes de
publicar, y reutilizar/derivar contenido de posts existentes.

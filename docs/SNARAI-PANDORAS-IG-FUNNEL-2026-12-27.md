# Embudo Instagram de S'Narai y Pandora's — palabras clave, flujos y medición (2026-12-27)

**Estado:** implementado en código y validado localmente; pendiente de deploy.

## 1. S'Narai — keywords y flujos actuales

Cuenta: `snaraibucerias` (`igUserId` 29665124623125498 / webhook 17841425380042995).

| Keyword | Entregable | Título | Destino DM | Notas del flujo |
|---|---|---|---|---|
| `EXPEDIENTE` | D2 | El expediente completo | `/r/snarai/expediente` + PDF | Verificado en producción 27 dic 12:03 CDMX (DM + acuse público SENT) |
| `HOJA` | D1 | Las dos hojas | `/r/snarai/hoja` + PDF | — |
| `AÑO` | D3 | El año en una hoja | `/r/snarai/ano` + PDF | — |
| `NIVEL` | D4 | Los cuatro niveles | `/r/snarai/nivel` + PDF | — |
| `PLANO` | D5 | El plano | `/r/snarai/plano` + PDF | — |
| `OPERA` | D6 | Cómo opera | `/r/snarai/opera` + PDF | — |
| `SALIDA` | D7 | La salida | `/r/snarai/salida` + PDF | — |
| `PREGUNTA` | D8 | La pregunta de todos | `/r/snarai/pregunta` + PDF | — |
| `ETAPA`, `PARTIDA`, `FUNDADOR` | D9 | Etapa Fundadora | `https://snarai.aztecaz.xyz/fundador` | Enlace externo; DM con copy de etapa fundadora |
| `SNARAI` (legacy) | D2 por defecto | — | — | Flujo histórico por `media_id` / DM genérico |

**Observaciones del flujo S'Narai:**
- Todos los D1–D8 tienen landing propia con PDF, resumen, bullets y formulario de captura.
- El DM por keyword entrega **landing + captura + Discord**; no incluye CTA de agenda/WhatsApp directo en las plantillas por keyword (el WhatsApp aparece en plantillas generales). Recomendación: agregar CTA de agenda/WhatsApp al final de las plantillas de D2–D5 y medir clic.
- D9 apunta a otro dominio (`snarai.aztecaz.xyz`); se propaga UTM pero la medición de scroll/permanencia en ese dominio requiere el mismo tracker o una landing intermedia.

## 2. Pandora's — keywords y flujos actuales

Cuenta: `pandorasfinance` (`igUserId`/webhook 17841451292642980).

| Keyword | Entregable | Título | Destino anterior | Destino nuevo medible |
|---|---|---|---|---|
| `RWA` | RWA | Checklist de due diligence | PDF directo en blob | `/r/pandoras/rwa` (landing con PDF + captura + CTA a `pandoras.finance/es/rwa/aplicar`) |
| `FILTRO` | FILTRO | Checklist para calificar oportunidades | PDF directo en blob | `/r/pandoras/filtro` (+ CTA a Growth) |
| `GROWTH` | GROWTH | Plantilla de origen, consentimiento y seguimiento | PDF directo en blob | `/r/pandoras/growth` (+ CTA a Growth) |
| `SISTEMA` | SISTEMA | Checklist de autorización humana | PDF directo en blob | `/r/pandoras/sistema` (+ CTA a Hermes) |

**Observaciones del flujo Pandora's:**
- Antes el DM entregaba el PDF directo: no había landing medible ni captura de correo en el flujo de Instagram.
- Ahora `handleInstagramEvent` detecta URLs de PDF/blob y enruta a la landing `/r/pandoras/<code>`, que muestra resumen, PDF y formulario; la página conserva el CTA externo (`landingUrl`) para extender el embudo a `pandoras.finance`.
- Las plantillas de Pandora's ya incluían el enlace de landing en el texto; siguen llevando el UTM de Instagram en el enlace medible.

## 3. Medición implementada

**Tabla:** `marketing_funnel_events` (aditiva, `create table if not exists` + advisory lock).

**Eventos registrados:**
- `dm_sent` (servidor, al confirmar el DM con 2xx; incluye keyword, entregable y comment/message id).
- `page_view` (una vez por sesión/ruta).
- `scroll_25`, `scroll_50`, `scroll_75`, `scroll_100`.
- `dwell_10`, `dwell_30`, `dwell_60`, `dwell_120`.
- `exit` (tiempo total y scroll máximo alcanzado, vía `sendBeacon`).
- `pdf_click`, `whatsapp_click`, `cta_click` (clic en PDF, WhatsApp o CTA/landing externa).
- `form_start`, `form_submit` (formulario de captura).

**Enlaces del DM:**
- Se añaden `utm_source=instagram_dm`, `utm_medium=dm`,
  `utm_campaign=keyword_<keyword>`, `utm_content=<externalId>` y `src=ig_<keyword>`.
- El `captureUrl` también lleva el UTM y el código de entregable.
- Las sesiones usan un id aleatorio en `sessionStorage` (`pd_funnel_sid`), sin cookies ni PII.

**Dónde se ve:**
- `/admin/marketing/funnel` (sólo `SUPER_ADMIN`/`ADMIN`/`ADMIN_OPERATIONS`):
  - por org, entregable y keyword: DMs, sesiones de landing, lectura (scroll 50%+), 30 s+, PDF, CTA/WhatsApp, formulario, scroll promedio y permanencia promedio;
  - sección de `landing_events` externas de Pandora's (vertical hermes/growth/rwa).
- Enlace directo desde `/admin/content` → “Ver embudo y medición”.
- Eventos públicos a `POST /api/marketing/track` (Zod, org conocida, rate limit 300/min por IP, sin PII).

**Límites honestos:**
- No hay acuse de apertura del DM de Instagram; sólo entrega 2xx.
- No se mide lectura real del PDF fuera de la landing; sí el clic en abrir PDF.
- Un enlace abierto en otro dispositivo pierde la sesión anónima.
- `landing_events` de Pandora's es la fuente del sitio externo; si el sitio no envía eventos, esa sección queda vacía (no se inventan datos).

## 4. Qué mejorar después con estos datos

1. **S'Narai:** añadir CTA de agenda/WhatsApp a las plantillas por keyword y medir `whatsapp_click`/`cta_click`; hoy el camino a inversión depende de que la persona deje correo o entre a Discord.
2. **Pandora's:** comparar conversión de landings `/r/pandoras/*` vs. `landing_events` externas y ajustar el CTA primario.
3. **Seguimiento:** conectar el clic/lectura con el seguimiento (email/WhatsApp) sin enviar nada fuera de consentimiento.
4. **A/B de landings:** probar orden de bullets, PDF oculto vs. visible y copy del formulario usando scroll promedio y `form_submit`.

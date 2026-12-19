# S'Narai — Campaña «Etapa Fundadora: el punto de partida»

**Fecha:** 2026-12-19
**Estado:** creada en local. No sembrada en el calendario ni desplegada.
**Decisión pendiente:** reemplazar piezas de `snarai-2026-12` o correr en paralelo.

---

## 1. Objetivo

Comunicar con claridad que S'Narai está en **etapa fundadora**, explicar por qué
existe, qué se gana al entrar al punto de partida y por qué no es permanente,
sin explicar rendimientos, promesas ni reglas internas.

La campaña acompaña la narrativa de etapa ya definida en
`docs/SNARAI-COPY-REVIEW-2026-12-19.md` y el tiempo verbal de
`docs/SNARAI-CONTENT-SYSTEM-2026-12.md` §12.

---

## 2. Mensaje central

> **S'Narai está en su etapa inicial. La obra aún no comienza. La etapa
> fundadora es la que reúne el capital para arrancar el proyecto y no es
> permanente. Hoy puedes revisar el expediente, el contrato y la gobernanza;
> las condiciones se revisan en sesión.**

### Jerarquía de mensaje

| Nivel | Qué dice | Cómo se dice |
|---|---|---|
| **Hecho** | Hoy no hay obra; el proyecto está en etapa fundadora | Presente, verificable: «La obra aún no inicia»; «Hoy estamos en etapa inicial» |
| **Por qué** | La etapa reúne el capital para arrancar; antes de construir se ordena el expediente | Explicación simple, sin cifras ni fechas prometidas |
| **Qué se gana** | Entrar en el punto de partida: acceso al expediente y al proceso antes del cierre, revisión del contrato y del Título de Propiedad; derechos conforme al contrato | Sin precios, sin retornos, sin «mejores rendimientos» |
| **Urgencia** | La etapa fundadora es previa a la obra y no es permanente; cuando el proyecto avanza, la etapa cambia | Sin cuenta regresiva inventada ni cupo inventado: «No hay fecha pública de cierre» |
| **Prueba** | Expediente, Data Room, Project Status Report, gobernanza y riesgos declarados | «Antes de la obra, esto ya existe» |
| **Límite** | No hay fechas de obra ni resultados garantizados; la liquidez depende del contrato y del mercado | Se dice sin adornos; refuerza confianza |

### Lo que NO se dice

- Precios, montos, condiciones específicas, número de títulos ni niveles.
- Rendimientos, utilidades proyectadas, plusvalía, apreciación o retorno.
- Fechas de obra o de operación como hechos o promesas.
- «Fideicomiso», «NOM-151», «hotel», «noches», «CPs», «certificados de
  participación», «fraccionada».
- Escasez falsa, contadores regresivos inventados o «últimos lugares».

### Urgencia honesta

La urgencia es estructural, no artificial:

1. La etapa fundadora existe **antes de la obra**.
2. Se cierra cuando el proyecto avanza a la siguiente etapa.
3. No hay una fecha pública de cierre ni un cupo prometido.
4. Si alguien quiere revisar el expediente y las condiciones, la conversación
   se agenda **mientras el proyecto está en su punto de partida**.

---

## 3. Landings

**Arquitectura:** 1 landing principal de campaña + 1 landing de apoyo/prueba.
No son varias landings compitiendo: ambas alimentan el mismo embudo y el resto
de la arquitectura son las páginas canónicas existentes (`/`, `/white-paper`,
`/institutional`, `/portal`).

| Ruta | Rol | Tema | CTA |
|---|---|---|---|
| `/{locale}/fundador` (`/es` sin prefijo; `/en/fundador`) | **Principal** | Etapa fundadora: dónde estamos, por qué, qué se gana, por qué ahora, qué revisar, límites y FAQs | WhatsApp `SNARAI FUNDADOR`, captura de correo, botón a expediente, **checkout de etapa fundadora**, **ya invertí → portal** |
| `/{locale}/fundador/expediente` | **Apoyo / prueba** | Antes de la obra, esto ya existe: expediente, gobernanza, riesgos y estado | WhatsApp `SNARAI EXPEDIENTE`, captura de correo, volver a fundador, **checkout de etapa fundadora**, **ya invertí → portal** |

Ambas incluyen `FAQPage` JSON-LD, canonical y hreflang. Enlaces añadidos en
home, sitemap, `llms.txt` y `llms-full.txt`.

### Home principal (`/`)

- El hero ahora declara que S'Narai está en etapa fundadora y que la obra aún
  no inicia.
- CTA principal del hero: «Conocer la etapa fundadora» → `/fundador`.
- Nueva sección «Etapa fundadora» en la home con acceso a `/fundador`,
  `/fundador/expediente` y `/portal`.
- Nueva sección «Comunidad y contacto» con Instagram `@snaraibucerias` y el
  agente de S'Narai por WhatsApp (`wa.me/18336529213?text=SNARAI`).
- Footer v2: enlaces a «Etapa Fundadora», «Antes de la obra», Instagram,
  «Agente de S'Narai · WhatsApp» y Mi Portal.
- La home y las landings comparten el mismo agente de WhatsApp configurado en
  `projects.extra_config.community.whatsappNumber` (+18336529213); los enlaces
  de campaña usan la keyword `SNARAI FUNDADOR` o `SNARAI EXPEDIENTE`.

### Checkout y portal de inversionista

- El CTA de checkout usa el mecanismo existente `useCheckout('Fundador')`, que
  abre `https://dash.pandoras.finance/pay/snarai/fundador` con:
  - `origin=<origen de la landing>`, para regresar al portal de S'Narai;
  - `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` y
    `ref` cuando existen (desde `snarai_attribution` o la URL actual).
- Al confirmar la participación, `CheckoutClient` construye
  `${origin}/portal?membership=active&wallet=<wallet>` y ofrece «Ir a mi portal».
- Si el checkout se abre sin `origin`, el fallback para S'Narai usa
  `projects.website` (`https://snarai.aztecaz.xyz`) para no perder el acceso al
  portal.
- El acceso al portal (`/portal`) es visible siempre en Navbar, menú móvil,
  Footer y landings de campaña; ya no depende de `isMember || hasWallet` en
  localStorage.
- El portal de inversionista es `/portal` del sitio S'Narai (`PortalView`), no
  `/portal/[organizationSlug]` del dashboard (ese es el portal de organización).

---

## 4. Palabras clave y materiales para enviar

El sistema de comentarios/DM de Instagram ya resuelve `keyword → entregable →
plantilla` desde `projects.extra_config.community`. Se añade:

| Keyword | Entregable | Material | Cuándo usarla |
|---|---|---|---|
| `FUNDADOR` | `D9` | Landing `/fundador` | Posts de etapa, urgencia y qué se gana |
| `ETAPA` | `D9` (alias) | Landing `/fundador` | Carrusel «Por qué existe la etapa fundadora» |
| `PARTIDA` | `D9` (alias) | Landing `/fundador` | Post «Qué se gana en el punto de partida» |
| `EXPEDIENTE` | `D2` (existente) | PDF / página `/fundador/expediente` | Piezas «Antes de la obra, esto ya existe» |

Keywords existentes que siguen disponibles: `SNARAI`, `HOJA`, `AÑO`, `NIVEL`,
`OPERA`, `PLANO`, `SALIDA`, `PREGUNTA`, `EXPEDIENTE`.

Cada plantilla de DM entrega el material, ofrece captura de correo
(`https://dash.pandoras.finance/c/snarai?src=...`) y la invitación a Discord.
El material de `D9` es la landing; si el enlace aún no está desplegado, la
keyword no debe promocionarse hasta el deploy.

---

## 5. Flujo y embudo multicanal

```text
Instagram / X / WhatsApp status / Telegram / Discord
        ↓
Post o pieza con keyword (FUNDADOR · ETAPA · PARTIDA · EXPEDIENTE)
        ↓
Comentario o DM con la palabra clave
        ↓
Respuesta privada automática:
  - material/landing según keyword
  - enlace WhatsApp con la keyword
  - captura de correo
  - invitación a Discord
        ↓
Landing /fundador o /fundador/expediente
        ↓
WhatsApp (Hermes) o captura de correo
        ↓
Conversación con el equipo → sesión patrimonial
        ↓
Lead en CRM (proyecto 17) con origen y keyword
```

### Por plataforma

| Plataforma | Pieza | Acción | Destino |
|---|---|---|---|
| **Instagram** | Reels F01, F03, F04; carruseles F02, F05 | Comenta `FUNDADOR` / `ETAPA` / `PARTIDA` / `EXPEDIENTE` | DM → landing |
| **Instagram stories** | FS01–FS04 | Responde la historia con la keyword o sticker de enlace | DM / landing |
| **X** | FX01–FX03 | Escribe la keyword o abre el enlace con UTM | DM / landing |
| **WhatsApp status** | FW01–FW02 | Responde `FUNDADOR` o `EXPEDIENTE` | Conversación Hermes |
| **Telegram** | Reenviar pieza | Escribe `FUNDADOR` | Bot Hermes / landing |
| **Discord** | Aviso en canal de anuncios | Enlace con UTM a `/fundador` | Landing |
| **Correo** | Secuencia de consentimiento | CTA con UTM a `/fundador` | Landing |
| **Web / home** | Enlace «Etapa fundadora: el punto de partida» | Click a `/fundador` | Landing |

### UTMs

- `utm_source`: `instagram` / `x` / `whatsapp` / `telegram` / `discord` / `email`.
- `utm_medium`: `organic_social` (o `email`).
- `utm_campaign`: `snarai-fundadora-2027-01`.
- `utm_term`: keyword en minúsculas (`fundador`, `etapa`, `partida`, `expediente`).
- `utm_content`: `snarai-fundadora-f01`, etc.

---

## 6. Contenido nuevo (en paralelo)

Calendario fuente: `apps/dashboard/src/lib/content/snarai-founder-calendar.ts`
(`snarai-fundadora-2027-01`, 14 piezas):
- 5 posts/reels IG (`F01–F05`).
- 4 historias IG (`FS01–FS04`).
- 3 posts X (`FX01–FX03`).
- 2 estados de WhatsApp (`FW01–FW02`).

No se sembró en `content_calendar_items` todavía: primero se crea todo y luego
se decide si sustituye piezas de `snarai-2026-12` o corre en paralelo. El seed
ya soporta `--tenant=snarai-fundadora`.

El copy completo de posts, guiones, stories y mensajes está en
`docs/SNARAI-ETAPA-FUNDADORA-CONTENIDO.md`.

---

## 7. Medición

- Cada pieza lleva UTM y keyword.
- `social_dm_log` registra keyword/entregable; `marketing_leads` registra el
  lead del proyecto 17; `email_consents` registra la captura si el usuario la
  elige.
- Leer a 24/72/168 h con el sistema de `content_metrics`.
- Señales de la campaña: comentarios/DMs con keyword, clics a landing, capturas
  de correo, conversaciones WhatsApp y leads en CRM.
- Sin Pixel/CAPI: la medición es de origen y CRM, no de pauta.

---

## 8. Checklist de lanzamiento

- [ ] Aprobar copy y diseño de las landings y calendario fundador.
- [ ] Deployar S'Narai (`snarai.aztecaz.xyz`) para que `/fundador` y
      `/fundador/expediente` respondan 200.
- [ ] Configurar `D9`/keywords en `projects.extra_config.community` (script
      `configure-snarai-founder-keywords.ts`).
- [ ] Probar keyword `FUNDADOR` en Instagram DM/comentario de prueba (sin enviar
      a usuarios reales) y confirmar que el DM lleva a `/fundador`.
- [ ] Decidir si la campaña corre en paralelo o reemplaza piezas del calendario
      actual.
- [ ] Producir el primer lote (F01–F03) después de aprobar.
- [ ] Confirmar que los PDFs históricos en `public/docs` no se promocionan.

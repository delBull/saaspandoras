# Pandora's — Estrategia de canales (tenant maestro)

Estado: 2026-12-19. Sin deploy.

## Canales

| Canal | Rol | Piezas del calendario | Publicación |
|---|---|---|---|
| **LinkedIn** | Principal B2B (Hermes + Growth y RWA) | 13 piezas (`P01–P13`) | Manual desde perfil personal / página, revisar copy y aprobar antes |
| **X** | Principal B2B / discusión | 13 piezas (`X01–X13`, espejo de `P01–P13`) | Cola `x_posts` + cron `publish-x` (ya corregido para todos los tenants) |
| **Instagram** | Secundario: reels y storytelling | 30 historias + 4 reels (`R01–R04`) | Publicador IG + cron `publish-content`; requiere credenciales propias de Pandora's |
| **Discord** | Comunidad, CTA específico desde X | `X01` y `X11` derivan a la comunidad | Invitación configurada en `NEXT_PUBLIC_PANDORAS_DISCORD_URL`; fallback: `https://discord.gg/mAhnd7pXZW` |
| **Facebook** | **Diferido** | Sin piezas | No abrir todavía; ver decisión abajo |

## UTMs

Cada pieza del calendario (`content_calendar_items`) guarda en `publish_config.attribution`:

- `vertical`: `hermes` | `growth` | `rwa`.
- `link`: URL con UTM ya aplicado.
- `utm_source`: canal (`linkedin` / `x` / `instagram`).
- `utm_medium`: `organic_social`.
- `utm_campaign`: `pandoras-<vertical>-2026-12`.
- `utm_term`: la vertical.
- `utm_content`: `pandoras-<serie>` (`pandoras-p01`, `pandoras-x01`, `pandoras-r01`, `pandoras-s01`…).
- `ctaTarget`: `link` o `discord` (sólo `X01` y `X11` por ahora).

El CRM de Pandora's ya filtra el pipeline por `hermes`, `growth` y `rwa`.
La campaña identifica la vertical y el contenido identifica la pieza.

## Credenciales de Instagram (multi-organización)

El publicador y el colector de métricas ahora resuelven el token por
organización y no comparten el de S'Narai:

- S'Narai: `META_IG_ACCESS_TOKEN_SNARAI` + `META_IG_USER_ID_SNARAI` (histórico).
- Pandora's: `META_IG_ACCESS_TOKEN_PANDORAS` + `META_IG_USER_ID_PANDORAS`
  (o credenciales de plataforma `META_IG_ACCESS_TOKEN` / `META_IG_USER_ID`).
- Otro tenant: `META_IG_ACCESS_TOKEN_<SLUG>` + `META_IG_USER_ID_<SLUG>`.

Si falta la credencial de Pandora's, una pieza suya falla con el nombre exacto
de la variable faltante; no se publica con la cuenta de otro tenant.

## X y Discord

- El cron de X (`publish-x`) y el de métricas (`x-metrics`) procesan todos los
  tenants; el token se resuelve con la organización dueña de la integración X
  (`X_DEFAULT_ORG_ID`, por defecto `pandoras`).
- Las piezas `X01` (Hermes propone, una persona autoriza) y `X11` (Pipeline con
  origen) llevan CTA a Discord con los mismos UTMs de canal/pieza/vertical para
  poder medir la entrada desde X.

## Decisión Facebook (recomendación)

**No abrir Facebook todavía para Pandora's ni para S'Narai.** Criterios para
reabrirlo:

1. Los canales primarios (LinkedIn/X para Pandora's; Instagram/X/WhatsApp para
   S'Narai) tienen operación estable y medición funcionando.
2. Hay credenciales de Meta Pixel/CAPI y una decisión explícita de consentimiento
   y dominio verificado.
3. Hay responsable de comunidad/moderación y capacidad de responder mensajes.
4. El material real de S'Narai y el primer lote de Pandora's ya están publicados
   y medidos.

Hoy abrir una página sin Pixel/CAPI ni operación de mensajes sólo crea otro
frente de contenido sin medición. Se mantiene `facebook: 'DEFERRED'` en el
calendario de Pandora's.

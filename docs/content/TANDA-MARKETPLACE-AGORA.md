# Tanda Marketplace · Agora — By Pandora's (borradores para aprobación)

**Fecha:** 31 dic 2026. **Estado:** piezas cargadas en `content_calendar_items` como `DRAFT` (requieren aprobación humana).
**Objetivo:** dos rutas por pieza: consumidor → `app.pandoras.finance/marketplace`; dueño de app/proyecto → `pandoras.finance/es/redes/proyectos` (y RWA → `/es/rwa/aplicar`).
**Keyword:** `MARKETPLACE` (entregable: guía `docs/content/AGORA-GUIA-PUBLICAR-APP.md`, PDF público `/guides/agora-guia-publicar-app.pdf`, landing `/r/pandoras/marketplace`).
**Regla:** sin promesas de usuarios, ingresos, rendimientos ni métricas inventadas; sólo lo que el sistema hace.

## Piezas

| # | Canal / formato | Fecha | Título | Hook | CTA consumidor | CTA tenant |
|---|---|---|---|---|---|---|
| MK01 | instagram / reel | 2027-01-12 | Tu app no necesita otra landing | Una ficha curada vale más que diez enlaces sueltos. | `app.pandoras.finance/marketplace` (utm_content=mk01_reel) | `pandoras.finance/es/redes/proyectos` (utm_content=mk01_reel_tenant) |
| MK02 | instagram / story | 2027-01-14 | Qué mira la curación antes de publicar | Antes de salir en Agora, cada ficha pasa por revisión humana. | Landing `/r/pandoras/marketplace` | — |
| MK03 | linkedin / carousel | 2027-01-19 | Anatomía de una ficha de marketplace | Identidad, categoría, links verificados y un CTA claro. Nada más. | `app.pandoras.finance/marketplace/snarai` | `pandoras.finance/es/redes/proyectos` |
| MK04 | x / static | 2027-01-21 | Publicamos el contrato de curación del marketplace | DRAFT → IN_REVIEW → APPROVED → PUBLISHED. Con aprobación humana y bitácora. | `app.pandoras.finance/marketplace` | Guía keyword MARKETPLACE |
| MK05 | linkedin / post | 2027-01-26 | El marketplace no es un directorio abierto | Sólo fichas aprobadas; demos, tests y tenants privados quedan fuera por código. | `app.pandoras.finance/marketplace` | `pandoras.finance/es/rwa/aplicar` |
| MK06 | facebook / post | 2027-01-28 | ¿Tienes una app o un proyecto? | Cuéntanos qué quieres ordenar primero; el lead entra al CRM con su origen. | `app.pandoras.finance/marketplace` | `pandoras.finance/es/redes/proyectos` |
| MK07 | instagram / story | 2027-02-02 | Agora abre con una ficha publicada | S'Narai es hoy la única ficha pública. Los demos no cuentan. | `app.pandoras.finance/marketplace` | — |
| MK08 | instagram / reel | 2027-02-04 | Dos rutas, un sistema de medición | Consumidor explora; dueño de app aplica. Todo lead con consentimiento y UTM. | `app.pandoras.finance/marketplace` | `pandoras.finance/es/redes/proyectos` |

## Notas de ejecución
- No se publica nada hasta aprobación humana (`content_calendar_items.status = APPROVED` + `approved` donde aplique).
- Antes de aprobar: verificar que el PDF `/guides/agora-guia-publicar-app.pdf` y la landing `/r/pandoras/marketplace` respondan 200 en producción, y que `app.pandoras.finance` ya apunte a Vercel.
- Medición: UTMs por pieza + `FunnelTracker` + `marketing_leads` / `marketing_lead_events` del tenant (no se comparten bases entre tenants).

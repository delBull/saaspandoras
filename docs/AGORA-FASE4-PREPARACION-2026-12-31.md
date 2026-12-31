# Agora · Preparación Fase 4 — Unificación TMA + Edge + identidad nativa-first

**Fecha:** 31 dic 2026. **Estado:** plan preparado (`SPECIFICATION`), sin implementación de Fase 4 en este turno.
**Punto de partida (ya hecho):** Fases 0–3; Core marketplace + leads + PBOX ledger/outbox desplegados (`8269ab839`, `dpl_AtmNNW9b5JkkdL7KK6efH7w9f2qy`); Edge/TMA desplegados en `main` (`4691634`, Railway `86d4ae9d-82e1-4891-a2ab-2a9631d284e0`, Vercel `dpl_HBZjs6kWMVncf83iHxUxNatyVxwr`); scaffold Expo `apps/agora-mobile`.

---

## 1. Inventario actual (qué hay que unificar)

| Pieza | Estado actual | Destino Fase 4 |
|---|---|---|
| **Marketplace Agora** | Fuente única Core: `marketplace_listings` + `GET /api/v1/marketplace/listings` (+ detalle, leads, curaduría); cliente `@saasfly/shared/marketplace`. | Web y app nativa ya lo consumen; TMA debe consumir el mismo contrato (vía proxy Edge o directo a Core). |
| **Catálogo TMA** | TMA llama `GET /api/v1/protocols` (Edge DB local: protocolos/artefactos cacheados); Home muestra protocolos destacados y "Bóveda de Cosecha". | Edge mantiene features de participación (misiones/actividad/artefactos), pero **no duplica fichas del marketplace**; el catálogo público se lee de Core. Decidir si el Home TMA conserva protocolos como “Participación” y añade sección “Agora” con listings. |
| **PBOX** | Edge sin llaves/simulación; `GET /wallet` lee `GET /api/v1/internal/pbox/status` de Core; `POST /pbox/claim` delega a Core; migración legacy idempotente. | Core sigue siendo dueño del ledger/claim; UI Agora nativa/web añade saldo/claim; TMA conserva su bóveda como canal. PBOX on-chain sigue bloqueado hasta Etapa A/B de `AGORA-PBOX-ACTIVACION-REVISION`. |
| **Identidad** | DBs separadas (Core Neon / Edge Railway). Link Telegram↔Core por `validateLinkChallenge` + `users.telegram_id`; fix migración legacy `4691634`. | Identidad canónica Core; link explícito por canal; app nativa auth Core; Edge adapter Telegram. Documento: `docs/AGORA-IDENTIDAD-NATIVA-Y-DBS-2026-12-31.md`. |
| **App nativa** | `apps/agora-mobile` Expo Router consume marketplace API; sin auth todavía. | Auth consumidor Core (passkey/email/Apple/Google), PBOX summary/claim, deep links a listings, push opt-in. |

## 2. Work packages Fase 4

### WP1 — Edge como adaptador del marketplace (sin romper TMA)
- Añadir en Edge un módulo `MarketplaceModule` de sólo lectura que haga proxy autenticado S2S a Core (`PANDORA_CORE_URL` + `PANDORA_CORE_KEY`) para `GET /api/v1/marketplace/listings` y `/:slug`, con timeout corto y cache opcional en memoria (no DB).
- Alternativa preferida si TMA puede llamar a Core directo: usar `@saasfly/shared/marketplace` o `GET https://app.pandoras.finance/api/v1/marketplace/listings` desde TMA. Decidir según CORS/CSP y acoplamiento. **Regla:** una sola fuente (`marketplace_listings`), ningún espejo en Edge DB.
- Tests: proxy devuelve sólo `PUBLISHED` (defensa en profundidad), 503 fail-closed si Core no responde, no expone claves.

### WP2 — TMA consume el contrato Agora
- Reemplazar en TMA el enlace fijo `https://staging.dash.pandoras.finance` (Home) por `VITE_APP_URL`/`https://app.pandoras.finance`.
- Añadir sección “Agora” en Home/Perfil con listings curados (mismo DTO v1) y CTA a detalle/portal; mantener protocolos/artefactos como capa de participación.
- Actualizar copy obsoleto: FAQ “Base Sepolia” → red real; textos de PBOX alineados a utility sin promesas.
- No romper auth Telegram (`initData`) ni sesiones existentes (`__pbox_sid`).

### WP3 — Identidad nativa-first y soporte Telegram
- Core: consolidar login consumidor (passkey/email/Apple/Google) + endpoints `GET /api/v1/me/pbox/summary`, `POST /api/v1/me/pbox/claim`, historial.
- Core: link explícito de canal (`user_identities` provider `telegram` o `identity_links`) con unicidad por `(provider, provider_id)`; Edge guarda `core_user_id` y no crea usuarios Core.
- Edge: `POST /internal/identity/resolve` (initData → sesión Edge + `core_user_id` opcional) y `validate-link` sólo con token de un solo uso; corregir `TelegramService` 401 (token bot) y el warning silencioso de `validateTelegramLinkAction` en Core.
- App Expo: login Core + perfil + “Conectar Telegram” opcional; sin wallet obligatoria.

### WP4 — Participación/monetización (Fase 5 enganchada)
- Leads de marketplace ya entran a `marketing_leads` + `marketing_lead_events` del tenant con consentimiento/UTM (hecho).
- Añadir analítica de marketplace (view/click/install/lead) con consentimiento; no inventar métricas.
- Planes SaaS Hermes+Growth y trial 72h: reutilizar flujo existente; marketplace como canal de adquisición.
- PBOX: activar emisión verificada + claim en background (ver `docs/AGORA-PBOX-ACTIVACION-REVISION-2026-12-31.md`).

## 3. Orden sugerido y criterios de aceptación

1. **WP1 + WP2** (TMA lee listings Core por proxy o directo) — verificar `tma.pandoras.finance` 200, Home muestra sólo listings `PUBLISHED` (hoy `snarai`), sin romper login/misiones.
2. **WP3** identidad nativa (Core consumer auth + link) — pruebas adversariales: misma credencial no duplica usuario; link reutilizado/expirado falla; tenant cruzado falla.
3. **PBOX Etapa A/B** (testnet→mainnet) — sólo cuando Marco decida direcciones/worker; el claim sigue fail-closed hasta entonces.
4. **WP4** métricas y monetización — sin abrir checkout/rendimientos sin aprobación legal/curation.

## 3.b Avance implementado (31 dic 2026)

- **WP1 Edge marketplace proxy:** `MarketplaceModule` + `GET /api/v1/marketplace/listings` y `/:slug` en Edge (`api-tma.pandoras.finance`) proxied a Core (sólo `PUBLISHED`; sin DB local). Verificado: `200`, `total:1`, `snarai`. Deploy Railway `2ce054b5-8343-4ac5-92d8-a360ab99af82` SUCCESS.
- **Compatibilidad API TMA:** middleware en `main.ts` normaliza `/api/v1/*` → `/api/*`; `TmaCompatController` expone `POST /api/v1/tma/auth` y `POST /api/v1/tma/auth/link` (valida `initData` + firma del mensaje, vincula wallet al `TelegramUser` local sin crear usuarios Core); TMA ahora guarda el token real (`X-Telegram-Auth`) en vez de `tma_session_active`.
- **TMA UI:** link fijo a `staging.dash.pandoras.finance` reemplazado por `Agora Marketplace` (`app.pandoras.finance/marketplace` con UTM); FAQ actualizada a red configurada/testnet Sepolia.
- **Deploy TMA:** Vercel `dpl_4GaPX4BuJJuwUQHu3sBN69B8QUyB` READY, alias `tma.pandoras.finance` → 200; bundle `index-DcBLL_8q.js`.
- `POST /api/v1/tma/auth` sin `initData` responde `401 Missing initData` (ruta existente, no 404).
- **NOT VERIFIED:** flujo TMA completo con `initData` real de Telegram y `/tma/auth/link` con firma real (requiere abrir la TMA desde Telegram); endpoints TMA `v1/external/governance/*` siguen apuntando a una ruta no presente en Edge/Core y quedan para WP3/WP4.

## 4. Riesgos/decisiones abiertas
- ¿TMA consume Core directo o vía proxy Edge? (recomendado proxy Edge por CORS/auth de TMA y para no exponer Core a cambios de red; pero el contrato público es el mismo).
- ¿TMA conserva protocolos locales como “participación” o se migran también a `projects` Core? (no bloquear Agora por ello; el catálogo público ya es Core).
- `TelegramService` 401: revisar token del bot en Railway antes de prometer notificaciones TMA.
- El warning silencioso de sync `telegram_id` en Core debe volverse fallo visible antes de abrir nativa+Telegram a escala.

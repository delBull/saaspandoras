# Agora · Revisión de fases (marketplace + app Expo) y cierre de huecos — 2027-01

**Alcance:** revisar contra `docs/PANDORAS-MARKETPLACE-APPS-NATIVAS-PLAN-2026-12-31.md` y `docs/AGORA-FASE4-PREPARACION-2026-12-31.md` qué fases faltaban para el marketplace Agora y la app nativa, y cerrar lo que no dependía de terceros/dispositivos.

## 1. Fases del plan vs estado real

| Fase | Estado | Evidencia / qué falta |
|---|---|---|
| Fase 0 · decisiones, contrato v1, tabla curada, seed S'Narai | **Completa** | `marketplace_listings`, migración 0153, DTO v1, `isPublicListing` |
| Fase 1 · API pública, curación admin, web Agora, leads consentidos | **Completa** | `/api/v1/marketplace/listings`, `/api/v1/nexus/marketplace/listings`, `AdminMarketplaceView`, `/marketplace`, leads + UTM; live 200 |
| Fase 2 · contenido y adquisición | **Completa (borradores)** | keyword/deliverable MARKETPLACE, PDF, landing, MK01–MK08 DRAFT (aprobación humana pendiente) |
| Fase 3 · app nativa Expo scaffold | **Completa (scaffold)** | `apps/agora-mobile`: home, detalle, lead form, theme/config; `tsc` 0 |
| Fase 4 WP1/WP2 · Edge proxy marketplace + TMA consume contrato | **Completa** | Edge `MarketplaceModule` proxy; TMA link a Agora; live `200`, `total:1` |
| Fase 4 WP3 · identidad nativa-first (login Core consumidor, link Telegram, `/me/pbox/*`) | **Pendiente (DEPENDENT)** | Requiere definir proveedor de auth consumidor (passkey/email/Apple/Google) y endpoints `/api/v1/me/pbox/*`; hoy Core sólo expone PBOX S2S y TMA usa `initData`/link. No se creó auth paralela para no romper contratos. |
| Fase 4 WP4 · analítica marketplace | **Parcial implementada** | `marketplace_events` + `POST /api/v1/marketplace/events` + `trackMarketplaceEvent`; web y mobile registran view/click/lead; TMA aún no emite eventos (usar el mismo contrato cuando se despliegue TMA). |
| Fase 5 · participación/monetización | **Parcial** | Leads y PBOX EARN/claim background activos; planes SaaS/checkout y revisión legal quedan para negocio/counsel (documentado en `AGORA-LEGAL-COMPLIANCE-MAINNET-2027-01.md` y economía). |

## 2. MVP app Expo (§3.3 del plan)

| Ítem MVP | Estado | Nota |
|---|---|---|
| 1. Onboarding + login consumidor / modo invitado | **Pendiente (WP3)** | Depende de auth Core; invitado ya opera para catálogo/detalle/lead. |
| 2. Explorar catálogo, filtros, búsqueda | **Completo** | Home mobile con API v1. |
| 3. Detalle + CTA contextual | **Completo** | `listing/[slug].tsx`; view/click/lead trackeados. |
| 4. Favoritos / Mi espacio | **Pendiente** | Requiere storage local (AsyncStorage/SecureStore) o auth; no se añadió dependencia nativa sin aprobación de build. |
| 5. Push notifications | **Pendiente (DEPENDENT)** | Requiere certificados APNs/FCM y proyecto EAS; no simulable en local. |
| 6. Deep links / universal links | **Implementado (config)** | `app.json` associatedDomains + Android intentFilter `/listing`; web `/listing/[slug]` redirige a `/marketplace/[slug]`; share de ficha. Runtime en dispositivo NOT VERIFIED. |
| 7. Hermes contextual sobre catálogo | **Opcional MVP** | No bloquea release; depende de endpoint público curado. |
| 8. Analítica + consentimiento | **Implementado** | Eventos anónimos sin PII; leads con consentimiento explícito. |

## 3. Cierres añadidos en esta ronda

- Deep links iOS/Android y redirect web `/listing/[slug]`.
- Compartir ficha con URL pública y tracking de clic `share`.
- Pantalla `about` nativa con cláusulas PBOX (utilidad, sin inversión/rendimiento/redención), privacidad/consentimiento y topes; enlace desde Home.
- Analítica anónima de marketplace (`view`/`click`/`lead`) en web y mobile.
- Copy TMA alineado a utilidad (VirtualGuide, Home, FAQ) y `Privacy.tsx` existente.

## 4. Pendientes explícitos (no bloquean deploy técnico, sí release pública)

1. **Auth consumidor Core** (WP3): definir proveedor (passkey/email/Apple/Google) y endpoints `/api/v1/me/pbox/summary` + `/claim`; conectar Expo login/perfil y “Conectar Telegram” opcional.
2. **Favoritos/Mi espacio** con storage local o auth.
3. **Push** con EAS/APNs/FCM y opt-in explícito.
4. **Runtime nativo real** (TestFlight/Internal testing) y capturas/links de tienda de tenants Forge/Rabbitty/ARK.
5. **ToS/Aviso de Privacidad/Aviso de Riesgo** revisados por counsel y publicados en las tres superficies.
6. **TMA analytics**: emitir `view`/`click` desde el frontend TMA usando el mismo endpoint (requiere deploy del frontend TMA).

# Agora · Integración de Hermes Agent (in-app, WhatsApp y aprovisionamiento de tenants) — 2027-01

**Alcance:** revisión del Hermes existente en Core/Edge y propuesta de integración omnipresente en la app Agora (Expo/web/TMA). **Estado:** F0 implementado (`/api/v1/me/hermes/chat` + pantalla `/hermes` en Expo); F1–F4 son propuesta (`SPECIFICATION`).

## 0. F0 implementado (1 ene 2027)

- **Core:** `POST /api/v1/me/hermes/chat` — `getAuth` sesión verificada, wallet de sesión como actor; `OrganizationSDK.resolve('pandoras','HERMES')`; `HermesRuntime` con `clearanceLevel: 'PUBLIC'`, permisos `[]`; rate limit 30/min por wallet; `conversationId agora:<wallet>:<id>`; lead en `marketing_leads` sólo si `consent=true` + email; error honesto `503 HERMES_UNAVAILABLE` si provider falla. Test 401 sin sesión passed.
- **Expo:** `app/hermes.tsx` chat con sugerencias (S'Narai, ofertas, PBOX, DAOs, publicar app), gate de login, disclaimer IA, estados loading/error; `src/api/hermes.ts`; tarjeta “Hermes · tu guía en Agora” en Inicio; ruta registrada en `_layout`.
- **Validación:** dashboard `tsc` 0; mobile `tsc` 0; vitest 6 archivos / 18 tests passed. Smoke live y runtime real dependen del deploy/provider (pendiente de verificar tras deploy).

---

## 1. Lo que ya existe (mecanismos reutilizables, no crear paralelos)

| Pieza | Dónde | Qué hace | Autoridad / límite |
|---|---|---|---|
| **Hermes Runtime** | `packages/hermes-core` (`HermesRuntime`, `getDefaultRuntime()`) | Responder con contexto, conocimiento, políticas, sesiones ligadas (`ActorIdentityBindingService`) | LLM propone; no autoriza ni ejecuta |
| **Chat autenticado** | `POST /api/v1/hermes/chat` | Sesión de portal (cookie) o Bearer de `SessionTokenService`; resuelve `canonicalOrgId` vía `resolveCanonicalAuthSession`; rate limit por tenant; surfaces/handoff | No acepta todavía session consumidor Agora (`__pbox_sid`) como actor first-class |
| **Chat público** | `POST /api/v1/public/hermes/chat` | API key de `public_integrations` con `hermes:chat:public`; `clearanceLevel: PUBLIC`; scope restringido; persiste lead en `marketing_leads` | Requiere API key pública; no apto para sesión de usuario Agora |
| **WhatsApp** | `POST /api/whatsapp/simple` + `lib/whatsapp/dispatcher.ts` | Webhook Meta con HMAC fail-closed, dedupe por message id, `HumanHandoffProtocol`, aislamiento por tenant (`runtime.respond({organizationId})`), token de salida por tenant, transcripción de audio | Canal ≠ superficie ≠ autoridad; legacy Baileys deprecado; ruta bridge `external/whatsapp/webhook` no es Meta |
| **Aprovisionamiento tenant (plataforma)** | `POST /api/v1/internal/onboarding/provision` | `TenantProvisioningService` con wallet de sesión JWT verificada; idempotente; bloquea RWA self-serve; alerta Discord | Wallet sale de la sesión, no del body |
| **Aprovisionamiento inteligencia Hermes** | `POST /api/v1/hermes/tenants/provision` | `TenantProvisioner.provisionTenantIntelligence`: claims, ClaimContract/IPFS, manifest firmado, políticas/soul | Requiere autorización `TenantGateway` / admin |
| **Autonomía y portal** | `lib/governance/autonomy.ts`, portal `/portal/[slug]` | Preset strict por default; cambios auditados `TENANT_AUTONOMY_CHANGED`; remitente por tenant | Tenant ve; sólo gobernanza cambia autonomía |
| **Identidad/ledger** | `users`, `user_identities`, `verified_identities`, `hermes_action_ledger`, `security_events` | Identidad canónica; trazabilidad de acciones | Regla `Identity → Context → Capability → Policy → Resource Scope → Execution` |
| **Catálogo Agora** | `marketplace_listings`, `/api/v1/marketplace/*`, `/api/v1/catalog`, `/api/v1/agora/governance` | Fuente curada y pública | Sólo listings `PUBLISHED`, sin datos privados de tenant |

**Riesgos ya documentados en `HERMES-WHATSAPP-PRE-EXECUTION-ANALYSIS.md`:** provider/modelo único/Ollama (fallback), caso especial S'Narai hardcodeado (`organizationName.includes('snarai')`), dos rutas webhook, `KuboRpcIpfsProvider 401`, `whatsapp_users` legacy. Resolver antes de escalar tenants.

---

## 2. Diseño propuesto: Hermes omnipresente en Agora

```text
App Agora (Expo / web / TMA)       WhatsApp (Meta Cloud)        Portal tenant
        │ sesión Core verificada          │ HMAC + dedupe            │ sesión portal
        ▼                                ▼                          ▼
  Core API (BFF Agora)  ───────►  WhatsApp Dispatcher  ───────►  Hermes Runtime
  /api/v1/me/hermes/chat           (HQ o tenant por número)       (PUBLIC / TENANT_RESTRICTED)
        │                                                          │
        ├─ lectura: catálogo/listings/DAOs/evidencia pública       ├─ conocimiento tenant-scoped
        ├─ propuestas: lead, favorito, aplicar RWA, publicar app   ├─ propuestas estructuradas
        └─ aprobación/confirmación → acción gobernada              └─ auditoría / handoff humano
```

### Principios que NO se rompen
1. **Hermes no autoriza ni ejecuta**: toda acción sensible (crear tenant, pagar, reclamar, desplegar) nace como propuesta estructurada → validación → capability/policy/resource scope → confirmación → ejecución server-side.
2. **Una sesión, un scope**: la sesión de consumidor Agora (`getAuth`) sólo da acceso a lectura pública y a sus propios datos; nunca a conocimiento privado de otro tenant.
3. **Canal ≠ superficie**: WhatsApp es canal de conversación; la app sigue siendo superficie de control y confirmación.
4. **Memoria tenant/identidad-scoped**: conversación ≠ memoria canónica; sin cross-tenant; provenance y revocación.
5. **Sin simulación**: si el provider no está configurado o falla, respuesta honesta (`NOT_CONFIGURED`/`UNAVAILABLE`), nunca respuesta inventada.

---

## 3. Fases de integración

### F0 · Hermes in-app como guía pública (lectura + propuestas) — recomendado primero
- **API nueva:** `POST /api/v1/me/hermes/chat` (Core)
  - Auth: `getAuth(request.headers)` verificado → `resolveCoreUser({walletAddress})`; sin sesión 401.
  - Contexto: `HermesRuntime.getDefaultRuntime().respond({ organizationId: <org pública Agora>, conversationId, message, controlPlaneContext })` con `clearanceLevel: 'PUBLIC'`, permisos `[]`, sin knowledge de tenants; rate limit por wallet/IP; log de auditoría (sin PII innecesaria).
  - Respuesta: `{ reply, conversationId, suggestions[] }`; nada de tool-calling en v1.
  - Guardrail: prompt de sistema con catálogo curado (`marketplace_listings`/`catalog`) y reglas de copy PBOX (utilidad, sin promesas, sin precios/rendimiento).
- **App Expo:** pantalla `/hermes` (chat ligero, chips de sugerencias: “¿Qué es S'Narai?”, “¿Cómo participo?”, “¿Qué es PBOX?”, “¿Cómo publico mi app?”), acceso desde Home/ficha; estado `NOT_CONFIGURED` honesto si proveedor no responde.
- **Lead consentido:** si el usuario deja email en el chat, reutilizar `POST /api/v1/marketplace/leads` (consentimiento explícito), nunca insertar lead sin consentimiento.

### F1 · Contexto y acciones propuestas desde la app
- Hermes recibe `surface: 'AGORA_APP'`, listing/project slug actual (sólo público) y devuelve **propuestas** (`HermesProposal`): `OPEN_LEAD_FORM`, `SAVE_FAVORITE`, `OPEN_TENANT_PORTAL`, `START_RWA_APPLICATION`, `START_TENANT_ONBOARDING`, `OPEN_PBOX_CLAIM`.
- La app ejecuta sólo acciones ya existentes (abrir formulario, guardar favorito local, abrir portal) o llama a endpoints con confirmación explícita; no se añade ejecución libre por LLM.
- Cada propuesta se registra en `hermes_action_ledger` si deriva en acción sensible.

### F2 · Aprovisionamiento de tenants desde Agora
- **Wizard in-app** (expo): nombre de organización, slug, productos (excluyendo RWA por política), plan/trial; llama a `POST /api/v1/internal/onboarding/provision` con cookie de sesión verificada (la wallet la resuelve el servidor; jamás del body).
- Tras crear tenant: invocar `TenantProvisioner.provisionTenantIntelligence` (vía endpoint admin/onboarding ya existente o servicio server-side) para claim contract/manifest/políticas/soul.
- Reglas: RWA bloqueado self-serve (`RWA_DUE_DILIGENCE_ONLY`); deploy on-chain de contratos del tenant se cobra **antes**; Hermes crea propuesta de provisioning, Governance/operador aprueba cuando aplique; idempotencia por slug/organización.
- WhatsApp/Telegram del tenant: el número/plantilla se configura por tenant (token propio), nunca reutiliza el número maestro para datos privados.

### F3 · Acceso por WhatsApp
- **Reutilizar** `/api/whatsapp/simple` (Meta Cloud API) y `WhatsAppDispatcher`; no crear otro webhook.
- **Vincular usuario Agora ↔ WhatsApp:** en Configuración de la app, “Conectar WhatsApp” genera token de un solo uso con TTL (patrón del link TMA/`validateLinkChallenge`), muestra botón `wa.me/<número maestro>?text=<código>`; el dispatcher valida código, verifica teléfono y guarda link `verified_identities(provider='whatsapp', externalId=phone)`; opt-in explícito.
- **Qué puede hacer Hermes por WhatsApp:** las mismas lecturas públicas + soporte/recordatorios; acciones sensibles (claim PBOX, crear tenant, pagos) se confirman en la app (o flujo con approval explícito), no por texto libre.
- **Handoff humano:** `HumanHandoffProtocol` ya existe; baja confianza (<70) o “hablar con humano” pausa y notifica; jefe/operador exento.
- Requiere de tu lado: número WhatsApp Business en Meta Cloud API + `WHATSAPP_*` tokens/webhook configurados (verificar cuáles existen en Railway/Vercel) y plantillas aprobadas para mensajes fuera de ventana 24h.

### F4 · Memoria, observabilidad y calidad
- Conversaciones por `(canal, superficie, tenant, identidad)`; memoria canónica sólo con provenance y aprobación; retención definida.
- Métricas: respuestas fallback/provider, latencia, handoffs, propuestas aceptadas, leads, costo por conversación; alertas a Discord/Telegram.
- Provider por tenant en `projects.tenantRuntimeConfig`/producto (quitar el caso hardcodeado `snarai`); `OLLAMA_*` validado; IPFS/Kubo 401 corregido.
- Tests adversariales: usuario A no lee conocimiento de tenant B; WhatsApp sin HMAC 401; código de link reutilizado/expirado falla; propuesta sin capability no ejecuta.

---

## 4. Qué proponemos además (prioridad)

1. **Hermes Concierge en ficha de listing:** “Pregúntale a Hermes sobre esta oferta” (sólo datos públicos del listing; sugiere lead/due diligence). Alto valor, bajo riesgo.
2. **Hermes Onboarding Assistant:** guía paso a paso para que un tenant publique su app (conecta con el wizard F2; el aprovisionamiento sigue siendo server-side).
3. **Hermes PBOX explainer:** responde saldo/claim/topes desde `/api/v1/me/pbox/*` con acciones propuestas (`OPEN_PBOX_CLAIM`), sin promesas financieras.
4. **Hermes DAO explainer:** explica espacios/propuestas públicas (`/api/v1/agora/governance`), enlaza al contrato en BaseScan; voto social/delegación como fase posterior con capability.
5. **Push + Hermes:** notificaciones de estado de claim, propuestas y nueva ficha publicada usando `push_devices` ya creado (requiere APNs/FCM/EAS).
6. **Panel admin Hermes:** conversaciones, propuestas, handoffs, costo y flags de provider; con la auditoría existente (`hermes_action_ledger`).
7. **WhatsApp templates:** recordatorios de claim pendiente / vencimiento de trial / handoff; con opt-in y ventana Meta; nunca marketing masivo sin consentimiento.

---

## 5. Dependencias / datos que faltan de Marco

- **Provider Hermes en producción:** confirmar `OLLAMA_BASE_URL`, `OLLAMA_MODEL` (y keys `OLLAMA_SNARAI_*` si aplican); hoy el propio análisis previo reporta fallback/`KuboRpcIpfsProvider 401`.
- **WhatsApp Business:** número maestro, `WHATSAPP_PHONE_NUMBER_ID`/tokens y app de Meta configurada hacia `/api/whatsapp/simple`; si se usa bot de soporte, definir número público.
- **Aprovisionamiento:** confirmar flujo comercial/planes y quién aprueba tenants creados desde app (operator/Governance), además de método de cobro pre-deploy.
- **App Expo/EAS:** login Expo o `EXPO_TOKEN`, `projectId` de EAS (`eas init`), Apple Team ID/APNs key y App Store Connect; para WhatsApp, credenciales Meta.
- **Legal:** copy de Hermes sobre PBOX (utilidad, sin promesas), aviso de que es un asistente IA y puede equivocarse; retención de conversaciones.

---

## 6. Referencias de código revisadas

- `apps/dashboard/src/app/api/v1/hermes/chat/route.ts`
- `apps/dashboard/src/app/api/v1/public/hermes/chat/route.ts`
- `apps/dashboard/src/app/api/v1/hermes/tenants/provision/route.ts`
- `apps/dashboard/src/app/api/v1/internal/onboarding/provision/route.ts`
- `apps/dashboard/src/lib/whatsapp/dispatcher.ts`
- `packages/hermes-core/src/auth/canonical-resolver.ts`
- `docs/HERMES-WHATSAPP-PRE-EXECUTION-ANALYSIS.md`
- `docs/HERMES-PORTAL-TENANTS-AUTONOMIA.md`

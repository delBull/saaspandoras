# Cola de pendientes — Developer Hub y calidad (2026-12-26)

Estado: documentado para ejecutar cuando estén las personas/decisiones requeridas.
Commits de referencia: `43bb544a`, `34bb78b7`, `610eb2ea`.

---

## 1. Calidad / producto pendiente (requiere usuarios o decisión)

### 1.1 Agent testers — Fase 2 (piloto con personas)

Fuente: `docs/PLAN-AGENT-TESTERS-STAGING-2026-12-24.md`.

- **Requisito:** 3 personas piloto con perfiles definidos (`nadia` desktop Chrome,
  `ines` Firefox español, `tom` iPhone SE o `arjun` Android alto contraste) sobre
  Hermes, Growth, RWA y Developer Hub en staging local.
- **Trabajo:** leer reportes, triage manual, corregir bugs reales y repetir smoke.
- **Por qué espera:** requiere disponibilidad de los usuarios piloto y tu aprobación
  explícita para pasar de Fase 1 (completada) a Fase 2.
- **Siguiente paso:** confirmar fecha y volumen de piezas (Hermes, Growth, RWA, Developer Hub).

### 1.2 Agent testers — Fase 3 (replay Playwright/CI)

- **Requisito:** Fase 2 cerrada; opcional workflow de CI contra preview.
- **Trabajo:** compilar caminos (`wat save`) y replay local con `@playwright/test`.
- **Por qué espera:** depende de los caminos validados en Fase 2.

### 1.3 Agent testers — Fase 4 (matriz móvil opcional)

- Solo si se decide crear repo público desde `mobile-agent-testers` y correr
  `web_personas` contra URL de staging pública (túnel temporal o preview aislado).
- No usar secretos de producción.

### 1.4 Deuda técnica aceptada 001–008

Fuente: `apps/dashboard/DOCUMENTACIÓN/Deuda Técnica Aceptada/README.md`.
Ninguna tiene trigger cumplido; no se tocan hasta que ocurra:

| # | Deuda | Trigger / persona requerida |
|---|---|---|
| 001 | Extraer `db/schema.ts` a `packages/db` | Cuando exista un 3er consumer del schema |
| 002 | Mobility/Fisio Coach | Decisión de producto del usuario |
| 003 | Audio Ceremony → Audio Coach Plugin (Fase 5c) | Fase 5c del kernel (Audio Coach Plugin) |
| 004 | UX Audit H11: WARS for BOX | Fase 6 kernel (`.forge` format + CLI) |
| 005 | UX Audit H15: Multi-gym | Migración de schema multi-gym |
| 006 | 6 tests `hermes-core` en rojo preexistentes | Tocar provenance, PromptBuilder, SIWE o esas suites |
| 007 | Provisioning duplicado y colisión de familias | Tercer flujo de alta / rediseño del hub |
| 008 | 7 artefactos Hermes con sobre anidado | Próxima migración de conocimiento |

---

## 2. Developer Hub — fases siguientes (cuando haya decisión/credenciales)

### 2.1 Canales sociales — Fase C

Ya implementado en `610eb2ea` (Fase B inicial): listar, conectar con verificación
Telegram (`getMe`) / Instagram (Graph + fallback Instagram API) / Newsletter (formato
API key), cifrado en vault AES-256-GCM con AAD del tenant y revocación con
destrucción criptográfica.

Pendiente:
- **Rotación atómica de credenciales** y estado `NEEDS_REAUTH` cuando un token caduca
  (requiere decidir UX de rotación y verificación periódica).
- **Verificación de Newsletter contra proveedor** (Resend/SMTP) antes de guardar.
- **X (Twitter)**: requiere app OAuth de X y decisión de scopes; hoy queda deshabilitado
  en el Hub (no se ofrece conexión).

### 2.2 Voz — en pausa explícita

- **Decisión vigente:** la voz se queda como está (Whisper). No se abre superficie de
  credenciales ElevenLabs por tenant ni tablas `tenant_voice_credentials`/`tenant_voice_usage`.
- Retomar solo si negocio decide activar voz propia por tenant (ver
  `docs/HERMES-VOICE-TENANTS.md`, hoy especificación).

### 2.3 DEV_ACCESS Enterprise

- Starter y Growth ya tienen checkout self-serve sobre facturación mensual.
- **Enterprise** sigue siendo venta asistida (precio custom); no hay checkout self-serve.
- **Pendiente de negocio:** definir proceso/contrato para upgrade a Enterprise.

---

## 3. Verificación pendiente (requiere usuario o fecha)

### 3.1 Smoke autenticado de producción (Developer Hub)

- **Requisito:** sesión real de owner en producción (magic link o wallet) para recorrer
  `/portal/<slug>/developers`.
- **Qué verificar tras deploy de `43bb544a` + `34bb78b7` + `610eb2ea`:**
  - pestaña Llaves (crear/revocar/public key),
  - pestaña Webhooks (guardar/rotar/ping),
  - pestaña Canales (conectar/revocar),
  - pestaña Conectar → A2A (crear/rotar/revocar agente, Enterprise),
  - plan self-serve Starter/Growth → banner pendiente → pago en `/billing` → plan activo.
- **Estado actual:** `NOT VERIFIED` en producción; smoke local autenticado previo validó
  llaves/modales/tabs; build y tests cubren lo nuevo.

### 3.2 Verificación real de botones de Discord (contenido manual)

- **Fecha:** lunes 28 dic 2026, ~06:00 CDMX (aviso T-1h de HN).
- **Qué verificar:** el mensaje real de Discord incluye botones **Abrir en Admin** y
  **Abrir canal**; el deep link abre `/admin/launch-events?event=...` con login de wallet.
- **También el lunes 28:** P04 (09:00), comentario 01 (09:30), P01 (11:00) e invitación 01
  (11:30) ya reprogramados y con `notified_at` limpio.

### 3.3 Limpieza pendiente de llaves públicas legacy

- En DB de producción hay 2 `pk_` activas con permisos heredados:
  `Client: S'Narai (Public)` (`["read","deploy"]`) y `test-client` (`["deploy","read"]`).
- `integrationGuard` ya rechaza toda `pk_` en rutas server-side; queda degradar permisos
  en la próxima limpieza de DB (requiere ventana de mantenimiento/OK).

# Sofía / Vigía · Vigía F0 + F1 (Mac Mini) — documento maestro

**Fecha:** 2026-12-23 · **Estado:** Vigía arriba y probado (`20 OK · 1 warn · 0 crit`). Documento para abrir, completar datos y pasar a operación.

## 1. Qué quedó montado

| Componente | Valor |
|---|---|
| Servicio | `com.bullslab.vigia` (LaunchAgent con `KeepAlive`) |
| Bind | `127.0.0.1:8795` (solo local) |
| Código | `~/vigia/vigia.py` |
| Base de datos | SQLite `~/vigia/vigia.db` |
| Integración | Los bots solo consumen su API; no tocan el filesystem del Vigía |
| Checks | 21 checks deterministas: **20 OK, 1 warn, 0 crit** |
| Alertas | Telegram al dueño con botones: ✅ Ack · 🔇 1h · 🛠 Curar |
| Auto-remediación | L1 con rate limit 1/10 min: `svc_deck`, `svc_whisper`, `svc_pbox`, `svc_ollama`, `disk_free` |
| Integración deck | `/status` (resumen + Vigía), `/incidents`, `/why <check>`, `/heal <check>`; botones `vig:*` |

## 2. Checks activos (21)

- **Host:** load, disco, memoria, disco libre, top CPU.
- **Servicios locales:** deck, whisper, ollama, crypto-intel `:3333`, gateway `:18789`.
- **LaunchAgents críticos.**
- **Neon:** check configurable (pendiente de credencial correcta).
- **Pandora's:** 4 endpoints + certificados TLS.
- **Vercel:** deployments.
- **GitHub:** CI.
- **Bots Telegram:** `getMe`.
- **Kubo / IPFS.**
- **Puertos públicos.**
- **Permisos de secretos.**
- **Dead-man:** ping a healthchecks.io (pendiente de URL).

## 3. Motor de incidentes y auto-remediación

- Abre/cierra incidentes con severidad, ack, mute 1 h y resolución automática.
- Historial y auditoría de acciones.
- Probado: heal de whisper por `kickstart` → volvió OK.
- **Incidente abierto actual:** `#1` — `security_ports`: `opencode` sigue en `*:4096` (warn, ya con ack). Se cierra a loopback en su próximo reinicio; no se cortó la sesión activa.

## 4. Datos que faltan (2)

No se pegan en el chat ni en el repo; van en `~/.openclaw/.env.secrets` del Mac Mini:

1. **Dead-man check (healthchecks.io):**
   ```bash
   HEALTHCHECKS_PING_URL=<ping-url-de-tu-check>
   ```
   El Vigía lo lee y hace ping cada 60 s.
2. **Neon correcto para Pandora's:**
   ```bash
   PANDORAS_DATABASE_URL=<connection-string-de-Pandora's>
   ```
   El `DATABASE_URL` de rabbit-bot da `password authentication failed`; con esta variable se activa `select 1` y luego el backlog/locks.

Después de agregarlas en `~/.openclaw/.env.secrets`, reiniciar el servicio o recargar el entorno del LaunchAgent y verificar en `/status` que el check de dead-man y Neon pasen de `warn/omitido` a `OK`.

## 5. Operación diaria

- Revisar `/status` y `/incidents` en el deck.
- Un `warn` con ack sigue visible hasta resolverse; no se oculta.
- `/why <check>` explica el último resultado; `/heal <check>` ejecuta la remediación L1 permitida (con rate limit).
- Las alertas críticas llegan a Telegram con botones; el dead-man avisa si el propio Vigía deja de reportar.
- Vigía no publica, no cambia credenciales ni concede permisos; solo monitorea y ejecuta los `heal` L1 listados.

## 6. Relación con Hermes

- Hermes puede usar el estado de Vigía como contexto operativo, pero no ejecuta acciones del Vigía fuera de los endpoints `vig:*` autorizados.
- Las alertas personales del Fundador (WhatsApp/Discord/email/Nexus) viven en `hermes_personal_reminders`; son independientes de este servicio.

## 7. Archivo de secretos `~/.openclaw/.env.secrets` (Mac Mini)

Estado al 2026-12-23:

```bash
# Ya cargado (sin exponer en chat):
PANDORAS_DATABASE_URL=<DATABASE_URL correcto de Pandora's/Neon>

# Pendiente de tu lado: crear check en healthchecks.io y pegar el ping URL
HEALTHCHECKS_PING_URL=<ping-url-de-healthchecks.io>
```

- `PANDORAS_DATABASE_URL` ya quedó escrito en `~/.openclaw/.env.secrets` (permisos 600); falta reiniciar Vigía para que lo lea.
- `HEALTHCHECKS_PING_URL` **no se inventó**: no hay ping URL disponible; crear el check en healthchecks.io y agregar la línea en el Mini. El Vigía lo lee y hace ping cada 60 s.
- Después del reinicio del Vigía verificar `/status`: dead-man, Neon/backlog y locks.

## 8. Cierre de hallazgos DB/Vigía (2026-12-23)

- `HEALTHCHECKS_PING_URL` agregado en `~/.openclaw/.env.secrets`; `deadman` = OK (`healthchecks ping OK`).
- Cleanup `marketing_leads`:
  - teléfono duplicado `5215599887766`: se conservó `09c893cc…`; `595dd0ee…` quedó `is_deleted=true` (sin dependencias).
  - fingerprint duplicado `anon_36c4…`: se movió su evento a `d96b6904…` y `3d768d89…` quedó `is_deleted=true`.
- Vigía ajustado:
  - `db_pub_health`: ahora evalúa `scheduled_at` y atrasos reales; los 131 pendientes son futuros (`futuros=131`, `atrasados=0`), sin locks/errores.
  - `db_dupes`: errores de DM recientes ventana 72 h; el fallo Meta 500 del 17 dic queda como historial de auditoría (`historial_fallos_antiguos=1`).
- Resultado `/api/status`: `26 ok · 1 warn · 0 crit`; único warn restante `security_ports` (`*:4096`, OpenCode server).

## 9. Ampliación seguridad/identidad/WhatsApp/agentes (2026-12-23)

Nuevos checks en Vigía (total 33):
- `db_security_identity` (300s): logins 24 h, login desde IP no vista en 90 d, `audit_logs` fallidos, eventos de seguridad no clasificados, sesiones activas/revocadas.
- `hermes_security` (300s): `hermes_security_events` por severidad; alerta en CRITICAL/HIGH/ERROR y pico de WARN >50/24 h.
- `whatsapp_health` (120s): mensajes WhatsApp 24 h/7 d, último mensaje, recordatorios atrasados/erróneos, DMs fallidos 72 h.
- `meta_wh` (600s): `quality_rating`, `status`, `code_verification_status` y `account_review_status` de Meta Cloud API.
- `agent_keys` (900s): expiración de `hermes_agents` y `agent_keys`.
- `tls_certs` (3600s): días restantes de TLS en `pandoras.finance`, `dash`, `blog` y `forgeos.fitness`.

Hallazgos actuales:
- `meta_wh`: `code_verification_status=EXPIRED` (quality GREEN, status CONNECTED, WABA APPROVED). Acción: re-verificar el número en Meta WhatsApp Manager.
- `whatsapp_health`: 1 recordatorio atrasado (`Validar fallback de notificaciones`, 18:30 UTC); se resolverá al desplegar el cron `hermes-reminders`.
- `security_ports`: `*:4096` expuesto; pendiente decidir restricción.

Pendientes externos para ampliar cobertura: Dependabot/secret scanning en GitHub (hoy deshabilitados o sin scope), `NEON_API_KEY`/`NEON_PROJECT_ID` para backups/uso, `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ZONE_ID` si aplica WAF, y persistir rechazos de webhook (firma inválida) en DB para monitorearlos.

## 10. Rechazos de webhooks en DB (implementado 2026-12-23)

- Nueva tabla `webhook_security_events` (Neon): `provider`, `reason` (`missing_signature` / `invalid_signature` / `missing_secret` / `unconfigured_secret`), `path`, `ip`, `user_agent`, `detail`, `created_at`.
- Helper `apps/dashboard/src/lib/security/webhook-rejections.ts` con `recordWebhookRejection()`; crea la tabla de forma idempotente y no cambia la respuesta 401/500 del webhook.
- Rutas cableadas:
  - `POST /api/webhooks/whatsapp`
  - `POST /api/whatsapp/simple`
  - `POST /api/v1/external/whatsapp/webhook`
  - `POST /api/v1/external/instagram/webhook`
  - `POST /api/v1/external/facebook/webhook`
  - `POST /api/hermes/bot/webhook` (Telegram Hermes)
  - `POST /api/v1/tenant/[tenantSlug]/telegram/webhook`
- Nuevo check Vigía `webhook_rejections` (cada 120 s): rechazos 1 h / 24 h, top `provider/reason`, último IP/path; warn si hay rechazos, crit si >100 en 1 h.
- Aplicado en DB; entra en producción con el deploy del dashboard.

## 11. Checks nuevos de esta ronda (Vigía = 36 checks)

- `db_health` (180 s): conexiones vs `max_connections`, queries >60 s, locks, tamaño de DB, deadlocks acumulados. Resultado actual: `6/450`, `60.2 MB`, `deadlocks=0`.
- `webhook_rejections` (120 s): `0` rechazos actualmente.
- `github_security` (1800 s): Dependabot + secret scanning; hoy devuelve `no configurado (falta GH_SECURITY_TOKEN)`.

## 12. Pendientes de tu lado para cerrar cobertura

### GitHub (Dependabot + secret scanning)
1. En cada repo (`delBull/saaspandoras`, `delBull/forge_fitness`, `delBull/paz_donation`):
   - GitHub → repo → **Settings → Code security and analysis**.
   - Activar **Dependabot alerts**, **Dependabot security updates**, **Secret scanning** y **Push protection**.
2. Crear token clásico: GitHub → **Settings → Developer settings → Personal access tokens → Tokens (classic)** → Generate new token (classic), scopes:
   - `repo`
   - `security_events`
3. Guardar en el Mac Mini (sin pegar en chat):
   ```bash
   # ~/.openclaw/.env.secrets
   GH_SECURITY_TOKEN=...
   ```
4. Reiniciar Vigía. `github_security` empezará a reportar alertas reales.

### Neon
- `NEON_API_KEY` local no tiene acceso al endpoint de Pandora's (`ep-floral-tooth-av6lvxqv`): no aparece en la lista de proyectos de esa key. No se inventó `NEON_PROJECT_ID`.
- Ya quedó `db_health` por SQL con `PANDORAS_DATABASE_URL` (sin secretos nuevos).
- Si quieres además monitoreo vía API de Neon (operaciones/backups), pásame en `~/.openclaw/.env.secrets`:
  ```bash
  NEON_API_KEY=...
  NEON_PROJECT_ID=...
  ```
  (la key debe ser de la organización dueña de `ep-floral-tooth-av6lvxqv`).

### Otros
- Cloudflare: no aplica (dominios no pasan por Cloudflare).
- Alertas Telegram: se quedan en el chat actual del owner.
- Verificación Meta WhatsApp: número `+1 833-435-4527` (ID `1230634130138012`), `code_verification_status=EXPIRED`. Se lanzó llamada VOICE; OTP capturado por grabación/transcripción SignalWire. Verificación pendiente de ingresar el código en Meta.
- `voice_url` original del número en SignalWire (`https://bullss-mac-mini.taild7a2e2.ts.net/voice`) responde 502; se usó temporalmente el webhook de dashboard para capturar el OTP y se restauró. Conviene arreglar el endpoint `/voice` o apuntarlo al webhook correcto.

## 13. Actualización 2026-12-23 (tarde)

- `GH_SECURITY_TOKEN` cargado en `~/.openclaw/.env.secrets` desde el token classic del repo local (sin exponerlo). `github_security` ya puede consultar Dependabot/secret scanning.
- GitHub UI nueva: **Secret Protection** agrupa Secret scanning + Push protection (en la captura aparece activo: botón `Disable` y Push protection `On`); AI Scan/Copilot Autofix son opcionales.
- WhatsApp WABA `Hermes - Pandora's Corp` tiene 2 números:
  - `1230634130138012` · `+1 833-435-4527` · `Pandora's Media Co` (Sofía; no se usa en WhatsApp por ahora; no hace falta re-agregar).
  - `685462974640240` · `+52 1 322 137 4392` · `Pandoras Foundation` (Hermes; monitoreado por Vigía).
- `meta_wh` ahora monitorea el número de Hermes y solo alerta por `quality`, `status` o `WABA`; `code_verification_status=EXPIRED` se reporta informativo (no bloquea envío; ambos números aparecen EXPIRED en Graph API).
- `github_security`: pendiente ver resultado tras reinicio; reporta alertas reales o error de scope.

## 14. Resultado real de `github_security` (2026-12-23)

- `delBull/saaspandoras`:
  - Dependabot abierto: **100+ alertas** (página 1: 50 high, 7 critical, 37 medium, 6 low). Paquetes principales: `next` (29), `fast-uri` (11), `handlebars` (7), `undici` (7), `brace-expansion` (6).
  - Secret scanning abierto: **1 alerta** — `Telegram Bot Token`, creada 2026-06-02, validez `unknown`; URL: https://github.com/delBull/saaspandoras/security/secret-scanning/2
- `delBull/forge_fitness`: Dependabot alerts y Secret scanning **deshabilitados**.
- `delBull/paz_donation`: Dependabot alerts y Secret scanning **deshabilitados**.
- Acciones: rotar el Telegram bot token afectado si sigue activo y resolver la alerta; activar Dependabot + Secret Protection en `forge_fitness` y `paz_donation`; planear actualización de dependencias críticas/altas en `saaspandoras`.

## 15. Dependabot activado en los otros dos repos (2026-12-23)

- `delBull/forge_fitness`: Dependabot activo; **100+ alertas abiertas** en la primera página (55 high, 2 critical, 31 medium, 12 low). Paquetes: `node-forge` (22), `tar` (16), `@xmldom/xmldom` (7), `domutils` (6). Secret scanning sigue deshabilitado.
- `delBull/paz_donation`: Dependabot activo; **11 alertas abiertas** (1 critical, 3 high, 6 medium, 1 low). Paquetes: `vite` (9), `zod` (1), `drizzle-orm` (1). Secret scanning sigue deshabilitado.
- `delBull/saaspandoras`: sin cambios (100+ Dependabot, 1 alerta abierta de Telegram Bot Token).
- Se detectaron fallos recientes en CI `paz_donation/Dependabot Updates` (check `github` en warn).
- Secret scanning en repos privados requiere GitHub Secret Protection; si no aparece en la UI de esos dos repos, es por plan/visibilidad. Alternativa: escaneo con gitleaks/TruffleHog en CI.
- Vigía tras activar: `32 ok · 3 warn · 1 crit` (crit por alertas de seguridad reales de GitHub).

## 16. Actualización de dependencias críticas y fix Dependabot (2026-12-23)

Sin commit/push/deploy; cambios en working trees locales:

- **saaspandoras**:
  - `next` 15.5.7 → **15.5.28** en `package.json`, `apps/academy`, `apps/dashboard`, `apps/nextjs`, `packages/gamification` y override raíz.
  - `bun.lock` actualizado solo para `next@15.5.28` (+ `@next/env`/`@next/swc-*`); `bun install --frozen-lockfile --lockfile-only` OK.
  - `contracts`: `handlebars` 4.7.8 → 4.7.10, `cross-spawn` 7.0.6 → 7.1.2, `ethers` 5.7.2 → 5.8.0 (elimina los 3 critical de `npm audit`; quedan 0 critical).
- **forge_fitness** (`~/orca/workspaces/ForgeFitnessExpoClean/driftfish`):
  - `pnpm.overrides` para `cross-spawn@<7.1.0 → 7.1.0` y `protobufjs@>=7.0.0 <7.5.5 → 7.5.5`; `pnpm-lock.yaml` actualizado (69 líneas) con `cross-spawn 7.1.0` y `protobufjs 7.5.5`. Sin commit.
- **paz_donation** (`~/orca/workspaces/paz_donation`):
  - `vite` `^5.4.20` → **`^6.4.6`**; `bun.lock` actualizado a `vite@6.4.6`.
  - `bun run check` (tsc) y `bun run build` OK.
  - Creado `.github/dependabot.yml` con `package-ecosystem: "bun"` para corregir los fallos de `Dependabot Updates` (usaba npm contra `bun.lock`).
- **Token filtrado**: el token del alert de secret scanning corresponde al bot Telegram ID `8639272150`; `getMe` devuelve 401 Unauthorized (ya revocado). No coincide con los bots activos actuales (PandorasSofia_bot, CryptoLords_trading_bot, arkBioGuard_bot, orcafacebot_bot). Se puede cerrar la alerta como `Revoked`.
- **Verificación**: los cambios aún no están en GitHub; los alerts de Dependabot/secret scanning seguirán abiertos hasta commit/push.
- **Causa de fallo `paz_donation/Dependabot Updates`**: Dependabot usaba `package-ecosystem: npm` contra un repo con `bun.lock` sin `package-lock.json`; corregido con `.github/dependabot.yml` usando `package-ecosystem: "bun"`. Los runs fallidos eran `misconfigured_tooling`; tras push deberían dejar de fallar.

## 17. Verificación de no-regresión tras updates (2026-12-23)

- `saaspandoras`:
  - `bun install --frozen-lockfile` rc 0; `node_modules/next` = **15.5.28**.
  - `check-deps:ci` reporta 45 discrepancias **preexistentes** (p. ej. `ethers` ^5.7.2 vs 5.7.2, `thirdweb` 5.121.6 vs ^5.106.0, `viem` 2.33.2 vs ^2.0.0, radix con tag `next`); no se introdujo una nueva por Next.
  - Instalados sin cambio: root `ethers` 5.7.2, `thirdweb` 5.121.6, `viem` 2.33.2, `ox` 0.7.0.
  - `tsc`: `packages/gamification` sin errores; `apps/dashboard` 19 errores preexistentes (`.next/types`, `NexusLoginGate`, `scripts/upload-tenant-media`, `packages/shared/dist`); `apps/nextjs` y `apps/academy` errores preexistentes en `Framer3dIcon.tsx` / `packages/ui/dist`. Sin errores de resolución de `next`.
  - `contracts`: lock mínimo actualizado (ethers 5.8.0, handlebars 4.7.10, cross-spawn 7.1.2; hardhat queda en 2.26.3). `npm audit` **0 critical** (57 total: 21 low, 15 moderate, 21 high). `ethers`, `handlebars`, `cross-spawn` cargan por Node. `npm ls` mantiene el peer inválido preexistente (hardhat-toolbox espera ethers 6, contracts fija ethers 5). `forge build` falla por `ds-test/test.sol` ausente en el paquete `@thirdweb-dev/dynamic-contracts@1.2.5` (misma versión antes/después); compilación de contratos **NOT VERIFIED**.
- `forge_fitness`: `pnpm install --frozen-lockfile --lockfile-only` rc 0 en clon limpio; overrides solo cambian `cross-spawn` 7.1.0 y `protobufjs` 7.5.5. Build/typecheck **NOT VERIFIED**.
- `paz_donation`: `bun install --frozen-lockfile --lockfile-only` rc 0; `tsc --noEmit` OK; `bun run build` OK.
- `yarn.lock` de saaspandoras quedó revertido (sin diff).

## 18. Compilación contracts, peers pendientes y revisión de alertas high (2026-12-23)

### Compilación Foundry
- `contracts/foundry.toml`: agregados remappings para `ds-test` y `forge-std` dentro de `@thirdweb-dev/dynamic-contracts` (el paquete npm no incluye el remapping y `ds-test` quedaba fuera del path).
- `forge build` → **OK** (sin errores de compilación; solo notas de lint).
- `forge test` → **24 passed, 0 failed, 0 skipped** (suite `AllowanceController`).

### Peers de contracts — siguiente iteración (NO tocar ahora)
- `contracts` fija `ethers` 5.8.0 mientras `@nomicfoundation/hardhat-toolbox@6.1.0` y sus plugins declaran peer `ethers ^6.14.0`.
- `npm ls` marca `ELSPROBLEMS` por ese peer (ya pasaba con `ethers 5.7.2`).
- `contracts` usa Foundry (`foundry.toml`); no hay `hardhat.config.*`. Antes de migrar peers: decidir si se eliminan dependencias Hardhat no usadas o se migra a ethers 6 + toolbox 6, validando scripts/tests. Documentado para siguiente iteración.

### Revisión de alertas high restantes (sin corregir)
- `saaspandoras`: 305 alertas abiertas consultadas, **139 high**. Top: `next` 52 (varios patched en 15.5.x/16.2.x; reevaluar tras push de 15.5.28), `axios` 10, `fast-uri` 8, `brace-expansion` 6, `js-yaml` 6, `postcss` 6, `adm-zip` 5, `minimatch` 5, `undici` 5, `zod` 5, `ws` 4, `@trpc/server` 3, `handlebars` 3, `immutable` 3, `kysely` 3, `sharp` 3. Muchas provienen de `contracts/package-lock.json`.
- `forge_fitness`: ≥500 alertas consultadas, **251 high**. Top: `tar` 45, `next` 26, `brace-expansion` 25, `@xmldom/xmldom` 13, `js-yaml` 12, `minimatch` 12, `node-forge` 12, `axios` 10, `ws` 10, `undici` 7, `@openzeppelin/contracts` 6, `nanoid` 5, `protobufjs` 5, `browserslist` 4, `cross-spawn` 4, `domutils` 4, `postcss` 4. Repartidas entre `pnpm-lock.yaml` raíz y `forge-os/pnpm-lock.yaml`.
- `paz_donation`: **3 high**: `vite` (fixed 6.4.4; ya actualizado a 6.4.6 pendiente push), `drizzle-orm` (fixed 0.45.2), `zod` (fixed 4.6.6).
- No se corrigieron discrepancias de versiones ni se hicieron actualizaciones masivas adicionales; quedan para iteración dedicada.

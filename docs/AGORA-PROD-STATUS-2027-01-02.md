# Agora — Estado de producción y cierre de corte (2027-01-02)

**Corte:** commit `b0c9aae16` en `main` (origin) + documentación de cierre.
**Deploy web de referencia:** `dpl_FDFYa84nQ5FW6eYVDy532zECmfZ1` (READY) — se re-verifica con el deploy controlado de este corte.
**App nativa:** build iOS 11 `7c042dcd-f850-42a0-9e13-967314ab16ba`, submission TestFlight `eae77f38-3b53-48f8-98a7-d906ccf7c455` (Apple procesando).

## 1. Qué quedó implementado y aplicado

### Web / Core / Agora
- Agora marketplace con 4 fichas publicadas: S'Narai (RWA), Forge OS, Rabbitty, Ark (los 3 últimos como teaser “Próximamente” con enlaces web + Discord).
- Perfil Agora desde dash: `/portal/[organizationSlug]/agora` (identidad, enlaces/redes, oferta/precio del tenant, capturas) + readiness opcional (80% perfil Agora / 20% readiness global del hub).
- Enlaces sociales/Discord en contrato público: `discord`, `x`, `telegram`, `instagram`, `youtube`, `linkedin` (validación HTTPS + host allowlist); visibles en ficha web, app nativa y DAO.
- Notificaciones in-app Fase 1:
  - migración `0158_user_notifications.sql` aplicada en prod;
  - APIs `/api/v1/me/notifications`, `/read`, `/read-all`, `/notification-preferences`;
  - eventos cableados: artefacto emitido (checkout USDC + aprobación admin) y reclamo PBOX en cola;
  - cron `/api/cron/governance-notifications` (protegido `CRON_SECRET`, cada 15 min en `apps/dashboard/vercel.json`);
  - UI nativa `/notifications` + campana; web `/marketplace/notifications` + enlace “Avisos”.
- Organizaciones (estilo Stripe):
  - migración `0159_organizations.sql` aplicada en prod;
  - `organizations`, `organization_members`, `organization_projects`;
  - org **`delBull`** (`delbull`) con owner `marco.munoz9@gmail.com` (nota: el mensaje original decía `munos`; se usó el correo real de repos/git) y los 4 tenants: S'Narai, Forge OS, Rabbitty, Ark;
  - login magic link con selector de tenant cuando el email pertenece a varias orgs/tenants;
  - destino por defecto tras login: `/portal/<slug>/agora`;
  - auto-creación `My Org` (`my-org`, sufijos únicos) en provisioning/onboarding;
  - pantalla `/portal/<slug>/organization`: renombrar org/slug y listar proyectos/miembros/organizaciones del email;
  - backfill aplicado: `eld`, `zunu-20`, `coffree` quedaron en `My Org`; reservados/demo/workspace/pandoras excluidos.
- Onboarding seamless de tenants externos: `scripts/agora-onboard-tenant.mjs` (alta project + listing + org/owner + links) y `docs/AGORA-EXTERNAL-TENANT-ONBOARDING-2027-01.md`.

### Tenants (Forge OS, Rabbitty, Ark)
- `installed_products` activos plan `enterprise`: `HERMES`, `GROWTH_OS`, `TOKENIZATION`, `DEV_ACCESS`, `MEDIA_CO`.
- API keys productivas `sk_live_` / `pk_live_` creadas por tenant en `integration_clients` (secret con permisos `read`, `deploy`, `events:write`, content/media, `hermes_a2a`).
- Wallet EVM operativa por tenant generada.
- Secretos sólo en `.env.local`/`.env` gitignored de cada repo local (modo 600) + backup maestro `~/.config/pandora-agora/tenants-2027-01.json` (600). Nada de secretos en git.
- Verificado: key Forge responde 200 en `/api/v1/content/settings` de producción.
- S'Narai actualizado con Discord/Instagram/Telegram; los 3 nuevos con web + Discord.

### S'Narai / blockchain
- `SnaraiAccessCard` `0x86531b0a5ac693dc36eb0f179c2c67f13707d78e` (soulbound, 1/wallet, 0 votos).
- `SnaraiArtifact` `0x380522902DeF2B20eb603e8552E746b2a0faC9A5` (ERC-20 decimals 0, 1=1 voto, transferible).
- `W2EGovernor` `0x9F753EB3DC20E6cfF0F552658F5b1E3d51C2Db9b`.
- Propuesta 1 (cerrar venta primaria `W2ELicense` legacy) con `forVotes=1`, `state=Active`; `endTime=1798933642` (2027-01-02T23:47:22Z), `executionDelay=3600s`; **pendiente `execute(1)`** y verificar `primaryOpen() === false`.
- Wallets de los 3 tenants nuevas creadas para futura credencial SBT; contratos aún no desplegados (ADR-025).

### Documentación
- ADR-022/023/024/025; estrategia de lanzamiento y triangulación; playbook S'Narai; organizaciones multi-tenant; notificaciones Fase 1; KYC/KYB; valor/membresía/blockchain por tenant; Participation Engine (deferred).

## 2. Pendientes priorizados (siguiente jornada)

### Los 5 puntos acordados para tenants
1. **Acceso/membresía real de Forge OS, Rabbitty y Ark**: definir/validar planes y precios, CTA y URLs de acceso/checkout/registro, verificar entitlement 2xx; liberar ficha de “Próximamente” sólo al pasar el gate.
2. **Probar portal end-to-end con el owner real**: magic link a `marco.munoz9@gmail.com` → selector `delBull` → `/portal/<slug>/agora` y `/portal/<slug>/organization`; guardar/renombrar; definir estándar de login Apple/Google↔portal (requiere verificación de email social o vínculo wallet verificado).
3. **Validar app nativa build 11 en TestFlight**: onboarding nuevo, notificaciones in-app, wallet externa (MetaMask/WalletConnect/Coinbase), deep links, Face ID; configurar y probar push APNs/FCM real.
4. **Cerrar W2ELicense legacy**: ejecutar `execute(1)` cuando pase `endTime + executionDelay` y verificar `primaryOpen() === false`; además QA real de compra USDC Base → mint artifact → `dao_members`.
5. **KYC/KYB + legal + blockchain de tenants**: ejecutar checklist KYB manual para los 4; revisión de ToS/Privacidad/Riesgo; definir precios/acceso antes de desplegar `TenantAccessPass` SBT en Base para Forge/Rabbitty/Ark.

### Otros pendientes
- Verificar registro efectivo del cron `governance-notifications` y `CRON_SECRET` en Vercel; hoy `user_notifications` tiene 0 filas (no se ha disparado ningún evento real aún).
- Regularización PHI (`W2EUtility` supply 0/transfers off) al final.
- Decidir custodia del artefacto operativo #2 (`0x5aea…ed6`) y monitoreo de transferencias/votación S'Narai.
- Diferidos: Agora Passport/Participation Engine, contenido/triangulación, Village/Patria Private Deals, credenciales SBT de tenants.

## 3. Reglas operativas (Railway)

No se ejecutó ninguna acción de Railway en este corte. Se respeta el harness actualizado: lecturas por MCP Railway con IDs explícitos, sin `railway link` global; deploy/cambios de variables/IaC requieren autorización explícita; consultar `get-bill` antes de features con costo; sin tracing/CDN/automatizaciones/flags nuevos sin aprobación.

## 4. Evidencia del corte

- `tsc --noEmit` dashboard: 0 errores.
- `tsc --noEmit` mobile: 0 errores.
- Vitest: 6 archivos / 24 tests passed (agora, notifications, listings, push).
- `vercel build --prod`: OK; deploy controlado de este corte documentado en el reporte de cierre.
- Magic link selector: `POST /api/v1/portal/magic-link` con `marco.munoz9@gmail.com` devuelve `requiresOrganizationSelection` con `delBull` y los 4 tenants.


## 5. Beta testers TestFlight (guardado 2027-01-02)

- Link TestFlight público: https://testflight.apple.com/join/juyDQ2Eg (verificado HTTP 200).
- Build iOS 11: `7c042dcd-f850-42a0-9e13-967314ab16ba` · submission `eae77f38-3b53-48f8-98a7-d906ccf7c455`.
- Estrategia, canales (comunidad propia, IG, X, Farcaster, Discord, quests con cautela), viabilidad y guardrails en `docs/AGORA-TESTFLIGHT-BETA-TESTERS-2027-01.md`.
- Arrancar mañana junto con los 5 puntos de §2.

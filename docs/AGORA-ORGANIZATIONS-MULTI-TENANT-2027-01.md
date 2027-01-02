# Agora — Organizaciones y acceso multi-tenant con un solo email (2027-01)

**Estado:** `IMPLEMENTED + APPLIED EN DB` (migración `0159_organizations.sql` aplicada; pendiente deploy web de los cambios de login).
**Decisión:** introducimos una capa `organizations` (estilo Stripe) por encima de los tenants/projects:
- Una persona (email) puede pertenecer a **varias organizaciones**.
- Una organización agrupa **uno o varios tenants (`projects`)**.
- Los UUID/slugs de cada tenant siguen siendo independientes; no se duplican ni se mezclan.

## 1. Modelo

| Tabla | Rol |
|---|---|
| `organizations` | `id uuid`, `name`, `slug` único, `owner_email` |
| `organization_members` | `(organization_id, email)` único, `role`, `status` (ACTIVE) |
| `organization_projects` | vínculo N:M organización ↔ `projects` |

Resolución de acceso en `apps/dashboard/src/lib/portal/organization-access.ts`:
`email → organization_members(ACTIVE) → organizations → organization_projects → projects`.

Organización creada en producción:
- **Nombre:** `delBull`
- **Slug:** `delbull` (sin colisión; el script reutiliza si existe la misma org y sufija `-2`, `-3`… solo si el slug está tomado por otra)
- **Owner/miembro:** `marco.munoz9@gmail.com` (se usó el correo real de tus repos/git; el mensaje original decía `marco.munos9` — corregido a `munoz`)
- **Tenants vinculados:** S'Narai (17), Forge OS (190), Rabbitty (191), Ark (192)
- Se actualizó `projects.applicant_email` y `config.email/runtime_manifest.context.adminEmail` de los 4 a ese correo.

Script idempotente: `scripts/ensure-organization.mjs` (dry-run por defecto; `--apply`).
El script de alta de tenants externos `scripts/agora-onboard-tenant.mjs` ahora crea también su organización propia (o usa `organizationName`/`organizationSlug` del manifest) y añade al `ownerEmail` como miembro.

## 2. Login con un mismo email y varios tenants

`POST /api/v1/portal/magic-link` ahora:
1. Resuelve primero los proyectos autorizados por organización (`organization_members`).
2. Si el `return` apunta a un tenant concreto (`/portal/<slug>/...`), entra directo a ese tenant.
3. Si el email tiene acceso a varios tenants y no se especificó tenant, responde `requiresOrganizationSelection: true` con la lista de organizaciones/proyectos (solo los autorizados para ese email). `/portal/login` muestra el selector “Elige con qué tenant entrar” y envía el magic link al elegido.
4. Los proyectos protegidos (S'Narai, etc.) ahora aceptan acceso si el email es miembro activo de una organización vinculada, sin relajar el resto de controles legacy.
5. El destino por defecto tras el login es `/portal/<slug>/agora` (perfil Agora + readiness), que es opcional y no bloquea: el tenant puede omitir campos y completar después.

**Apple / Google / biometría:**
- `/auth` (consola) ya usa thirdweb `inAppWallet` con Google/Apple/email/passkey.
- `/portal/login` usa magic link + passkey biométrica (`PortalPasskeyLoginButton`, `portal_passkey_links`).
- No se añadió Apple/Google al portal como bypass de autoridad porque el portal autoriza por **email/organización**; vincular una wallet social requiere verificación de email del proveedor (thirdweb server-side) o un `organization_members.wallet_address` verificado. Queda como siguiente iteración explícita, no simulada.

## 3. Verificación

- Migración `0159` aplicada; tablas `organizations`, `organization_members`, `organization_projects` existen.
- `delBull` con 4 tenants y miembro owner creado (`ensure-organization.mjs --apply`).
- Pendiente: deploy web y prueba E2E de magic link/selector con `marco.munoz9@gmail.com`.


## 4. Auto "My Org", renombrar y listar proyectos

- Alta self-serve (`TenantProvisioningService`) y `scripts/agora-onboard-tenant.mjs`: si no se da nombre/slug de organización, crean automáticamente **`My Org`** con slug único (`my-org`, `my-org-2`, …) y vinculan el proyecto + owner email.
- Backfill `scripts/ensure-project-organizations.mjs --apply` ejecutado: proyectos reales sin org quedaron en `My Org` (`eld`, `zunu-20`, `coffree`); se excluyeron reservados/demo/workspace/pandoras. Los 4 tenants actuales siguen bajo `delBull`.
- Nueva pantalla `/portal/<slug>/organization` (ítem “Organización” en sidebar):
  - Muestra nombre/slug de la organización (**renombrable/ajustable** por owner/admin con permiso `organization.update`) y lista de miembros.
  - Lista los proyectos/tenants bajo la org con enlaces a Portal, Perfil Agora y ficha pública.
  - Muestra “Mis organizaciones” del email para saltar entre tenants de distintas orgs.
- El slug de la organización es independiente del slug del proyecto/tenant; cambiar el nombre/slug de la org no rompe las URLs `/portal/<tenant>` ni `/marketplace/<tenant>`.

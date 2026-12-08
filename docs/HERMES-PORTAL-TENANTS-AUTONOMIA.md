# Portal de Hermes: autonomía y remitente por tenant

Preparado el 8 dic 2026. **Sin deploy.** Documenta cómo ve y cómo cambia un tenant
su nivel de autonomía y su remitente de correo, y qué falta para que lo elija él.

---

## 1. Dos superficies, una sola fuente de verdad

| Superficie | Ruta | Quién | Qué puede |
|---|---|---|---|
| **Governance Center (operador)** | `/growth-os/organizations/[slug]/governance` | SUPER_ADMIN | **ver y cambiar** el preset |
| **Portal del tenant** | `/portal/[slug]/settings` | el tenant | **ver** el preset y el remitente |

La fuente de verdad es una sola: `projects.tenantRuntimeConfig.autonomy.preset`.
Las dos superficies la leen con `resolveAutonomy(slug)`; ninguna la guarda aparte.

## 2. Qué se ve

**Governance Center** — tarjeta *Autonomía del agente*:

```text
Estricto        todo lo externo pide tu visto bueno
Equilibrado     lo interno fluye; lo externo no
Bajo riesgo     sólo lo irreversible pide permiso

Origen: declarado | strict por omisión | strict (error de lectura)

Remitente de correo del tenant
  S'Narai <snarai@pandoras.finance>     verificado (dominio autorizado)

Motivo del cambio (queda en auditoría)  [__________________]
```

**Portal del tenant** — tarjeta *Autonomía de Hermes* (sólo lectura): nivel
actual, si es declarado o por omisión, y desde qué dirección le escribe.

El tenant no puede subirse la autonomía solo. Puede verla; cambiarla es una
mutación de gobernanza.

## 3. Quién puede cambiarla y qué queda registrado

```text
requireNexusAdmin()            sesión de administración, superficie NEXUS
role === 'SUPER_ADMIN'         único rol que cambia autonomía
auth.collaboratorId            obligatorio: sin actor no hay auditoría → 403
```

Cada cambio escribe en `nexus_audit_events`:

```text
event_type      TENANT_AUTONOMY_CHANGED
resource_type   tenant
resource_id     <slug>
action          SET_AUTONOMY
previous_state  { "preset": "strict" }
new_state       { "preset": "balanced", "requireApprovalFor": [...], "requireProactiveApproval": true }
result          SUCCESS
```

Con eso, "¿quién bajó la autonomía de este tenant y cuándo?" tiene respuesta.

## 4. Herencia para un tenant nuevo

No hay que configurar nada para que el sistema sea seguro:

| Situación | Resultado |
|---|---|
| Sin `autonomy.preset` | **strict** (`source: 'default'`) |
| Sin `emailIdentity` | remitente de plataforma + `NOT_CONFIGURED` (nunca un dominio inventado) |
| Dominio fuera de `EMAIL_AUTHORIZED_DOMAINS` | `NOT_CONFIGURED` con la razón |
| Error al leer la configuración | strict, con `source: 'default_after_error'` y log |

Un tenant nuevo, entonces, arranca **sin autonomía y sin remitente propio**, y
sólo gana ambos cuando alguien lo autoriza explícitamente.

## 5. Lo que falta para que el tenant lo elija (fase 2)

1. **Resolver el OWNER del portal** con la misma autoridad que el operador, pero
   limitada a su organización. Hoy `requireNexusAdmin()` es de plataforma.
2. **Mínimo de plataforma.** Un piso que el tenant no puede bajar nunca (pagos,
   dominios, identidades). El preset sólo puede moverse *por encima* de ese piso.
3. **Flujo de solicitud.** El tenant pide; el operador autoriza; el audit registra
   los dos actores. Es el patrón que ya usa `nexus_approvals`.
4. **Edición del remitente (nivel B).** El tenant pide `correo.su-dominio` y la
   verificación es DNS; el estado vive en `tenant_email_domains` (ver
   `DOMINIO-DE-ENVIO-TENANTS.md`).
5. **Selección de tenant en el portal.** `resolveAutonomy` ya normaliza
   `org_snarai` → `snarai`; falta que el selector del portal use esa misma
   función para no leer el tenant equivocado.

## 6. Archivos involucrados

```text
lib/governance/autonomy.ts                         presets + resolveAutonomy
lib/email/identity.ts                              remitente por tenant
app/growth-os/organizations/[organizationSlug]/actions.ts      get/set de autonomía + auditoría
app/growth-os/organizations/[organizationSlug]/governance/     tarjeta editable
app/portal/[organizationSlug]/settings/AutonomyReadCard.tsx    tarjeta de sólo lectura
```

## 7. Regla que no cambia

El portal **no autoriza**: presenta. La autoridad sigue en
`Identity → Context → Capability → Policy → Resource Scope → Execution`, y el
cambio de autonomía lo resuelve el servidor con la sesión, nunca el formulario.

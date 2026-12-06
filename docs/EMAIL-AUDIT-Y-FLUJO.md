# Email: qué hay, qué falta y cómo debe fluir

Revisión del 6 dic 2026. Sin deploy.

---

## 1. Inventario real

### Transaccionales (wired, con `sendEmail`)

| Template | Para qué | Estado |
|---|---|---|
| `MagicLinkEmailTemplate` | acceso al portal | **wired** (`/api/v1/portal/magic-link`) |
| `ClientActivationTemplate` | alta de cliente | wired |
| `PurchaseSuccessTemplate` | compra completada | wired |
| `NexusDealEmailTemplate` | deal pods | wired |
| `ProtocolApplicationTemplate` | aplicación al protocolo | wired |
| `HermesNotificationTemplate` | avisos internos | wired |
| `BookingPending / Confirmed / Reminder` | reservas | existen; sin uso en S'Narai |
| `AmbassadorWelcomeTemplate` | embajadores | existe |
| `Bitcoin / AssetCapitalization` | campañas propias | existen |

Todos usan `EmailLayoutShell` con `branding`, así que **ya son multi-tenant**.

### Secuencias de marketing (`LEAD_SEQUENCE`, `CLIENT_SEQUENCE`)

| Hecho | Evidencia |
|---|---|
| **No hay runner**: nadie las dispara por `triggerDay` | `LEAD_SEQUENCE` sólo aparece en su propio archivo |
| **Están duplicadas**: 315 líneas × 2, idénticas | `apps/dashboard/src/lib/email/templates/` y `packages/shared/src/email-engine/templates/` |
| **Sin enlace de baja** | el pie sólo tiene Privacidad, Términos y Portal |
| **Marca fija de Pandora's** | morado, “HERMES OS KERNEL v1.0”, URLs a `dash.pandoras.finance` |
| **Sin versión S'Narai** | no existe welcome ni nurture del embudo de IG |

`provisioning-engine.ts` importa `CLIENT_SEQUENCE` de la copia local. `LEAD_SEQUENCE`
no la importa nadie: **es especificación, no flujo**.

## 2. Los seis huecos

1. **Sin runner.** Falta el proceso que mira `triggerDay` y envía.
2. **Copia duplicada.** Cualquier cambio en una deja la otra atrás. Se resuelve
   haciendo que la app importe de `@saasfly/shared` y borrando la local.
3. **Sin baja.** Obligatorio legalmente y necesario para no quemar el dominio.
4. **Sin consentimiento registrado.** No hay de dónde sacar quién aceptó recibir.
5. **Sin dominio de envío propio.** Todo sale de `noreply@pandoras.finance`.
6. **Sin plantillas de S'Narai.** El embudo termina en DM/WhatsApp; el email no existe.

## 3. El flujo que debería ser (S'Narai)

```text
comenta SNARAI → DM → pide correo → lead con consentimiento
        │
        ├─ +5 min   "El documento"          (enlace al PDF, sin venta)
        ├─ +2 días  "Cómo se lee"           (educativo, reusa carrusel C2)
        ├─ +5 días  "El año"                (calendario, reusa C3)
        └─ +9 días  "¿te llamo?"            (handoff a WhatsApp)
```

Límites duros:

- máximo **4 correos** en la secuencia;
- **nunca dos en la misma semana**;
- se detiene al responder, comprar, pedir baja o pasar a WhatsApp;
- baja en un clic en **todos** los correos;
- ventana de envío 09:00–19:00 CDMX.

## 4. Lo que hay que construir (3 piezas)

### 4.1 Datos

```sql
email_consents (
  id, email, canonical_org_id, source,        -- 'instagram_dm' | 'web' | 'manual'
  granted_at, revoked_at, ip, user_agent
)

email_sends (
  id, consent_id, sequence, step, template_id,
  scheduled_at, sent_at, provider_id, status, error,
  unique (consent_id, sequence, step)          -- idempotencia
)
```

### 4.2 Runner

El mismo patrón que el publicador de contenido: cron cada 15 minutos, toma lo
que toca, envía, registra y no repite. Nada de “campaña” manual.

### 4.3 Baja

`/api/v1/email/unsubscribe?token=<firmado>` → marca `revoked_at`, responde 200
y una página simple. Token con HMAC y sin datos personales dentro.

## 5. Plantillas a crear para S'Narai

| Plantilla | Qué dice | Reusa |
|---|---|---|
| `NaraiDocEmail` | “el documento, como pediste” | papel + sello del kit |
| `NaraiHowToReadEmail` | cómo se lee el Título | carrusel C2 |
| `NaraiYearEmail` | el calendario del año | carrusel C3 |
| `NaraiCallEmail` | “¿te llamo esta semana?” | CTA a WhatsApp |

Las cuatro usan `EmailLayoutShell` con el `branding` del tenant: verde, crema y
dorado, no el morado de Growth OS.

## 6. Lo que no se hace

- No se manda nada sin consentimiento registrado.
- No se compra una lista.
- No se usa el correo para vender precio.
- No se mezcla la secuencia de S'Narai con la de Hermes OS: son audiencias distintas.

## 7. Estado

```text
transaccionales   listos
secuencias        especificación, sin runner, duplicadas, sin baja
S'Narai           sin plantillas propias
```

# La operación que no para (y que se hereda)

Preparado el 8 dic 2026, con la base de producción consultada en vivo. **Sin deploy.**

Pregunta que responde: *¿qué falta para que el marketing siga trabajando aunque yo
no esté, y que eso mismo lo pueda heredar un tenant?*

---

## 1. Lo que ya corre sin ti

| Loop | Qué hace | Evidencia | Cadencia |
|---|---|---|---|
| **Publicación IG** | toma piezas `pending` + `approved`, crea el contenedor y publica | `/api/cron/publish-content` | cada 10 min en ventana 19–22 CDMX + horaria |
| **Publicación X** | toma `x_posts` vencidos y publica con tarjeta | `/api/cron/publish-x` | cada hora |
| **Métricas** | captura alcance/guardados y impresiones | `/api/cron/ig-metrics`, `x-metrics` | IG: cada hora en la franja de publicación (19:00–00:00 CDMX) + diaria; X: diaria 00:00 CDMX |
| **Seguimiento de leads** | marca vencidos y avisa | `/api/cron/growth-followups` | diario 15:00 UTC |
| **Resumen semanal** | Telegram + Discord con números reales | `/api/cron/weekly-digest` | lunes 08:00 CDMX |
| **Discord** | DM de bienvenida y atribución por invitación | `apps/discord-gateway` en Railway **online** | continuo |

Eso ya no depende de ti. Se puede apagar tu laptop una semana y sigue publicando.

## 2. Lo que sí se detiene si desapareces

Ordenado por daño, no por facilidad:

| # | Se detiene | Por qué | Daño |
|---|---|---|---|
| 1 | **Respuesta a leads** | WhatsApp lo atiendes tú; no hay primer mensaje automático ni alerta de SLA | **alto**: llegan y se enfrían |
| 2 | **Creación de contenido** | las piezas se producen en el estudio local; el cron sólo publica lo que ya existe | alto: el inventario se agota |
| 3 | **Aprobación** | hoy la cola viene `approved = true` desde la carga, sin `approved_by` | medio: nadie decide qué entra |
| 4 | **X** | 16 posts pendientes, el último el **23 dic** | medio: se acaba antes que IG |
| 5 | **Nutrición por correo** | `email_consents` y `email_sends` en **0**; no hay runner | medio |
| 6 | **Decisión semanal** | el resumen llega, pero nadie actúa sobre él | bajo si hay reglas |

## 3. La aritmética del combustible

```text
IG   53 pendientes · 06 dic → 15 ene   = 41 días ≈ 5.5 semanas
X    16 pendientes · 09 dic → 23 dic   = 15 días
```

**X se queda sin combustible en dos semanas.** IG aguanta hasta mediados de enero.
Cualquier estrategia de "que no pare" empieza por igualar esas dos fechas.

## 4. El riesgo estructural: dos cerebros

Hay **dos publicadores** que no se conocen:

```text
cron de Vercel  →  content_publications (base de datos)
script local    →  out/schedule.json   (archivo) → API de Meta directo
```

Ambos publican en la misma cuenta de Instagram. Hoy no chocan porque el script
local sólo corre cuando lo ejecutas tú, pero es exactamente el tipo de duplicado
que aparece el día que alguien lo deja en un cron. **Para heredar esto a un
tenant, primero tiene que haber una sola cola.**

## 5. Los cuatro bucles, y quién los cierra

```text
DISTRIBUCIÓN → CAPTURA → NUTRICIÓN → DECISIÓN
   (ya)        (parcial)   (falta)     (falta)
```

| Bucle | Estado | Qué lo cierra |
|---|---|---|
| **Distribución** | funciona solo | más inventario, y una sola cola |
| **Captura** | IG→DM→WhatsApp funciona; correo en 0 | CTA de correo en el DM y en el cierre de reel |
| **Nutrición** | programa de correo escrito: 4 pasos activos (días 0, 3, 7 y 14) y 8 pendientes de recursos | consentimiento + baja + runner idempotente |
| **Decisión** | resumen semanal llega | reglas escritas: si el alcance cae, cambia la serie |

Fuente vigente del programa de correo: `docs/EMAIL-PROGRAMA-NARAI.md`.

## 6. Aprobar por lote, no por pieza

La regla dura es que nada se publica sin aprobación humana. Eso no obliga a
aprobar de una en una:

```text
lunes  llegas al resumen semanal
       revisas el lote de la semana (10–15 piezas) en una sola pantalla
       apruebas el lote → `approved_by` queda con tu nombre
       el cron publica a su hora, sin ti
```

Hoy esa pantalla de lote no existe y `approved_by` está vacío en las 53 piezas.
Sin `approved_by`, "aprobado" es un booleano sin responsable: no sirve como
evidencia ni como control.

## 7. Qué falta, en orden de impacto

| # | Falta | Cierra | Esfuerzo | Estado |
|---|---|---|---|---|
| 1 | Primer mensaje automático de WhatsApp + alerta de 60 min sin respuesta | bucle de cierre | 1 día | **alerta hecha**: `/api/cron/lead-sla` con mensaje sugerido |
| 2 | Aprobación por lote con `approved_by` | control real | 1 día | **hecho**: `/admin/content` |
| 3 | Runner de email (consentimiento, baja, idempotencia) | nutrición | 1 día | **hecho**: `/api/cron/email-sequence` |
| 4 | Generar contenido con cadencia fija (no a mano) | combustible | 3–5 días | **diseñado**, falta el generador |
| 5 | Igualar X a la fecha de IG (16 → 50 posts) | combustible X | 1 día | depende de 4 |
| 6 | Una sola cola (retirar el script local o cablearlo a la DB) | riesgo estructural | medio día | pendiente (decisión) |
| 7 | Reglas de decisión automáticas sobre el resumen | decisión | 1 día | pendiente |
| 8 | Captura de correo en el DM y en el cierre de reels | captura | 4 h | pendiente |

## 8. Herencia a tenants: qué ya sirve y qué falta

**Ya es multi-tenant de verdad:**

```text
content_publications.canonical_org_id      la cola está separada por organización
publisher.ts                               resuelve el token del tenant
weekly-digest                              filtra por ?org=
emailIdentity / autonomy                   por tenant, con default seguro
nexus_prospects.canonical_org_id           la prospección ya está separada
notifyTenantTelegram()                     avisos por organización
```

**Falta para que un tenant lo use sin que toquemos código:**

| Falta | Por qué |
|---|---|
| Credenciales de IG/X por tenant | hoy hay **una** cuenta de X para todo el ecosistema (`@pandorasfinance`); X **no** es heredable tal cual |
| Bandeja de aprobación por tenant | `/admin/approvals` es de plataforma |
| Ventana y cadencia por tenant | `content_settings` ya tiene `timezone`, `publish_hour`, `reels_per_week`; el cron no las lee |
| Umbrales de métricas por tenant | hoy son globales |
| Aislamiento del estudio de contenido | el estudio vive en tu máquina, no en el sistema |
| Onboarding de un tenant nuevo | no hay plantilla de 30 días de contenido |

## 9. Lo que no se automatiza (y no debe)

- La conversación de cierre. Un agente que negocia precio destruye el margen.
- La decisión de paquete y cifras con un family office.
- La aprobación de lo que se publica (se puede batch, no eliminar).
- El cambio de autonomía de un tenant.

## 10. Definición de "no para"

```text
un mes sin que Marco toque nada y:
  · IG y X publicaron sin huecos
  · cada lead nuevo recibió un primer mensaje en menos de 5 minutos
  · el correo de quienes dieron su dirección siguió su secuencia
  · el lunes llegó un resumen con una recomendación, no sólo números
  · nada se publicó sin un responsable en `approved_by`
```

Hoy se cumple el primero (con inventario hasta ene) y ninguno de los otros cuatro.

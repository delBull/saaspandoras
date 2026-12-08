# WhatsApp CRM (wabacrm): qué hay y qué conviene

Revisión del 8 dic 2026 del repositorio `github.com/wabacrm/whatsapp-crm`.
**Sin deploy. Nada instalado.**

---

## 1. Qué es ese repositorio, verificado

```text
contenido      2 archivos: README.md y Readme.md
tamaño         6 KB
lenguaje       ninguno (GitHub no detecta código)
licencia       ninguna
estrellas      5 · creado 18 nov 2025
enlaces        todos apuntan a wabacrm.shop ("download", "source code", "reseller")
```

**No hay código.** Es una página de venta con SEO: describe un producto de pago y
remite a su sitio. No hay nada que clonar, ni licencia que permita reutilizarlo.

Veredicto: **no se integra**. Lo útil no es el repo, es su lista de funciones: sirve
como checklist para ver qué nos falta de verdad.

## 2. Su lista de funciones, contra lo que ya tenemos

| Función que anuncia | Qué tenemos | Estado |
|---|---|---|
| Bandeja multi-agente | dispatcher de WhatsApp + `hermes_conversations` + Nexus | **falta la pantalla de conversación** |
| Auto-respuesta 24/7 | Hermes por tenant, con conocimiento y tokens propios | **ya está** |
| Pipeline y CRM | `marketing_leads` con `crm_stage`, `score`, `next_step` | **ya está**; faltan etiquetas/segmentos |
| Gestión de contactos | `marketing_leads` + `nexus_prospects` | **ya está** |
| Plantillas y respuestas rápidas | `tenantRuntimeConfig.messages` (recién construido) | **ya está** |
| Analítica y reportes | métricas de IG y X | **falta la de WhatsApp** (tiempo de respuesta, conversaciones) |
| Broadcasting masivo | — | **no conviene** |

## 3. Lo que sí vale la pena construir

Sólo dos huecos, y ninguno necesita ese producto:

### 3.1 Bandeja de conversación de WhatsApp

```text
qué        lista de conversaciones por tenant, con el último mensaje y el tiempo sin responder
dónde      /portal/[slug]/conversations (o Nexus)
datos      hermes_conversations + hermes_conversation_messages (ya existen: 567 en snarai)
riesgo     bajo: es lectura + responder por el dispatcher que ya valida tenant y firma
```

Sin esto, Hermes conversa pero nadie ve el historial sin entrar a la base.

### 3.2 Métricas de respuesta

```text
qué        tiempo hasta el primer mensaje, conversaciones abiertas, leads por canal
dónde      cron diario + el resumen semanal que ya existe
riesgo     bajo: lectura
```

Es el único número que dice si el equipo (o el agente) está respondiendo a tiempo.

### 3.3 Lo que NO se construye

**Broadcasting masivo.** Requiere plantillas aprobadas por Meta, opt-in explícito y
una reputación de número que se quema en un envío mal hecho. No aporta al cierre y
sí puede costar el canal. Si algún día hace falta, se hace con la API oficial, una
plantilla aprobada y lista de consentimiento — no con un panel de terceros.

## 4. Para multitenant (documentado, no construido)

Si el día de mañana se hereda una bandeja a los tenants, esto es lo que hace falta:

| Pieza | Estado |
|---|---|
| Número y token por tenant | **ya resuelto** (`META_PHONE_NUMBER_ID_<SLUG>`, `META_WHATSAPP_TOKEN_<SLUG>`) |
| Secreto de firma por tenant | **ya resuelto** (`META_APP_SECRET_<SLUG>`) |
| Plantillas por tenant | **recién resuelto** (`tenantRuntimeConfig.messages`) |
| Conversaciones por tenant | **ya separadas** (`organization_id` en `hermes_conversations`) |
| Bandeja por tenant | **falta**; la pantalla debe filtrar por organización, no por rol global |
| Permisos de la bandeja | falta: quién puede ver y responder conversaciones de un tenant |
| Métricas por tenant | falta: hoy el resumen es global |
| Aislamiento de adjuntos | falta: los medios de una conversación no deben cruzar de tenant |

Regla que no se negocia: la bandeja **presenta**; responder sigue pasando por el
dispatcher, que revalida tenant, firma y token. Una pantalla nunca concede permiso.

## 5. Conclusión

```text
integrar wabacrm        no (no hay código, no hay licencia)
copiar su lista         sí, como checklist
construir ahora         bandeja de conversación + métricas de respuesta
no construir            broadcasting masivo
multitenant             documentado arriba; se hace cuando toque
```

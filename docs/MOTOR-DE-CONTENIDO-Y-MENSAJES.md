# El motor: aprobaciones, mensajes, correo y generación

Preparado el 8 dic 2026. Implementado en código, **sin deploy**.

---

## 1. Lo que quedó construido

| Pieza | Ruta | Qué garantiza |
|---|---|---|
| **Aprobación por lote** | `/admin/content` + `POST /api/v1/admin/content/approve-batch` | se aprueba un lote completo; `approved_by` queda con el actor; audit en `nexus_audit_events` |
| **Compuerta en X** | `lib/content/x-publisher.ts` | nada sale sin `approved = true`; las piezas nuevas nacen en `false` |
| **Alerta de SLA** | `GET /api/cron/lead-sla` (cada 30 min) | lead sin respuesta en 60 min → Telegram con el mensaje ya escrito |
| **Mensajes por tenant** | `lib/growth/messages.ts` | plantillas en `tenantRuntimeConfig.messages`, con defaults de marca |
| **Runner de email** | `lib/email/sequence-runner.ts` + `/api/cron/email-sequence` | consentimiento, baja firmada, idempotencia, ventana 9–19 CDMX |
| **Baja en un clic** | `/api/email/unsubscribe` | token HMAC; sin secreto no se envía |

### Las tres garantías del runner de email

```text
consentimiento   sólo email_consents con revoked_at = null
baja             enlace firmado + cabecera List-Unsubscribe en cada correo
idempotencia     unique (consent_id, sequence, step) — reintentar no duplica
```

Y dos reglas de comportamiento: **nunca dos correos en la misma semana**
(separación mínima de 3 días) y **ventana 09:00–19:00 CDMX**. Si falta el secreto
de baja, el runner no envía: fail-closed.

### La compuerta de X, con matiz

```text
piezas creadas antes del 9 dic  → se consideran aprobadas (su publicación ya estaba decidida)
piezas nuevas                   → nacen approved = false y esperan el lote
```

El corte es una fecha fija, no `now()`: así una pieza nueva jamás se
auto-aprueba por volver a correr el `ensure`.

## 2. Mensajes: el tenant define, Hermes sugiere

Las plantillas viven en `projects.tenantRuntimeConfig.messages` (aditivo):

```jsonc
{
  "firstResponse": "Hola {{nombre}}, soy del equipo de {{proyecto}}…",
  "followUp":     "…",
  "closeWhatsApp":"…",
  "signature":    "Equipo de {{proyecto}}"
}
```

- Sin configuración, se usa la plantilla de marca (`snarai`, `pandoras`) o la de
  plataforma. **Nunca** un texto inventado en el momento del envío.
- `renderMessage()` rellena `{{nombre}}`, `{{proyecto}}`, `{{telefono}}` y no deja
  placeholders.
- Reglas de contenido: sin precios, sin rendimientos, sin promesas de renta. El
  mensaje abre la conversación; no la cierra.

**Sugerencia en el portal (fase 2):** una pantalla en `/portal/[slug]/settings`
donde Hermes propone tres variantes de cada plantilla a partir del conocimiento
del tenant (`hermes_knowledge`) y el tenant elige o edita. Se guarda en la misma
llave, así que el runner no cambia. Hoy el mensaje sugerido ya aparece en la
alerta de SLA: es la versión útil antes de tener pantalla.

## 3. Generación de contenido: cómo hacerlo sin que salga basura

La regla que ordena todo: **el generador nunca publica**. Propone; el lote
aprueba; el cron publica.

### Dos carriles distintos

| Carril | Qué se genera | Qué falta para publicar |
|---|---|---|
| **Texto (X)** | post completo (texto, hilo, formato) | aprobación del lote |
| **Media (IG)** | título, caption, guion y *brief* de arte | el video/imagen del estudio + aprobación |

Intentar que el modelo genere el video es donde esto se rompe. Lo que sí se
automatiza con calidad es el texto y el brief; la media sigue viniendo del
estudio, que ya produce tandas de 30–60 s.

### Cómo se hace bien

```text
1. banco de temas      lista curada por el operador (10–20 temas), con ángulo y formato
2. generador           toma N temas por semana y produce borradores con approved = false
3. fechas              los coloca con la cadencia del tenant (content_settings)
4. revisión            aparecen en /admin/content como cualquier otra pieza
5. aprobación          por lote, con approved_by
6. publicación         el cron de siempre
```

Con eso, "7 días de anticipación" se convierte en: el lunes apruebas lo que el
generador dejó el viernes. Si un borrador no sirve, se rechaza y no gasta nada.

### Reglas del generador

- **Sin cifras inventadas.** Toda cifra debe venir del conocimiento del tenant o
  del tema; si no existe, el borrador no la menciona.
- **Sin precios ni rendimientos** (regla de S'Narai).
- **Deduplicación** contra lo publicado: si el tema ya salió, no se repite.
- **Tope por corrida** (`maxItemsPerSource` equivalente): 5 borradores por día.
- **Marcado**: `approved = false` siempre, sin excepción.

### Lo que falta para encenderlo

| Falta | Por qué |
|---|---|
| Banco de temas por tenant | sin él, el generador improvisa y se nota |
| Endpoint `POST /api/cron/content-draft` | genera y encola; hoy no existe |
| Integración con el estudio | para que el brief se convierta en media |
| Criterio de "buena pieza" | mínimos de longitud, formato y tema por carril |

## 4. Cómo se opera la semana

```text
lunes 08:00   resumen semanal (IG, X, leads, credenciales)
lunes 09:00   /admin/content → revisar y aprobar el lote de la semana
cada 30 min   alerta de lead sin respuesta
cada hora     secuencia de email (sólo 9–19 CDMX)
cada hora     publicación de X (sólo aprobadas)
cada 10 min   publicación de IG (ventana 19–22 CDMX)
```

Si no abres nada en toda la semana, el sistema publica lo aprobado, manda los
correos de quien dio su consentimiento y te avisa de los leads. Lo que **no**
hace es escribirte contenido nuevo: eso depende del generador, que todavía no
existe.

## 5. Qué sigue, en orden

| # | Pieza | Estado |
|---|---|---|
| 1 | Banco de temas + generador de borradores | **falta** |
| 2 | Pantalla de sugerencia de mensajes en el portal | **falta** |
| 3 | Igualar X a enero con el generador | depende de 1 |
| 4 | Aviso de pieza fallida al publicar | falta (una línea en el publisher) |
| 5 | Retirar el publicador local del estudio | falta (decisión) |

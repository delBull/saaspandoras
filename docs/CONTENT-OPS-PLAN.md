# Plan de operación de contenido y leads

Cierre de lo definido el 4 dic 2026: cómo entran los leads, cómo se programan las
piezas, qué plantillas hay, qué falta para que un tenant lo haga solo en el
portal, y el plan de tandas para 30+ días.

---

## 1. Leads: de comentario a oportunidad (ya funciona)

Implementado **en base de datos**, sin depender de un deploy:

```
marketing_leads (INSERT)
   ↓ trigger trg_lead_to_opportunity
crm_opportunities (stage='nuevo', owner='hermes', source=origin, utm_* copiados)
```

Reglas del disparador:

- sólo si el lead trae **email o teléfono** (evita basura);
- **idempotente**: un lead genera una sola oportunidad;
- `next_action` = “Escribir por WhatsApp”, vence en 24 h;
- `owner` = `metadata.ownerCollaboratorId` o `hermes` (reasignable a humano);
- `pipeline_id` = `default:<organización>`, etapa `nuevo`.

Probado en transacción y revertido: crea la oportunidad con stage `nuevo`,
origen `instagram`, `utm_source` copiado y próxima acción a 24 h.

### Dónde entra Hermes en WhatsApp

| Momento | Quién | Qué hace |
|---|---|---|
| Primer mensaje | **Hermes** | responde con el detalle del proyecto y hace 2–3 preguntas de calificación |
| Lead completo | Hermes | crea/actualiza el lead y la oportunidad (vía API) |
| Calificado | **Humano** | toma la conversación; Hermes deja de responder |
| Seguimiento | Hermes (cron) | recuerda al dueño si la oportunidad no se movió en 48 h |

Lo que falta para que sea real:

1. El dispatcher de WhatsApp debe **crear la oportunidad** al calificar (hoy la
   crea el trigger desde el lead).
2. Regla de **handoff** explícita: a las 3 respuestas o al pedir precio/visita.
3. Panel de conversaciones en el portal (hoy sólo CRM).

## 2. Contenido macro (piezas largas)

Dos plantillas nuevas, sin voz todavía, parametrizables:

| Plantilla | Render | Uso |
|---|---|---|
| **MACRO-Numero** | `out/MACRO-Numero.mp4` (6 s, props: cifra, unidad, titular, 3 capas) | cifras del proyecto: 52 semanas, 1,250 m², 4 niveles |
| **MACRO-Cita** | `out/MACRO-Cita.mp4` (6 s, props: cita, autor, 3 pruebas) | confianza: “la autoridad no se presume, se documenta” |

Ambas se producen con `--props` (sin tocar código). Con voz quedan en 20–25 s;
sin voz funcionan como **stories de dato** o como tarjeta dentro de un carrusel.

### Serie macro propuesta (una por mes)

1. **El año completo** (52 semanas, 3 capas).
2. **La escala** (1,250 m², 4 niveles).
3. **La prueba** (documento, gobernanza).
4. **El lugar** (Bucerías, mapa).
5. **La operación** (quién administra).

## 3. Tandas para completar 30+ días

Estado: 2 reels publicados; 4 reels y 5 historias programadas.

| Tanda | Contenido | Plantillas |
|---|---|---|
| **A (hecha)** | 01, 02 + historias 01–05 | T1, T2 |
| **B** | reels 07–10 + historias 06–12 | T1, T4 |
| **C** | carruseles 11–12 + historias 13–19 | T1, T4 |
| **D** | reels 08, 13 + macro 1–2 + historias 20–30 | T4, T5 |

Regla: cada tanda se aprueba antes de gastar voz; el calendario ya tiene fechas.

## 4. Portal: dónde debe vivir todo esto

Hoy el calendario está en `/portal/<org>/calendar` y `/growth-os/organizations/<org>/calendar`.
Para que un tenant lo opere solo, falta una pantalla de **operación de contenido**:

| Sección | Qué muestra | Datos |
|---|---|---|
| Calendario | piezas por fecha, estado, badge de audio | `content_calendar_items` |
| Plantillas | qué plantilla usa cada pieza | `pieces.json` (hoy local) |
| Respuestas DM | plantilla por post | `community.dmTemplates` |
| Publicación | próximas, publicadas, fallidas | `schedule.json` (hoy local) |
| Leads | comentario → DM → WhatsApp → oportunidad | `marketing_leads`, `crm_opportunities` |

Lo que falta: mover `pieces.json` y `schedule.json` a tablas del tenant y un
worker de publicación con su token. Es la fase 2 del Developer Hub.

## 5. Intenciones secundarias

### IA — cómo contarlo

Ya somos infraestructura de agentes; el contenido debe mostrarlo con hechos, no
con adjetivos:

- pieza T4 con cifras de operación (aprobaciones, campañas, agentes activos);
- pieza T5 con una cita del equipo sobre gobernanza de agentes;
- macro mensual “cómo decide un agente” con el flujo propuesta → autorización →
  ejecución.

### Dominios

Acordado: usar los contextos existentes como frontera. Primer piloto: **media**
(`packages/hermes-core/src/media`), sin tocar el resto.

### Quantum

Auditoría documentada en `docs/TECH-ROADMAP-NOTES.md` con hallazgos reales (JWT
HS256, AES-256-GCM, firmas ECC on-chain, generador RSA sin uso) y el playbook.
Se ejecuta cuando haya ventana; no bloquea el lanzamiento.

## 6. Riesgos abiertos

| Riesgo | Mitigación |
|---|---|
| El trigger crea oportunidades de leads basura | exige email o teléfono; idempotente por lead |
| Publicación local depende de la Mac | documentar; mover a worker cuando haya tenant |
| DM sin plantilla usa el mensaje genérico | revisar por pieza antes de publicar |
| Assets de campaña en 0 | preview honesto; generar en la tanda de media |

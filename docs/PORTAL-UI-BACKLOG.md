# Backlog de UI del portal (una sola tanda)

Todo lo que hoy vive en documentos, scripts locales o base de datos y debería
poder configurarse desde el portal del tenant. Se implementa junto, no por partes.

---

## 1. Operación de contenido

| Pantalla | Qué muestra | Fuente hoy | Falta |
|---|---|---|---|
| Calendario | piezas por fecha, estado, plantilla, badge de audio | `content_calendar_items` | ✅ existe |
| Plantillas | qué plantilla usa cada pieza | `pieces.json` (local) | mover a tabla `content_templates` |
| Respuestas DM | texto por publicación | `community.dmTemplates` | editor por post con vista previa |
| Cola de publicación | próximas, publicadas, fallidas, permalink | `schedule.json` (local) | tabla `content_publications` + worker |
| Biblioteca | videos, portadas, macro | `out/` local | `tenant_media_assets` + subida |

## 2. Reenganche de Hermes (configurable con límites duros)

El tenant puede ajustar **cómo** se comporta, nunca **cuánto** puede insistir.

### Configurable por tenant

| Ajuste | Rango permitido |
|---|---|
| Activar reenganche | sí / no |
| Motivos que lo disparan | pregunta pendiente, sin acción, promesa incumplida |
| Ventana del primer intento | 12–20 h |
| Ventana del segundo intento | 20–23 h |
| Horario permitido | dentro de 09:00–21:00 |
| Tono del mensaje | cercano / formal / breve (plantillas provistas) |
| Canal de aviso al humano | notificación interna |

### No configurable (invariantes de plataforma)

- **máximo 2 intentos** por conversación;
- **nunca** después de 24 h desde el último mensaje del usuario;
- **nunca** fuera de 09:00–21:00 del usuario;
- separación mínima de 6 h;
- parada inmediata por respuesta, opt-out, handoff o cierre;
- cada intento debe aportar información nueva;
- prohibido lenguaje de urgencia o insistencia (“última oportunidad”, “no te lo
  pierdas”, contadores).

La UI muestra los invariantes como texto bloqueado, no como campos editables.

### Vista

```
Reenganche                              [ activado ]
Motivos        [x] pregunta pendiente  [x] sin acción  [ ] promesa
Intentos       1º a las [18] h   2º a las [23] h   (máx. 2, no editable)
Horario        [09:00] a [21:00]  (no editable fuera de este rango)
Tono           ( ) cercano  (•) breve  ( ) formal
[ Probar mensaje ]   [ Ver los últimos 10 reenganches ]
```

Cada cambio queda en auditoría: quién, cuándo, valor anterior.

## 3. Leads y CRM

| Pantalla | Qué necesita |
|---|---|
| Entrada de leads | origen, UTM, primer mensaje, estado del trigger |
| Oportunidad | etapa, dueño, próxima acción, historial de conversación |
| Reglas | qué evento crea oportunidad (hoy: trigger en base) y con qué dueño |
| Alertas | lead sin dueño, oportunidad sin movimiento en 48 h |

## 4. Plantillas y publicación (para tenants)

1. `content_templates`: nombre, tipo (reel, historia, demo, macro, carrusel),
   esquema de props y preview.
2. `content_publications`: pieza, fecha/hora, estado, permalink, error.
3. Worker de publicación por tenant con su token y su calendario (hoy es un
   agente local en esta Mac).
4. Botón “Publicar ahora” y “Programar” en la pieza.

## 5. Orden de implementación

| Fase | Qué | Requiere deploy |
|---|---|---|
| 1 | `content_templates` + `content_publications` + lectura en el portal | sí |
| 2 | Editor de respuestas DM por post | sí |
| 3 | Configuración de reenganche (con invariantes bloqueados) | sí |
| 4 | Worker de publicación y reconciliación de estados | sí |
| 5 | Panel de leads con conversación y alertas | sí |

## 6. Criterios de aceptación

- Un tenant no puede configurar más de 2 intentos ni escribir después de 24 h.
- Un cambio de configuración queda auditado.
- Una pieza programada aparece en la cola con su estado real (no optimista).
- Un fallo de publicación muestra el motivo, no “publicado”.

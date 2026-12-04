# Hermes · reenganche dentro de la ventana de 24 h de Meta

Meta permite responder libremente dentro de **24 horas** desde el último mensaje
del usuario. Fuera de esa ventana sólo se puede con plantillas pagadas. Por eso
el reenganche útil ocurre **dentro** de la ventana: dos intentos, con criterio, y
silencio después.

---

## 1. Principio

> Un seguimiento tiene sentido cuando la persona dejó algo abierto. Si no dejó
> nada abierto, no se insiste.

Nunca:

- insistir sin motivo (“¿sigues ahí?”);
- repetir el mismo mensaje;
- mandar precio, urgencia falsa o presión;
- escribir de noche.

## 2. Cuándo se dispara (sólo tres casos)

| Caso | Señal | Qué se manda |
|---|---|---|
| **Quedó una pregunta** | el usuario preguntó y la respuesta fue parcial o hubo handoff | la respuesta que faltaba, redactada |
| **No tomó acción** | se envió enlace o documento y no hubo respuesta ni clic | un ángulo distinto del mismo tema (no el mismo enlace) |
| **Prometimos algo** | “te mando el plano / la ubicación” y no se envió | el archivo o el enlace prometido |

## 3. Límites duros

| Regla | Valor |
|---|---|
| Intentos por conversación | **2** (más el mensaje inicial = 3 salidas) |
| Separación mínima | 6 h entre intentos |
| Ventana de envío | **+18 h** y **+23 h** desde el último mensaje del usuario |
| Horario permitido | 09:00–21:00 hora del usuario |
| Después de 24 h | **no se escribe**; la conversación queda cerrada y se reengancha por IG/ads |
| Parada inmediata | respuesta del usuario, opt-out, handoff humano, oportunidad cerrada |

Cada intento debe **aportar algo nuevo**: un dato, un archivo, una respuesta. Si
no hay nada nuevo, no se manda.

## 4. Textos (tono)

- Intent 1: “Te quedó pendiente X. Te lo dejo aquí: …”
- Intent 2: “Por si se perdió: … Si prefieres, lo vemos la próxima semana.”
- Opt-out siempre disponible: “Si no quieres que te escriba, dime ‘no gracias’”.

Nunca usar “última oportunidad”, “no te lo pierdas”, ni contadores.

## 5. Cómo se implementa (sin desplegar todavía)

Tabla nueva, aditiva:

```
whatsapp_followups
  id, conversation_id, attempt (1|2), reason (pending_answer|no_action|promised),
  scheduled_at, sent_at, status (scheduled|sent|skipped|cancelled),
  stop_reason, created_by, created_at
```

Flujo:

1. el dispatcher, al cerrar una respuesta, evalúa si hay motivo y agenda el intento 1 (+18 h);
2. un cron cada 15 min toma los `scheduled` vencidos y valida:
   ¿sigue dentro de 24 h? ¿horario válido? ¿el usuario no respondió? ¿no hay handoff?
3. envía, marca `sent` y agenda el intento 2 (+23 h) sólo si el intento 1 no obtuvo respuesta;
4. si algo falla, `skipped` con `stop_reason`, nunca reintento ciego.

Criterios de aceptación:

- un usuario que responde **no recibe** ningún seguimiento;
- un usuario que nunca respondió recibe **máximo 2**;
- nunca se envía después de 24 h ni fuera de 09:00–21:00;
- el opt-out cancela todo;
- cada envío queda en el log con su motivo.

## 6. Medición

| Métrica | Para qué |
|---|---|
| tasa de respuesta por intento | saber si el reenganche aporta |
| motivo del seguimiento | qué casos merecen automatizarse |
| conversaciones cerradas sin respuesta | calidad del primer mensaje |
| opt-outs | límite de tolerancia |

Si el intento 2 no supera ~5 % de respuesta en dos semanas, se elimina.

## 7. Herencia a tenants

La política es del tenant, no del código: intentos, horario y motivos viven en su
configuración. Los textos son suyos; el límite de 24 h y las paradas son
invariantes de plataforma.

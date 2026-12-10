# Métricas, alertas y el resumen de los lunes

Preparado el 8 dic 2026. **Sin deploy: todo queda en código y documentado.**

---

## 1. Qué se manda, por dónde y por qué

| Canal | Para qué | Por qué ese |
|---|---|---|
| **Telegram del equipo** | resumen semanal, alertas operativas | ya cableado (`notifyTeamTelegram`), llega al móvil, no se pierde entre canales |
| **Discord `#anuncios`** | avisos públicos de publicación | es comunidad, no operación |
| **Correo** | nada por ahora | lento para decidir |

Regla: **lo que requiere una decisión va por Telegram.** Lo que informa a la
comunidad, por Discord. No se mezclan.

## 2. El resumen de los lunes

```
GET /api/cron/weekly-digest      lunes 08:00 CDMX (14:00 UTC)
```

Contenido del mensaje:

```text
Semana en S'Narai

Instagram · 1 publicadas · 5 programadas · 0 fallidas
X         · 3 publicadas · 4 programadas · 0 fallidas

Métricas
IG · 1 pieza medida · alcance 1,240 · guardados 18 · compartidos 6
X  · 3 piezas medidas · impresiones 890 · me gusta 12

Leads · 4 nuevos (3 con origen)
Credenciales · 12 visitantes (4 con correo)

Lo que sale esta semana
· 08 dic 20:00 — Historia 02
· 09 dic 20:00 — ¿Quién administra el edificio?
```

Cuatro decisiones que habilita:

1. ¿La semana pasada funcionó? (métricas)
2. ¿La que viene está cubierta? (programadas)
3. ¿Hay algo roto? (fallidas)
4. ¿Está entrando gente? (leads y credenciales)

Si no hay métricas, **lo dice**: no rellena con ceros.

## 3. Alertas que ya existen y las que faltan

| Alerta | Estado | Dónde |
|---|---|---|
| Pieza fallida al publicar | existe el estado, no el aviso | falta: aviso inmediato a Telegram |
| Seguimiento vencido de un lead | **ya existe** | `/api/cron/growth-followups`, diario |
| Resumen semanal | **nuevo, hoy** | `/api/cron/weekly-digest` |
| Caída de un servicio | no | se ve en Vercel/Railway |
| Lead nuevo sin respuesta en 1 h | no | **el más valioso**: es el que cierra ventas |

La alerta de "lead sin respuesta" es la que más impacto tiene y la más barata:
si un lead de WhatsApp no tuvo respuesta en una hora, avisar por Telegram.

## 4. Herencia a tenants

Lo que se hereda tal cual:

```text
el endpoint /api/cron/weekly-digest con ?org=<slug>
la tabla content_metrics y x_metrics
el patrón de alertas (estado → aviso)
```

Lo que cambia por tenant:

```text
a quién le llega (nexus_collaborators con telegramUserId y rol)
la zona horaria del envío (content_settings.timezone)
```

Y una decisión de producto: **¿el resumen se manda al operador o al tenant?**
Recomendación: al operador (Growth OS) una versión con todo; al tenant, una
versión sin comparativas ni costes.

## 5. Qué falta para cerrarlo

1. Aviso inmediato cuando una pieza queda `failed` (una línea en el publicador).
2. Alerta de lead sin respuesta en 60 minutos.
3. Vista en el portal: el mismo resumen, en pantalla, no sólo en Telegram.
4. Histórico: guardar el resumen enviado para comparar semanas.

## 6. Conversión del sitio y Google Ads

### Qué existe hoy

| Pieza | Dónde | Qué hace |
|---|---|---|
| Página de confirmación | `/gracias/[slug]` | dice que la solicitud llegó y qué sigue; sin precios ni promesas |
| Enlace real | `/c/[slug]` → mensaje de éxito | "Ver qué sigue" apunta a `/gracias/<org>` |
| Evento de conversión | `POST /api/v1/public/conversion` | inserta en `marketing_lead_events` con `type = 'CONVERSION'` |

El endpoint recibe `{ org, leadId?, email?, source?, value? }`, resuelve el lead
**en el servidor** (el `leadId` o el correo, siempre dentro del proyecto del
`org`) y deduplica con `semantic_hash = 'conv:' || <leadId|email>` contra el
índice único de `marketing_lead_events`. Respuestas:

```text
200 { recorded: true,  eventId }          fila nueva
200 { recorded: false, duplicate: true }  ya existía (reintento del navegador)
200 { recorded: false, reason: 'LEAD_NOT_FOUND' }  no hay lead con ese correo
200 { recorded: false, reason: 'NO_IDENTIFIER' }   sin leadId ni correo
404 ORGANIZATION_NOT_FOUND · 400 INVALID_*
429 RATE_LIMITED (30/min por IP) · 500 SERVER_ERROR si el insert falla
```

Límite conocido y deliberado: `marketing_lead_events.lead_id` es **NOT NULL**
(con FK a `marketing_leads`). Una conversión sin lead no se puede anclar sin
inventar una fila, así que se responde 200 con `LEAD_NOT_FOUND` y se deja rastro
en consola. Si se quiere medir tráfico que nunca dejó correo, hace falta una
tabla de eventos sin lead (decisión de schema, no de este endpoint).

### Cómo se conecta con Google Ads (sin API de Ads)

El repo de Ads no está disponible en este monorepo. Lo que sigue es **el
mecanismo previsto**, no una integración verificada:

1. La campaña usa auto-tagging: Google agrega `?gclid=` a la URL final.
2. La URL final de la campaña es la página de captura o directamente
   `/gracias/<slug>` (por ejemplo, para clics de marca).
3. La conversión en Ads se define **por URL**: cuenta cuando el visitante llega
   a `/gracias/<slug>` con el `gclid` de la sesión.
4. El evento del servidor (`marketing_lead_events`, `CONVERSION`) es la fuente
   contable interna: sirve para el resumen semanal y para conciliar lo que Ads
   reporta contra lo que realmente entró.

Lo que es `SUPUESTO` y hay que confirmar en la cuenta real antes de dar números:

| Afirmación | Sello |
|---|---|
| La cuenta usa auto-tagging y conserva `gclid` en la sesión | `SUPUESTO` |
| La conversión por URL acepta `/gracias/<slug>` como destino | `SUPUESTO` |
| Ads no deduplica contra el `semantic_hash` interno | `SUPUESTO` — son dos conteos distintos |
| El `gclid` se guarda en algún campo del lead | `NO IMPLEMENTADO`: hoy no se persiste |

Sin API de Ads no hay carga de conversiones offline ni lectura de coste por
campaña. Si más adelante se quiere atribución por clic (coste por lead real),
hace falta: guardar `gclid` al entrar, subir la conversión por la API de Ads y
comparar contra `marketing_lead_events`. Eso **no** está en este cambio.

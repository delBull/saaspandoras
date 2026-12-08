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

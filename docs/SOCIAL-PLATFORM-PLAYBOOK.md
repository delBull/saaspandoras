# Playbook por plataforma — S'Narai (y cualquier tenant)

Cómo se publica la misma pieza en cada canal, qué se puede automatizar y qué
exige una persona. Se guarda por pieza en `content_calendar_items.publish_config`
y se ve en `/portal/<org>/calendar`.

---

## 1. Regla de audio (vale para todas)

| Pieza | Audio | Por qué |
|---|---|---|
| Reel o historia **con voz** | **bed propio** + acentos (ya renderizado) | la voz manda; el bed da cuerpo sin competir |
| Carrusel o foto | **audio de Instagram** | sin voz, la música es lo único que retiene |
| Reel **sin voz** (visual) | audio de IG, opcional | sólo si la pieza no depende de narración |

Nunca las dos camas a la vez. El audio de IG no viaja con el MP4: se elige en la
app al publicar, y sólo aplica a Instagram.

## 2. Instagram

| Qué | Cómo | Humano |
|---|---|---|
| Reel | MP4 1080×1920, cover numerado, copy con `SNARAI` | elegir portada, publicar en horario, responder comentarios |
| Historia | MP4 12–15 s, texto grande, sin CTA hablado | sticker de enlace si aplica, responder DMs |
| Carrusel | slides 4:5 + audio de IG | elegir audio, ordenar, publicar |
| Foto | 4:5 + audio de IG | elegir audio, publicar |

Medición: comentarios con la palabra → `social_dm_log` → clics del enlace →
`marketing_leads`. La atribución web va por `utm_source=instagram`.

## 3. WhatsApp

| Qué | Cómo | Humano |
|---|---|---|
| Estado | clip vertical de 15 s, sin voz o con voz corta | subirlo a mano |
| Chat | palabra clave `SNARAI` → respuesta con enlace | responder y calificar |
| Difusión | sólo a contactos con consentimiento | aprobar lista |

Regla: el estado no lleva enlace; el chat sí. Nada de listas compradas.

## 4. X (Twitter)

| Qué | Cómo | Humano |
|---|---|---|
| Clip | 15 s, recorte del reel, sin depender del audio | recortar y publicar |
| Hilo | 3–5 posts con la tesis | redactar y publicar |
| Enlace | `?utm_source=x&utm_campaign=<pieza>` | pegar |

X no premia el video largo: el clip es un anzuelo, el hilo es la sustancia.

## 5. Discord

| Qué | Cómo | Humano |
|---|---|---|
| Clip | el mismo de 15 s | publicar en `#s-narai-avance` |
| Contexto | 2 líneas + enlace al data room (si hay NDA) | redactar |

Discord es comunidad, no escaparate: se publica avance real, no promesa.

## 6. Qué se automatiza y qué no

| Se automatiza | Requiere persona |
|---|---|
| render, voz, sound design, covers | elegir audio de IG |
| copy y guion | aprobar antes de publicar |
| atribución y enlaces | publicar (hoy) |
| calendario y estados | responder comentarios y DMs |

La publicación por API de Instagram existe, pero exige app aprobada y cuenta
business; se activa cuando el flujo humano esté probado.

## 7. Herencia a tenants

El `publish_config` es genérico: mismas llaves (`instagram`, `whatsapp`, `x`,
`discord`) y mismos campos (`audio`, `mode`, `human_steps`). Un tenant cambia el
contenido y sus cuentas, no la estructura. Si un tenant no tiene X, se omite la
llave y el portal no la muestra.

## 8. Pendientes

1. Marcar en el calendario qué reels llevarán audio de IG (campo ya existe).
2. Definir horarios por plataforma y zona horaria.
3. Aprobación humana explícita por pieza antes de publicar (hoy es manual).
4. Medición por plataforma en el reporte semanal.

# Estrategia de contenido: el problema primero

Preparado el 8 dic 2026. **Una pieza de ejemplo; las tandas esperan tu autorización.**

---

## 1. El cambio de ángulo

Hasta hoy el contenido explica qué es un Título. Eso responde a "¿qué vendes?".
La gente no busca eso: busca **dónde poner su dinero cuando comprar una propiedad
completa ya no cierra**.

```text
antes   qué es · cómo se lee · cuántos niveles
ahora   por qué la compra completa dejó de cerrar · qué alternativas existen ·
        cómo se compara · qué se puede y qué no se puede esperar
```

El producto aparece como **consecuencia del problema**, no como protagonista.

## 2. Los seis pilares

| # | Pilar | La pregunta que responde | Ejemplo de tesis |
|---|---|---|---|
| 1 | **El muro** | ¿por qué ya no alcanza para una propiedad completa? | enganche, mantenimiento y tiempo rompen el plan |
| 2 | **El costo de no decidir** | ¿qué pasa si dejo el dinero quieto? | el dinero parado también es una decisión |
| 3 | **La pregunta correcta** | ¿qué debería preguntarme antes de comprar? | qué parte, con qué reglas, con qué salida |
| 4 | **Cómo se compara** | ¿cómo se mide una opción contra otra? | sin calendario no hay comparación |
| 5 | **Los límites** | ¿qué NO resuelve esto? | no es liquidez diaria ni ingreso garantizado |
| 6 | **El lugar** | ¿por qué aquí y no en otro lado? | Bucerías por ubicación y ritmo, no por proyección |

El pilar 5 es el que da credibilidad: decir qué no es vende más que prometer.

## 3. Formatos y mecánica

| Formato | Para qué | Cadencia |
|---|---|---|
| Reel 30–45 s | el pilar 1 y 3; alto alcance | 3 por semana |
| Carrusel 6–8 placas | pilares 2, 4 y 5; guardados | 2 por semana |
| Historia | encuesta, pregunta, detrás del documento | diaria |
| Post de X (ficha/cita) | pilares 1–6 en una idea | 1 por día |
| Hilo de X | un pilar completo | 1 por semana |

**CTA único: comenta `SNARAI`.** Nunca "link en bio" ni "escríbenos por
WhatsApp" en el video.

Mecánica completa:

```text
comenta SNARAI
  → acuse público automático bajo el comentario ("te mandé DM")
  → DM con el enlace
  → WhatsApp o /c/<tenant> (correo)
```

El acuse público ya está implementado en el webhook.

## 4. Plataformas educativas: decisión del 8 dic

| Plataforma | Veredicto |
|---|---|
| **Instagram** | **primario**, ahora |
| **X** | **secundario**, ahora |
| **Telegram** | **sí, pero primero el diseño** (ver §4.1) |
| YouTube Shorts | **no todavía**; se retoma cuando haya volumen |
| Pinterest · Facebook | **no** por ahora |
| TikTok · LinkedIn | **fuera** por decisión previa |

### 4.1 Telegram: cómo sería (diseño, no construido)

No es un canal de difusión: es la puerta del documento y de la carta mensual.

```text
bot            t.me/snaraiassit_bot
entrada        enlace profundo con atribución: /start reel01 | /start bio | /start x
conversación   1) saluda y pide correo  2) registra consentimiento
               3) entrega el documento  4) queda disponible para preguntas
captura        POST /api/v1/public/email-consent con source = "telegram:<origen>"
envío masivo   NO. Sólo 1:1 y, si acaso, la carta del mes al que pidió recibirla.
```

Piezas que faltan para construirlo:

| Pieza | Estado |
|---|---|
| Bot creado | **existe** (`t.me/snaraiassit_bot`) |
| Manejo de `/start` con parámetro de origen | falta |
| Captura de correo desde el bot | falta (el endpoint ya existe) |
| Entrega del documento | falta (enlace firmado o público) |
| Atribución a `marketing_leads` | falta |
| Regla anti-broadcast | política, se documenta al construirlo |

Con esto Telegram comparte el mismo embudo que IG: correo consentido → secuencia
→ cierre humano. No se construye hasta que el correo esté corriendo.

## 5. Semana tipo

```text
lun  reel pilar 1        · X ficha
mar  carrusel pilar 4    · X cita
mié  reel pilar 3        · X dato
jue  historia + encuesta · X ficha
vie  reel pilar 5        · X hilo
sáb  carrusel pilar 2    · X cita
dom  descanso            · X ficha
```

### 5.1 Fin de semana

El fin de semana no es «menos contenido»: es **otro lector**. Entre semana el
lector está en la oficina; el sábado por la noche está revisando el año. Y un
correo institucional en domingo delata automatización, así que ese día no se
escribe a nadie.

**Qué sale**

| Día | Franja | Pieza | Por qué |
|---|---|---|---|
| Sábado | 09:00 | Carrusel 6 placas (pilar 2, «el costo de no decidir») | se guarda y se relee; el sábado hay tiempo de leer seis placas |
| Sábado | 09:00 | Post de X · banco «emprendedor» (6 tesis) | el ángulo es el dueño de negocio con capital concentrado, no el comprador de segunda casa |
| Sábado | **21:00** | **Pregunta abierta** (`open_question`) | una sola pregunta, sin CTA: se contesta en la cabeza, no en el comentario |
| Domingo | 10:00 | Post de X · banco «emprendedor» | cierre del ciclo sin pedir nada; domingo no se manda correo |
| Domingo | — | Sin historias de venta, sin correo, sin propuestas | el domingo es del lector, no del embudo |

**Qué se implementa (y qué no)**

| Regla | Dónde vive | Estado |
|---|---|---|
| Temas «emprendedor» sólo sábado/domingo | `SNARAI_WEEKEND_TOPICS` en `lib/content/topic-bank.ts` + `selectTopicsForRun` | implementado |
| Pregunta abierta semanal, 6 variantes rotativas, sin CTA | `SNARAI_OPEN_QUESTION` + `lib/content/open-question.ts` | implementado |
| Franja del sábado 21:00 (zona de negocio) | `nextWeekdayAt(…, 6, 21, 0)` en `lib/time/business-week.ts` | implementado |
| Sin propuestas de contacto en sábado/domingo | candado en `/api/cron/outreach-proposals` | implementado |
| Sin envío institucional en sábado/domingo | `409 WEEKEND_HOLD` en `/api/v1/admin/outreach/[id]` | implementado |

**Los seis temas del dueño de negocio.** El excedente parado · el dinero que no
trabaja · local comercial vs. derecho · el negocio como activo concentrado · la
decisión que se posterga cada año · no es lo mismo caja que patrimonio. Cada uno
carga su `evidence`: una pieza de X ya existente o un documento del repo. No hay
cifras nuevas; los números usables (52 semanas, 4 niveles, 6 puntos) ya están en
el calendario del titular y en el Deal Room.

**La pregunta abierta.** Va al final del sábado porque es la única pieza del
sistema que **no pide nada**: no pide comentario, no manda a un enlace, no
vende. Se rota del banco (nunca la escribe el modelo, que añadiría un CTA sin
querer) y cambia cada semana ISO. Si una variante llegara a pedir algo, el
generador la rechaza antes de encolarla.

**El candado del correo.** Aprobar una propuesta institucional un sábado no
envía: el endpoint responde `409 WEEKEND_HOLD` («se enviará el lunes») y la
propuesta sigue en `draft`, sin perder nada. El cron de propuestas responde
`{ ok: true, skipped: 'WEEKEND' }` y no escribe una sola fila. Se abre por
tenant en `tenantRuntimeConfig.outreach.allowWeekend` (default `false`: no
configurar nunca autoriza escribir a una institución en domingo).

## 6. PIEZA DE EJEMPLO (para tu revisión)

### 6.1 Reel · "La propiedad completa ya no cierra" · 42 s

| Tiempo | Imagen | Texto en pantalla | Voz |
|---|---|---|---|
| 0–3 s | plano de una calle de Bucerías, cámara lenta | **La propiedad completa ya no cierra** | — |
| 3–11 s | tres tarjetas aparecen una a una | **Enganche · Mantenimiento · Tiempo** | "No es falta de ganas. Son tres números que se rompen al mismo tiempo." |
| 11–20 s | alguien revisando una hoja de cálculo | **El dinero quieto también decide** | "Y dejarlo en el banco no es neutral: también es una decisión, y suele ser la más cara." |
| 20–31 s | plano del inmueble, sin gente | **¿Qué parte? ¿con qué reglas? ¿con qué salida?** | "La pregunta ya no es comprar o no comprar. Es qué parte, con qué reglas y con qué salida." |
| 31–40 s | documento sobre mesa, manos hojeando | **Un derecho con calendario** | "Eso se responde con un documento, no con una corazonada." |
| 40–42 s | logo y texto | **Comenta SNARAI** | "Comenta SNARAI y te lo mando." |

Reglas aplicadas: sin precio, sin rendimiento, sin "fraccionada", sin noches; el
cierre no vende, entrega.

### 6.2 Carrusel · 6 placas

1. **La propiedad completa ya no cierra.** No por falta de ganas: por aritmética.
2. **Tres números.** Enganche, mantenimiento y tiempo. Si uno falla, el plan entero falla.
3. **El dinero quieto.** No hacer nada también es una decisión, y tiene costo.
4. **La pregunta correcta.** No "¿compro o no?", sino "¿qué parte, con qué reglas y con qué salida?".
5. **Un derecho con calendario.** Lo que se puede usar, revisar y transmitir, con fechas.
6. **Comenta SNARAI** y te mando el documento. Sin prisa.

### 6.3 Hilo de X · 3 posts

```text
1/ Comprar una propiedad completa ya no cierra para mucha gente.
   No por falta de ganas: por enganche, mantenimiento y tiempo.

2/ La alternativa no es «no hacer nada». El dinero quieto también es una
   decisión, y suele ser la más cara de todas.

3/ La pregunta útil no es si comprar, sino qué parte, con qué reglas y con
   qué salida. Eso se responde con un documento, no con una corazonada.
```

## 7. Lo que esta estrategia no hace

- No promete rendimiento, plusvalía ni ingreso.
- No habla de noches ni de renta.
- No usa la escasez falsa ("últimos lugares").
- No vende en el video: entrega un documento o abre una conversación.

## 8. Cuando autorices, las tandas

```text
Tanda A  4 reels (pilares 1, 3, 5, 6) + guion y supers
Tanda B  4 carruseles (pilares 2, 4, 5, 1) + copy por placa
Tanda C  7 hilos de X + 21 fichas
Tanda D  12 historias (encuestas y preguntas)
```

Cada tanda va con fecha, formato y caption listos para cargar a
`content_publications`; la aprobación sigue siendo el lote de `/admin/content`.

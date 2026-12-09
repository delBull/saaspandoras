# Tanda D · 12 historias de Instagram · S'Narai (Títulos de Propiedad, Bucerías)

Tanda D del plan de `docs/ESTRATEGIA-CONTENIDO-PROBLEMA.md` §8.
Historias de un solo mensaje, texto en pantalla corto y una acción por pieza.
La aprobación sigue siendo el lote de `/admin/content`.

---

## 1. Reglas de la tanda

```text
plataforma   Instagram (primario)
cadencia     una por día; las cuatro con CTA caen en jueves y domingo
texto        máximo 12 palabras en pantalla
voz          sobria, español de México, sin emojis, sin signos de exclamación
CTA          sólo 4 piezas: "responde SNARAI" o "comenta SNARAI"
sticker      uno por historia; nunca dos apilados
```

El texto en pantalla va en el tercio superior. La zona inferior queda libre para
los controles de Instagram y para el sticker.

---

## 2. Las 12 historias

| # | Tipo | Texto exacto en pantalla | Sticker sugerido | CTA | Pilar |
|---|---|---|---|---|---|
| 1 | texto | El enganche no es el único número | encuesta: «Sí» / «No lo había pensado» | no | 1 · El muro |
| 2 | encuesta | ¿Qué te detiene: el enganche, el mantenimiento o la duda? | encuesta de tres opciones, con esas tres respuestas | no | 1 · El muro |
| 3 | pregunta | ¿Qué pregunta te haces antes de comprar? | caja de preguntas | no | 3 · La pregunta correcta |
| 4 | texto | El dinero quieto también decide | control deslizante: «nada» a «mucho» | no | 2 · El costo de no decidir |
| 5 | detrás del documento | Así se ve el calendario del titular | ninguna; el calendario ocupa el cuadro | sí — comenta SNARAI | 1 · El muro (calendario) |
| 6 | texto | No es liquidez diaria. No es ingreso asegurado. | control deslizante: «claro» a «no sabía» | no | 5 · Los límites |
| 7 | encuesta | Dos opciones, las mismas columnas | encuesta: «A» / «B» | no | 4 · Cómo se compara |
| 8 | detrás del documento | El expediente llega completo, no por partes | ninguna; plano cenital del expediente abierto | sí — responde SNARAI | 5 · Los límites |
| 9 | texto | Bucerías se explica por su ritmo | ubicación: Bucerías, Nayarit | no | 6 · El lugar |
| 10 | pregunta | ¿Qué parte, con qué reglas, con qué salida? | caja de preguntas | no | 3 · La pregunta correcta |
| 11 | detrás del documento | Quién firma aparece en el expediente | mención a la cuenta del proyecto | sí — comenta SNARAI | 3 · La pregunta correcta |
| 12 | texto | Dos de 52 semanas se ocupan en decidir | cuenta regresiva de 24 h, sin cifras de disponibilidad | sí — responde SNARAI | 1 · El muro |

Reparto: 5 texto · 2 encuesta · 2 pregunta · 3 detrás del documento = 12. Cuatro
piezas con CTA (5, 8, 11, 12), ninguna con enlace.

---

## 3. Cómo se cierra cada pieza con CTA

```text
historia 5   comenta SNARAI → acuse público → DM con el enlace del tenant
historia 8   responde SNARAI → respuesta automática con el expediente
historia 11  comenta SNARAI → acuse público → DM
historia 12  responde SNARAI → respuesta automática → conversación
```

El acuse público y el DM ya están implementados en el webhook. Las historias 5,
8 y 11 muestran el documento real: si el expediente no está listo para
publicarse, la pieza no sale. No se sustituye con una imagen de banco.

## 4. Reglas de producción

- Una sola idea por historia; si necesita dos líneas de texto, se parte en dos.
- Nada de capturas de conversaciones privadas ni nombres de titulares.
- El documento se fotografía sobre madera o papel, sin manos que firmen.
- Si una historia no tiene documento que mostrar, se elige texto o pregunta.
- La cuenta regresiva no se usa para anunciar escasez.

## 5. Qué NO dice esta tanda

- Ninguna cifra de dinero ni de variación de valor.
- Nada sobre estancias por día ni sobre operación de hospedaje.
- No se habla de la estructura legal del vehículo en pantalla.
- No se afirma que algo esté asegurado o libre de riesgo.
- No se manda a un enlace ni se promete respuesta inmediata.

## 6. Validación de la tanda

Verificado sobre este archivo:

```text
command   node -e "..." (conteo de palabras por texto en pantalla)
scope     docs/content/TANDA-D-HISTORIAS.md
result    12 historias · mínimo 5 palabras · máximo 10 palabras · 0 fuera de rango
```

```text
command   grep de los términos de FORBIDDEN_TERMS sobre este archivo
scope     docs/content/TANDA-D-HISTORIAS.md
result    0 coincidencias
```

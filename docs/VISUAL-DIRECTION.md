# Dirección visual: por qué falló la tanda macro y qué sí funciona

Diagnóstico honesto de las piezas macro y de la tanda B, y el sistema que
necesitamos para acercarnos a las referencias.

---

## 1. Qué pasó

Las piezas macro salieron como **tarjetas con texto**: número, titular y tres
chips. La referencia (IMG_0535, IMG_0534, IMG_0528) tiene otra cosa:

| Referencia | Qué la hace fuerte |
|---|---|
| IMG_0535 | un **objeto 3D** (galaxia de partículas), profundidad, la cifra integrada a la escena |
| IMG_0534 | **planos cinemáticos** con luces, retícula, cámara que viaja |
| IMG_0528 | **material real**: persona hablando + captura de pantalla |

Nuestras piezas no tienen objeto, ni profundidad, ni material real. Por eso se
sienten planas aunque el texto esté bien.

## 2. ¿Hace falta cambiar de modelo de IA?

**No.** Un modelo de lenguaje (Gemma, Llama, el que sea) no dibuja escenas 3D ni
genera footage. Lo que produce ese lenguaje visual es otra cosa:

| Pieza | Herramienta | Cuándo |
|---|---|---|
| Partículas, retículas, profundidad, capas | **Remotion + three.js / WebGL** | siempre (código, reproducible) |
| Material real (renders, planos, obra) | **footage con parallax y máscaras** | cuando hay material |
| Captura de producto | **screen recording** del portal | demos |
| Planos cinemáticos 3D | **Blender** (loop pre-renderizado) o **video generativo** (Runway, Veo, Kling) | hitos, no semanal |
| Persona hablando | cámara real con consentimiento | confianza |

Cambiar de modelo de lenguaje no mueve nada; cambiar de **sistema visual**, sí.

## 3. Prueba de que se puede (hecha hoy)

`out/PROTO-Galaxia.mp4` — 6.6 s, sin voz, sin modelos nuevos:

- 900 partículas en tres brazos espirales;
- rotación y proyección con perspectiva (los puntos cambian tamaño y opacidad
  según profundidad);
- halo central y cámara que se acerca;
- cifra y línea encima, legibles.

Es el mismo lenguaje de IMG_0535, hecho en código. **No requiere ninguna IA
generativa**: requiere construirlo bien.

## 4. El kit visual que falta

1. **Partículas y campos** (galaxia, lluvia, ondas) — base de las cifras.
2. **Retícula y planos** en perspectiva — para el edificio y el año.
3. **Capas con profundidad** (2.5D): fotos del proyecto separadas en planos con
   parallax; mucho más vivo que un push-in plano.
4. **Tipografía en el espacio**: el número como objeto, no como texto grande.
5. **Transiciones por materia** (luz, polvo, profundidad), no por barrido.
6. **Footage real** intercalado: obra, planos, dron.

## 5. Regla de oro por pieza

> **Un objeto en movimiento por escena.** Si un beat sólo tiene texto sobre
> fondo, no está terminado.

Y una segunda: el texto vive en el subtítulo; el objeto cuenta la historia.

## 6. Qué hacer con lo ya producido

- Las 7 piezas de `out/tanda-b/` y las macro se descartan como piezas finales;
  quedan como **referencia de copy** (los textos sí sirven).
- Los reels 01–06 conservan su valor: tienen bloques reales (rejilla, documento,
  torre, pin, tabla). Ahí sí hay objetos.
- El prototipo de galaxia se convierte en la primera pieza del kit.

## 7. Costo de cada camino

| Camino | Costo | Tiempo |
|---|---|---|
| Kit propio en Remotion (partículas, 2.5D, retículas) | horas de código, cero licencias | 2–3 días |
| Blender (loops 3D) | aprender + render | semanas |
| Video generativo (Runway/Veo) | USD por clip, no determinista | por pieza |
| Persona real | rodaje + consentimiento | por campaña |

Recomendación: **kit propio primero** (es lo que ya empezamos), video generativo
sólo para el plano héroe de un lanzamiento.

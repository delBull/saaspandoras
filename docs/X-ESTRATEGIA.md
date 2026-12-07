# Estrategia de X: formato, calendario y extracción

Preparado el 6 dic 2026. Cuenta: **@pandorasfinance** (una sola, para todos los tenants).

---

## 1. La diferencia con Instagram (y por qué no se copia el reel)

En IG la pieza **es** el video. En X el texto es lo que se lee y lo que se
comparte; el video es el adjunto. Copiar el reel tal cual en X rinde poco: pesa,
no se ve en el timeline y no se cita.

| | Instagram | X |
|---|---|---|
| Unidad | reel de 30–60 s | post de 2–4 líneas o hilo de 4–6 |
| Gancho | primeros 3 s de video | primera línea, sin rodeos |
| Vida útil | 24 h de historia + alcance del feed | días, si alguien lo cita |
| CTA | «Comenta SNARAI» | enlace al portal o al DM |
| Visual | video vertical | tarjeta 16:9 con una idea |
| Frecuencia | 3 reels/semana | 1 post/día + 1 hilo/semana |

## 2. Tres formatos, uno por día

| Formato | Qué es | Ejemplo |
|---|---|---|
| **Ficha** | una idea + una tarjeta visual 16:9 | «52 semanas, un derecho.» |
| **Hilo** | 4–6 posts que desarrollan una tesis | «Cómo se lee un Título, en 6 pasos» |
| **Cita** | una frase del contrato o del plano | «No es una promesa: es una cláusula.» |

Regla: **dos posts seguidos no comparten formato**, igual que en IG.

## 3. Calendario base (4 semanas, se repite con contenido nuevo)

| Día | Formato | Origen | Serie |
|---|---|---|---|
| Lun | Ficha | carrusel C2 | `X-DOC` |
| Mar | Cita | pieza 08 | `X-OPS` |
| Mié | Ficha | carrusel C3 | `X-YEAR` |
| Jue | Hilo | reel 12 (contrato) | `X-CONTRACT` |
| Vie | Ficha | pieza 09 (lugar) | `X-PLACE` |
| Sáb | Ficha | carrusel C4 (niveles) | `X-LEVELS` |
| Dom | — | descanso | — |

Un hilo por semana, siempre el jueves. Nada se publica dos veces el mismo día.

## 4. Extracción desde lo que ya existe

No se escribe de cero: cada pieza de IG ya tiene tesis y beats.

```text
reel (10 beats)     → hilo de 5 tuits (gancho + 3 beats + cierre)
carrusel (8 slides) → 2 fichas + 2 tarjetas visuales
historia (1 slide)  → 1 cita
```

Reglas de extracción:

1. El primer tuit **no** repite el título del reel: lo traduce a pregunta o dato.
2. Cada tuit se sostiene solo; si necesita el anterior para entenderse, no va.
3. Sin enlaces en el primer tuit (X penaliza); el enlace va en el último.
4. Sin hashtags decorativos: dos como máximo, y sólo si son de lugar.
5. Sin precio, sin rendimiento, sin promesa — igual que en IG.

## 5. Piezas visuales para X

Tarjetas 16:9 (1600×900) con el kit de S'Narai, no capturas de IG:

| Tarjeta | Contenido | Reusa |
|---|---|---|
| `X-Ficha` | kicker + frase + filete dorado | tipografía del carrusel |
| `X-Cita` | frase sola sobre papel crema | slide de cierre |
| `X-Dato` | número grande + contexto | columnas del año |
| `X-Plano` | el corte del edificio | ficha técnica |

Se renderizan con Remotion desde el mismo contenido (`src/x/`), igual que los
carruseles: un JSON por pieza, dos formatos (16:9 para X, 4:5 por si se reusa).

## 6. Publicación

- Una cola (`x_posts`): id, serie, formato, texto, hilo, imagen, fecha, estado.
- Publicador idempotente por `(serie)`; respeta el límite de X (una pieza cada
  2 h como mínimo).
- Hilos: se publican como respuesta encadenada; si falla un tuit intermedio, el
  hilo queda marcado `incomplete` y se avisa.
- El token se refresca solo (`getValidAccessToken`).

## 7. Medición

Lo mismo que IG pero con lo que X da: impresiones, clics en enlace, respuestas,
reposts, seguidores nuevos, y **visitas al perfil**. Umbrales contra la mediana
de las últimas 10 piezas.

## 8. Lo que falta construir

| Pieza | Estado |
|---|---|
| Cuenta conectada | **hecho** (@pandorasfinance) |
| Tarjetas visuales 16:9 | por hacer |
| Tabla `x_posts` + publicador | por hacer |
| 20 piezas de contenido | por hacer (salen de IG) |
| Medición | igual que IG, sin empezar |

## 9. Orden

1. Tarjetas visuales (una plantilla, 4 variantes).
2. `x_posts` + publicador, probado con **una** pieza aprobada.
3. Las primeras 20 piezas, extraídas de lo que ya existe.
4. Calendario en el portal, igual que IG.

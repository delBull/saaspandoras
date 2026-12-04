# Librerías de animación evaluadas para el estudio vertical

Fecha: 4 dic 2026 · Fuentes: exodeui.com (6 librerías para Next.js) y
dev.to/themeselection (11 librerías de componentes animados).

## La condición que decide todo

Las piezas se renderizan con **Remotion**: React dentro de Chrome headless,
capturando fotograma a fotograma. Eso exige que toda animación sea **función
pura del frame**:

```text
frame → estado visual
```

Queda fuera, sin excepción:

- `requestAnimationFrame` y cualquier reloj propio de la librería;
- animaciones disparadas por scroll, hover o drag (no existen en un render);
- `@keyframes` de CSS, que avanzan con el reloj del navegador;
- transiciones de layout que dependen de un cambio de estado real.

Por eso la lista se parte en dos: lo que puede producir un frame y lo que
produce una interfaz.

## Veredicto

| Librería | Qué es | ¿Sirve al video? | Veredicto |
|---|---|---|---|
| **GSAP** | Timelines imperativas; se avanza con `timeline.seek(t)` | Sí, es determinista si se controla el ticker | 🟡 opcional, sólo para coreografías largas |
| **Motion** (ex Framer Motion) | Animación declarativa con reloj propio | Habría que neutralizar su reloj y reescribir por frame | ❌ no aporta sobre el kit actual |
| **React Spring** | Física de resortes con reloj propio | Mismo problema; nuestro `pop()`/`eased()` ya son frame-based | ❌ |
| **AutoAnimate** | Transiciones de listas del DOM | No hay DOM interactivo en un render | ❌ |
| **CSS / Tailwind** | Keyframes del navegador | No determinista en Remotion | ❌ |
| **ExodeUI** | Herramienta de diseño con runtime React | Diseño, no render; no exporta frames | ❌ |
| **MagicUI · Aceternity · UI Layout · Cult UI · Eldora · Syntax UI · Hover.dev · LunarUI · Animata · InspiraUI** | Componentes de interfaz (hover, scroll, marquee, fondos, tabs) | Son pantalla, no video | ❌ para reel · 🔵 para el portal |
| **Lottie / dotLottie** (`@remotion/lottie`) | Animación vectorial con `goToAndStop(frame)` | Sí, determinista por diseño | 🟡 la única adición que consideraría |
| **three.js** (`@remotion/three`) | 3D real con cámara y paralaje | Sí, con `frameloop` bajo demanda | 🟡 sólo para piezas de lugar |

Ninguna de las 17 librerías de los dos artículos produce una mejora que no
tengamos ya. El techo de calidad actual no está en la librería: está en la
**puesta en escena**.

## Las mejoras que sí suben la calidad (sin dependencias nuevas)

Se implementan en `src/components/reel-kit.tsx` y `src/motion.ts`, no en cada
pieza. Coste: un archivo y un re-render.

1. **Cámara por escena.** Todo plano entra con un empuje lento (1.00 → 1.06)
   mientras el fondo se desplaza en sentido contrario. Da profundidad sin 3D.
   Hoy está a medias: en las piezas 03 y 05 el zoom se calculó con la duración
   de la composición en vez de la de la escena, así que el movimiento es casi
   imperceptible.
2. **Asentamiento secundario.** El objeto no llega y se detiene: sobrepasa un
   4 %, vuelve y deriva 2–3 px durante el resto de la escena. Es lo que separa
   un objeto pegado de un objeto filmado.
3. **Corte con solape.** Cambio de tema con 6 frames de cruce y un `push` de
   12 px, en lugar de fundido a negro. El fundido mata el ritmo.
4. **Menos texto por escena.** Kicker corto arriba, frase a la banda del
   subtítulo. Una idea por plano; hoy hay frases de 12 palabras.

## Si más adelante hace falta

- **Lottie** vale la pena para objetos orgánicos dibujados a mano (sello, papel
  doblándose, ola). Requiere un archivo `.json` con licencia clara; sin asset
  propio no se usa.
- **three.js** sólo para "Coast & pin" y "Tower depth", donde la cámara en 3D
  justifica el coste. Es la opción más cara en tiempo de producción.

Ambas quedan como **DEPENDENT** hasta que exista el asset o la pieza lo pida.

## Para el portal (no para el video)

Las librerías de componentes sí son útiles en el dashboard: MagicUI y
Aceternity resuelven marquee, fondos y dialog con poco código. Eso es una
decisión de UI del portal, separada de este documento y sujeta a su propio
impacto.

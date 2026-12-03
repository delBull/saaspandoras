# S'Narai — cierre de tanda y siguientes frentes

Documento de trabajo. **No ejecuta nada**: ordena lo que falta y cómo se hereda.

---

## 1. El template, listo para reutilizar (nosotros y tenants)

Lo que ya es parametrizable:

| Pieza | Dónde se cambia |
|---|---|
| Voz | `voice.config.json` (proveedor, voiceId, modelo) |
| Guion | `scripts/voice_postNN.py` + `src/audio-timings-*.json` |
| Escenas | `src/scenes/ig-post-*.tsx` (componentes de `reel-kit`) |
| Covers | `IGCover` con variante + número de serie |
| Sonido | `scripts/sound_design.py` (cues por escena) |
| Publicación | `content_calendar_items.publish_config` |
| Calendario | `src/lib/content/<tenant>-calendar.ts` + seed |

Lo que **no** es parametrizable todavía: el copy y las escenas se escriben a
mano. Siguiente paso para escalar: un `scene spec` en JSON (tipo, textos,
timings) y un renderer que lo consuma. Así un tenant produce sin tocar código.

## 2. Otros templates que faltan

1. **Carrusel** (4–6 slides): componente `CarouselSlide`, export a PNG por slide.
2. **Foto/estático**: `IGCover` ya sirve; falta variante con frase y sin número.
3. **Historia con sticker**: hoy la historia es video; falta la versión con
   enlace/encuesta para publicar a mano.
4. **Clip 15 s para X/Discord**: recorte automático del reel (ffmpeg) con
   subtítulo centrado.

## 3. Cerrar los 30 días de S'Narai

Estado: 43 piezas en base; 9 producidas (6 posts + 5 historias, con 02 y 03
reclasificadas). Falta producir el resto por tandas semanales.

Orden propuesto:

- **Tanda A (esta)**: posts 03, 04, 05, 06 + historias 01–05. ✅
- **Tanda B**: historias 06–12 + carrusel 07.
- **Tanda C**: posts 08, 10, 11 + historias 13–19.
- **Tanda D**: carrusel 12, post 13 + historias 20–30.

Cada tanda se aprueba antes de gastar voz. El calendario ya tiene fechas,
formato, mecánica y configuración de publicación.

## 4. Otras estrategias de marketing (pendientes)

| Frente | Qué falta | Requiere |
|---|---|---|
| **Scraping** | definir fuentes (portales inmobiliarios, competencia en Bucerías) y qué se mide | decisión legal + proveedor |
| **X** | cuenta activa, 3 hilos/semana, clips de 15 s | cuenta y voz editorial |
| **Discord** | llenar `#s-narai-*` con avance real, AMA quincenal, moderación | calendario de comunidad |
| **Web3** | Farcaster/Lens, prueba on-chain del título, wallet gating | contratos y cuenta |
| **WhatsApp** | estados diarios, keyword `SNARAI`, calificación de leads | operador humano |
| **Email** | secuencia post-NDA y recordatorios | dominio verificado |

## 5. PODs y otros pendientes

- Estrategia de Deal Pods: quién entra, qué documento firma, qué se comparte
  antes y después del NDA. Hoy `PDR-SNARAI` está vacío (0 documentos).
- Poblar la sala con el memo, planos y estructura antes de invitar.
- Definir el rol del pod frente al pitch público: el pod negocia, el pitch
  presenta.

## 6. Regla de oro para las siguientes tandas

Plan completo aprobado → producción por pieza → validación → publicación.
Nunca 30 piezas de golpe: el costo de voz y el riesgo de repetir un error se
multiplican.

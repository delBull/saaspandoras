# Reels Pandora's — revisión de presets, renders y locuciones (21 dic 2026)

**Revisión:** presets JSON, renders `out/pandoras/*.mp4`, `PandoraBlueprintCards.tsx` y transcripción literal de las 24 locuciones en `public/audio/pandoras/*.mp3` (Gemini 3.5 Flash Lite; sólo lectura).

## Resultado

- **Presets (24):** sin cifras, `$`, `%`, `ROI`, `CPL`, “Notarizado”, IPFS, hashes `Qm…`, “Fase Fundadora”, `24/7`, odómetros `100%` ni CTA `Comenta`. `bun run check` pasó sin errores.
- **Ajuste visual Blueprint:** `BlueprintFractureCard` con nodos de 116 px y fuente 14 px para etiquetas >6 caracteres; correcto.
- **Locuciones (24):** **todas siguen desactualizadas**. Todas dicen “Comenta la palabra `<SISTEMA|FILTRO|GROWTH|RWA>`…” y varias conservan claims prohibidos que ya se quitaron del visual.
- **Consecuencia:** los 4 reels R01–R04 quedaron **pausados** en `content_publications` con `approved=false` y `error=AUDIO_STALE` hasta regenerar audio y re-renderizar. No se publicará ninguno con el audio actual.

## Problemas por locución

| Audio | Texto hablado problemático (extracto) |
|---|---|
| `pandoras-voice.mp3` | “tus activos reales se notarizan con respaldo criptográfico”; “Growth te da trazabilidad total”; “Comenta la palabra sistema y te enviamos el acceso” |
| `pandoras-filter.mp3` | “te agenda únicamente a quien sí puede comprar”; “filtra capital en segundos”; CTA “Comenta la palabra filtro…” |
| `pandoras-growth.mp3` | “cierre real”; CTA “Comenta la palabra growth…” |
| `pandoras-rwa.mp3` | “hotel de millones de dólares”; “fracciones digitales trazables, respaldadas en IPFS y protegidas con firmas criptográficas”; “patrimonio programable”; “protocolos activos”; CTA “Comenta la palabra RWA…” |
| `m1-b-autoempleo.mp3` | “opera 24/7 sin improvisación humana”; CTA “Comenta la palabra sistema…” |
| `m1-c-caos.mp3` | CTA “Comenta la palabra sistema y ordena tu operación hoy” |
| `m1-d-arquitectura.mp3` | “notariza tus activos reales con respaldo criptográfico”; “Todo bajo tu control”; CTA “Comenta la palabra sistema…” |
| `m1-e-soberania.mp3` | “toma el control total”; CTA “Comenta la palabra sistema…” |
| `m1-f-fundadora.mp3` | “arquitectura verificada”; “fase fundadora”; CTA “Comenta la palabra sistema…” |
| `m2-b-chatbot.mp3` | CTA “Comenta la palabra filtro…” |
| `m2-c-contraste.mp3` | “100 mensajes contra 100 conversaciones”; “pasas 4 horas respondiendo curiosos”; CTA “Comenta la palabra filtro…” |
| `m2-d-mecanismo.mp3` | “verifica su perfil de inversión… todo en automático”; CTA “Comenta la palabra filtro…” |
| `m2-e-agenda.mp3` | “filtro soberano que trabaje 24/7”; CTA “Comenta la palabra filtro…” |
| `m2-f-fundadora.mp3` | “clientes verificados”; “fase fundadora”; CTA “Comenta la palabra filtro…” |
| `m3-a-ceguera.mp3` | “origen del lead y su cierre final”; CTA “Comenta la palabra growth…” |
| `m3-c-reportes.mp3` | “retorno real en tiempo real”; CTA “Comenta la palabra growth…” |
| `m3-d-mecanismo.mp3` | “audita el retorno de cada campaña en automático”; CTA “Comenta la palabra growth…” |
| `m3-e-soberania.mp3` | CTA “Comenta la palabra growth…” |
| `m3-f-fundadora.mp3` | “escala verificada”; “trazabilidad total”; “fase fundadora”; CTA “Comenta la palabra growth…” |
| `m4-a-escritura.mp3` | “activos digitales notarizados”; “pierdes liquidez y control”; CTA “Comenta la palabra RWA…” |
| `m4-b-mito.mp3` | “documentación legal en IPFS y firmas criptográficas de grado institucional”; “protocolos activos”; CTA “Comenta la palabra RWA…” |
| `m4-c-evolucion.mp3` | “cada fracción… notarizada, auditada y lista para gobernarse en tiempo real”; CTA “Comenta la palabra RWA…” |
| `m4-e-institucional.mp3` | “respaldo criptográfico, trazabilidad en IPFS y reglas públicas”; CTA “Comenta la palabra RWA…” |
| `m4-f-fundadora.mp3` | “Fase fundadora activa”; CTA “Comenta la palabra RWA…” |

## Qué falta para desbloquear los reels

1. Escribir la locución nueva alineada al visual actual (sin claims ni CTA “Comenta”; CTA de landing: “Solicita acceso…” / “Conoce…” / “Aplica a revisión…”).
2. Regenerar los 24 MP3 con `scripts/tts-gemini.ts`.
3. Re-renderizar los 24 MP4 y revisar frames.
4. Reemplazar los archivos en Blob para R01–R04, volver a aprobar en `content_publications` y recién entonces el cron los publica.

Las otras 20 variantes visuales están limpias, pero comparten el mismo problema de audio hasta regenerar.

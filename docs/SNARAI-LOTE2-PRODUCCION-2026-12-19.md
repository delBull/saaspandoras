# S'Narai — Producción lote 2 y camino paralelo dual (2026-12-19)

**Estado:** `IMPLEMENTED + WIRED` — producido, subido a Vercel Blob y encolado en `content_publications` / `x_posts`.
**Alcance:** F04, F05, FS01–FS04, FX01–FX03, FW01–FW02 (manual) y los 16 reels del camino paralelo (`PA01–PA08` verde/Marto + `PB01–PB08` azul/voz femenina).
**Fuente del copy:** `docs/SNARAI-ETAPA-FUNDADORA-CONTENIDO.md` §4–§6/§10 y `docs/SNARAI-PARALELO-DUAL-2027.md` §2–§3.
**Estudio:** `snarai-studio` (Remotion + ElevenLabs Marto + Kokoro local `sn_oficial` + diseño sonoro propio).
**Manifiesto con URLs:** `snarai-studio/out/MANIFEST-LOTE2.md`, `out/fundadora/.upload-manifest-2.json`, `out/paralelo/.upload-manifest.json`.

---

## 1. Camino paralelo dual

- **16 reels · 8 pares A/B · 24.0 s exactos cada uno · 1080×1920 · 30 fps.**
- **A · Verde/Marto:** plantilla verde noche, voz Marto (ElevenLabs), cierre `CommentField` con la keyword del par.
- **B · Azul/voz femenina:** plantilla azul noche de `alt-b` en modo corto 24 s (fondo + grano + una línea de oro), voz Gemini TTS `es-419-podcaster-2` (`gemini-3.8-flash-tts`). Re-voz aplicada el 2026-12-19: antes Kokoro `sn_oficial` (`ef_dora 0.85 + af_bella 0.15`, speed 0.94); los mp4/portadas vigentes y las URLs de este documento para `PB*` son los de Gemini (ver `docs/SNARAI-PARALELO-DUAL-2027.md` §7.5).
- **Mismo guion y misma duración** en A y B; sólo cambian plantilla/paleta/voz. Cover propio por pieza (still de la composición).
- **Voz local:** modelo Kokoro en `~/.cache/kokoro/kokoro-v1.0.onnx` (symlink en el estudio) y catálogo propio `voices-custom.bin` generado con `scripts/voices_blend.py`; entorno `.venv-kokoro` con Python 3.12.
- **Audio:** mezcla de voz + cama/cues/impacto con `scripts/mix_paralelo.py`; todas las piezas quedaron con media −24.2 a −25.4 dB y pico −2.3 a −5.7 dB.

| Par | Tema | A Verde/Marto | B Azul/femenina | Keyword |
|---|---|---|---|---|
| 1 | El punto de partida | 11 ene 11:00 | 13 ene 16:00 | `FUNDADOR` |
| 2 | Antes de la obra, esto ya existe | 18 ene 11:00 | 17 ene 16:00 | `EXPEDIENTE` |
| 3 | No es permanente | 25 ene 11:00 | 29 ene 16:00 | `FUNDADOR` |
| 4 | Qué se gana al entrar primero | 1 feb 11:00 | 4 feb 16:00 | `PARTIDA` |
| 5 | Qué sigue: Etapa Estratégica | 8 feb 16:00 | 11 feb 11:00 | `ETAPA` |
| 6 | Después: Etapa Pública | 16 feb 16:00 | 18 feb 11:00 | `ETAPA` |
| 7 | Cómo se lee un proyecto por etapas | 22 feb 16:00 | 25 feb 11:00 | `EXPEDIENTE` |
| 8 | Decidir con el expediente a la vista | 1 mar 16:00 | 4 mar 11:00 | `PARTIDA` |

Series en DB: `PA01`…`PA08`, `PB01`…`PB08`, `kind='reel'`, `approved=true`, `status='pending'`, `deliverable_code` D9 para `FUNDADOR`/`ETAPA`/`PARTIDA` y D2 para `EXPEDIENTE`. UTMs de la campaña `snarai-paralelo-2027` en el calendario fuente.

## 2. Fundadora restante

| Pieza | Tipo | Fecha CDMX | Evidencia | Estado |
|---|---|---|---|---|
| F04 · La etapa fundadora no es permanente | reel | 29 dic 11:00 | 22.2 s · 1080×1920 · media −24.4 dB / pico −2.9 dB · cover 1080×1350 | `content_publications` pending approved |
| F05 · Qué se gana en el punto de partida | carousel | 31 dic 16:00 | 5 PNG 1080×1350 | `content_publications` pending approved |
| FS01–FS04 | stories | 22, 23, 31 dic 12:00 y 1 ene 12:00 | 4 PNG 1080×1920 | `content_publications` pending approved |
| FX01–FX03 | X | 6, 7 y 8 ene 13:00 | 3 PNG 1600×900 + copy | `x_posts` pending approved |
| FW01–FW02 | WhatsApp status | 9 y 10 ene 10:00 | 2 PNG 1080×1920 | **manual**, no insertado en `content_publications` |

- `FW01–FW02` no entran a `content_publications`: son status manuales de WhatsApp y no deben publicarse como historias de Instagram.
- Captions/copy en `snarai-studio/out/fundadora/` (`F04-caption.md`, `F05-caption.md`, `FS-captions.md`, `FW-captions.md`, `FX-captions.md`).

## 3. Cola resultante y verificación

- `content_publications` S'Narai pendiente aprobado: **72 piezas** (46 reels, 8 carruseles, 18 historias), cobertura hasta **4 mar 2027**.
- `x_posts` S'Narai pendiente aprobado: **31 piezas**; FX01–FX03 ocupan las fechas liberadas 6–8 ene 13:00.
- **0 colisiones** en las marcas de tiempo nuevas; **0** pendientes aprobadas sin media.
- **48 URLs** del lote 2 (16 fundadora + 32 paralelo) verificadas con HTTP **200**.
- Backups previos: `scratch/backups/content_publications-before-lote2-2026-12-19.json`, `scratch/backups/x_posts-before-lote2-2026-12-19.json`.
- SQL reproducible: `scripts/content/queue-snarai-lote2-2026-12-19.sql` (22 upserts en `content_publications` + 3 en `x_posts`).
- Tests de calendarios: `bun x vitest run src/lib/content/__tests__/snarai-paralelo-calendar.test.ts …` → 3 archivos, 12 tests passed.
- El calendario `snarai-paralelo-2027` en `content_calendar_items` permanece como planificación `DRAFT`; la cola real vive en `content_publications`.

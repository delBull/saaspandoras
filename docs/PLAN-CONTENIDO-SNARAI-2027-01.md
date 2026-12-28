# Plan de contenido S'Narai — cola programada y actualización eficiente (2026-12-28)

## 1. Lo que ya quedó actualizado en DB

Captions en `content_publications` y hook/beats en `content_calendar_items` de
las próximas piezas:

| Serie | Fecha CDMX | Hook nuevo | CTA en caption | Video actual |
|---|---|---|---|---|
| `11` | 28 dic 20:00 | “Enero abre el calendario. Diciembre lo cierra. ¿Y los otros diez meses?” | `Comenta SNARAI` (alineado al video) | Ya renderizado |
| `F04` | 29 dic 11:00 | “Si estás esperando a que avance la obra para decidir, la etapa fundadora ya no va a estar.” | `Comenta FUNDADOR` | Ya renderizado |
| `09` | 29 dic 20:00 | “Todos miran Punta Mita. El inventario premium se movió al norte.” | `Comenta SNARAI` (alineado al video) | Ya renderizado |
| `PB03` | 30 dic 16:00 | “No es una promoción ni un precio especial: es una etapa que se cierra cuando el proyecto avanza.” | `Comenta FUNDADOR` | Ya renderizado |
| `b-s2-01` | 30 dic 20:00 | “Tu saldo no dice lo que puedes comprar. Dice lo que tenías.” | `Comenta AÑO` | Largo ya renderizado (sin CTA en video) |
| `PA04` | 1 ene 11:00 | “Entrar primero no es un descuento: es poder revisar el expediente antes de que el proyecto avance.” | `Comenta PARTIDA` | Ya renderizado |
| `b-s2-02` | 1 ene 20:00 | “El dinero guardado en el banco te cubrió mientras alcanzaba para lo que esperabas.” | `Comenta AÑO` | Largo ya renderizado |
| `PB04` | 3 ene 16:00 | “Antes de la obra no hay precios que comparar: hay expediente, contrato y reglas para revisar.” | `Comenta PARTIDA` | Ya renderizado |

Nota: en `11` y `09` el video ya dice “Comenta SNARAI”; el caption se alineó a
esa CTA para no publicar una promesa que el video no cumple. Para cambiarlas a
`AÑO` hay que re-renderizar la escena CTA (ver §3).

## 2. Qué permite el estudio S'Narai sin rehacer todo

El estudio local (`~/Documents/Company/Crypto/Pandoras/Media/snarai-studio`) ya
tiene dos piezas reutilizables:

- `scripts/sound_design.py`: **cambia sólo la pista de audio** del MP4 final
  (cama `assets/audio/bed-loop.wav` a −32 dB RMS, cues por escena, impacto de
  cierre y `loudnorm -16 LUFS`), sin re-renderizar el video.
- `scripts/produce.py`: render completo Remotion; se usa sólo cuando cambia una
  escena/visual o la voz.
- `src/scenes/`: las escenas son componentes aislados (`p11-cronologia`,
  `founder-f04`, `p09-lugar`, etc.); se puede tocar sólo la primera escena
  (hook) o la última (CTA) y re-renderizar esa pieza.

### Estrategia recomendada (de mayor a menor costo)

1. **Ahora (piezas ya programadas):** no tocar video. Se ya actualizaron captions
   y hooks de calendario; el audio ya tiene cama y cues. Las piezas `11`, `F04`,
   `09`, `PB03`, `PA04`, `PB04` ya tienen CTA compatible con el video. `b-s2-*`
   no tienen CTA en video; su caption añade `Comenta AÑO`.
2. **Siguiente lote (nuevas piezas):** nacer con el molde nuevo: hook en escena 0,
   un solo CTA en escena final, voz y cama ya integradas por `produce.py`.
3. **Si se quiere hook visual/voz nuevo en videos ya renderizados:** renderizar
   sólo un clip de intro de ~2 s con una composición génerica de hook (misma
   tipografía/colores/zonas seguras de `reel-kit`), voz en Kokoro y cama a −32
   dB, y concatenarlo con `ffmpeg` al MP4 existente:
   ```bash
   ffmpeg -y -i hook.mp4 -i body.mp4 \
     -filter_complex "[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[v][a]" \
     -map "[v]" -map "[a]" -c:v libx264 -crf 18 -preset veryfast -c:a aac -b:a 192k out/final-con-hook.mp4
   ```
   No rehacer el cuerpo ni volver a mezclar toda la pieza; verificar que ambos
   archivos sean 1080×1920, 30 fps y el mismo sample rate de audio.
4. **Si cambia la CTA del video:** editar sólo la escena CTA y su línea de voz;
   generar el audio de esa línea por `voice_*.py` y re-renderizar la pieza con
   `produce.py` — no hay que rediseñar el resto.

## 3. Reglas de producción para las siguientes piezas

- **Hook en escena 0 (0–2 s):** una escena, una pérdida o una pregunta; sin
  nombre de marca. El primer frame debe entenderse sin sonido.
- **Contexto en escena 1 (2–8 s):** quién, qué decisión y por qué importa.
- **Un valor por pieza:** un dato, una objeción o una historia; no tres temas.
- **Cierre:** un solo CTA con keyword (`HOJA`, `AÑO`, `NIVEL`, `PLANO`, `OPERA`,
  `SALIDA`, `PREGUNTA`, `EXPEDIENTE`, `FUNDADOR`, `ETAPA`, `PARTIDA`); el video
  y el caption deben decir **la misma** keyword.
- **Voz:** Kokoro existente (`voice_*.py`), sin cambiar de timbre por pieza.
- **Música:** `bed-loop.wav` a −32 dB RMS vía `sound_design.py`; no subir la cama
  por encima de la voz ni introducir música sin licencia.
- **Visual:** `reel-kit` (zona segura, subtítulo karaoke, dos capas de texto
  máximo); una palabra de acento; sin cifras, ROI, `100%`, “Fase Fundadora”,
  “Notarizado” no demostrado ni promesas.

## 4. Calendario de trabajo (orden de ejecución)

1. **Hoy:** `11` y `09` ya están alineadas al video; `F04` listo para mañana.
2. **Mañana 29–30 dic:** revisar si `PB03`, `PA04`, `PB04` mantienen caption y
   video alineados; no requieren re-render.
3. **Semana del 29 dic–4 ene:** preparar el siguiente lote con hook/Cta nuevos en
   escena 0/final; usar `produce.py --piece <N>` sólo para piezas nuevas.
4. **Revisión de resultados:** lunes 11 ene con `Análisis semanal · Hermes`
   (embudo, retención, reach y capturas) para decidir qué hook/CTA se conserva.

## 5. Comandos exactos del estudio

```bash
cd /Users/Marco/Documents/Company/Crypto/Pandoras/Media/snarai-studio

# Re-mezclar audio (sin re-render) de una pieza registrada en pieces.json
.venv/bin/python scripts/produce.py --piece IG-Post-04 --no-render

# Render completo de una pieza nueva/cambiada
.venv/bin/python scripts/produce.py --piece IG-Post-04

# Verificar salida (duración/niveles) tras la mezcla
ffprobe -v error -show_entries format=duration -of csv=p=0 out/...
```

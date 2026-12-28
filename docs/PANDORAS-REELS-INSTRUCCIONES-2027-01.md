# Pandora's · Instrucciones exactas para los siguientes reels en ReelsStudio (enero 2027)

**Estado:** calendario actualizado en DB (`content_calendar_items`); piezas R05 y R06
pendientes de producir en `/Users/Marco/Studio/ReelsStudio`. R04 ya tiene video
`r04-filtro-2026-12-22-v2-consolidado.mp4` en Blob y caption actualizado; su
instrucción queda como referencia por si se re-renderiza.

## Cómo actualizar sin rehacer todo (decisión eficiente)

ReelsStudio ya es modular: cada preset JSON tiene escenas independientes y
`audioFile` apunta a una locución. **No hay que rediseñar el cuerpo ni volver a
grabar todo el reel.**

| Situación | Qué se toca | Qué NO se toca |
|---|---|---|
| **R05 / R06 (nuevos)** | Escena 0 (hook) + escena final (CTA) en el preset; nueva locución `r05-growth.mp3` / `r06-rwa.mp3`; caption | Plantilla visual (`PandoraKineticEditorialOS` / `PandoraBlueprintOS`), safe zones, renderer, duración base |
| **R04 (video ya existente)** | Sólo caption en DB | Video, audio y preset; no re-render |
| **Reels viejos ya publicados** | No tocar | — |
| **Música de fondo** | Post-mezcla con ffmpeg (o prop `musicFile` si se agrega a la plantilla); no obliga a re-render | Voz y escenas |

Para los nuevos, la vía más rápida es **duplicar el preset base**, cambiar sólo
las escenas 0 y CTA + el `audioFile`, y renderizar una vez. Para videos ya
renderizados que sólo necesiten un hook nuevo, se puede renderizar un clip de
intro de ~2 s y concatenarlo con ffmpeg; no es necesario para R04 porque su
caption ya comunica el hook y el video actual corresponde a FILTRO.

### Música / audio (Pandora's)

- Las plantillas actuales (`Pandora*OS`) reproducen `<Audio src={audioFile} />`
  con la locución; **no traen cama musical**. Para R05/R06:
  1. Generar locución con `bun run scripts/tts-gemini.ts` (Kore para R05, Charon
     para R06; −14 LUFS ya lo aplica el script).
  2. Agregar cama musical propia/licenciada a **−30 dB RMS** (~6 dB por debajo de
     la voz) en post-mezcla; si se usa un archivo propio, p. ej.
     `public/audio/music/bed-pandoras.mp3`, no usar música sin licencia.
  3. Post-mezcla sin re-render (después de renderizar el MP4):
```bash
ffmpeg -y -i out/pandoras/r05-growth.mp4 -i public/audio/music/bed-pandoras.mp3 \
  -filter_complex "[1:a]volume=-30dB,aloop=loop=-1:size=2e9[bed];[0:a][bed]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-16:TP=-2:LRA=11,alimiter=limit=0.85:level=false[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k out/pandoras/r05-growth-mix.mp4
```
  (Si no existe aún la cama, crear una vez y reutilizar; no inventar un archivo
  que no esté en el repo.)
- Para el clip de intro aislado (opcional, si algún día se agrega hook a un video
  ya renderizado): renderizar a 1080×1920/30 fps con el mismo `audioFile` de la
  voz del hook y concatenar con:
```bash
ffmpeg -y -i intro-hook.mp4 -i body.mp4 \
  -filter_complex "[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[v][a]" \
  -map "[v]" -map "[a]" -c:v libx264 -crf 18 -preset veryfast -c:a aac -b:a 192k out/pandoras/pieza-con-hook.mp4
```
  Verificar que ambos MP4 sean 1080×1920, 30 fps, mismo sample rate de audio.

## 0. Decisiones aplicadas al calendario

- Los reels publicados `R01`, `R02`, `R03` del 23 dic **no se reutilizan**: la
  tabla `content_publications` tiene unique `(canonical_org_id, series)`. Los
  siguientes slots se renombraron en `content_calendar_items`:
  - **3 ene 2027** → `R05` · Growth · “Tu agencia se va mañana”
  - **10 ene 2027** → `R06` · RWA · “Due diligence antes de digitalizar”
  - **17 ene 2027** → `R04` · Filtro · “No responde por responder” (video ya
    existente; sólo se ajustó caption y briefing)
- Regla de copy para las tres: **un solo CTA**, sin cifras/ROI/porcentajes, sin
  “notarizado/IPFS” no demostrado, sin “Fase Fundadora”, sin prometer resultados.
  El CTA de IG es por keyword (`Comenta GROWTH`, `Comenta RWA`, `Comenta FILTRO`);
  el de FB es el enlace con UTM (FB no tiene auto-DM).

---

## 1. R05 · 3 ene 2027 · GROWTH · “Tu agencia se va mañana”

- **Objetivo:** dueños con agencia o datos dispersos entiendan que si la agencia
  se va, el activo (datos, origen, pipeline) se queda con ellos.
- **Audiencia/nivel:** dueños de negocio, awareness 2; objeción “ya tengo CRM”.
- **Duración objetivo:** 22–30 s.
- **Voz:** `Kore` (femenina; misma voz de Growth).
- **Composición / base:** `PandoraKineticEditorialOS`, partir de
  `src/templates/pandoras/presets/pandoras-growth.json`.
- **Archivo nuevo sugerido:** `src/templates/pandoras/presets/pandoras-growth-r05.json`
  y audio `public/audio/pandoras/r05-growth.mp3`.

### Escenas exactas

| # | Tiempo aprox. | On-screen (texto en pantalla) | Voz en off (guion) |
|---|---|---|---|
| 0 | 0–1.5 s | **MAÑANA TU AGENCIA SE VA.** / *¿Y TUS DATOS?* | — (sólo texto + impacto; el hook se lee antes de que empiece la voz) |
| 1 | 1.5–6 s | **SI TU AGENCIA SE VA MAÑANA** / *y se lleva tus datos, nunca fuiste dueño de tu crecimiento.* | “Si tu agencia se va mañana y se lleva tus datos, nunca fuiste dueño de tu crecimiento.” |
| 2 | 6–13 s | **LO QUE SE QUEDA CONTIGO** / base · origen del lead · conversaciones · consentimiento | “Lo que se queda contigo es la base, el origen de cada lead, las conversaciones y el consentimiento.” |
| 3 | 13–20 s | **LO QUE SE VA CON ELLA** / accesos · reportes · seguimiento | “Lo que se va con la agencia son los accesos, los reportes y el seguimiento.” |
| 4 | 20–26 s | **GROWTH** / CRM con origen visible / *sin promesas de resultados* | “Growth ordena captación, CRM y seguimiento dentro de tu operación. Sin promesas de resultados.” |
| 5 | 26–30 s | **COMENTA: GROWTH** / *y te mando el checklist* | “Comenta GROWTH y te mando el checklist.” |

### Captions

**Instagram (una sola CTA):**
```text
Si tu agencia se va mañana y se lleva tus datos, nunca fuiste dueño de tu crecimiento.

Lo que se queda contigo es la base, el origen de cada lead, las conversaciones y el consentimiento. Growth ordena captación, CRM y seguimiento dentro de tu operación, con origen visible y sin promesas de resultados.

Comenta GROWTH y te mando el checklist.

#Pandoras #Growth #CRM #Sistemas
```

**Facebook (link porque FB no tiene auto-DM):**
```text
Si tu agencia se va mañana y se lleva tus datos, nunca fuiste dueño de tu crecimiento.

Growth ordena captación, CRM y seguimiento dentro de tu operación, con origen visible. Sin promesas de resultados.

Conoce Growth:
https://pandoras.finance/es/growth?utm_source=facebook&utm_medium=organic_social&utm_campaign=pandoras-growth-2027-01&utm_content=pandoras-r05-fb&utm_term=growth

#Pandoras #Growth #CRM
```

- **Landing / DM:** keyword `GROWTH` → `/r/pandoras/growth` (PDF + captura + CTA).
- **UTM de referencia:** `utm_source=instagram&utm_medium=organic_social&utm_campaign=pandoras-growth-2027-01&utm_content=pandoras-r05&utm_term=growth`.
- **Portada:** `MAÑANA TU AGENCIA SE VA` / subtítulo `¿Y TUS DATOS?`; fondo
  editorial oscuro con una palabra en color de acento; mantener zona segura.

---

## 2. R06 · 10 ene 2027 · RWA · “Due diligence antes de digitalizar”

- **Objetivo:** dueños de activos reales entiendan que primero está el activo,
  su expediente y sus reglas; la estructura digital viene después.
- **Audiencia/nivel:** dueños de activos reales, awareness 3; objeción “¿esto es
  tokenizar?”.
- **Duración objetivo:** 22–30 s.
- **Voz:** `Charon` (institucional; misma voz de RWA).
- **Composición / base:** `PandoraBlueprintOS`, partir de
  `src/templates/pandoras/presets/pandoras-rwa.json`.
- **Archivo nuevo sugerido:** `src/templates/pandoras/presets/pandoras-rwa-r06.json`
  y audio `public/audio/pandoras/r06-rwa.mp3`.

### Escenas exactas

| # | Tiempo aprox. | On-screen | Voz en off |
|---|---|---|---|
| 0 | 0–1.5 s | **ANTES DEL TOKEN ESTÁ EL ACTIVO.** | — (hook visual; sin voz) |
| 1 | 1.5–6 s | **EL ACTIVO NO SE DIGITALIZA** / *para parecer moderno* | “El activo no se digitaliza para parecer moderno. Se documenta para poder revisarlo.” |
| 2 | 6–12 s | **PRIMERO EL EXPEDIENTE** / qué es, quién es el titular, qué documentos lo sustentan | “Primero el activo y su expediente: qué es, quién es el titular y qué documentos lo sustentan.” |
| 3 | 12–18 s | **DESPUÉS LAS REGLAS** / derechos, gobernanza, qué falta y quién lo confirma | “Después vienen los derechos, la gobernanza y lo que falta por confirmar.” |
| 4 | 18–24 s | **SIN PROMESAS DE RENDIMIENTO** / evidencia y salida antes de abrir | “Sin promesas de rendimiento: la evidencia y la salida se revisan antes de abrir cualquier proceso.” |
| 5 | 24–30 s | **COMENTA: RWA** / *y te mando el checklist* | “Comenta RWA y te mando el checklist.” |

### Captions

**Instagram (una sola CTA):**
```text
El activo no se digitaliza para parecer moderno. Se documenta para poder revisarlo.

Primero el activo y su expediente; después los derechos, la gobernanza y lo que falta por confirmar. Sin promesas de rendimiento: la evidencia y la salida se revisan antes de abrir cualquier proceso.

Comenta RWA y te mando el checklist.

#Pandoras #RWA #DueDiligence #ActivosReales
```

**Facebook:**
```text
El activo no se digitaliza para parecer moderno. Se documenta para poder revisarlo.

Expediente, derechos, gobernanza y reglas documentadas antes de abrir cualquier proceso. Sin promesas de rendimiento.

Conoce el enfoque y aplica a revisión:
https://pandoras.finance/es/rwa/aplicar?utm_source=facebook&utm_medium=organic_social&utm_campaign=pandoras-rwa-2027-01&utm_content=pandoras-r06-fb&utm_term=rwa

#Pandoras #RWA #DueDiligence
```

- **Landing / DM:** keyword `RWA` → `/r/pandoras/rwa` (PDF + captura + CTA).
- **UTM de referencia:** `utm_source=instagram&utm_medium=organic_social&utm_campaign=pandoras-rwa-2027-01&utm_content=pandoras-r06&utm_term=rwa`.
- **Portada:** `ANTES DEL TOKEN ESTÁ EL ACTIVO`; plano/blueprint sobrio, una
  palabra en color de acento.

---

## 3. R04 · 17 ene 2027 · FILTRO · “No responde por responder”

- **Estado:** video ya existente `r04-filtro-2026-12-22-v2-consolidado.mp4` en
  `content_publications` `R04` (pending, aprobado). **Sólo cambió el caption**
  en DB; no hace falta re-render si el video cumple el checklist.
- **Voz:** `Puck` (masculina; misma voz de Filtro).
- **Composición / base:** `PandoraTerminalOS` / `presets/pandoras-filtro.json`.
- **Caption actualizado en DB (una CTA):**
```text
Tu chatbot contesta. Un filtro entiende contexto, valida intención y ordena el siguiente paso.

No todo mensaje merece la misma respuesta: primero se lee, después se decide si aplica. Reglas en servidor y seguimiento con origen visible; sin promesas de cierre automático.

Comenta FILTRO y te mando el checklist.

#Pandoras #Growth #Filtro #CRM
```
- **Si se re-renderiza:** usar `PandoraTerminalOS` / `pandoras-filtro.json`,
  keyword `FILTRO`, CTA final “Comenta FILTRO”; eliminar cualquier cifra, `100%`,
  `ROI`, “Fase Fundadora” o “Notarizado” que no esté demostrado.
- **Landing / DM:** keyword `FILTRO` → `/r/pandoras/filtro`.

---

## 4. Pasos exactos en ReelsStudio (`/Users/Marco/Studio/ReelsStudio`)

Para **R05** (repetir equivalente para R06 cambiando preset/voz/archivo):

```bash
cd /Users/Marco/Studio/ReelsStudio

# 1) Copiar base y editar sólo textos, keyword y audioFile
cp src/templates/pandoras/presets/pandoras-growth.json \
   src/templates/pandoras/presets/pandoras-growth-r05.json
# editar el JSON con las escenas de la tabla R05; audioFile:
#   "audio/pandoras/r05-growth.mp3"
# escena CTA: keyword "GROWTH", buttonText "Comenta GROWTH",
#   subtext "y te mando el checklist"

# 2) Generar locución (si no viene de audio existente)
bun run scripts/tts-gemini.ts "Si tu agencia se va mañana y se lleva tus datos, nunca fuiste dueño de tu crecimiento. Lo que se queda contigo es la base, el origen de cada lead, las conversaciones y el consentimiento. Lo que se va con la agencia son los accesos, los reportes y el seguimiento. Growth ordena captación, CRM y seguimiento dentro de tu operación. Sin promesas de resultados. Comenta GROWTH y te mando el checklist." \
  public/audio/pandoras/r05-growth.mp3 Kore

# 3) Render
bunx remotion render src/index.ts PandoraKineticEditorialOS \
  out/pandoras/r05-growth.mp4 \
  --props=./src/templates/pandoras/presets/pandoras-growth-r05.json

# 4) Verificar safe zones y frames antes de publicar
bun run frames out/pandoras/r05-growth.mp4 0.5 out/frames/r05
# y `bun run check`
```

Para **R06** usar:
- preset `src/templates/pandoras/presets/pandoras-rwa-r06.json`
- audio `public/audio/pandoras/r06-rwa.mp3`
- voz `Charon`
- composición `PandoraBlueprintOS`
- render `out/pandoras/r06-rwa.mp4`

Checklist antes de subir a Blob/publicar:
- [ ] El primer frame se entiende sin sonido.
- [ ] Las primeras 8 palabras son hook, no nombre de marca.
- [ ] Un solo CTA (`Comenta GROWTH` / `Comenta RWA` / `Comenta FILTRO`).
- [ ] Sin cifras, ROI, porcentajes, `100%`, “Fase Fundadora”, “Notarizado” no demostrado ni promesas.
- [ ] Texto dentro de safe zones (top ≥220 px, bottom ≥420 px, right ≥140 px).
- [ ] Caption de IG con una sola CTA; FB con link UTM.

## 5. Cola y publicación

- En `content_calendar_items` ya quedaron actualizados `R05` (3 ene), `R06`
  (10 ene) y `R04` (17 ene).
- Al subir el MP4 a Blob, crear la publicación en `content_publications` con
  `series` `R05` / `R06` (no reutilizar `R02`/`R03`, ya publicados) y el
  caption de este documento; aprobar antes de que el cron publique.
- R04 ya está en `content_publications` pending con el caption actualizado.

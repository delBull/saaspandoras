# Reels Pandora's — auditoría de voces, locución vs texto en pantalla y estado de publicación (2026-12-22)

Alcance: `/Users/Marco/Studio/ReelsStudio` (24 presets, 24 MP3, 24 MP4), `scripts/generate-pandoras-audio.ts`, `content_publications` de `pandoras` y `content_calendar_items`. **Sólo lectura + pausa protectora de R01–R04 en DB.** No se regeneró audio, no se re-renderizó, no se subió a Blob, no hubo commit/push/deploy.

## 1. Hallazgo principal

- Los 24 reels tienen **audio continuo** (un MP3 por pieza) sobre **escenas con texto fijo** (tarjetas/headlines). El texto en pantalla **no es una transcripción de la locución**: se escribió por separado.
- Resultado: **24/24 tienen diferencia literal** entre lo hablado y lo mostrado; **12 tienen contradicción o claim no dicho** y **5 tienen concepto no respaldado**. No son subtítulos sincronizados palabra por palabra.
- `bun run scripts/generate-pandoras-audio.ts --dry` → los 24 textos cumplen presupuesto de palabras y lista de términos prohibidos de audio, pero los presets visuales todavía conservan textos que el audio ya no dice.

## 2. Voces actuales (dispersión)

| Voz | Piezas | Reels |
|---|---:|---|
| `Orus` (hombre) | 12 | base M1/M2 (`pandoras-voice`, `pandoras-filter`) + M1-b..f + M2-b..f |
| `Aoede` (mujer) | 6 | base M3 (`pandoras-growth`) + M3-a, c, d, e, f |
| `Charon` (hombre) | 6 | base M4 (`pandoras-rwa`) + M4-a, b, c, e, f |

**Propuesta de unificación a 2 voces:** `Orus` para M1/M2 y `Aoede` para M3/M4 (12 y 12). Implica regenerar los 6 audios de M4/RWA que hoy usan `Charon` y re-renderizar esas 6 piezas. **Pendiente confirmar si el par elegido es Orus + Aoede.**

## 3. Conflictos directos audio vs pantalla

| Pieza | Dice el audio | Muestra la pantalla | Riesgo |
|---|---|---|---|
| `pandoras-rwa` (R03) | “¿Cómo pasa un **activo físico**…?” | “¿Cómo pasa un **hotel**…?” | Contradicción literal |
| `pandoras-filtro` (R04) | “ordena el siguiente paso… **pidiendo autorización antes de agendar**” | “**Te agenda** únicamente a quien sí puede avanzar”, “CITA CONFIRMADA”, “Capital verificado” | Contradice autorización humana |
| `m1-e-soberania` | “pide autorización en cada paso” | “**TOMA EL CONTROL TOTAL**” | Claim absoluto |
| `m1-f-fundadora` | “Arquitectura documentada, reglas en servidor y autorización humana” | “**PROTOCOLOS ACTIVOS**” | Claim no respaldado |
| `m2-d-mecanismo` | “prepara el siguiente paso **bajo autorización**” | “**Bloquea tu agenda** si cumple tus reglas”, “Cita Calificada” | Contradicción de flujo |
| `m2-f-fundadora` | “Lo instalamos por invitación… orden comercial…” | “**CLI Clientes Verificados**” | Claim no dicho |
| `m3-c-reportes` | “control diario… sin prometer resultados” | “Cero control **en tiempo real**”, “PIPELINE EN VIVO” | Término prohibido en audio; contradice “diario” |
| `m3-f-fundadora` | “documentación clara y sin promesas vacías” | “**TRAZABILIDAD TOTAL**” | Claim absoluto |
| `m4-a-escritura` | “sin prometer **liquidez** ni rendimientos” | “**LIQUIDEZ Y CONTROL**” | Sugiere liquidez |
| `m4-b-mito` | “bajo criterios de due diligence” | “**REVISADO**”, “RESPALDO LEGAL Y TÉCNICO” | Implica revisión ya hecha |
| `m4-c-evolucion` | CTA “Aplica a revisión · /es/rwa/aplicar” | CTA doble: “Conoce el enfoque RWA · /es/rwa” y “Aplica a revisión · /es/rwa/aplicar” | Dos destinos en una pieza |
| `m4-f-fundadora` | “proyectos con expediente para revisión… antes de abrirse por invitación” | “**OPORTUNIDADES CURADAS**”, “REVISADO” | Claim no respaldado |

## 4. Divergencias medias (mismo tema, otra frase)

- `pandoras-sistema` (R01): pantalla dice “Pandora’s califica y filtra cada lead” y “Growth rastrea cada peso”; audio habla de unificar captación/pipeline/activos y de Hermes autorizado.
- `pandoras-growth` (R02): pantalla “Cada peso conectado con su origen”; audio añade “seguimiento en CRM y consentimiento”, que no aparece en pantalla.
- `m3-a-ceguera`: “ATRIBUCIÓN QUIRÚRGICA / origen exacto / dueño del lead” no se dice.
- `m3-d-mecanismo`: “Mide velocidad de cierre” no se dice; audio habla de origen, seguimiento y consentimiento.
- `m4-e-institucional`: “SOBERANÍA REAL” no se dice; el resto coincide mejor.
- `m1-b`, `m1-c`, `m1-d`, `m2-b`, `m2-c`, `m2-e`, `m3-e`: paráfrasis, no transcripción literal; el audio y la tarjeta no están escena por escena sincronizados.

## 5. Estado de publicación

- `content_publications` de `pandoras`: R01–R04 estaban `pending` + `approved=true`.
- **Pausa protectora aplicada el 2026-12-22:** R01–R04 → `approved=false`, `error='REVIEW: audio no coincide con texto en pantalla'`. No se publican hasta nueva revisión y re-aprobación explícita.
- Horarios en cola: R01 27 dic 19:00 CDMX; R02 3 ene; R03 10 ene; R04 17 ene.
- Presets con textos problemáticos detectados por barrido: `m1-e`, `m1-f`, `m2-f`, `m3-a`, `m3-c`, `m3-f`, `m4-b`, `m4-f`, `pandoras-filtro`, `pandoras-rwa` (además de las divergencias medias).

## 6. Plan de corrección

**Hecho (2026-12-22):**
- Presets JSON de los 24 reels alineados al guion hablado actual; contradicciones, claims no dichos y CTA doble de `m4-c` corregidos.
- Voces unificadas a **Orus (M1/M2, 12)** + **Aoede (M3/M4, 12)**; 24/24 audios y MP4 re-renderizados en `out/pandoras/` (Marco).
- R01–R04 reemplazados en Vercel Blob con URLs nuevas `-v2-consolidado-*`, `media_urls` actualizado y `approved=true` sin error en `content_publications`.
- `bun run check` sin errores. Content Studio muestra R01–R04 `scheduled` con el nuevo video.

Pendiente:
1. Publicar/verificar el resto de variantes cuando se encolen; no hay piezas de variantes en `content_publications`.
2. Mantener QA de frames/transcripción antes de encolar cualquier variante nueva.

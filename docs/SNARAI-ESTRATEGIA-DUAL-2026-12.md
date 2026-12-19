# S'Narai — Estrategia de contenido dual (Verde/Marto + Azul/voz femenina)

**Fecha:** 2026-12-19
**Estado:** estrategia activa; calendarios base y fundador sembrados en DB; Camino B azul sigue su calendario aprobado en `content_publications`.
**Objetivo:** diversificar visual y voz, mantener dos plantillas conviviendo en paralelo y medir cuál funciona mejor por objetivo, sin romper doctrina ni saturar al mismo público el mismo día.

---

## 1. Las dos pistas

| | **Pista A · Verde noche / Marto** | **Pista B · Azul noche / voz femenina** |
|---|---|---|
| Rol | Atención, lanzamiento y conversión | Autoridad, profundidad y objeción de categoría |
| Paleta | `#0B1710` · `#0C1A12` · `#C5A059` · `#F5F2EA` | `#0A151F` azul noche · `#C9A227` oro · `#EDE5D8` hueso |
| Tipografía | Playfair Display / Georgia + sans/mono | Didot / Georgia + Instrument Sans |
| Voz | Marto — ElevenLabs (`multilingual_v2`) | `sn_oficial` — Kokoro local (`ef_dora 0.85 + af_bella 0.15`, speed 0.94) |
| Formato | Reels 22–26 s + carruseles 4:5 + historias | Reels largos 85–121 s, series con arco |
| Plantilla / código | `founder-kit` (`Founder-F01/F03`), `reel-kit` (`IG-Post-*`), `carousels` | `alt-b` / `alt-b2` (`AltB-S1-01`, `AltB2-S1-02-v4`, `AltB-S1-03`, `AltB2-S1-04`, `AltB2-S2-01..04`, `AltB-S3-01..04`) |
| CTA | Keyword corta en el cierre: `FUNDADOR`, `ETAPA`, `PARTIDA`, `EXPEDIENTE`, `SNARAI` | Cierre narrativo + keyword cuando el entregable existe (`HOJA`, `SALIDA`, `PREGUNTA`) o pregunta abierta |
| Frecuencia | 3–4 posts/semana + historias diarias | 2 reels largos/semana en el calendario aprobado de Camino B |
| Estado | Founder F01–F03 producidas; F04–F05 por producir; base `snarai-2026-12` podada y sembrada | Camino B: 12 piezas aprobadas; `b-s1-01` publicada; 11 pendientes en `content_publications` |

### Por qué conviven

- **No compiten por el mismo trabajo:** A explica la etapa fundadora y convierte con un gancho corto; B construye la tesis de categoría («comprar entero vs. un derecho») y sostiene objeciones largas.
- **Diversifican el feed:** verde cálido + voz masculina vs. azul frío + voz femenina; alternancia de formatos y duraciones evita fatiga visual.
- **Generan aprendizaje:** el mismo motor de medición compara retención, guardados, compartidos, comentarios, DMs y leads con dos lenguajes distintos.

---

## 2. Reglas compartidas (no negociables)

1. **Misma doctrina:** sin precios, montos, fases, número de títulos/niveles, rendimientos, plusvalía garantizada, fideicomiso, NOM-151, «hotel», «noches», «CPs» ni «fraccionada».
2. **La obra aún no inicia:** todo lo que dependa de la obra va en presente de etapa fundadora o en condicional.
3. **Un solo CTA por pieza.** En A, keyword al cierre; en B, cierre narrativo o keyword solo donde el entregable existe.
4. **La IA no decide ni publica:** propuesta → aprobación humana → publicación.
5. **Medición de primera parte:** UTM por pieza/campaña, `social_dm_log`, `marketing_leads`, `content_metrics`.
6. **Nada de datos inventados:** si una métrica o asset no existe, se declara `UNKNOWN` / pendiente.

---

## 3. Calendario dual activo

### 3.1 Fuentes de verdad

| Calendario | Dónde vive | Estado |
|---|---|---|
| Base `snarai-2026-12` | `content_calendar_items` + `snarai-calendar.ts` | 39 piezas (26 historias, 10 reels, 2 carruseles, 1 estático); 4 historias rojas retiradas y reemplazadas por fundadoras; 0 historias duplicadas |
| Fundador `snarai-fundadora-2027-01` | `content_calendar_items` + `snarai-founder-calendar.ts` | 14 piezas sembradas en paralelo; F01–F03 `is_produced=true`; FS01–FS04 reubicadas |
| Camino B azul | `content_publications` (series `b-s1-01` … `b-s3-04`) | 12 reels aprobados; `b-s1-01` publicada 17 dic; 11 pendientes a las 20:00 CDMX |

### 3.2 Fechas de la campaña fundadora (Pista A)

| Fecha | Serie | Formato | Keyword | Estado |
|---|---|---|---|---|
| 2026-12-22 | F01 | Reel | `FUNDADOR` | Producida |
| 2026-12-22 | FS01 | Historia | `FUNDADOR` | Fuente lista |
| 2026-12-23 | FS02 | Historia | `ETAPA` | Fuente lista |
| 2026-12-24 | F02 | Carrusel | `ETAPA` | Producida |
| 2026-12-26 | F03 | Reel | `EXPEDIENTE` | Producida |
| 2026-12-29 | F04 | Reel | `FUNDADOR` | DRAFT |
| 2026-12-31 | F05 | Carrusel | `PARTIDA` | DRAFT |
| 2026-12-31 | FS04 | Historia | `FUNDADOR` | Fuente lista |
| 2027-01-01 | FS03 | Historia | `EXPEDIENTE` | Fuente lista |
| 2027-01-06 / 07 / 08 | FX01–FX03 | X | `FUNDADOR` / `EXPEDIENTE` / `PARTIDA` | Fuente lista |
| 2027-01-09 / 10 | FW01–FW02 | WhatsApp status | `FUNDADOR` / `EXPEDIENTE` | Fuente lista |

### 3.3 Feed combinado (Pista A + Pista B)

| Fecha (CDMX) | Pista | Pieza | Formato |
|---|---|---|---|
| 2026-12-21 | B azul | b-s1-02 · La segunda cuota | Reel largo |
| 2026-12-22 | A fundador | F01 · La obra aún no inicia | Reel |
| 2026-12-23 | B azul | b-s1-03 · La fecha no es tuya | Reel largo |
| 2026-12-24 | A fundador | F02 · Por qué existe la etapa fundadora | Carrusel |
| 2026-12-25 | A base + B azul | 09 Navidad en Bucerías (estático, extra estacional) + b-s1-04 Décadas contra ciclos | Estático + reel largo |
| 2026-12-26 | A fundador | F03 · Antes de la obra, esto ya existe | Reel |
| 2026-12-27 | A base | 07 · Cuatro niveles, una decisión | Carrusel |
| 2026-12-28 | A base | 11 · Cierre de año: dónde estamos | Reel |
| 2026-12-29 | A fundador | F04 · La etapa fundadora no es permanente | Reel |
| 2026-12-30 | B azul | b-s2-01 · El saldo no dice lo que alcanza | Reel largo |
| 2026-12-31 | A fundador | F05 · Qué se gana en el punto de partida | Carrusel |
| 2027-01-01 | B azul | b-s2-02 · El refugio tenía una condición | Reel largo |
| 2027-01-02 | A base | 12 · Cómo se lee un contrato | Carrusel |
| 2027-01-03 | A base | 08 · Quién opera el edificio | Reel |
| 2027-01-04 | A base | 13 · ¿Y si quiero salir? | Reel |
| 2027-01-05 | B azul | b-s2-03 · Se mide en una fecha | Reel largo |
| 2027-01-06 | A base | 10 · El error de comprar y no usar | Reel |
| 2027-01-08 | B azul | b-s2-04 · El costo que no se anota | Reel largo |
| 2027-01-12 | B azul | b-s3-01 · ¿Quién más firma? | Reel largo |
| 2027-01-16 | B azul | b-s3-02 · Tres naturalezas | Reel largo |
| 2027-01-24 | B azul | b-s3-03 · Una sola dirección | Reel largo |
| 2027-01-27 | B azul | b-s3-04 · La frase sin dueño | Reel largo |

**Regla de cupo:** 1 feed post por día, salvo el 25 dic (estático navideño + reel largo azul a las 20:00). Historias: 1 por día, sin duplicar calendario.

### 3.4 Historias base retiradas y reemplazadas

Se retiraron del calendario base (el seed las borra) y su fecha la ocupa una historia fundadora:

| Fecha | Historia base retirada | Reemplazo |
|---|---|---|
| 2026-12-22 | El día que se entrega el edificio | FS01 · Hoy |
| 2026-12-23 | Qué NO es S'Narai | FS02 · Por qué existe |
| 2026-12-31 | De la obra al huésped | FS04 · No es permanente |
| 2027-01-01 | Cómo se elige el nivel | FS03 · Antes de la obra |

---

## 4. Revisión de copys para el paralelo

| Fuente | Resultado | Nota |
|---|---|---|
| Base `snarai-2026-12` | 0 términos prohibidos tras limpieza | Se reescribieron: 25 dic «Dos semanas bien usadas», 30 dic reel 11 «Cierre de año: dónde estamos», 2 ene «La estancia que no usaste», 5 ene «Cierre de mes: qué pasó». |
| Fundador `snarai-fundadora-2027-01` | 0 términos prohibidos | F01–F03 producidas; F04–F05 DRAFT. |
| Camino B azul (`CONTENIDO-SERIES-B.md` + `alt-b*/copy.txt`) | 0 términos prohibidos | Habla de compra completa/financiamiento en abstracto; no cita precios ni condiciones de S'Narai. Mantener esa frontera. |
| Guion del reel base 11 | Corregido de «qué pasó este año» a «dónde estamos» | Hechos verificables: obra aún no inicia, etapa fundadora, Project Status Report, revisión con el equipo. |

---

## 5. Cómo probar qué funciona

### Hipótesis

- **A** debería ganar en **retención corta, comentarios/DM keyword y clics a landing** por su formato de 22–26 s y CTA directo.
- **B** debería ganar en **guardados, compartidos, tiempo total de visualización y calidad de lead** por su narrativa larga y profunda.

### Diseño de lectura

- Ventana de medición por pieza: **24 h, 72 h y 168 h** (`content_metrics`).
- Señales:
  - alcance y retención (3 s, 50 %, promedio);
  - guardados, compartidos, comentarios;
  - comentarios/DM con keyword (`social_dm_log`);
  - clics a landing (`utm_source=instagram`, `utm_content=<serie>`, `utm_term=<estilo>`);
  - leads (`marketing_leads`, proyecto 17).
- Comparar **por formato y objetivo**, no mezclar reel corto con reel largo sin normalizar.
- Después de **4 semanas** (o mínimo 6 piezas de cada pista), decidir cadencia:
  - si A gana conversión y B gana guardados/compartidos: mantener 2:1 a favor de A;
  - si B gana también conversión: subir B a 2 por semana y mantener A como recordatorio de campaña;
  - si una pista no mueve al menos 2 señales, se pausa esa pista y se reasigna el cupo.

### Sin números inventados

No hay métricas de esta estrategia hasta que las piezas se publiquen y `content_metrics` las lea. Cualquier reporte usará el dato real o `UNKNOWN`.

---

## 6. Producción

### Pista A (verde/Marto)

- Reels fundador: `snarai-studio/src/scenes/founder-f01.tsx` y `founder-f03.tsx`, kit `src/founder/kit.tsx`.
- Reels base: `src/scenes/ig-post-*.tsx` + `reel-kit`.
- Carruseles: `src/carousels/content.ts` + `slides.tsx`.
- Voz: `scripts/voice_founder_f01.py` y `voice_founder_f03.py` (ElevenLabs Marto).
- Próximo lote: F04 y F05 (fuente DRAFT), luego los reels base que se aprueben.

### Pista B (azul/voz femenina)

- Composiciones: `AltB-S1-01`, `AltB2-S1-02-v4`, `AltB-S1-03`, `AltB2-S1-04`, `AltB2-S2-01..04`, `AltB-S3-01..04`.
- Voz: `sn_oficial` (Kokoro local), `scripts/alt_b_*` y `scripts/copy_test_v2_voice.py`.
- Los 11 reels pendientes ya están aprobados en `content_publications`; si falta el archivo local, se re-renderiza o se recupera del archivo externo antes de su fecha.
- Cola real reconciliada el 19 dic 2026: F01–F03 insertadas con media en Blob; `C4` en hold; X reordenado para liberar FX01–FX03. Detalle en `docs/SNARAI-COLA-RECONCILIACION-2026-12-19.md`.

---

## 7. Pendientes

1. Deploy del rediseño visual de landings (aprobado, sin ejecutar).
2. Prueba interna de keyword `FUNDADOR` después del deploy.
3. Producir F04 y F05; producir los reels base conforme se aprueben.
4. Revisar/recuperar los 11 MP4 de Camino B antes de sus fechas si no están disponibles localmente.
5. Meta/Instagram/Facebook de Pandora's y fotos/video reales: siguen pendientes.
6. Medición real a 24/72/168 h cuando arranque la publicación.

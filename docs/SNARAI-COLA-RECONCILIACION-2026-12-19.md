# S'Narai — Reconciliación de la cola de publicación (2026-12-19)

**Alcance:** `content_publications` y `x_posts` de S'Narai.
**Motivo:** la cola real de publicación no estaba alineada con el calendario dual aprobado; había piezas viejas aprobadas listas para publicar y F01–F03 no estaban en la cola.
**Estado:** reconciliación aplicada en DB; sin deploy.

---

## 1. Respaldo y pausa

- Backups previos:
  - `scratch/backups/content_publications-before-reconcile-2026-12-19.json`
  - `scratch/backups/x_posts-before-reconcile-2026-12-19.json`
- Se pausaron todas las pendientes aprobadas:
  - `content_publications`: 48 filas a `approved=false`.
  - `x_posts`: 28 filas a `approved=false` (con `approved_at` para evitar auto-reaprobación).
- Confirmado: 0 filas `publishing` al momento de pausar y 0 pendientes aprobadas restantes.

## 2. F01–F03 subidas e insertadas

Media subida a Vercel Blob (manifest local en `snarai-studio/out/fundadora/.upload-manifest.json`; HTTP 200 verificado en las 9 URLs):

| Serie | Tipo | Fecha CDMX | Media | Keyword / entregable |
|---|---|---|---|---|
| F01 · La obra aún no inicia | reel | 2026-12-22 20:00 | video + cover | `FUNDADOR` / `D9` |
| F02 · Por qué existe la etapa fundadora | carousel | 2026-12-24 20:00 | 5 slides | `ETAPA` / `D9` |
| F03 · Antes de la obra, esto ya existe | reel | 2026-12-26 20:00 | video + cover | `EXPEDIENTE` / `D2` |

Las tres filas quedaron `pending`, `approved=true`, con caption, `media_urls`, `cover_url`, `approved_by` y fecha CDMX correcta.

## 3. Reconciliación de `content_publications`

- **Conservadas y re-aprobadas:** 22 piezas base viejas (feed + historias) que no chocaban con fundadora/Camino B y cuyo copy pasó el scan de términos prohibidos.
- **Reubicadas para eliminar colisiones:**
  - `07` (Cuatro niveles: dos caminos): 22 dic → **27 dic**.
  - `11` (Cierre de año: cronología): 27 dic → **28 dic**.
  - `09` (Temporada: el lugar): 24 dic → **29 dic**.
  - `13` (La pregunta que todos hacen): 31 dic → **4 ene**.
- **En hold (`approved=false`, `pending`):**
  - `C4` · Cuatro niveles (duplicado temático de `07`; se decide después si se reubica o se retira).
- **Camino B azul:** las 11 piezas pendientes (`b-s1-02`…`b-s3-04`) se conservaron intactas y re-aprobadas como anclas fijas.
- **Verificación:** 0 piezas pendientes aprobadas sin media; 0 colisiones de feed en la ventana 19 dic–10 ene CDMX.

### Feed resultante (pendiente aprobado, 19 dic–10 ene CDMX)

| Fecha | Tipo | Serie | Título |
|---|---|---|---|
| 19 dic | reel | 06 | 2 de 52 |
| 20 dic | carousel | C3 | El año completo |
| 21 dic | reel | b-s1-02 | La segunda cuota |
| 22 dic | reel | F01 | La obra aún no inicia |
| 23 dic | reel | b-s1-03 | La fecha no es tuya |
| 24 dic | carousel | F02 | Por qué existe la etapa fundadora |
| 25 dic | reel | b-s1-04 | Décadas contra ciclos |
| 26 dic | reel | F03 | Antes de la obra, esto ya existe |
| 27 dic | reel | 07 | Cuatro niveles: dos caminos |
| 28 dic | reel | 11 | Cierre de año: cronología |
| 29 dic | reel | 09 | Temporada: el lugar |
| 30 dic | reel | b-s2-01 | El saldo no dice lo que alcanza |
| 1 ene | reel | b-s2-02 | El refugio tenía una condición |
| 2 ene | carousel | C5 | Ficha del edificio |
| 3 ene | reel | 14 | El plano |
| 4 ene | reel | 13 | La pregunta que todos hacen |
| 5 ene | reel | b-s2-03 | Se mide en una fecha |
| 8 ene | reel | b-s2-04 | El costo que no se anota |
| 10 ene | reel | 17 | La operación |

Historias: 14 historias base re-aprobadas en sus fechas (19, 20, 21, 22, 23, 24, 26, 28, 29, 31 dic; 1, 3, 4, 10 ene), sin duplicar fecha.

## 4. Reconciliación de `x_posts`

- 28 piezas pendientes re-aprobadas (todas con copy limpio; scan de términos prohibidos = 0).
- Se movieron 3 piezas para liberar el **6–8 de enero**, reservado a `FX01–FX03` cuando se aprueben/produzcan:
  - `x-manual-15-preguntas-frecuentes` → 23 ene 20:00.
  - `x-manual-16-no-es-hospedaje` → 24 ene 20:00.
  - `x-manual-17-expediente-completo` → 25 ene 20:00.
- **FX01–FX03 no se insertaron**: siguen `DRAFT` en `snarai-fundadora-2027-01`; no se auto-aprueban piezas no producidas.
- `x_posts` usa la cuenta de X de Pandora's (`X_DEFAULT_ORG_ID`), pero las filas son de S'Narai; no se tocó la configuración de Pandora's.

## 5. Estado y pendientes

- **Hecho:** cola pausada → reconciliada → F01–F03 listas para que el cron publique el 22/24/26 dic 20:00 CDMX.
- **Hoy 19 dic 20:00 CDMX:** quedan aprobadas `06 · 2 de 52` y `SV-03` como parte del calendario base verde; si no se quieren publicar, retirar antes de esa hora.
- **Actualizado 19 dic (GO de producción):** F04/F05/FS01–FS04/FX01–FX03 producidas y encoladas; los 16 reels del camino paralelo (`PA01–PA08`, `PB01–PB08`) producidos y encolados; `C4` sigue en hold. Ver `docs/SNARAI-LOTE2-PRODUCCION-2026-12-19.md`.
- **Script reproducible:** `scripts/content/reconcile-snarai-dual-2026-12-19.sql` y `scripts/content/queue-snarai-lote2-2026-12-19.sql`.

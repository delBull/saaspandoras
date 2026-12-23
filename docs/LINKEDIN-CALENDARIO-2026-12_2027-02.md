# Calendario unificado LinkedIn — Marco (founder) + página Pandora's (2026-12 → 2027-02)

Fecha: 2026-12-21 (tarde). Documento interno de trabajo. **Planificación y borradores: `SPECIFICATION ONLY` / `IMPLEMENTED — NOT WIRED`.** No se insertaron filas en DB, no se modificaron estados ni fechas de `content_calendar_items` / `launch_events`, no se publicó nada y no se hizo push ni deploy. La publicación en LinkedIn es **manual por diseño** (sin API, sin automatizar comentarios ni invitaciones).

## 0. Reglas del calendario

- **Dos carriles separados:** Marco (`lane: founder`, perfil personal) ≠ Pandora's (`lane: umbrella`, página de empresa `https://www.linkedin.com/company/pandoras-finance/?viewAsMember=true`). No se duplica copy entre carriles.
- **Landing activa:** todo enlace de campaña apunta a `https://pandoras.finance/v3` (verificado 200, canonical `https://pandoras.finance/v3`, con UTM 200). `https://pandoras.finance/es` queda **DEPRECATED** y se conserva; no se usa en copy nuevo.
- **Sin enlaces en el cuerpo:** el enlace con UTM va en el **primer comentario** o por DM. Formato: `https://pandoras.finance/v3?utm_source=linkedin&utm_medium=organic_social&utm_campaign=<campaña>&utm_content=<pieza>&utm_term=<vertical>`.
- **Una sola acción por día y por perfil.** Ventana recomendada mar–jue 08:30–10:00 CDMX; las piezas nuevas se colocan a las 09:00 CDMX.
- **Nada se publica sin aprobación humana por pieza.** Los borradores nuevos están en `status: draft`; no se marcó ninguna pieza como `approved` ni `scheduled` en DB.
- **Perfil personal de Marco ya editado** (headline, About y banner) el 21 dic; no se rehace. El copy del asesor queda como referencia en `docs/PANDORAS-PERFILES-IG-X-LINKEDIN-2026-12.md` §5.
- **Posicionamiento Pandora's (v2 asesor):** «Pandora's convierte operaciones complejas en sistemas conectados, verificables y gobernables»; identidad «Infrastructure for what comes next. AI · BUSINESS SYSTEMS · REAL-WORLD ASSETS»; capacidades Hermes, Growth y RWA.
- **Posicionamiento personal:** Marco Del Toro — **The Systems Builder**. Líneas: Pensamiento sistémico 30% · Construcción tecnológica 25% · Build in public 20% · Negocios y oportunidades 15% · Filosofía 10%.

## 1. Fuentes reconciliadas (sólo lectura + archivos nuevos)

| Fuente | Qué contiene | Estado | Evidencia |
|---|---|---|---|
| `content_calendar_items` de `pandoras` (`pandoras-2026-12`) | 13 filas LinkedIn `P01–P13` (lun/mié/vie, 21 dic → 18 ene); `P01–P03` `APPROVED` y `is_produced=true`; `P04–P13` `DRAFT` | DB sin tocar | `psql` (13 filas; ver §2.2) |
| `launch_events` de `pandoras` (`kind like 'linkedin%'`) | 8 eventos founder (1 published 16 dic, 7 planned): posts 01–04, comentarios 01–02, invitaciones 01–02 | DB sin tocar | `psql` (8 filas; ver §2.1) |
| `scripts/local/content-studio/data/planner.json` | Se actualizaron 4 ítems de página (`plan-li-page-01..04`) con copy v2 y fechas de febrero; se añadieron 8 ítems nuevos (`plan-li-page-p14`, `plan-li-founder-f00..f06`). Total 29 ítems (12 LinkedIn) | Editado (local) | JSON válido; `updatedAt 2026-12-21T12:30:00-06:00` |
| `content/linkedin/marco-founder/` | 7 piezas nuevas: declaración F00 + secuencia F01–F06, con media PNG | Archivos nuevos | §3.1 |
| `content/linkedin/pandoras-page/` | 5 piezas nuevas (P14 carrusel + P15–P18 estáticos) y media de P01–P13 | Archivos nuevos | §3.2 |
| `scripts/local/content-studio/data/linkedin-media.json` + `render-linkedin-cards.py` | Manifiesto de 25 piezas y renderizador SVG→PNG/PDF | Nuevo | `python3 scripts/local/content-studio/render-linkedin-cards.py` |

## 2. Calendario unificado (hora CDMX)

### 2.1 Marco · founder (perfil personal)

| Fecha | Hora | Pieza | Línea / pilar | Formato | Media | Estado | Nota |
|---|---|---|---|---|---|---|---|
| mié 16 dic 2026 | 08:30 | `launch_events` post 01 · 79 horas de build por una bandera | Build in public | static | — (publicado) | **published** (DB) | Histórico |
| jue 17 dic 2026 | 09:30 | `launch_events` comentario 01 · reporteo multi-activo | — | comment | — | planned (fecha pasada) | Revisar si se hizo y marcarlo `published`/`skip`; no mover automáticamente |
| mar 22 dic 2026 | 09:30 | `launch_events` post 01 EN · 79 CPU-hours (ángulo EE. UU.) | Build in public | static | — | planned (DB) | Se mantiene |
| ~~mar 22 dic 2026~~ → **mié 23 dic** | ~~10:00~~ → **10:00** | `launch_events` invitación 01 · principal de family office | — | dm | — | planned (DB) | **Colisión:** mismo día que el post EN. Propuesta: reprogramar a mié 23 dic 10:00; **no aplicado** |
| mar 5 ene 2027 | 09:00 | **F00** · Declaración de posicionamiento | Pensamiento sistémico | static | `content/linkedin/marco-founder/media/2027-01-05_positioning-declaration.png` | draft (nuevo) | Inicio de la etapa de contenido del asesor |
| mié 6 ene 2027 | 09:00 | **F01** · No construyo productos aislados, construyo sistemas | Pensamiento sistémico | static | `.../2027-01-06_no-construyo-productos-aislados.png` | draft (nuevo) | |
| jue 7 ene 2027 | 09:00 | **F02** · El problema de las empresas no es la falta de IA | Pensamiento sistémico | static | `.../2027-01-07_el-problema-no-es-la-falta-de-ia.png` | draft (nuevo) | |
| mar 12 ene 2027 | 09:00 | **F03** · Un agente inteligente sin límites es un riesgo, no una ventaja | Construcción tecnológica | static | `.../2027-01-12_un-agente-sin-limites-es-un-riesgo.png` | draft (nuevo) | |
| mié 13 ene 2027 | 08:30 | `launch_events` post 03 · no automatizar LinkedIn | Build in public | static | — | planned (DB) | |
| jue 14 ene 2027 | 09:30 | `launch_events` comentario 02 · cambio de administrador | — | comment | — | planned (DB) | |
| mar 19 ene 2027 | 09:00 | **F04** · Lo que ocho años alrededor de blockchain me enseñaron sobre confianza | Filosofía de construcción | static | `.../2027-01-19_ocho-anos-blockchain-confianza.png` | draft (nuevo) | |
| mié 20 ene 2027 | 10:00 | `launch_events` invitación 02 · operador de activos | — | dm | — | planned (DB) | |
| jue 21 ene 2027 | 09:00 | **F05** · Por qué conectar sistemas puede crear más valor que crear otra herramienta | Negocios y oportunidades | static | `.../2027-01-21_conectar-sistemas-crea-mas-valor.png` | draft (nuevo) | |
| mar 26 ene 2027 | 09:00 | **F06** · Lo que estamos construyendo en Pandora's y por qué | Build in public | static | `.../2027-01-26_lo-que-construimos-en-pandoras.png` | draft (nuevo) | |
| mié 27 ene 2027 | 08:30 | `launch_events` post 04 · medir a mano y decirlo | Build in public | static | — | planned (DB) | |
| mié 30 dic 2026 | 08:30 | `launch_events` post 02 · el formulario de un campo | Build in public | static | — | planned (DB) | Se mantiene |

**Cadencia resultante (founder):** enero 2027 queda en 2–3 acciones/semana sin dos el mismo día (excepto la colisión del 22 dic, que se propone resolver moviendo la invitación al 23). Estado estable objetivo del asesor: 3 publicaciones de calidad/semana. Semana del 5 ene: F00+F01+F02 (3); semana del 12: F03 + post 03 + comentario 02 (3); semana del 19: F04 + invitación 02 + F05 (3); semana del 26: F06 + post 04 (2).

### 2.2 Página de empresa Pandora's (umbrella)

| Fecha | Hora | Pieza | Pilar | Formato | Media | Estado | Nota |
|---|---|---|---|---|---|---|---|
| lun 21 dic 2026 | 09:00 | **P01** · Hermes propone, una persona autoriza | Gobernanza e IA | static | `content/linkedin/pandoras-page/media/2026-12-21_p01.png` | **APPROVED** (DB) + media nueva | Hoy; `is_produced=true` en DB |
| mié 23 dic 2026 | 09:00 | **P02** · Un lead sin origen no es medible | Atribución y CRM | carousel | `media/2026-12-23_p02/` (6 slides + PDF) | **APPROVED** (DB) + media nueva | |
| vie 25 dic 2026 | 09:00 | **P03** · Due diligence antes de digitalizar | RWA | static | `media/2026-12-25_p03.png` | **APPROVED** (DB) + media nueva | |
| lun 28 dic 2026 | 09:00 | **P04** · Qué delegar a un agente y qué no | Gobernanza e IA | carousel | `media/2026-12-28_p04/` (6 slides + PDF) | DRAFT (DB) + media draft | |
| mar 29 dic 2026 | 09:00 | **P14** · Infraestructura para lo que viene (identidad) | Infraestructura y sistemas | carousel | `media/2026-12-29_infrastructure-for-what-comes-next/` (7 slides + PDF) | draft (nuevo) | Reemplaza el hueco de `plan-li-page-01`; copy v2 del asesor |
| mié 30 dic 2026 | 09:00 | **P05** · Consentimiento y atribución no son lo mismo | Atribución y CRM | static | `media/2026-12-30_p05.png` | DRAFT (DB) + media draft | |
| vie 1 ene 2027 | 09:00 | **P06** · Deal Room: el expediente antes del pitch | RWA | carousel | `media/2027-01-01_p06/` (6 slides + PDF) | DRAFT (DB) + media draft | Feriado; evaluar reprogramar o saltar (no aplicado) |
| lun 4 ene 2027 | 09:00 | **P07** · Canales separados, identidad compartida | Gobernanza e IA | static | `media/2027-01-04_p07.png` | DRAFT (DB) + media draft | |
| mié 6 ene 2027 | 09:00 | **P08** · Medir el costo por lead calificado | Atribución y CRM | carousel | `media/2027-01-06_p08/` (6 slides + PDF) | DRAFT (DB) + media draft | |
| vie 8 ene 2027 | 09:00 | **P09** · Activos reales: del expediente al derecho | RWA | static | `media/2027-01-08_p09.png` | DRAFT (DB) + media draft | |
| lun 11 ene 2027 | 09:00 | **P10** · Seguimiento que no se pierde | Operación comercial | static | `media/2027-01-11_p10.png` | DRAFT (DB) + media draft | |
| mié 13 ene 2027 | 09:00 | **P11** · Pipeline con origen: Hermes, Growth o RWA | Atribución y CRM | carousel | `media/2027-01-13_p11/` (6 slides + PDF) | DRAFT (DB) + media draft | |
| vie 15 ene 2027 | 09:00 | **P12** · Cómo aplicar a due diligence | RWA | static | `media/2027-01-15_p12.png` | DRAFT (DB) + media draft | |
| lun 18 ene 2027 | 09:00 | **P13** · 72 horas para probar Hermes + Growth | Producto | static | `media/2027-01-18_p13.png` | DRAFT (DB) + media draft | |
| mar 2 feb 2027 | 09:00 | **P15** · No necesitas más leads; necesitas saber cuál sigue | Infraestructura comercial | static | `media/2027-02-02_no-necesitas-mas-leads.png` | draft (nuevo) | Antes `plan-li-page-01` (29 dic) |
| jue 4 feb 2027 | 09:00 | **P16** · Un agente de IA no debe decidir por ti | Gobernanza e IA | static | `media/2027-02-04_un-agente-de-ia-no-debe-decidir-por-ti.png` | draft (nuevo) | Antes `plan-li-page-02` (5 ene) |
| mar 9 feb 2027 | 09:00 | **P17** · RWA no es vender tokens: es ordenar el activo | RWA con los pies en la tierra | static | `media/2027-02-09_rwa-no-es-vender-tokens.png` | draft (nuevo) | Antes `plan-li-page-03` (12 ene) |
| jue 11 feb 2027 | 09:00 | **P18** · Lo que aprendimos cerrando un cliente con flujo automatizado | Operación comercial | static | `media/2027-02-11_el-sistema-no-reemplaza-el-cierre.png` | draft (nuevo) | Antes `plan-li-page-04` (19 ene); sin nombre de cliente |

**Reconciliación del planner (4 piezas movidas):** los 4 ítems `plan-li-page-01..04` estaban agendados los martes 29 dic / 5 / 12 / 19 ene a las 09:00 y se traslapaban con `P04–P13` (3 publicaciones/semana ya en DB). Se movieron a febrero (2/semana) y se actualizó su copy al posicionamiento v2. **No se tocó la DB.**

**Colisiones / observaciones de página (no aplicadas):**
- Semana del 28 dic: P04 (lun 28) + P14 (mar 29) + P05 (mié 30) + P06 (vie 1 ene) = 4 piezas. Opción: mover P05 a jue 31 dic o P06 a mar 5 ene, o saltar P06 por feriado. Decisión de Marco.
- `P01–P03` tienen `publish_config.linkedin.human_steps = ["publicar desde el perfil personal", ...]` aunque el canal es la página/umbrella. Inconsistencia a corregir en DB cuando Marco lo apruebe; **no modificado**.
- `P04–P13` siguen `DRAFT`; su media se generó a partir de `title`/`hook`/`beats` de DB y se marca como **media draft** hasta aprobar copy final.

## 3. Copys y media entregados

### 3.1 Founder (`content/linkedin/marco-founder/`)

| ID | Archivo | Media | Estado |
|---|---|---|---|
| F00 | `2027-01-05_linkedin_founder_positioning-declaration.md` | `media/2027-01-05_positioning-declaration.png` | `draft` · media lista |
| F01 | `2027-01-06_linkedin_founder_no-construyo-productos-aislados.md` | `media/2027-01-06_no-construyo-productos-aislados.png` | `draft` · media lista |
| F02 | `2027-01-07_linkedin_founder_el-problema-no-es-la-falta-de-ia.md` | `media/2027-01-07_el-problema-no-es-la-falta-de-ia.png` | `draft` · media lista |
| F03 | `2027-01-12_linkedin_founder_un-agente-sin-limites-es-un-riesgo.md` | `media/2027-01-12_un-agente-sin-limites-es-un-riesgo.png` | `draft` · media lista |
| F04 | `2027-01-19_linkedin_founder_ocho-anos-blockchain-confianza.md` | `media/2027-01-19_ocho-anos-blockchain-confianza.png` | `draft` · media lista |
| F05 | `2027-01-21_linkedin_founder_conectar-sistemas-crea-mas-valor.md` | `media/2027-01-21_conectar-sistemas-crea-mas-valor.png` | `draft` · media lista |
| F06 | `2027-01-26_linkedin_founder_lo-que-construimos-en-pandoras.md` | `media/2027-01-26_lo-que-construimos-en-pandoras.png` | `draft` · media lista |

Cada pieza incluye hook, copy, primer comentario con UTM a `/v3`, media y checklist. Sin enlaces en el cuerpo; sin precios, rendimientos ni promesas; sin métricas inventadas.

### 3.2 Página (`content/linkedin/pandoras-page/`)

| ID | Archivo | Media | Estado |
|---|---|---|---|
| P14 | `2026-12-29_linkedin_umbrella_infrastructure-for-what-comes-next.md` | `media/2026-12-29_infrastructure-for-what-comes-next/` (7 slides 1080×1350 + PDF) | `draft` · media lista |
| P15 | `2027-02-02_linkedin_umbrella_no-necesitas-mas-leads.md` | `media/2027-02-02_no-necesitas-mas-leads.png` | `draft` · media lista |
| P16 | `2027-02-04_linkedin_umbrella_un-agente-de-ia-no-debe-decidir-por-ti.md` | `media/2027-02-04_un-agente-de-ia-no-debe-decidir-por-ti.png` | `draft` · media lista |
| P17 | `2027-02-09_linkedin_umbrella_rwa-no-es-vender-tokens.md` | `media/2027-02-09_rwa-no-es-vender-tokens.png` | `draft` · media lista |
| P18 | `2027-02-11_linkedin_umbrella_el-sistema-no-reemplaza-el-cierre.md` | `media/2027-02-11_el-sistema-no-reemplaza-el-cierre.png` | `draft` · media lista |
| P01–P13 | (copy en DB `content_calendar_items`; sin archivo md por ahora) | 12 PNG estáticos + 5 carruseles (30 slides, 5 PDF) | P01–P03 APPROVED; P04–P13 DRAFT |

### 3.3 Inventario de media (verificado)

- **Formato:** 1080×1350 (LinkedIn 4:5 feed / slides de carrusel).
- **Founder:** 7 PNG.
- **Página:** 12 PNG estáticos + 37 slides de carrusel + 6 PDF (P14: 7 páginas; P02/P04/P06/P08/P11: 6 páginas cada uno).
- **Total:** 19 PNG estáticos + 37 slides + 6 PDF; 56 SVG fuente en carpetas `src/` junto a la media.
- **Sistema visual:** fondo `#09090b`, grilla sutil, acento `#10b981`, texto blanco/gris, tipografía Avenir Next/Helvetica Neue, eyebrow en mayúsculas con tracking, red geométrica de nodos determinista; sin fotos de stock, sin frases motivacionales, sin promesas. Footer founder: `MARCO DEL TORO · THE SYSTEMS BUILDER` / `BUILD SYSTEMS. CREATE LEVERAGE. THINK BEYOND THE OBVIOUS.` Footer página: `PANDORA'S · INFRASTRUCTURE FOR WHAT COMES NEXT` / `AI · BUSINESS SYSTEMS · REAL-WORLD ASSETS`.
- **Render:** `python3 scripts/local/content-studio/render-linkedin-cards.py` (lee `scripts/local/content-studio/data/linkedin-media.json`; usa `rsvg-convert` y `magick`). Re-ejecutable e idempotente.
- **Verificación:** `magick identify` → 1080×1350 en muestras; `file` → PDF 1.3 de 7 páginas; conteos por `find` (7 / 12 / 37 / 6 / 56).

## 4. Clasificación de la entrega

| Elemento | Evidencia | Sello | Estado |
|---|---|---|---|
| Calendario unificado (doc) | este documento; fuentes reconciliadas §1–§2 | [NUEVO] | `IMPLEMENTED + WIRED` (documento; plan operativo) |
| `planner.json` actualizado | 29 ítems (12 LinkedIn: 4 página movidos a feb + 8 nuevos); JSON válido | [NUEVO] | `IMPLEMENTED + WIRED` (Content Studio local) |
| 7 copys founder + 5 copys página | archivos md en `content/linkedin/`; `## Copy` y `## Primer comentario` completos | [NUEVO] | `IMPLEMENTED — NOT WIRED` (borradores; publicación manual y aprobación humana pendientes) |
| 19 PNG estáticos + 37 slides + 6 PDF | `find`/`magick identify`/`file`; manifiesto 25 piezas | [NUEVO] | `IMPLEMENTED — NOT WIRED` (media lista; no publicada) |
| Renderizador de tarjetas | `scripts/local/content-studio/render-linkedin-cards.py` + `linkedin-media.json` | [NUEVO] | `IMPLEMENTED + WIRED` (local, ejecutado) |
| Filas DB `P01–P13` y `launch_events` | sin cambios; `psql` sólo lectura | [PREEXISTENTE] | `IMPLEMENTED — NOT WIRED` (calendario DB intacto) |
| Piezas P14–P18 y F00–F06 en DB | no insertadas | [INSPECCIÓN] | `SPECIFICATION ONLY` (sólo planner local y archivos) |
| Publicación en LinkedIn | no existe por diseño; manual | [PREEXISTENTE] | `NO EXISTE` (por diseño) |
| Perfil personal de Marco | confirmado por Marco en chat | [VERIFICADO] | `IMPLEMENTED (manual, Marco)` — no rehacer |
| Landing `/v3` activa / `/es` deprecated | `curl` → 200 / 200; canonical `/v3` vs home | [VERIFICADO] | `IMPLEMENTED + WIRED` (live) |

## 5. Comandos de validación ejecutados

```bash
# JSON del planner
python3 -c "import json; d=json.load(open('scripts/local/content-studio/data/planner.json')); print(len(d['items']))"
# → 29

# Render de media (re-ejecutable)
python3 scripts/local/content-studio/render-linkedin-cards.py
# → rendered 62 files (19 PNG estáticos + 37 slides + 6 PDF)

# Conteos
find content/linkedin/marco-founder/media -maxdepth 1 -name '*.png' | wc -l      # 7
find content/linkedin/pandoras-page/media -maxdepth 1 -name '*.png' | wc -l       # 12
find content/linkedin/pandoras-page/media -mindepth 2 -name 'slide_*.png' | wc -l # 37
find content/linkedin/pandoras-page/media -name '*.pdf' | wc -l                   # 6
```

**No ejecutado:** no se insertaron piezas en DB, no se modificó `content_calendar_items` ni `launch_events`, no se publicó en LinkedIn, no se enviaron DMs/invitaciones, no se cambió `planner.json` fuera de los ítems LinkedIn descritos, no se hizo push ni deploy. `NOT VERIFIED` en UI de LinkedIn (límites de caracteres, preview de carrusel) y en recepción de correo.

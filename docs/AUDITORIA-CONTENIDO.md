# Auditoría de contenido S'Narai — 12 de diciembre de 2026


**Pregunta del dueño:** «no me queda claro cuál es la diferencia de copy entre las otras versiones y tandas; parece que replicamos cosas y lanzamos reels sin sentido».

**Respuesta:** la diferencia de copy es, en la mayoría de los casos, ninguna. De 168 artefactos, 154 comparten su tesis con al menos otra pieza del mismo corpus, y 75 giran sobre cuatro tesis. Lo que cambia entre tandas es el formato, la duración y la factura; la idea se repite. Los números están abajo, con la medición al lado.

**Clasificación de este documento:** inspección y medición. No se modificó ni se publicó nada. `NO commit · NO push · NO deploy`.

**Actualización 2026-12-12:** el veredicto RETIRAR se aplicó a la base en modo reversible (`status = 'skipped'`, `approved = false`); criterio, conteos y reversión en `docs/RETIRO-DUPLICADOS-2026-12-12.md`. No se cambió ninguna fecha.

---

## 0. Respuesta corta

| Pregunta | Número |
|---|---|
| Artefactos de contenido inventariados | **168** |
| Masters de video distintos (md5) | **76** de 111 `.mp4` |
| Publicaciones en base (`content_publications`) | **73** (65 `pending` · 8 `published`) |
| Posts de X en base (`x_posts`) | **78** (69 `pending` · 9 `published`) |
| Composición | 41 reels · 33 historias · 8 carruseles · 8 tarjetas · 78 posts |
| Filas con `approved = true` | **151** de 151 |
| Clusters de duplicado (≥ 2 piezas con la misma tesis) | **15** |
| Artefactos dentro de algún cluster | **154** (91.7 %) |
| Piezas de los 4 clusters mayores | **75** (44.6 %) |
| Tesis del banco sin una sola pieza | **5** de 25 |
| Piezas con `mode` declarado | **8** de 168 (4.8 %) |
| PUBLICAR / GUARDAR / RETIRAR | **64 / 18 / 86** |

---

## 1. Qué se auditó y con qué

| Fuente | Qué aporta | Sello |
|---|---|---|
| `ffprobe` sobre los 111 `.mp4` de `out/` | duración exacta y códec | [MEDIDO] |
| `sips` sobre `tanda-d`, `tanda-b`, `carruseles`, `x/` | dimensiones exactas de cada PNG | [MEDIDO] |
| `md5` sobre todos los videos y PNG | copias byte-idénticas entre carpetas | [MEDIDO] |
| `content_publications` (73 filas) y `x_posts` (78 filas) | estado, canal, serie, fecha, caption | [MEDIDO] |
| `launch_events` (9 filas) | calendario paralelo de LinkedIn/HN | [MEDIDO] |
| `apps/dashboard/src/lib/content/topic-bank.ts` | 25 tesis (18 + 6 fin de semana + 1 pregunta abierta) | [INSPECCIÓN] |
| `docs/ESTRATEGIA-CONTENIDO-PROBLEMA.md` | 6 pilares y 4 modos | [INSPECCIÓN] |
| `docs/content/TANDA-A/B/C/D*.md` | pilar declarado por pieza en A, B, C, C2, D | [INSPECCIÓN] |
| `out/tanda-real/LEEME.md` y los `LEEME.md` de cada carpeta | tesis declarada por el estudio | [INSPECCIÓN] |

**Cómo se asignó el pilar.** Cuando el documento de la tanda declara el pilar (tanda A, B, C, C2, D), se usó ese valor. Para el resto (serie numerada 03-19, A2, pruebas, tanda real, tarjetas) la asignación es **editorial**, a partir de la primera frase de la pieza o del caption, y se marca así en la tabla: es lectura, no medición. Los 12 artefactos que no se pudieron clasificar quedan `UNKNOWN` con el motivo.

**Cómo se definió "pieza".** Un artefacto con contenido propio y publicable: reel, historia (video o PNG), carrusel, tarjeta o post. Las copias byte-idénticas (`out/entrega/` vs `out/tandas/` y `out/historias/`) **no** cuentan dos veces; los masters limpios `.clean/` tampoco.

---

## 2. Inventario físico

### 2.1 Videos (medidos con `ffprobe`)

| Carpeta | Archivos | Duración (s) | Formato | Nota |
|---|---|---|---|---|
| `out/pruebas/` | 3 | 70.73 · 63.73 · 36.00 | 1080×1920, 30 fps | largo, documento, corto |
| `out/tanda-a/` | 4 | 35.77 · 34.27 · 32.47 · 36.00 | 1080×1920 | pilares 3, 6, 5, 1 |
| `out/tanda-a2/` | 7 | 37.27 · 35.53 · 35.20 · 35.07 · 36.23 · 35.33 · 35.03 | 1080×1920 | 6 escenas cada uno |
| `out/tanda-real/` | 4 (+4 `.clean`) | 26.70 · 27.17 · 26.43 · 26.27 | 1080×1920 | modo `documento`, 10 escenas con voz |
| `out/modos/` | 4 (+4 `.clean`) | 41.80 · 30.60 · 25.20 · 16.00 | 1080×1920 | un reel por modo |
| `out/entrega/` | 35 | 10.6 – 40.1 | 1080×1920 | materialización del calendario (0 piezas nuevas) |
| `out/tandas/A-F/` | 19 | 13.6 – 40.1 | 1080×1920 | 18 **copias byte-idénticas** de `entrega/` + `IG-Post-03`, huérfano |
| `out/historias/` | 17 | 10.6 – 14.4 | 1080×1920 | 5 IG-Story + 12 SV |
| `out/_obsoletos/` | 2 | 20.05 · 20.10 | 1080×1920 | `reel-problema-01` y `-final` |
| `out/demos/` | 5 | 21.8 · 21.8 · 21.8 · 23.1 · 24.0 | 1080×1920 | pruebas internas, no campaña |
| `out/samples/` | 1 | 6.00 | 1080×1920 | muestra |
| `out/ark-ritual*.mp4` | 2 | 41.23 · 41.30 | 1080×1920 | pieza de otra marca (ARK) |
| **Total** | **111** | | | **76 masters distintos** |

Las 35 copias exactas: 18 de `tandas/` y 17 de `historias/` contra `entrega/`. El calendario se materializó dos veces en disco. Además hay **una pieza huérfana**: `tandas/A/IG-Post-03.mp4` (23.9 s, «Bucerías no es Punta Mita») se produjo y nunca se entregó ni se agendó.

### 2.2 Imágenes (medidas con `sips`)

| Carpeta | Archivos | Dimensiones | Qué es |
|---|---|---|---|
| `out/tanda-d/` | 16 PNG | 1080×1920 | historias estáticas (12 de tanda D + 4 extra) |
| `out/tanda-b/carrusel-02..05/` | 24 PNG | 1080×1350 | 4 carruseles × 6 placas |
| `out/carruseles/c2..c5/` | 32 PNG | 1080×1350 | 4 carruseles × 8 placas |
| `out/entrega/*/01..08.png` | 48 PNG | 1080×1350 / 1080×1920 | copias de los dos anteriores |
| `out/x/` | 8 PNG | 1600×900 | tarjetas de X |
| `out/samples/` | 3 PNG | 1080×1350 · 1600×900 · 1080×1920 | muestras |
| `out/portadas/` | 29 JPG/PNG | 1080×1350 y 1080×1920 | portadas de reel y carrusel |

---

## 3. Inventario en base

### 3.1 `content_publications` — 73 filas

| Estado | Reel | Carrusel | Historia | Total |
|---|---|---|---|---|
| `published` | 4 | 0 | 4 | 8 |
| `pending` | 28 | 8 | 29 | 65 |
| **Total** | **32** | **8** | **33** | **73** |

- Todo `canonical_org_id = 'pandoras'`; no hay fila con `snarai` como organización. El tenant publica bajo el id de Pandora's.
- **`approved = true` en las 73**, incluidas las 65 pendientes. Pero **38 filas no tienen `approved_by`** y 35 llevan el texto `marco (aprobación 9 dic)`: es una aprobación en bloque, no pieza por pieza.
- Publicado: del **7 al 12 de diciembre**, 8 piezas. La siguiente en cola es el **13 de diciembre**; no hay nada vencido ni con error (0 `error`, 0 `locked_until`, 0 `attempts`).

### 3.2 `x_posts` — 78 filas

| Estado | ficha | cita | dato | plano | hilo | Total |
|---|---|---|---|---|---|---|
| `published` | 3 | 2 | 2 | 0 | 2 | 9 |
| `pending` | 17 | 12 | 12 | 9 | 19 | 69 |
| **Total** | **20** | **14** | **14** | **9** | **21** | **78** |

- `approved = true` en las 78; **20 sin `approved_by`**, 34 con la nota de bloque del 9 dic y 24 con `marco (autorización en sesión)`.
- 9 publicados con `tweet_id`; 69 pendientes.

### 3.3 `launch_events` — 9 filas

9 eventos `planned` entre el 15 de diciembre y el 27 de enero: 1 HN, 4 posts de LinkedIn, 2 comentarios y 2 invitaciones. **No tocan el calendario de S'Narai**: es un tercer calendario que no comparte piezas, aprobación ni métrica con los otros dos.

### 3.4 Discrepancias entrega ↔ base

| Hallazgo | Evidencia |
|---|---|
| `out/entrega/INDICE.md` declara **55 elementos** (18 reels, 4 carruseles, 33 historias); la base tiene **73** | 51 del manifiesto están en base y faltan 4 historias (`SER-c5 05..08`); además hay 22 filas añadidas después: 14 reels de tanda A, E y A2, 4 carruseles de tanda B y 4 historias extra de tanda D |
| **No hay desfase de fecha**: las **51 filas** cargadas desde `out/schedule.json` coinciden al instante con el manifiesto (20:00 `America/Mexico_City`) | el «+1 día» era una lectura en UTC: `12-06 20:00` local se guarda como `12-07 02:00Z`, que es el mismo instante. Leer con `scheduled_at at time zone 'America/Mexico_City'`, nunca con `scheduled_at::date`. Verificado 2026-12-12: 51 de 51 |
| Faltan **4 historias** del calendario en la base | `SER-serie-c5-plano-05..08` (2027-01-07 a 01-10) están en `out/schedule.json` y no tienen fila |
| La carpeta de entrega se nombra con el día local del calendario, igual que la base leída en `America/Mexico_City` | no hay corrimiento entre carpeta y `scheduled_at` |
| No existe columna `mode` en `content_publications` | sólo `kind`; el modo del experimento no se persiste |

---

## 4. Tesis por pieza y cruce con el banco

### 4.1 Cobertura del banco (25 tesis)

| Tesis del banco | Modo | Piezas que la tratan |
|---|---|---|
| `derecho-calendario` | documento | 6 |
| `quien-administra` | documento | 9 |
| `que-hay-en-el-documento` | documento | 4 |
| `un-ano-con-tu-titulo` | documento | 6 |
| `por-que-bucerias` | lugar | 12 |
| `dos-de-52` | documento | 12 |
| `cuatro-niveles` | contraste | 7 |
| `temporada-el-lugar` | lugar | 5 |
| `mito-no-lo-usas` | contraste | 4 |
| `como-se-lee` | documento | 13 |
| `el-ano-completo` | documento | 1 |
| `documento-antes-que-conversacion` | documento | 10 |
| `quien-firma` | documento | 2 |
| `salida-prevista` | documento | 9 |
| `preguntas-frecuentes-bucerias` | pregunta | 1 |
| `no-es-un-hotel` | contraste | 13 |
| `expediente-completo` | documento | 1 |
| `ritmo-de-un-titular` | contraste | 3 |
| `excedente-parado` | contraste | 7 |
| `dinero-que-no-trabaja` | contraste | **0** |
| `local-comercial-vs-derecho` | contraste | **0** |
| `negocio-activo-concentrado` | contraste | **0** |
| `decision-postergada` | pregunta | 2 |
| `caja-no-es-patrimonio` | contraste | **0** |
| `pregunta-abierta` | pregunta | **0** |

**5 tesis del banco no tienen una sola pieza:** `dinero-que-no-trabaja`, `local-comercial-vs-derecho`, `negocio-activo-concentrado`, `caja-no-es-patrimonio` y `pregunta-abierta`. Cuatro de ellas son del banco «emprendedor» —el ángulo nuevo, el del dueño de negocio— y la quinta es la pieza semanal de los sábados.

`openQuestionPiece` tiene caller real en `draft-generator.ts:228`, pero **0 filas** en `x_posts` con serie `x-pregunta-abierta-*`. Clasificación: 🟡 IMPLEMENTED + WIRED en el generador, sin evidencia de emisión. El seeder no la incluye.

### 4.2 Piezas que no corresponden a ninguna tesis del banco

| Grupo | Piezas | Por qué |
|---|---|---|
| Serie numerada 03-19 y tanda real | 22 | se escribieron antes del banco: la tesis se mapeó a posteriori, no nació de una fila del banco |
| Hilos y posts de tanda C y C2 | 34 | cubren los 6 pilares, pero se mapearon por pilar, no por tesis del banco |
| Tarjetas y posts de Pandora's (`X01`, `X02`, 4 tarjetas) | 6 | hablan de la infraestructura de Pandora's, no de S'Narai |
| Historias `IG-Story-01..05` | 5 | **UNKNOWN**: no hay copy en el repo del estudio ni `caption` en la base; no se puede afirmar qué dicen |
| `X20` | 1 | sólo CTA, no afirma nada |
| Piezas con `—` en la tabla de §7 | 41 | ninguna fila del banco afirma esa tesis: **el muro, la comparación y la «pregunta correcta» no tienen tesis propia en el banco** |

El banco tiene 25 tesis y el corpus tiene 15 clusters: la producción no se organizó por tesis, se organizó por tanda.

**Nota sobre la columna `Banco`:** en §7, `—` significa que ninguna fila del banco afirma esa tesis. Los ids que sí aparecen son la tesis más cercana, no siempre una correspondencia exacta. El caso más visible: el **pilar 3** —el más producido— no tiene una tesis propia en el banco; sus 9 piezas se reparten entre `como-se-lee`, `cuatro-niveles` y `preguntas-frecuentes-bucerias`. Por eso el mismo tema reaparece con otra redacción y otro formato.

---

## 5. Clusters de duplicado

**15 clusters.** Cada uno agrupa piezas que afirman la misma idea con distintas palabras. Un cluster no es un "tema": es la misma frase dicha de otra manera.

| Cluster | Tesis que repite | Piezas | Publicar | Guardar | Retirar |
|---|---|---|---|---|---|
| **CL15** | El documento se lee antes de firmar / el expediente completo | 26 | 11 | 4 | 11 |
| **CL2** | 52 semanas: el año del titular manda | 19 | 4 | 1 | 14 |
| **CL9** | Bucerías: ubicación, ritmo y temporada | 17 | 7 | 1 | 9 |
| **CL6** | Los límites: no es cuenta, renta, liquidez ni ingreso | 13 | 5 | 0 | 8 |
| **CL7** | El muro: enganche, mantenimiento y tiempo | 11 | 4 | 1 | 6 |
| **CL3** | Quién opera el edificio: el equipo, no el titular | 9 | 2 | 0 | 7 |
| **CL5** | La salida está escrita antes de entrar | 9 | 4 | 0 | 5 |
| **CL12** | La pregunta correcta: qué parte, con qué reglas, con qué salida | 9 | 5 | 0 | 4 |
| **CL11** | Comparar sin plazo / las mismas columnas | 8 | 4 | 0 | 4 |
| **CL10** | Cuatro niveles, cuatro calendarios | 7 | 3 | 0 | 4 |
| **CL8** | El costo de no decidir / el dinero quieto | 7 | 4 | 0 | 3 |
| **CL1** | El Título es un derecho con calendario, no un departamento | 6 | 2 | 1 | 3 |
| **CL13** | El plano: el edificio en una hoja | 6 | 3 | 1 | 2 |
| **CL14** | El mito del departamento vacío | 4 | 2 | 0 | 2 |
| **CL4** | La operación como ciclo: un mes, doce veces al año | 3 | 3 | 0 | 0 |

**Los cuatro mayores concentran 75 piezas (44.6 % del corpus):**

| Cluster | Piezas | Qué significa |
|---|---|---|
| CL15 · el documento antes de firmar | 26 | 26 piezas dicen "léelo antes" con distintas palabras |
| CL2 · 52 semanas | 19 | la misma cuenta del año en 5 reels · 4 historias · 1 carrusel · 1 tarjeta · 8 posts |
| CL9 · Bucerías | 17 | 17 piezas de lugar; varias son la misma frase sobre el ritmo del pueblo |
| CL6 · los límites | 13 | 13 piezas repiten "no es liquidez, no es ingreso" |

### 5.1 Miembros de cada cluster

**CL15 · El documento se lee antes de firmar / el expediente completo** (26)

`03`, `12`, `a2-01`, `pruebas-doc`, `modo-doc`, `modo-contr`, `doc-04`, `SV-06`, `s08`, `s11`, `e3`, `e4`, `C2`, `narai-04`, `X04`, `X05`, `X11`, `X17`, `xm03`, `xm10`, `xm12`, `xm13`, `xm17`, `xm21`, `xm24`, `c2x01`

**CL2 · 52 semanas: el año del titular manda** (19)

`04`, `06`, `11`, `a2-02`, `doc-03`, `SV-04`, `SV-09`, `s05`, `s12`, `C3`, `narai-02`, `X06`, `X12`, `X18`, `xm04`, `xm06`, `xm11`, `tc07`, `c2x02`

**CL9 · Bucerías: ubicación, ritmo y temporada** (17)

`05`, `09`, `a-04`, `p03`, `modo-lugar`, `SV-05`, `s09`, `X07`, `X16`, `xm05`, `xm08`, `xm22`, `tc06`, `tcp06`, `tcp12`, `tcp18`, `tcp21`

**CL6 · Los límites: no es cuenta, renta, liquidez ni ingreso** (13)

`13`, `a-03`, `a2-05`, `SV-10`, `s06`, `b-04`, `X09`, `xm16`, `tc05`, `tcp05`, `tcp11`, `tcp17`, `c2x05`

**CL7 · El muro: enganche, mantenimiento y tiempo** (11)

`a2-07`, `largo`, `corto`, `s01`, `s02`, `b-05`, `tc01`, `tcp01`, `tcp07`, `tcp13`, `tcp19`

**CL3 · Quién opera el edificio: el equipo, no el titular** (9)

`08`, `16`, `a2-03`, `doc-02`, `SV-02`, `e2`, `X10`, `xm02`, `c2x03`

**CL5 · La salida está escrita antes de entrar** (9)

`19`, `a2-04`, `doc-01`, `SV-12`, `e1`, `X19`, `xm14`, `xm23`, `c2x04`

**CL12 · La pregunta correcta: qué parte, con qué reglas, con qué salida** (9)

`a-02`, `s03`, `s10`, `xm15`, `tc03`, `tcp03`, `tcp09`, `tcp15`, `tcp20`

**CL11 · Comparar sin plazo / las mismas columnas** (8)

`a2-06`, `s07`, `b-03`, `tc04`, `tcp04`, `tcp10`, `tcp16`, `c2x06`

**CL10 · Cuatro niveles, cuatro calendarios** (7)

`07`, `15`, `SV-03`, `SV-07`, `C4`, `X08`, `xm07`

**CL8 · El costo de no decidir / el dinero quieto** (7)

`a-05`, `s04`, `b-02`, `tc02`, `tcp02`, `tcp08`, `tcp14`

**CL1 · El Título es un derecho con calendario, no un departamento** (6)

`M1`, `SV-01`, `narai-01`, `X03`, `xm01`, `xm20`

**CL13 · El plano: el edificio en una hoja** (6)

`14`, `SV-08`, `C5`, `narai-03`, `X13`, `xm19`

**CL14 · El mito del departamento vacío** (4)

`10`, `18`, `X14`, `xm09`

**CL4 · La operación como ciclo: un mes, doce veces al año** (3)

`17`, `SV-11`, `xm18`

### 5.2 Duplicados que no son de tesis

| Tipo | Caso | Evidencia |
|---|---|---|
| Copia byte-idéntica | `out/tandas/A-F/*` = `out/entrega/*` (18) y `out/historias/*` = `out/entrega/*` (17) | `md5` igual |
| Misma tesis, dos redacciones | `SV-04` y `SV-09`: "52 semanas, un derecho / un calendario. No todas se usan igual" | 4 días de diferencia |
| Misma tesis, dos redacciones | `SV-03` y `SV-07`: "cuatro niveles / un derecho / elige por uso" | 4 días, mismo visual `columns` |
| Tres series de X para las mismas 18 tesis | `X01-X20` (20) · `x-manual-01..24` (24) · `tanda-c` (28) · `tanda-c2` (6) | 78 posts, 18 tesis |

---

## 6. Cobertura por pilar y por modo

### 6.1 Por pilar

| Pilar | Piezas | % del corpus | Lectura |
|---|---|---|---|
| 1 · El muro | 15 | 8.9 % | **bajo**: el otro pilar del ángulo nuevo |
| 2 · Costo de no decidir | 8 | 4.8 % | **el más bajo**: es uno de los dos pilares del ángulo nuevo |
| 3 · Pregunta correcta | 61 | 36.3 % | **sobrerrepresentado**: es el ángulo viejo («qué es, cómo se lee») |
| 4 · Cómo se compara | 37 | 22.0 % | alto, pero repartido entre niveles, plano y comparación |
| 5 · Límites | 18 | 10.7 % |  |
| 6 · El lugar | 17 | 10.1 % |  |
| — | 12 | 7.1 % | sin clasificar (UNKNOWN / otra marca) |

**El desequilibrio, en una línea:** los pilares 3 y 4 suman **98 piezas (58.3 %)**; los pilares 1 y 2 —"por qué la compra completa dejó de cerrar" y "el costo de no decidir", que son el ángulo que la estrategia del 8 de diciembre puso al frente— suman **23 piezas (13.7 %)**.

La estrategia dice: `antes: qué es · cómo se lee · cuántos niveles` → `ahora: por qué la compra completa dejó de cerrar`. **El 58.3 % del corpus sigue respondiendo la pregunta anterior.**

### 6.2 Por modo

| Modo | Piezas | Dónde |
|---|---|---|
| `documento` | 5 | 4 de tanda real + `modos/documento` |
| `pregunta` | 1 | `modos/pregunta` |
| `contraste` | 1 | `modos/contraste` |
| `lugar` | 1 | `modos/lugar` |
| **UNKNOWN** | **160** | todo lo demás |

**El modo se declaró en 8 piezas de 168 (4.8 %).** `content_publications` no tiene columna `mode`, así que ni siquiera las piezas que sí lo tienen lo llevan a la base. Consecuencia: el experimento que la estrategia llama "la variable que se mide" no se puede leer, porque 160 piezas no declaran qué modo son. Un `pregunta` de 16 s no compite con un `documento` de 41 s: compiten 168 piezas indistinguibles.

---

## 7. Veredicto pieza por pieza

Regla aplicada: **ninguna pieza entra al calendario sin decir qué hueco llena**. "Porque ya está hecha" no es un motivo. Los tres veredictos significan:

- **PUBLICAR** — llena un hueco identificable de red, día o modo, y su tesis no está ya en el calendario de ese ciclo.
- **GUARDAR** — sirve como activo, plantilla o muestra de sistema, pero no ocupa un día.
- **RETIRAR** — duplica la tesis de otra pieza, no afirma nada, o está superada por una versión mejor.



### Reels · serie numerada (entrega / tandas A-F)
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `M1` | reel 40.1 s | 2026-12-09 | Esto no es un departamento: es un derecho con calendario | `derecho-calendario` | 3 · Pregunta correcta | UNKNOWN | CL1 | **PUBLICAR** | Ya publicado. Queda como pieza canónica de la tesis 1. |
| `03` | reel 25.3 s | 2026-12-12 | El contrato dice qué usas, cuándo y quién responde | `que-hay-en-el-documento` | 3 · Pregunta correcta | UNKNOWN | CL15 | **PUBLICAR** | Ya publicado. |
| `04` | reel 25.2 s | 2026-12-15 | Un año con tu Título se lee como calendario | `un-ano-con-tu-titulo` | 4 · Cómo se compara | UNKNOWN | CL2 | **RETIRAR** | Duplica la tesis 52 semanas (11, C3, X06). Superada por 11. |
| `05` | reel 31.3 s | 2026-12-17 | Bucerías se explica por su ubicación, no por una proyección | `por-que-bucerias` | 6 · El lugar | UNKNOWN | CL9 | **RETIRAR** | Duplica tanda-a-reel-04, que está agendado después y dice lo mismo con mejor evidencia. |
| `06` | reel 13.6 s | 2026-12-19 | El año tiene 52 semanas y tú usas dos | `dos-de-52` | 4 · Cómo se compara | UNKNOWN | CL2 | **RETIRAR** | 13.6 s no alcanza para la tesis; duplica 11. |
| `07` | reel 34.5 s | 2026-12-23 | Dos caminos: edificio completo o derecho con cuatro niveles | `cuatro-niveles` | 4 · Cómo se compara | UNKNOWN | CL10 | **PUBLICAR** | Única pieza que compara las dos opciones en el mismo encuadre. |
| `08` | reel 28.3 s | 2026-12-11 | El edificio lo opera el equipo, no el titular | `quien-administra` | 3 · Pregunta correcta | UNKNOWN | CL3 | **PUBLICAR** | Ya publicado. |
| `09` | reel 31.4 s | 2026-12-25 | Bucerías no tiene temporada baja: tiene meses distintos | `temporada-el-lugar` | 6 · El lugar | UNKNOWN | CL9 | **PUBLICAR** | Único reel del calendario con el lugar como tesis y no como paisaje. |
| `10` | reel 21.6 s | 2026-12-07 | Mito: si no lo usas no pasa nada; el gasto corre igual | `mito-no-lo-usas` | 5 · Límites | UNKNOWN | CL14 | **PUBLICAR** | Ya publicado. Ojo: el caption publicado dice «ponerlo en renta», que roza el ban. |
| `11` | reel 31.1 s | 2026-12-28 | Doce meses, un derecho que no se gasta | `dos-de-52` | 4 · Cómo se compara | UNKNOWN | CL2 | **PUBLICAR** | Mejor expresión de la tesis de calendario; se retiran 04, 06 y a2-02. |
| `12` | reel 29.9 s | 2026-12-30 | Un contrato no se firma en una tarde: cinco puntos con su hoja | `como-se-lee` | 3 · Pregunta correcta | UNKNOWN | CL15 | **RETIRAR** | Duplica a2-01; esta versión es más lenta y menos concreta. |
| `13` | reel 30.1 s | 2027-01-01 | ¿Esto es una renta disfrazada? No: es un derecho con reglas | `no-es-un-hotel` | 5 · Límites | UNKNOWN | CL6 | **PUBLICAR** | Única pieza que enfrenta la objeción con nombre propio. |
| `14` | reel 29.9 s | 2027-01-04 | El edificio cabe en una hoja y se lee antes de elegir | `como-se-lee` | 4 · Cómo se compara | UNKNOWN | CL13 | **PUBLICAR** | Único reel del plano del edificio. |
| `15` | reel 29.9 s | 2027-01-06 | Cuatro niveles, cuatro escalas: más tiempo, no más lujo | `cuatro-niveles` | 4 · Cómo se compara | UNKNOWN | CL10 | **RETIRAR** | Duplica 07 y C4 sin añadir una tesis nueva. |
| `16` | reel 29.9 s | 2027-01-08 | Cuando algo falla responde el equipo, por contrato | `quien-administra` | 3 · Pregunta correcta | UNKNOWN | CL3 | **RETIRAR** | Duplica 08, ya publicado. |
| `17` | reel 29.9 s | 2027-01-11 | Un mes en la operación: revisión, mantenimiento, llegadas y cuentas | `ritmo-de-un-titular` | 3 · Pregunta correcta | UNKNOWN | CL4 | **PUBLICAR** | Único reel que muestra la operación como ciclo mensual. |
| `18` | reel 28.0 s | 2027-01-13 | Mito y dato del departamento vacío | `mito-no-lo-usas` | 5 · Límites | UNKNOWN | CL14 | **RETIRAR** | Duplica 10, ya publicado. |
| `19` | reel 29.9 s | 2027-01-15 | Si algún día quieres salir, el contrato ya lo dice | `salida-prevista` | 3 · Pregunta correcta | UNKNOWN | CL5 | **PUBLICAR** | Único reel de salida del calendario. |

### Reels · tanda A
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `a-02` | reel 35.77 s | 2027-01-16 | La pregunta útil tiene tres partes: qué parte, reglas y salida | `—` | 3 · Pregunta correcta | UNKNOWN | CL12 | **PUBLICAR** | Mejor pieza de la pregunta correcta. |
| `a-03` | reel 32.47 s | 2027-01-19 | Esto no es cuenta de banco, no se vende en un día, no asegura ingreso | `no-es-un-hotel` | 5 · Límites | UNKNOWN | CL6 | **RETIRAR** | Tercera pieza de límites en tres semanas; 13 y b-04 ya lo dicen. |
| `a-04` | reel 34.27 s | 2027-01-21 | Bucerías se explica con una ubicación y un ritmo | `por-que-bucerias` | 6 · El lugar | UNKNOWN | CL9 | **PUBLICAR** | Mejor versión del lugar; sustituye a 05 y SV-05. |
| `a-05` | reel 36.00 s | 2027-01-23 | No decidir también cuesta: el plan se mueve solo | `excedente-parado` | 1 · El muro | UNKNOWN | CL8 | **PUBLICAR** | Única pieza del pilar 1 segundo ángulo en video. |

### Reels · huérfano (producido, nunca agendado)
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `p03` | reel 23.9 s | — | Bucerías no es Punta Mita: el proyecto es un edificio, no un complejo | `por-que-bucerias` | 6 · El lugar | UNKNOWN | CL9 | **PUBLICAR** | Huérfano: producido y nunca agendado. Única pieza que explica por qué es un edificio y no un complejo. |

### Reels · tanda A2
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `a2-01` | reel 37.27 s | 2027-02-04 | Un contrato tipo se lee de atrás: primero salidas y plazos | `como-se-lee` | 3 · Pregunta correcta | UNKNOWN | CL15 | **PUBLICAR** | Mejor pieza de lectura del contrato; sustituye a 12 y a pruebas/reel-documento. |
| `a2-02` | reel 35.53 s | 2027-02-06 | El calendario del titular define cuándo usas lo que adquiriste | `un-ano-con-tu-titulo` | 4 · Cómo se compara | UNKNOWN | CL2 | **RETIRAR** | Duplica 11 y C3. |
| `a2-03` | reel 35.20 s | 2027-02-09 | El edificio no se opera solo | `quien-administra` | 3 · Pregunta correcta | UNKNOWN | CL3 | **RETIRAR** | Duplica 08. |
| `a2-04` | reel 35.07 s | 2027-02-11 | Toda decisión necesita una salida escrita antes de entrar | `salida-prevista` | 3 · Pregunta correcta | UNKNOWN | CL5 | **RETIRAR** | Duplica 19 y doc-01. |
| `a2-05` | reel 36.23 s | 2027-02-13 | Un Título no es cuenta de banco ni ingreso mensual | `no-es-un-hotel` | 5 · Límites | UNKNOWN | CL6 | **RETIRAR** | Duplica 13 y b-04. |
| `a2-06` | reel 35.33 s | 2027-02-16 | Comparar sin plazo es comparar dos fotos | `—` | 4 · Cómo se compara | UNKNOWN | CL11 | **PUBLICAR** | Única pieza del pilar 4 en video. |
| `a2-07` | reel 35.03 s | 2027-02-18 | Tres puertas: enganche, mantenimiento y tiempo | `—` | 1 · El muro | UNKNOWN | CL7 | **PUBLICAR** | Mejor expresión del pilar 1; sustituye a pruebas/reel-corto y reel-largo. |

### Reels · tanda E (pruebas)
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `largo` | reel 70.73 s | 2027-01-24 | La propiedad completa dejó de cerrar | `—` | 1 · El muro | UNKNOWN | CL7 | **GUARDAR** | Pieza ancla de 70 s: fuera del formato 30-45. Sirve de fijado, no de calendario. |
| `corto` | reel 36.00 s | 2027-01-31 | Hay un muro en toda compra y no es una cifra | `—` | 1 · El muro | UNKNOWN | CL7 | **RETIRAR** | Duplica a2-07 con menos concreción. |
| `pruebas-doc` | reel 63.73 s | 2027-02-07 | El recorrido del expediente, hoja por hoja | `que-hay-en-el-documento` | 3 · Pregunta correcta | UNKNOWN | CL15 | **GUARDAR** | Versión de 63 s de a2-01; no entra al calendario. |

### Reels · modos (validación)
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `modo-doc` | reel 41.80 s | — | Así se ve la hoja de salida | `que-hay-en-el-documento` | 3 · Pregunta correcta | documento | CL15 | **GUARDAR** | Muestra de modo. No está agendada. |
| `modo-preg` | reel 16.00 s | — | ¿Cuándo deja de ser prudencia y empieza a ser miedo? | `decision-postergada` | 2 · Costo de no decidir | pregunta | — | **PUBLICAR** | Única pieza del modo pregunta en todo el inventario. |
| `modo-contr` | reel 25.20 s | — | El título dice qué tienes; el contrato cómo se usa; la gobernanza quién decide | `como-se-lee` | 3 · Pregunta correcta | contraste | CL15 | **GUARDAR** | Muestra de modo con tres tesis dentro; no cumple una tesis por pieza. |
| `modo-lugar` | reel 30.60 s | — | Bucerías, media tarde | `por-que-bucerias` | 6 · El lugar | lugar | CL9 | **GUARDAR** | Sin fotografía real del pueblo; espera material de Bucerías. |

### Reels · tanda real (modo documento)
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `doc-01` | reel 26.70 s | — | La salida está prevista en el mismo documento que la entrada | `salida-prevista` | 3 · Pregunta correcta | documento | CL5 | **PUBLICAR** | Mejor expresión de salida: 26 s, 74 % de voz. |
| `doc-02` | reel 27.17 s | — | El edificio lo opera un equipo con nombre | `quien-administra` | 3 · Pregunta correcta | documento | CL3 | **RETIRAR** | Duplica 08 ya publicado; mejora la factura, no la tesis. |
| `doc-03` | reel 26.43 s | — | De 52 semanas, dos se ocupan en decidir | `dos-de-52` | 4 · Cómo se compara | documento | CL2 | **RETIRAR** | Duplica 11 y C3. |
| `doc-04` | reel 26.27 s | — | Primero se lee el documento; la conversación viene después | `documento-antes-que-conversacion` | 3 · Pregunta correcta | documento | CL15 | **PUBLICAR** | Única pieza con esa tesis como afirmación principal. |

### Historias · video S01-S05
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `story-01` | story 14.4 s | 2026-12-06 | UNKNOWN: sin copy en el repo ni caption en la base | `—` | — | UNKNOWN | UNK | **GUARDAR** | No se puede clasificar sin inventar. |
| `story-02` | story 12.5 s | 2026-12-08 | UNKNOWN: sin copy en el repo ni caption en la base | `—` | — | UNKNOWN | UNK | **GUARDAR** | No se puede clasificar sin inventar. |
| `story-03` | story 11.8 s | 2026-12-10 | UNKNOWN: sin copy en el repo ni caption en la base | `—` | — | UNKNOWN | UNK | **GUARDAR** | No se puede clasificar sin inventar. |
| `story-04` | story 11.6 s | 2026-12-12 | UNKNOWN: sin copy en el repo ni caption en la base | `—` | — | UNKNOWN | UNK | **GUARDAR** | No se puede clasificar sin inventar. |
| `story-05` | story 10.6 s | 2026-12-14 | UNKNOWN: sin copy en el repo ni caption en la base | `—` | — | UNKNOWN | UNK | **GUARDAR** | No se puede clasificar sin inventar. |

### Historias · video SV-01..12
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `SV-01` | story 12.0 s | 2026-12-15 | No es un departamento: es un derecho con calendario | `derecho-calendario` | 3 · Pregunta correcta | UNKNOWN | CL1 | **RETIRAR** | Duplica M1 y X03; misma tesis en tres canales. |
| `SV-02` | story 12.0 s | 2026-12-16 | El equipo opera; el titular no | `quien-administra` | 3 · Pregunta correcta | UNKNOWN | CL3 | **RETIRAR** | Duplica 08. |
| `SV-03` | story 12.0 s | 2026-12-17 | Una misma idea, cuatro calendarios | `cuatro-niveles` | 4 · Cómo se compara | UNKNOWN | CL10 | **RETIRAR** | Duplica C4 y 07. |
| `SV-04` | story 12.0 s | 2026-12-18 | 52 semanas, un derecho: no todas se usan igual | `dos-de-52` | 4 · Cómo se compara | UNKNOWN | CL2 | **RETIRAR** | Duplica SV-09 casi palabra por palabra. |
| `SV-05` | story 12.0 s | 2026-12-19 | Bucerías, Riviera Nayarit: a pasos del mar | `por-que-bucerias` | 6 · El lugar | UNKNOWN | CL9 | **RETIRAR** | Duplica a-04 y 09. |
| `SV-06` | story 12.0 s | 2026-12-20 | Todo está escrito antes de firmar | `documento-antes-que-conversacion` | 3 · Pregunta correcta | UNKNOWN | CL15 | **RETIRAR** | Duplica a2-01 y doc-04. |
| `SV-07` | story 12.0 s | 2026-12-21 | Cuatro niveles, un derecho: elige por uso | `cuatro-niveles` | 4 · Cómo se compara | UNKNOWN | CL10 | **RETIRAR** | Duplica SV-03: misma tesis, mismo visual, cuatro días después. |
| `SV-08` | story 12.0 s | 2026-12-22 | El edificio en una hoja: se lee antes de elegir | `como-se-lee` | 4 · Cómo se compara | UNKNOWN | CL13 | **RETIRAR** | Duplica 14. |
| `SV-09` | story 12.0 s | 2026-12-23 | 52 semanas, un calendario: no todas se usan igual | `dos-de-52` | 4 · Cómo se compara | UNKNOWN | CL2 | **RETIRAR** | Duplica SV-04. |
| `SV-10` | story 12.0 s | 2026-12-24 | ¿Es una renta? No: es un derecho escrito | `no-es-un-hotel` | 5 · Límites | UNKNOWN | CL6 | **RETIRAR** | Duplica 13 y X09. |
| `SV-11` | story 12.0 s | 2026-12-25 | El equipo trabaja, tú usas tu calendario | `ritmo-de-un-titular` | 3 · Pregunta correcta | UNKNOWN | CL4 | **PUBLICAR** | Única historia con la operación como tesis; llena un hueco real. |
| `SV-12` | story 12.0 s | 2026-12-26 | El contrato define la salida antes de entrar | `salida-prevista` | 3 · Pregunta correcta | UNKNOWN | CL5 | **RETIRAR** | Duplica 19. |

### Historias · PNG tanda D
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `s01` | story png | 2026-12-27 | El enganche no es el único número | `—` | 1 · El muro | UNKNOWN | CL7 | **PUBLICAR** | Pilar 1 en formato historia; no está en ningún otro canal esa semana. |
| `s02` | story png | 2026-12-28 | ¿Qué te detiene: el enganche, el mantenimiento o la duda? | `—` | 1 · El muro | UNKNOWN | CL7 | **RETIRAR** | Misma tesis que s01, un día después. |
| `s03` | story png | 2026-12-29 | ¿Qué pregunta te haces antes de comprar? | `—` | 3 · Pregunta correcta | UNKNOWN | CL12 | **PUBLICAR** | Pregunta abierta; no afirma tesis duplicada. |
| `s04` | story png | 2026-12-30 | El dinero quieto también decide | `excedente-parado` | 2 · Costo de no decidir | UNKNOWN | CL8 | **PUBLICAR** | Única pieza del pilar 2 en historia. |
| `s05` | story png | 2026-12-31 | Así se ve el calendario del titular | `un-ano-con-tu-titulo` | 1 · El muro | UNKNOWN | CL2 | **RETIRAR** | Duplica C3 y 11. |
| `s06` | story png | 2027-01-01 | No es liquidez diaria. No es ingreso asegurado. | `no-es-un-hotel` | 5 · Límites | UNKNOWN | CL6 | **PUBLICAR** | Límites en formato historia; el pilar 5 es el que da credibilidad. |
| `s07` | story png | 2027-01-02 | Dos opciones, las mismas columnas | `—` | 4 · Cómo se compara | UNKNOWN | CL11 | **PUBLICAR** | Único pilar 4 en historia. |
| `s08` | story png | 2027-01-03 | El expediente llega completo, no por partes | `documento-antes-que-conversacion` | 5 · Límites | UNKNOWN | CL15 | **RETIRAR** | Duplica a2-01 y X17. |
| `s09` | story png | 2027-01-04 | Bucerías se explica por su ritmo | `por-que-bucerias` | 6 · El lugar | UNKNOWN | CL9 | **PUBLICAR** | Lugar con tesis propia. |
| `s10` | story png | 2027-01-05 | ¿Qué parte, con qué reglas, con qué salida? | `—` | 3 · Pregunta correcta | UNKNOWN | CL12 | **PUBLICAR** | Pregunta central del sistema, en historia. |
| `s11` | story png | 2027-01-06 | Quién firma aparece en el expediente | `quien-firma` | 3 · Pregunta correcta | UNKNOWN | CL15 | **RETIRAR** | Duplica X13 y a2-01. |
| `s12` | story png | 2027-01-07 | Dos de 52 semanas se ocupan en decidir | `dos-de-52` | 1 · El muro | UNKNOWN | CL2 | **RETIRAR** | Duplica 11 y s05. |
| `e1` | story png | 2027-01-08 | La salida está escrita antes de entrar | `salida-prevista` | 3 · Pregunta correcta | UNKNOWN | CL5 | **RETIRAR** | Duplica doc-01 y 19. |
| `e2` | story png | 2027-01-09 | Firma el titular, responde el equipo | `quien-administra` | 3 · Pregunta correcta | UNKNOWN | CL3 | **RETIRAR** | Duplica 08. |
| `e3` | story png | 2027-01-10 | Cada año se revisa el mismo documento | `documento-antes-que-conversacion` | 3 · Pregunta correcta | UNKNOWN | CL15 | **RETIRAR** | Duplica x-manual-21 y doc-04. |
| `e4` | story png | 2027-01-11 | ¿Qué le falta al expediente que ya tienes? | `—` | 3 · Pregunta correcta | UNKNOWN | CL15 | **PUBLICAR** | Pregunta que no afirma nada y abre conversación. |

### Carruseles
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `C2` | carousel 8 placas | 2026-12-13 | Cómo se lee un Título de Propiedad, en ocho placas | `como-se-lee` | 3 · Pregunta correcta | UNKNOWN | CL15 | **RETIRAR** | Duplica a2-01; el carrusel es para pilares 2, 4 y 5 según la estrategia. |
| `C3` | carousel 8 placas | 2026-12-20 | El año completo: 52 semanas, un derecho | `dos-de-52` | 4 · Cómo se compara | UNKNOWN | CL2 | **RETIRAR** | Duplica 11 y 04; el pilar 2 y el 4 ya tienen carrusel. |
| `C4` | carousel 8 placas | 2026-12-27 | Cuatro niveles, cuatro calendarios, se elige por uso | `cuatro-niveles` | 4 · Cómo se compara | UNKNOWN | CL10 | **PUBLICAR** | Mejor formato largo para la tesis de niveles. |
| `C5` | carousel 8 placas | 2027-01-03 | Ficha del edificio: sótano, planta baja, niveles y terraza | `como-se-lee` | 4 · Cómo se compara | UNKNOWN | CL13 | **PUBLICAR** | Única ficha técnica del edificio. |
| `b-02` | carousel 6 placas | — | El dinero quieto también decide | `excedente-parado` | 2 · Costo de no decidir | UNKNOWN | CL8 | **PUBLICAR** | Carrusel del pilar 2, como pide la estrategia. |
| `b-03` | carousel 6 placas | — | Sin calendario no hay comparación | `—` | 4 · Cómo se compara | UNKNOWN | CL11 | **PUBLICAR** | Carrusel del pilar 4. |
| `b-04` | carousel 6 placas | — | Lo que esto no es | `no-es-un-hotel` | 5 · Límites | UNKNOWN | CL6 | **PUBLICAR** | Carrusel del pilar 5, el que da credibilidad. |
| `b-05` | carousel 6 placas | — | El muro, en tres números que no son cifras | `—` | 1 · El muro | UNKNOWN | CL7 | **PUBLICAR** | Carrusel del pilar 1. |

### Tarjetas de X (assets)
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `pandoras-01` | card | — | Un ecosistema, no un producto | `—` | — | UNKNOWN | OTRA | **GUARDAR** | Otra marca (Pandora's), no S'Narai; no llena hueco de este calendario. |
| `pandoras-02` | card | — | Tras frentes, una misma disciplina | `—` | — | UNKNOWN | OTRA | **GUARDAR** | Otra marca. |
| `pandoras-03` | card | — | Documentamos, operamos y registramos | `—` | — | UNKNOWN | OTRA | **GUARDAR** | Otra marca. |
| `pandoras-04` | card | — | Si no está escrito, no existe | `—` | — | UNKNOWN | OTRA | **GUARDAR** | Otra marca; misma frase que X04. |
| `narai-01` | card | — | Un Título de Propiedad es un derecho con calendario | `derecho-calendario` | 3 · Pregunta correcta | UNKNOWN | CL1 | **GUARDAR** | Asset de X03, no pieza de calendario. |
| `narai-02` | card | — | 52 semanas: un derecho que no se gasta | `dos-de-52` | 4 · Cómo se compara | UNKNOWN | CL2 | **GUARDAR** | Asset de X06. |
| `narai-03` | card | — | Todo el edificio, en una hoja | `como-se-lee` | 4 · Cómo se compara | UNKNOWN | CL13 | **GUARDAR** | Asset de X13. |
| `narai-04` | card | — | No es una promesa: es una cláusula | `documento-antes-que-conversacion` | 3 · Pregunta correcta | UNKNOWN | CL15 | **GUARDAR** | Asset de X04. |

### Posts de X · serie X01-X20
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `X01` | post X | 2026-12-07 | Un ecosistema, no un producto | `—` | — | UNKNOWN | OTRA | **RETIRAR** | Marca Pandora's; superado por x-manual-01..24 en el calendario S'Narai. |
| `X02` | post X | 2026-12-07 | Tres frentes: identidad, operación y prueba | `—` | — | UNKNOWN | OTRA | **RETIRAR** | Marca Pandora's; sin hueco en el calendario. |
| `X03` | post X | 2026-12-07 | Un Título de Propiedad es un derecho con calendario | `derecho-calendario` | 3 · Pregunta correcta | UNKNOWN | CL1 | **RETIRAR** | Publicado, pero superado por x-manual-01 (misma tesis, mejor copy). |
| `X04` | post X | 2026-12-08 | No es una promesa: es una cláusula | `documento-antes-que-conversacion` | 3 · Pregunta correcta | UNKNOWN | CL15 | **RETIRAR** | Superado por x-manual-12. |
| `X05` | post X | 2026-12-09 | Cómo se lee un Título de Propiedad, en cinco pasos | `como-se-lee` | 3 · Pregunta correcta | UNKNOWN | CL15 | **RETIRAR** | Superado por x-manual-10 (seis puntos, misma tesis). |
| `X06` | post X | 2026-12-10 | 52 semanas: un derecho que no se gasta | `dos-de-52` | 4 · Cómo se compara | UNKNOWN | CL2 | **RETIRAR** | Superado por x-manual-06. |
| `X07` | post X | 2026-12-10 | El lugar cambia, el derecho no | `temporada-el-lugar` | 6 · El lugar | UNKNOWN | CL9 | **RETIRAR** | Superado por x-manual-08. |
| `X08` | post X | 2026-12-11 | Cuatro niveles, cuatro calendarios | `cuatro-niveles` | 4 · Cómo se compara | UNKNOWN | CL10 | **RETIRAR** | Superado por x-manual-07. |
| `X09` | post X | 2026-12-12 | ¿Esto es una renta disfrazada? | `no-es-un-hotel` | 5 · Límites | UNKNOWN | CL6 | **RETIRAR** | Superado por x-manual-16. |
| `X10` | post X | 2026-12-13 | Quién opera el edificio: el equipo, no el titular | `quien-administra` | 3 · Pregunta correcta | UNKNOWN | CL3 | **RETIRAR** | Superado por x-manual-02. |
| `X11` | post X | 2026-12-14 | Si no está escrito, no existe | `documento-antes-que-conversacion` | 3 · Pregunta correcta | UNKNOWN | CL15 | **RETIRAR** | Superado por x-manual-12. |
| `X12` | post X | 2026-12-15 | El año de un titular, en cuatro momentos | `un-ano-con-tu-titulo` | 4 · Cómo se compara | UNKNOWN | CL2 | **RETIRAR** | Superado por x-manual-11. |
| `X13` | post X | 2026-12-16 | Todo el edificio en una hoja | `como-se-lee` | 4 · Cómo se compara | UNKNOWN | CL13 | **RETIRAR** | Superado por x-manual-19. |
| `X14` | post X | 2026-12-17 | El mito del departamento vacío | `mito-no-lo-usas` | 5 · Límites | UNKNOWN | CL14 | **RETIRAR** | Superado por x-manual-09. |
| `X15` | post X | 2026-12-18 | Cómo se decide, sin prisa | `decision-postergada` | 2 · Costo de no decidir | UNKNOWN | — | **RETIRAR** | Superado por x-manual-24 y post-20. |
| `X16` | post X | 2026-12-19 | Bucerías no tiene temporada baja | `temporada-el-lugar` | 6 · El lugar | UNKNOWN | CL9 | **RETIRAR** | Superado por x-manual-22. |
| `X17` | post X | 2026-12-20 | El contrato se lee antes de firmar, no después | `documento-antes-que-conversacion` | 3 · Pregunta correcta | UNKNOWN | CL15 | **RETIRAR** | Superado por x-manual-12. |
| `X18` | post X | 2026-12-21 | Doce meses: un derecho que no se congela | `dos-de-52` | 4 · Cómo se compara | UNKNOWN | CL2 | **RETIRAR** | Superado por x-manual-06. |
| `X19` | post X | 2026-12-22 | ¿Y si algún día quiero salir? | `salida-prevista` | 3 · Pregunta correcta | UNKNOWN | CL5 | **RETIRAR** | Superado por x-manual-14. |
| `X20` | post X | 2026-12-23 | Si quieres el documento, comenta SNARAI | `—` | — | UNKNOWN | — | **RETIRAR** | No afirma ninguna tesis: ocupa el slot de una idea. |

### Posts de X · x-manual-01..24
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `xm01` | post X | 2026-12-24 | Un Título no es promesa de ingreso: es un derecho con fechas | `derecho-calendario` | 3 · Pregunta correcta | UNKNOWN | CL1 | **PUBLICAR** | Canónico del banco. |
| `xm02` | post X | 2026-12-25 | Antes de firmar, pregunta quién opera el edificio | `quien-administra` | 3 · Pregunta correcta | UNKNOWN | CL3 | **PUBLICAR** | Canónico del banco. |
| `xm03` | post X | 2026-12-26 | El contrato tipo dice qué se transmite, por cuánto y cómo se sale | `que-hay-en-el-documento` | 3 · Pregunta correcta | UNKNOWN | CL15 | **PUBLICAR** | Canónico del banco. |
| `xm04` | post X | 2026-12-27 | El primer año se lee como calendario, no como cuenta | `un-ano-con-tu-titulo` | 4 · Cómo se compara | UNKNOWN | CL2 | **PUBLICAR** | Canónico del banco. |
| `xm05` | post X | 2026-12-28 | Bucerías se explica por ubicación, ritmo y lo ya construido | `por-que-bucerias` | 6 · El lugar | UNKNOWN | CL9 | **PUBLICAR** | Canónico del banco. |
| `xm06` | post X | 2026-12-29 | De 52 semanas, dos se ocupan en decidir | `dos-de-52` | 4 · Cómo se compara | UNKNOWN | CL2 | **PUBLICAR** | Canónico del banco. |
| `xm07` | post X | 2026-12-30 | Cuatro niveles, cada uno con su calendario | `cuatro-niveles` | 4 · Cómo se compara | UNKNOWN | CL10 | **PUBLICAR** | Canónico del banco. |
| `xm08` | post X | 2026-12-31 | La temporada no cambia el derecho; cambia cómo se vive el lugar | `temporada-el-lugar` | 6 · El lugar | UNKNOWN | CL9 | **PUBLICAR** | Canónico del banco. |
| `xm09` | post X | 2027-01-01 | Mito: si no lo usas, se pierde | `mito-no-lo-usas` | 5 · Límites | UNKNOWN | CL14 | **PUBLICAR** | Canónico del banco. |
| `xm10` | post X | 2027-01-02 | Un Título se lee en seis puntos, en orden | `como-se-lee` | 3 · Pregunta correcta | UNKNOWN | CL15 | **PUBLICAR** | Canónico del banco. |
| `xm11` | post X | 2027-01-03 | El año completo cabe en una hoja | `el-ano-completo` | 4 · Cómo se compara | UNKNOWN | CL2 | **RETIRAR** | Repite xm04 dentro de la misma serie: una tesis por ciclo. |
| `xm12` | post X | 2027-01-04 | Primero se lee el documento; la conversación viene después | `documento-antes-que-conversacion` | 3 · Pregunta correcta | UNKNOWN | CL15 | **PUBLICAR** | Canónico del banco. |
| `xm13` | post X | 2027-01-05 | Quién firma, ante quién y con qué evidencia | `quien-firma` | 3 · Pregunta correcta | UNKNOWN | CL15 | **PUBLICAR** | Canónico del banco. |
| `xm14` | post X | 2027-01-06 | La salida está prevista en el mismo documento | `salida-prevista` | 3 · Pregunta correcta | UNKNOWN | CL5 | **PUBLICAR** | Canónico del banco. |
| `xm15` | post X | 2027-01-07 | Las dudas reales son siempre tres: qué es, cuánto dura y cómo se sale | `preguntas-frecuentes-bucerias` | 3 · Pregunta correcta | UNKNOWN | CL12 | **PUBLICAR** | Canónico del banco. |
| `xm16` | post X | 2027-01-08 | Esto no es una reserva: es un derecho sobre un inmueble | `no-es-un-hotel` | 5 · Límites | UNKNOWN | CL6 | **PUBLICAR** | Canónico del banco. |
| `xm17` | post X | 2027-01-09 | El expediente se entrega completo | `expediente-completo` | 3 · Pregunta correcta | UNKNOWN | CL15 | **PUBLICAR** | Canónico del banco. |
| `xm18` | post X | 2027-01-10 | Un titular compra un ritmo conocido | `ritmo-de-un-titular` | 3 · Pregunta correcta | UNKNOWN | CL4 | **PUBLICAR** | Canónico del banco. |
| `xm19` | post X | 2027-01-11 | El plano no es decoración: es la prueba | `como-se-lee` | 4 · Cómo se compara | UNKNOWN | CL13 | **PUBLICAR** | Tesis nueva, no está en el banco. |
| `xm20` | post X | 2027-01-12 | Un derecho sin calendario es una intención | `derecho-calendario` | 3 · Pregunta correcta | UNKNOWN | CL1 | **RETIRAR** | Repite xm01 dentro de la misma serie. |
| `xm21` | post X | 2027-01-13 | La transparencia es poder abrir el documento | `documento-antes-que-conversacion` | 3 · Pregunta correcta | UNKNOWN | CL15 | **PUBLICAR** | Tesis nueva, no está en el banco. |
| `xm22` | post X | 2027-01-14 | Bucerías cambia por temporada; el derecho no | `temporada-el-lugar` | 6 · El lugar | UNKNOWN | CL9 | **RETIRAR** | Repite xm08 dentro de la misma serie. |
| `xm23` | post X | 2027-01-15 | Si el documento tiene hoja de salida, léela primero | `salida-prevista` | 3 · Pregunta correcta | UNKNOWN | CL5 | **PUBLICAR** | Tesis nueva, no está en el banco. |
| `xm24` | post X | 2027-01-16 | Un expediente completo no quita dudas: las vuelve concretas | `—` | 3 · Pregunta correcta | UNKNOWN | CL15 | **PUBLICAR** | Tesis nueva, no está en el banco. |

### Posts de X · tanda C (7 hilos)
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `tc01` | post X | 2027-01-16 | El muro: enganche, mantenimiento y tiempo se rompen juntos | `—` | 1 · El muro | UNKNOWN | CL7 | **PUBLICAR** | Hilo del pilar 1. |
| `tc02` | post X | 2027-01-17 | El dinero quieto tampoco es neutral | `excedente-parado` | 2 · Costo de no decidir | UNKNOWN | CL8 | **PUBLICAR** | Hilo del pilar 2. |
| `tc03` | post X | 2027-01-18 | La pregunta es qué parte, con qué reglas y con qué salida | `—` | 3 · Pregunta correcta | UNKNOWN | CL12 | **PUBLICAR** | Hilo del pilar 3. |
| `tc04` | post X | 2027-01-19 | Comparar sin calendario es comparar dos fotos | `—` | 4 · Cómo se compara | UNKNOWN | CL11 | **PUBLICAR** | Hilo del pilar 4. |
| `tc05` | post X | 2027-01-20 | No es liquidez diaria ni ingreso asegurado | `no-es-un-hotel` | 5 · Límites | UNKNOWN | CL6 | **PUBLICAR** | Hilo del pilar 5. |
| `tc06` | post X | 2027-01-21 | Bucerías se explica por dónde está y cómo se vive | `por-que-bucerias` | 6 · El lugar | UNKNOWN | CL9 | **PUBLICAR** | Hilo del pilar 6. |
| `tc07` | post X | 2027-01-22 | Dos de 52 semanas se ocupan en decidir | `dos-de-52` | 1 · El muro | UNKNOWN | CL2 | **PUBLICAR** | Hilo del pilar 1, ángulo calendario. |

### Posts de X · tanda C (21 posts)
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `tcp01` | post X | 2027-01-23 | La cuenta se rompe cuando el ingreso baja y el compromiso sigue | `—` | 1 · El muro | UNKNOWN | CL7 | **RETIRAR** | Duplica xm01..xm24 sin aportar tesis nueva. |
| `tcp02` | post X | 2027-01-24 | Esperar noticias mejores también es una postura | `excedente-parado` | 2 · Costo de no decidir | UNKNOWN | CL8 | **RETIRAR** | Duplica xm 2; superado por el hilo tc02. |
| `tcp03` | post X | 2027-01-25 | Antes de preguntar cuánto, pregunta cuánto tiempo | `—` | 3 · Pregunta correcta | UNKNOWN | CL12 | **RETIRAR** | Duplica tc03. |
| `tcp04` | post X | 2027-01-26 | Comparar sin el mismo horizonte es elegir la que suena mejor | `—` | 4 · Cómo se compara | UNKNOWN | CL11 | **RETIRAR** | Duplica tc04. |
| `tcp05` | post X | 2027-01-27 | No se vende en un día ni se usa cuando quieras | `no-es-un-hotel` | 5 · Límites | UNKNOWN | CL6 | **RETIRAR** | Duplica tc05. |
| `tcp06` | post X | 2027-01-28 | Bucerías compite por mercado, escuela y calle | `por-que-bucerias` | 6 · El lugar | UNKNOWN | CL9 | **RETIRAR** | Duplica tc06. |
| `tcp07` | post X | 2027-01-29 | El enganche se junta una vez; el mantenimiento llega cada mes | `—` | 1 · El muro | UNKNOWN | CL7 | **RETIRAR** | Duplica tc01. |
| `tcp08` | post X | 2027-01-30 | Cinco años de indecisión son una conversación repetida | `excedente-parado` | 2 · Costo de no decidir | UNKNOWN | CL8 | **RETIRAR** | Duplica tc02. |
| `tcp09` | post X | 2027-01-31 | Tres preguntas que sí se contestan por escrito | `—` | 3 · Pregunta correcta | UNKNOWN | CL12 | **RETIRAR** | Duplica tc03. |
| `tcp10` | post X | 2027-02-01 | Dos columnas bastan para empezar | `—` | 4 · Cómo se compara | UNKNOWN | CL11 | **RETIRAR** | Duplica tc04. |
| `tcp11` | post X | 2027-02-02 | Todo derecho tiene borde | `no-es-un-hotel` | 5 · Límites | UNKNOWN | CL6 | **RETIRAR** | Duplica tc05. |
| `tcp12` | post X | 2027-02-03 | Bucerías está donde todavía se puede vivir todo el año | `por-que-bucerias` | 6 · El lugar | UNKNOWN | CL9 | **RETIRAR** | Duplica tc06. |
| `tcp13` | post X | 2027-02-04 | Dos personas, una hoja de cálculo y una cifra que no baja | `—` | 1 · El muro | UNKNOWN | CL7 | **RETIRAR** | Duplica tc01. |
| `tcp14` | post X | 2027-02-05 | El dinero quieto tiene un costo que tampoco se admite | `excedente-parado` | 2 · Costo de no decidir | UNKNOWN | CL8 | **RETIRAR** | Duplica tc02. |
| `tcp15` | post X | 2027-02-06 | Si la decisión no cabe en una mesa, no está lista | `—` | 3 · Pregunta correcta | UNKNOWN | CL12 | **RETIRAR** | Duplica tc03. |
| `tcp16` | post X | 2027-02-07 | Cambiar de hoja es la forma más común de comparar mal | `—` | 4 · Cómo se compara | UNKNOWN | CL11 | **RETIRAR** | Duplica tc04. |
| `tcp17` | post X | 2027-02-08 | Un producto sin límites no tiene forma | `no-es-un-hotel` | 5 · Límites | UNKNOWN | CL6 | **RETIRAR** | Duplica tc05. |
| `tcp18` | post X | 2027-02-09 | Martes por la mañana en Bucerías | `por-que-bucerias` | 6 · El lugar | UNKNOWN | CL9 | **RETIRAR** | Duplica tc06. |
| `tcp19` | post X | 2027-02-10 | Nadie compra completo por impulso | `—` | 1 · El muro | UNKNOWN | CL7 | **RETIRAR** | Duplica tc01. |
| `tcp20` | post X | 2027-02-11 | La pregunta que ayuda no es la que tranquiliza | `—` | 3 · Pregunta correcta | UNKNOWN | CL12 | **RETIRAR** | Duplica tc03. |
| `tcp21` | post X | 2027-02-12 | Un lugar se elige por lo que pasa un martes | `por-que-bucerias` | 6 · El lugar | UNKNOWN | CL9 | **RETIRAR** | Duplica tc06. |

### Posts de X · tanda C2 (6 hilos)
| Pieza | Formato / duración | Fecha | Tesis que afirma | Banco (id más cercano) | Pilar | Modo | Cluster | Veredicto | Hueco que llena o motivo del retiro |
|---|---|---|---|---|---|---|---|---|---|
| `c2x01` | post X | 2027-02-13 | Un contrato tipo se lee por partes: firma, transmisión, uso y final | `como-se-lee` | 3 · Pregunta correcta | UNKNOWN | CL15 | **RETIRAR** | Duplica el reel a2-01 en el mismo ciclo. |
| `c2x02` | post X | 2027-02-14 | El calendario del titular es parte del documento | `un-ano-con-tu-titulo` | 4 · Cómo se compara | UNKNOWN | CL2 | **RETIRAR** | Duplica el reel a2-02. |
| `c2x03` | post X | 2027-02-15 | Operar es mantener funcionando | `quien-administra` | 3 · Pregunta correcta | UNKNOWN | CL3 | **RETIRAR** | Duplica el reel a2-03. |
| `c2x04` | post X | 2027-02-16 | Una salida prevista no es una promesa de venta | `salida-prevista` | 3 · Pregunta correcta | UNKNOWN | CL5 | **RETIRAR** | Duplica el reel a2-04. |
| `c2x05` | post X | 2027-02-17 | Un Título no es cuenta de banco | `no-es-un-hotel` | 5 · Límites | UNKNOWN | CL6 | **RETIRAR** | Duplica el reel a2-05. |
| `c2x06` | post X | 2027-02-18 | Se puede comparar sin cifras con las mismas columnas | `—` | 4 · Cómo se compara | UNKNOWN | CL11 | **RETIRAR** | Duplica el reel a2-06. |

### 7.1 Resumen del veredicto

| Veredicto | Reels | Historias | Carruseles | Tarjetas | X | Total |
|---|---|---|---|---|---|---|
| PUBLICAR | 21 | 9 | 6 | 0 | 28 | 64 |
| GUARDAR | 5 | 5 | 0 | 8 | 0 | 18 |
| RETIRAR | 15 | 19 | 2 | 0 | 50 | 86 |
| **Total** | 41 | 33 | 8 | 8 | 78 | 168 |

---

## 8. Las cinco piezas que retiraría primero

Elegidas por impacto: cada una quita una repetición que el dueño ya notó.

| # | Pieza | Fecha | Por qué se retira |
|---|---|---|---|
| 1 | `historias/video/s-niveles.mp4` (SV-07, 12 s) | 2026-12-20 | Dice lo mismo que `s-cuatro-niveles.mp4` (SV-03, 16 dic): "cuatro niveles, un derecho, elige por uso". Misma tesis, mismo visual `columns`, **4 días de diferencia**. Es el caso más literal de "replicamos cosas". |
| 2 | `tanda-a2/reel-02.mp4` (35.5 s) | 2027-02-06 | "El calendario del titular" es la tesis de las 52 semanas, que ya está en `11` (28 dic), `C3` (20 dic), `04` (15 dic), `X06` y `X18`. **19 piezas** comparten esa tesis. |
| 3 | `carruseles/c3-ano/` (8 PNG) | 2026-12-20 | "El año completo" duplica `11` y `04` y ocupa el carrusel que la estrategia reserva para pilares 2, 4 y 5. El pilar 4 ya tiene `b-03`; el 2 y el 5, `b-02` y `b-04`. |
| 4 | `tanda-a2/reel-05.mp4` (36.2 s) | 2027-02-13 | Tercera pieza de límites en 25 días: `tanda-a/reel-03` (19 ene) → `tanda-b/carrusel-04` (29 ene) → esta. La tesis "no es cuenta de banco" aparece **13 veces**. |
| 5 | `x_posts` serie `X20` | 2026-12-23 | "Si quieres el documento, comenta SNARAI": no afirma ninguna tesis, ocupa el slot diario de una idea. El CTA ya está en cada reel y en cada cierre de carrusel. |

**Siguiente en la lista, si se quiere endurecer el veredicto:** `pruebas/reel-corto.mp4` (36 s) dice exactamente lo mismo que `a2-07` con menos concreción, y `SV-04`/`SV-09` son la misma historia contada dos veces en seis días.

---

## 9. Qué falta para no volver a producir de más

### 9.1 La regla: una tesis por pieza y por ciclo

```text
1 tesis   = 1 fila del banco (topic-bank.ts), con id
1 ciclo   = 30 días
1 pieza   = 1 tesis × 1 formato × 1 modo declarado

Antes de producir:
  ¿qué tesis del banco afirma?        si no hay id → no se produce
  ¿qué modo es?                       si no hay modo → no entra al experimento
  ¿ya salió esta tesis en 30 días?    si sí → no se produce; se reutiliza o se calla
  ¿qué hueco llena?                   red + día + modo; si no → no se agenda
```

Aplicado a este corpus: de 168 artefactos quedarían **64 publicables**. Con un post diario de X y unas 5 piezas de IG por semana, 64 piezas cubren un ciclo de 30-35 días sin repetir tesis.

### 9.2 Los cuatro gates que faltan

| Gate | Qué evita | Dónde vive hoy | Estado |
|---|---|---|---|
| **Tesis obligatoria** | producir sin `id` de banco | `topic-bank.ts` tiene el banco, pero el seeder no lo exige | 🔵 especificado, no aplicado |
| **Modo en la fila** | no poder comparar formatos | no existe columna `mode` | ❌ falta |
| **Unicidad por ciclo** | el mismo tema dos veces en 30 días | no existe | ❌ falta |
| **Hueco declarado** | "porque ya está hecho" | no existe | ❌ falta |

### 9.3 Lo que hay que arreglar antes del 13 de diciembre

| # | Acción | Por qué |
|---|---|---|
| 1 | Añadir `mode` y `topic_id` a `content_publications` y `x_posts` | sin eso, ni el calendario ni la métrica saben qué se está midiendo |
| 2 | Frenar las 65 publicaciones pendientes de IG y las 69 de X hasta pasar el gate de unicidad | están `approved = true` desde el 9 de diciembre y empiezan mañana |
| Corregir `approved` y `approved_by` | 58 filas están aprobadas sin aprobador; 69 llevan una nota de bloque del 9 dic y 24 posts, «autorización en sesión» |
| 4 | Unificar `out/entrega`, `out/tandas` y `out/historias` | 35 archivos son copias exactas; además faltan 4 historias del calendario en la base (`SER-c5 05..08`). El supuesto +1 día es un artefacto de lectura en UTC, no un error de datos (§3.4) |
| 5 | Producir las 5 tesis del banco sin pieza | 4 de ellas son el ángulo del dueño de negocio; la quinta es la pieza semanal que el sistema promete |

---

## 10. Evidencia y verificación

| Claim | Evidencia | Sello | Estado |
|---|---|---|---|
| 168 artefactos | suma de tablas 2.1, 2.2 y 3.2, sin contar copias byte-idénticas | [MEDIDO] | verificado |
| 76 masters de video | `find out -name '*.mp4' -exec md5 -q {} +` → `sort -u` → 76 | [MEDIDO] | verificado |
| 15 clusters | agrupación por tesis, tabla §5 | [INSPECCIÓN] | revisable |
| 154 en clusters | suma de `byCluster` (15 clusters) | [MEDIDO] | verificado |
| Pilar 3 = 61, pilar 2 = 8 | tabla §6.1; pilares de A/B/C/D tomados de los docs, el resto editorial | [MEDIDO] + [INSPECCIÓN] | revisable en los editoriales |
| 8 piezas con modo | `modos/` (4) + `tanda-real/` (4) | [MEDIDO] | verificado |
| 73 y 78 filas | `select count(*) ...` sobre `content_publications` y `x_posts` | [MEDIDO] | verificado |
| 58 filas aprobadas sin aprobador | `group by approved_by` | [MEDIDO] | verificado |
| Sin desfase de fecha | 51 de 51 filas de `out/schedule.json` presentes en base coinciden a las 20:00 `America/Mexico_City`; `scheduled_at::date` en UTC explica el falso +1 | [MEDIDO] | verificado 2026-12-12 |
| 5 tesis del banco sin pieza | cruce `bank` ↔ `SNARAI_TOPIC_BANK` | [MEDIDO] | verificado |
| 0 filas de `x-pregunta-abierta-*` | `select count(*) from x_posts where series like 'x-pregunta-abierta%'` → 0 | [MEDIDO] | verificado |
| Nada publicado desde el 12-12 | `max(published_at)` = 2026-12-12 | [MEDIDO] | verificado |

**Lo que no se pudo verificar:** la tesis de las 5 historias `IG-Story-01..05` (`UNKNOWN`: sin copy en el repo del estudio ni `caption` en la base). Las 12 historias de tanda D tienen pilar declarado en `docs/content/TANDA-D-HISTORIAS.md`; las 4 extra no, y su pilar es editorial.

**No se ejecutó:** ningún cambio en base, ningún render, ninguna publicación, ningún commit. `NO commit · NO push · NO deploy`.

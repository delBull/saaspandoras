# Metodología de contenido de Hermes — el experimento, por tenant

**Estado:** especificación. Nada de lo que aquí se describe está cableado: no hay
resolver, no hay pantalla, no hay columna nueva. Nada se publica desde aquí.
**Fecha:** 10 de diciembre de 2026.
**Qué resuelve:** `docs/MODOS-DE-CONTENIDO.md` definió **un** experimento —S'Narai,
cuatro modos, cuatro semanas, 56 piezas—. Ese documento es un caso bien armado;
este documento lo convierte en **método**: qué configura un tenant, cómo se
ejecuta, quién decide, qué automatiza el sistema y qué falta para heredarlo.

**Sellos:** `DOCUMENTADO` (está en el código o en la política citada) ·
`MEDIDO` (comando ejecutado en esta sesión) · `SUPUESTO` (inferencia razonable,
no verificada) · `NOT WIRED` (existe, nadie lo usa en producción) ·
`NOT_CONFIGURED` (falta el dato, no se rellena) · `UNKNOWN` (no se sabe y no se
inventa).

**De dónde hereda:**

| Documento | Qué aporta a este |
|---|---|
| `docs/MODOS-DE-CONTENIDO.md` | la definición de los cuatro modos, la tanda mínima y los umbrales de declaración (§2, §5) |
| `docs/MOTOR-DE-CONTENIDO-Y-MENSAJES.md` | el generador, el humanizador y la compuerta de aprobación |
| `docs/HERENCIA-A-TENANTS.md` | qué falta exactamente para que otro tenant lo use |
| `docs/COPY-ADAPTADO.md` | la matriz de ángulo/idioma/región que el generador ya consume |
| `docs/CONTENIDO-A-ESCALA.md` | los límites de plataforma y el techo de volumen por semana |

---

## 0. Qué es y qué no es

Un **experimento de contenido**, no una campaña. La diferencia no es semántica:
una campaña se ejecuta hasta que se acaba el presupuesto; un experimento se
ejecuta hasta que **hay una respuesta**.

| Es | No es |
|---|---|
| Se eligen **N modos** (variables de tratamiento), no N temas | no es un calendario editorial completo ni un plan de marca |
| Se generan **M piezas por modo y por red**, con mezcla de formatos idéntica | no es «publicar más»: el volumen es consecuencia del diseño |
| Se mide **a 168 h** con mediana, no con promedio | no es leer el mejor día de la cuenta y llamarlo estrategia |
| Se **declara un ganador por red**, con fecha y muestra mínima | no es declarar «el modo de la marca»: Instagram y X pueden tener ganadores distintos |
| Es **opcional**: sin configuración no hay experimento | no es el único modo de operar el motor; el motor sigue funcionando como hoy |

La regla que ordena todo lo demás: **una pasada = una variable**. Cambiar modo y
formato, modo y horario, o modo y cuenta en la misma tanda no produce un
resultado, produce una anécdota (`docs/MODOS-DE-CONTENIDO.md` §6).

---

## 1. Definición operativa

```text
1. elegir modos       N modos del catálogo (hoy son cuatro: documento, pregunta,
                      contraste, lugar)
2. fijar la muestra   M piezas por modo y por red, con la mezcla de formatos que
                      esa red admite
3. generar            borradores con approved = false; la media sale del estudio
4. aprobar y publicar el lote humano decide; el cron publica
5. medir              lecturas a 24 / 72 / 168 h por pieza
6. declarar           una persona firma el ganador por red, o escribe
                      SIN DIFERENCIA / UNKNOWN
```

Cuatro cosas que el método fija y no deja al gusto de la corrida:

1. **El modo es un dato del tema**, no una instrucción al modelo
   (`topic-bank.ts`, campo `mode` obligatorio en `ContentTopic`). El generador no
   elige modo; lo recibe.
2. **La muestra mínima para declarar es una sola para todos**: hoy cuatro piezas
   por modo y por red (`MODOS-DE-CONTENIDO.md` §5.4). Por debajo de eso no se
   declara: se reporta `UNDERPOWERED`.
3. **El ganador se declara por red**, con la métrica primaria de esa red. No hay
   una métrica única de marca.
4. **Publicar no es parte del experimento**: es la compuerta de siempre
   (`approved = true` + `/admin/content`). El experimento nunca la relaja.

---

## 2. Parámetros por tenant

### 2.1 Dónde viven

En `projects.tenantRuntimeConfig.content.methodology`, la **misma llave aditiva**
donde el generador ya lee `content.region` y `content.language`
(`apps/dashboard/src/lib/content/draft-generator.ts:212`,
`apps/dashboard/src/app/api/v1/admin/content/seed/route.ts:55`) y donde ya viven
`voiceProfile`, `humanizer.minScore`, `messages`, `emailIdentity`, `autonomy` y
`storage`. No se crea tabla nueva, no se crea segunda fuente de verdad
(`docs/MOTOR-DE-CONTENIDO-Y-MENSAJES.md` §6.2).

```jsonc
{
  "content": {
    "region": "pacifico",
    "language": "es",
    "methodology": {
      "modes": ["documento", "contraste"],
      "piecesPerMode": { "instagram": 4, "x": 6 },
      "networks": ["instagram", "x"],
      "startDate": "2026-12-14",
      "weeks": 4,
      "minPiecesToDeclare": 4,
      "passes": "semanal"
    }
  }
}
```

**Resolver propuesto (NO EXISTE):** `resolveContentMethodology(org)` →
`{ config, source: 'tenant' | 'default' | 'not_configured', issues[] }`, espejo de
`resolveVoiceProfile` (`lib/growth/voice-profile.ts`) y de
`resolveHumanizerPolicy` (`lib/content/humanizer-gate.ts`): normaliza campo por
campo, descarta lo inválido sin descartar el bloque entero y **nunca** completa lo
que el tenant no escribió con un valor que parezca del tenant. `IMPLEMENTED —
NOT WIRED` no aplica: aquí no hay nada implementado, es `SPECIFICATION ONLY`.

### 2.2 Los campos, uno por uno

| Campo | Tipo | Qué significa | Si falta | Si es inválido |
|---|---|---|---|---|
| `modes[]` | `ContentMode[]` | qué modos entran al experimento | **no hay experimento**: `not_configured`, el motor opera como hoy | se descartan los modos desconocidos; si no queda ninguno, `not_configured` |
| `piecesPerMode` | `{ [red]: number }` | cuántas piezas **por modo y por red** | por red: 4 en redes con lectura automática (IG, X) · 2 en redes sin lectura (LinkedIn, HN) | se recorta al rango permitido y se reporta `CLAMPED`; una red no declarada no entra |
| `networks[]` | `string[]` | en qué redes se mide | `['instagram','x']` — las dos con colector cableado, con `source: 'default'` | se descarta la red sin colector y se reporta `NO_COLLECTOR` |
| `startDate` | `YYYY-MM-DD` | primer día del bloque | **no arranca**: la fecha la elige el tenant, no la plataforma | `INVALID_START_DATE`; en el pasado arranca hoy y se reporta `startDateEffective` ≠ declarada |
| `weeks` | `number` | duración del bloque | 4 (el bloque documentado en `MODOS-DE-CONTENIDO.md` §4) | por debajo de 2 no arranca; por encima de 12 se recorta a 12 (`SUPUESTO`: más de tres meses con la misma mezcla mide temporada, no modo) |
| `minPiecesToDeclare` | `number` | muestra mínima para declarar | 4 (`MODOS-DE-CONTENIDO.md` §5.4) | por debajo de 3 no se permite: no se declara ganador con dos piezas; se reporta `INVALID_MIN_SAMPLE` |
| `passes` | `'una' \| 'semanal' \| 'porModo'` | cómo se parte la generación (§3). **Campo propuesto, no pedido** | `'semanal'` | valor desconocido → `'semanal'` y se reporta |

### 2.3 Por qué `piecesPerMode` es un objeto y no un número

Porque la mezcla de formatos cambia por red y con ella la muestra:

| Red | Formatos que cuentan | Mínimo declarable | Por qué |
|---|---|---:|---|
| Instagram | reel + carrusel (la historia no cuenta) | 4 | `saves` existe en reel y carrusel; la historia no tiene guardados (`MODOS-DE-CONTENIDO.md` §5.1) |
| X | post suelto + hilo (el hilo se mide por su primer post) | 6 | cuatro posts y dos hilos, con la lectura sobre `tweet_id` |
| LinkedIn | post manual | 2 → **no declara** | sin integración; las visitas al perfil se leen a mano |
| Hacker News | post único | 0 → **no participa** | una sola pieza mide existencia de superficie, no modo |

Un número único obligaría a que Instagram declare con dos piezas o a que X
declare con cuatro. Ninguna de las dos es aceptable.

### 2.4 El límite que no es configurable: el banco

`piecesPerMode` no se puede pedir por encima de lo que el banco sostiene, y el
generador **no inventa temas** (`topicsFor(org)` devuelve lista vacía para
cualquier organización que no sea la que tiene banco; `topic-bank.ts:339`).

Además, en X cada tesis produce como máximo **dos** piezas: el generador arma los
candidatos como `x-<topicId>-a` y `x-<topicId>-b`, y la tabla tiene
`unique (canonical_org_id, series)` con `on conflict do nothing`
(`draft-generator.ts:160`, `:358`). La excepción es la **pregunta abierta del
sábado**: su texto no lo escribe el modelo, se rota del banco y su serie lleva la
fecha local del sábado —`x-<tema>-<año>-<mes>-<día>`—, una por semana
(`open-question.ts`, `openQuestionPiece`). Ojo: la cabecera de ese archivo
describe la serie como `x-<tema>-w<semana ISO>`; el código emite la fecha. Manda
el código. Con el banco actual de S'Narai:

| Modo | Tesis en el banco | Piezas X posibles | ¿Sostiene 6 en X? |
|---|---:|---|---|
| `documento` | 11 | 22 (11 × 2 variantes) | sí |
| `contraste` | 9 | 18 (9 × 2) | sí |
| `pregunta` | 2 + 1 rotativa | 4 (2 × 2) **+ 1 por semana** | sí, y su pieza semanal no compite por el cupo del lote |
| `lugar` | 2 | 4 (2 × 2) | **no** |

Por eso el resolver debe comparar `piecesPerMode` contra el banco y devolver
`BANK_SHORT` antes de generar, no después de que falten piezas. Un modo que no
alcanza la muestra se puede seguir produciendo, pero **entra al experimento
marcado como no declarable**.

Y una segunda restricción, la que más se pasa por alto: **`selectTopicsForRun`
excluye las tesis `weekendOnly` entre semana** (`topic-bank.ts:357`). De las 9
tesis de `contraste`, 5 son de fin de semana: una corrida de martes sólo tiene 8
piezas X posibles de ese modo (4 tesis × 2 variantes), no 18. El resolver tiene
que evaluar el banco **con el día de la corrida**, o el plan de la semana 1 no
cuadra con lo que el generador puede entregar.

### 2.5 Lo que sigue siendo fijo aunque el tenant configure

Tres reglas no se vuelven parámetros en V1, y es deliberado:

| Regla | Valor | Por qué no se configura |
|---|---|---|
| Diferencia para declarar | mediana del ganador ≥ **20 %** arriba del segundo, y **3 de 4** (o 4 de 6) piezas por encima de la mediana del segundo | es criterio estadístico: bajarlo compra un ganador falso |
| Piso de fatiga | ninguna pieza por debajo del **60 %** de la mediana de las cinco piezas anteriores de la cuenta | mide la cuenta, no el modo; es el mismo umbral de `CONTENIDO-A-ESCALA.md` §6.2 (`SUPUESTO` hasta tener ocho semanas de historia) |
| Ventana de lectura | **168 h** para comparar, con 24/72/168 registradas | la ventana es la misma para todos; si cada tenant elige, los números dejan de ser comparables |

Un tenant que quiera otro umbral pide un experimento distinto y se documenta
como tal. No se abre un parámetro para cada gusto.

---

## 3. Una pasada vs varias

La pregunta real no es «¿cuántas corridas?» sino **cuánto se arriesga antes de
tener la primera señal**.

### 3.1 Las tres formas

| Forma (`passes`) | Qué genera en una corrida | Cuándo conviene | Riesgo dominante |
|---|---|---|---|
| `una` | las `N × M` piezas de todas las redes de golpe | el banco ya está probado, la voz del tenant está configurada y hay historial de aprobación (S'Narai hoy: 56 piezas tienen respaldo en piezas ya producidas) | si la primera pieza revela un problema —voz, veto, región, formato— hay que tirar la tanda completa o publicar algo que no se defendía |
| `porModo` | todas las piezas de un modo, en sus redes | cuando el modo es la unidad de producción (una sesión de estudio por modo) | el modo B no se corrige con lo aprendido en el modo A |
| `semanal` (default) | lo que pide la semana del calendario | tenant nuevo, banco heredado, o cualquier primer experimento | la corrida se repite cuatro veces: más superficie de error, pero error pequeño y corregible |

### 3.2 Diferencia de costo

- **Costo de cómputo:** proporcional al número de piezas, no al de pasadas. Diez
  piezas en una pasada cuestan lo mismo que diez en dos. Lo que cambia es el
  **costo de descarte**: en una pasada única, un rechazo del humanizador o un
  conflicto de región a mitad de tanda se lleva por delante el resto de la
  sesión (`draft-generator.ts` corta el bucle con `break` al primer error del
  modelo).
- **Costo humano:** es el que manda. Aprobar es leer: un lote de 20 piezas en una
  sola sesión se aprueba con la vista, no con criterio (`SUPUESTO`, pero es
  exactamente el motivo por el que existe la aprobación por lote y no por pieza).
- **Costo de estudio:** para Instagram no hay generación de media. La pieza entra
  por `/api/v1/admin/content/seed` con su `media[]` ya renderizada. Una pasada
  única obliga al estudio a producir N videos en una ventana; varias pasadas
  reparten esa carga.

### 3.3 El límite: cuántas piezas por pasada antes de que la calidad caiga

Cinco topes medidos en el código, que no se negocian:

| Tope | Valor | Dónde |
|---|---:|---|
| Piezas por corrida del generador | **10** (`Math.min(10, …)` sobre `count`) | `draft-generator.ts:252` |
| Borradores por día (default del cron) | **5** | `content-draft/route.ts` (`count` default 5) |
| Pendientes sin aprobar antes de detenerse | **40** | `draft-generator.ts:49` (`MAX_PENDING_UNAPPROVED`) |
| Video vertical por semana por cuenta | **3** | `CONTENIDO-A-ESCALA.md` §5.1 |
| Piezas por semana en el calendario del experimento | **14** (6 IG, 6 X, 2 LinkedIn) | `MODOS-DE-CONTENIDO.md` §4.1 |

Propuesta operativa, `SUPUESTO`: **cinco piezas por pasada**. Por encima de cinco,
la revisión humana deja de ser revisión y pasa a ser un «aprobar todo», que es el
estado que la compuerta existe para evitar. Diez es el techo técnico, no el techo
recomendado.

Y una advertencia de calidad que no depende del número: el generador **ya**
descarta piezas por cuatro motivos —términos prohibidos, humanizador por debajo
de 55, conflicto de región y duplicado de texto (`draft-generator.ts` §guardarraíles)—.
Si una corrida grande devuelve muchas menos piezas que las pedidas, el problema
no es el tope: es el banco o la voz del tenant.

### 3.4 Regla de decisión

```text
banco probado + voz configurada + historial de aprobación  →  una pasada
banco heredado o tenant nuevo                              →  pasada semanal
producción por modo en el estudio                          →  por modo
en cualquier caso: ≤ 5 piezas por pasada, ≤ 10 por corrida,
                   y nunca más de lo que el calendario publica en una semana
```

---

## 4. Qué automatiza el sistema y qué no

| Paso | ¿Automático? | Con qué | Estado |
|---|---|---|---|
| Elegir la tesis | **no** (ni el modelo ni el sistema): el banco es curado | `topic-bank.ts`, `topicsFor(org)` | `IMPLEMENTED + WIRED` (sólo S'Narai tiene banco) |
| Elegir el modo | **no**: lo declara el experimento | `ContentMode` en cada tesis | `IMPLEMENTED — NOT WIRED` (nadie lee `mode` en producción) |
| Escribir el borrador de X | **sí** | `generateXDrafts` vía `/api/cron/content-draft` | `IMPLEMENTED + WIRED` |
| Escribir caption/guion de Instagram | **no**: entra por `content/seed` con la media del estudio | `seed/route.ts` + humanizador | `IMPLEMENTED + WIRED` (guardarraíles), redacción manual |
| Asignar fecha | **sí** (cursor diario y franja fija del sábado) | `nextSlot`, `open-question.ts` | `IMPLEMENTED + WIRED` |
| Medir Instagram | **sí** (alcance, guardados, compartidos, comentarios a 24/72/168 h) | `collectIgDue()` | `IMPLEMENTED + WIRED` |
| Medir retención, visitas al perfil, seguidores | **parcial**: hay columnas y hay cambio sin commit que las llena | `content_metrics` | `NOT WIRED` en HEAD |
| Medir X | **sí** (impresiones, respuestas, me gusta, reposts) | `collectXDue()` / `x_metrics` | `IMPLEMENTED + WIRED` (hilos: sólo su primer post) |
| Agrupar por modo y sacar medianas | **no todavía**: falta columna `mode` | — | `NOT WIRED`: se arma con lista de series, a mano |
| Sugerir ganador | **sí, cuando exista el reporte**: es aritmética, no juicio | propuesta | `SPECIFICATION ONLY` |
| **Declarar** ganador | **no. Lo declara una persona**, con nombre y fecha | — | por diseño |
| **Publicar** | **no sin aprobación**: `approved = true` primero | `publisher.runDue()`, `x-publisher.ts` | `IMPLEMENTED + WIRED` |
| Escribir las preguntas abiertas del sábado | **sí, pero rotando texto ya escrito**, no generando | `open-question.ts` | `IMPLEMENTED + WIRED` |

La línea que no se mueve: **Hermes propone y mide; el tenant decide.** Declarar
un ganador es un acto con firma, igual que aprobar un lote. Un informe que se
autodeclara ganador no es un experimento, es una opinión con tablas.

---

## 5. Cómo se elige en el portal (pantalla propuesta, sin implementar)

**Dónde:** una cuarta pestaña en el Media Studio del tenant,
`/portal/[organizationSlug]/media` → `MediaTabs` (`crear` · `biblioteca` ·
`cuenta` · **`experimento`**). Se reutiliza una superficie que ya existe y ya
tiene permisos; no se abre ruta nueva.

**Qué muestra, en tres bloques:**

```text
┌ 1 · El experimento ────────────────────────────────────────┐
│ Modos      [✓ documento] [ ] pregunta  [✓ contraste] [ ] lugar
│ Redes      [✓ Instagram] [✓ X]  (LinkedIn: sin lectura · HN: no participa)
│ Piezas     Instagram [4]   X [6]        ← por modo, por red
│ Ventana    inicio [2026-12-14]   duración [4] semanas
│ Declara    mínimo [4] piezas  ·  umbrales: 20 % y piso 60 % (fijos)
└────────────────────────────────────────────────────────────┘
┌ 2 · Lo que el banco sostiene ──────────────────────────────┐
│ documento  11 tesis → 22 piezas X   ✓ sostiene 6
│ contraste   9 tesis → 18 piezas X   ✓ sostiene 6
│ pregunta    3 tesis →  6 piezas X   ⚠ justo
│ lugar       2 tesis →  4 piezas X   ✗ no declara en X
└────────────────────────────────────────────────────────────┘
┌ 3 · Progreso ──────────────────────────────────────────────┐
│ generadas 12/20 · aprobadas 8/20 · publicadas 5/20         │
│ medidas 3/20 (ventana 168 h abierta)                       │
│ sin datos: 2 (UNAVAILABLE) — no cuentan como cero          │
│ [Generar la siguiente pasada]  [Ver lote en /admin/content]│
└────────────────────────────────────────────────────────────┘
```

**Reglas de la pantalla:**

1. La pantalla **presenta y propone**; no autoriza (la autoridad vive en el
   endpoint: `marketing.manage` + scope de la organización).
2. Lo que no se puede saber se muestra como tal: una red sin colector aparece
   `NO_COLLECTOR`, no con un cero. Un modo sin tesis suficientes aparece
   `BANK_SHORT`, no se completa con temas inventados.
3. Elegir los modos y las piezas **no genera nada**: guarda la configuración. La
   generación es un acto aparte, con su botón y su tope por pasada (§3.3).
4. El progreso se lee de las tablas que ya existen (`x_posts`,
   `content_publications`, `content_metrics`, `x_metrics`), no de una tabla de
   estado paralela.
5. La pantalla **no** muestra ganadores antes de la fecha de lectura. Un
   «ganador provisional» a la semana dos es exactamente el sesgo que el
   experimento evita.

**Dónde se guarda la declaración del ganador.** `content_decisions` existe
(`packages/db/sql/2026-12-content.sql:71`) pero está modelada **por pieza**
(`signal`, `threshold`, `action`), no por modo: no sirve para esto
(`IMPLEMENTED — NOT WIRED`, nadie escribe en ella). Opciones, en §9.

---

## 6. Herencia: qué falta para que un tenant lo use

### 6.1 Lo que falta, en orden de dependencia

| # | Falta | Por qué bloquea | Estado |
|---|---|---|---|
| 1 | `resolveContentMethodology(org)` + validación (§2.2) | sin resolver no hay parámetros, y sin parámetros no hay experimento por tenant | `SPECIFICATION ONLY` |
| 2 | **Banco de temas del tenant** | `topicsFor(org)` devuelve `[]` para todo lo que no sea S'Narai; un tenant sin banco **no genera nada**, y esto es correcto | `IMPLEMENTED — NOT WIRED` (diseño en `MOTOR-DE-CONTENIDO-Y-MENSAJES.md` §5) |
| 3 | **Columna `mode`** en `content_publications` y en `x_posts` | sin ella, agrupar por modo es una lista de series escrita a mano, y una lista a mano se equivoca | no existe |
| 4 | **Aprobación por tenant** | `/admin/content` es de plataforma (`requireNexusAdmin`); el OWNER del portal no tiene puente a `marketing.manage` hoy | `NOT WIRED` (`HERENCIA-A-TENANTS.md` §1, `OUTREACH-AUTOMATIZADO.md` §permisos) |
| 5 | **Cuotas de voz por tenant** | si el modo exige audio diferenciado, el audio consume saldo; sin credencial y cupo por tenant, la pieza de un tenant gasta el saldo de otro | `SPECIFICATION ONLY` (`HERMES-VOICE-TENANTS.md`, `monthly_char_limit` → `VOICE_QUOTA_EXCEEDED`) |
| 6 | **`content_settings` leído por el cron** | `timezone`, `publish_hour` y `reels_per_week` existen y el cron no las lee: la cadencia sería la de la plataforma, no la del tenant | `NOT WIRED` |
| 7 | **Lectura de LinkedIn** | sin integración, esa red sólo aporta impresiones manuales y no puede declarar | `UNKNOWN` por diseño |

### 6.2 Lo que NO se hereda

| No se hereda | Por qué |
|---|---|
| **El banco de tesis de S'Narai** (25 tesis) | es su evidencia y su línea regulatoria: cada tesis cita un documento suyo. Un tenant con otro activo no puede apoyarse en la hoja de otro |
| **Su lista de términos vetados** | `FORBIDDEN_TERMS` (`topic-bank.ts:72`) es la línea de S'Narai —precio, rendimiento, plusvalía, fideicomiso—. Hoy la puerta del humanizador aplica además una lista global por defecto; para un giro distinto puede vetar palabras legítimas (§9) |
| **Su voz y sus ejemplos** | `voiceProfile` es del tenant; sin él se usa el neutro de la casa y `source: 'default'` lo dice, no se imita a S'Narai |
| **Su calendario y sus fechas** | `startDate` la elige el tenant; una fecha heredada mide una semana que nadie eligió |
| **Su cuenta de X** | hoy hay una sola cuenta para todo el ecosistema (`HERENCIA-A-TENANTS.md` §6). Un tenant con cuenta propia es un alta nueva con su API key y su OAuth |
| **Su firma** | «Equipo de S'Narai» no viaja: la sustituye `emailIdentity.fromName` del tenant, o no hay firma |
| **Sus resultados** | un ganador en Instagram para S'Narai no se transfiere a otro tenant, ni siquiera en el mismo giro: la audiencia no es la misma |

Regla de oro de la herencia, ya escrita en `HERENCIA-A-TENANTS.md` §0 y que aquí
se repite porque es la que más se rompe:

```text
ausencia de configuración  →  comportamiento seguro por defecto (sin experimento)
dato de un tenant          →  nunca visible desde otro
pantalla                   →  presenta, no autoriza
```

---

## 7. Cómo se mide el ganador por red

### 7.1 La métrica que decide, y por qué esa

| Red | Primaria | Desempate | Estado de la lectura |
|---|---|---|---|
| **Instagram** | `saves / reach` a 168 h | retención media del reel | primaria `IMPLEMENTED + WIRED` · retención `NOT WIRED` en HEAD |
| **X** | `replies / impressions` a 168 h | impresiones absolutas | `IMPLEMENTED + WIRED` (impresiones vía `non_public_metrics`) |
| **LinkedIn** | visitas al perfil atribuibles (48 h) | impresiones por post | manual; la atribución es `SUPUESTO` |
| **Hacker News** | puntos y comentarios a 48 h | — | manual; no declara modo |

### 7.2 Qué está medido hoy y qué se está conectando

| Señal | Columna | HEAD | Con el cambio sin commit |
|---|---|---|---|
| IG alcance, guardados, compartidos, comentarios | `content_metrics.reach/saves/shares/comments` | `IMPLEMENTED + WIRED` | igual |
| IG retención | `content_metrics.retention_pct` | `NOT WIRED` (columna sin escritor) | `ig-metrics.ts:274` la calcula: `avg_watch_time ÷ duración del MP4`; si falta cualquiera de los dos, queda `null` y `metric_gaps.retention = "UNKNOWN"` |
| IG visitas al perfil y seguidores | `content_metrics.profile_visits/follows` | `NOT WIRED` | se piden **sólo en historias**: la Graph API los rechaza en reels (§7.3) |
| IG duración del MP4 | `content_metrics.duration_ms` | no existía | `lib/content/video-duration.ts` (nuevo, sin commit): lee el átomo `mvhd` con una petición Range |
| X impresiones, respuestas, me gusta, reposts | `x_metrics` | `IMPLEMENTED + WIRED` | igual |
| Decisión por señal | `content_decisions` | `IMPLEMENTED — NOT WIRED` | igual |

**Nota de honestidad, la misma que en `MODOS-DE-CONTENIDO.md`:** el cambio en
`ig-metrics.ts`, `video-duration.ts`, `weekly-digest/route.ts` y `schema/ensure`
**está sin commit** al escribir este documento. No forma parte de este cambio y
aquí **no se verificó su ejecución**. Mientras no se mergee, la primaria de
Instagram se lee igual y la retención se lee a mano.

### 7.3 La consecuencia incómoda de la API

La Graph API no acepta el mismo set de métricas por tipo de media, y una métrica
inválida **tumba la petición completa** (medido el 10 dic 2026 en
`ig-metrics.ts` §cabecera):

```text
REELS  → reach, saved, shares, comments…      ✗ profile_visits, follows
STORY  → reach, shares, profile_visits, follows, replies…
```

Es decir: **visitas al perfil y seguidores sólo existen para historias**, y las
historias quedan fuera de la comparación porque no tienen guardados. Por lo
tanto, en Instagram la señal de «esto trajo gente al perfil» **no puede decidir
el ganador hoy**: se reporta `UNAVAILABLE` para reels y se usa como lectura
cualitativa. Inventar un `0` ahí sería exactamente el error que prohíbe
`CONTENIDO-A-ESCALA.md` §6.2.

En X las impresiones también pueden venir nulas (`non_public_metrics` exige
contexto de usuario): la pieza queda fuera de la comparación, no en cero.

### 7.4 El cálculo y la declaración

Se compara con **mediana**, no con promedio, y se declara cuando se cumplen las
tres condiciones (`MODOS-DE-CONTENIDO.md` §5.4):

1. **Muestra** ≥ `minPiecesToDeclare` por modo y por red, con lectura válida.
2. **Diferencia**: mediana del ganador ≥ 20 % arriba del segundo **y** 3 de 4
   piezas (4 de 6 en X) por encima de la mediana del segundo.
3. **Piso**: ninguna pieza del modo por debajo del 60 % de la mediana de las cinco
   piezas anteriores de la cuenta.

Si falla 2 o 3: empate técnico, se extienden dos semanas sólo con los modos
empatados; si vuelve a empatar, `SIN DIFERENCIA`. Si falla 1: `UNDERPOWERED`, que
no es «no funcionó».

Lo que el sistema produce es un **reporte**: tabla por pieza, mediana por modo,
muestra efectiva, piezas excluidas y el motivo de cada exclusión. Lo que el
sistema **no** produce es la firma. La declaración es una línea con autor y
fecha:

```text
ganador    instagram · modo contraste
muestra    4 piezas válidas (2 reels, 2 carruseles) · excluidas 1 (fallo de publicación)
mediana    contraste 0.041 saves/reach · segundo 0.028 · diferencia +46 %
piso       0 piezas por debajo del 60 % de la mediana anterior
declara    <persona> · <fecha> · evidencia: /portal/.../media?tab=experimento
```

Y el ganador se revisa, no se venera: si en la red vecina el mismo modo pierde,
eso también es un resultado y se reporta.

---

## 8. Clasificación de lo que hay

| Pieza | Sello |
|---|---|
| Cuatro modos definidos y declarados en las 25 tesis | `IMPLEMENTED + WIRED`: `draft-generator.ts` filtra el lote por `tenantRuntimeConfig.content.modes` |
| `selectTopicsByMode` | `IMPLEMENTED + WIRED`: caller en `draft-generator.ts`; sin modos configurados el lote no se filtra |
| Generador que produce borradores por tema con `approved = false` | `IMPLEMENTED + WIRED` |
| Compuerta de aprobación por lote y publicación por cron | `IMPLEMENTED + WIRED` |
| Colector de métricas de IG y de X | `IMPLEMENTED + WIRED` |
| Retención, visitas al perfil, seguidores en IG | `NOT WIRED` en HEAD (cambio sin commit) |
| Parámetros por tenant (`content.methodology`) | `SPECIFICATION ONLY` |
| Pantalla del experimento en el portal | `SPECIFICATION ONLY` |
| Columna `mode` en publicaciones y posts | no existe |
| Reporte del día 35 con declaración firmada | `SPECIFICATION ONLY` |
| Banco de temas para otros tenants | `NOT WIRED` (diseñado) |
| Cuotas de voz por tenant | `SPECIFICATION ONLY` |

---

## 9. Decisiones abiertas

Ninguna de estas se resuelve aquí; cada una cambia datos, permisos o contratos.

| # | Decisión | Opciones | Qué se rompe si se elige mal |
|---|---|---|---|
| 1 | **Dónde se guarda el ganador declarado** | (a) `tenantRuntimeConfig.content.methodology.decisions[]`, aditivo; (b) tabla nueva `content_experiments`; (c) evento en `nexus_audit_events` sin estado | (a) crece sin límite en un jsonb; (b) segunda fuente de verdad si además se escribe en la config; (c) no se puede consultar «el ganador vigente» |
| 2 | **`mode` en la base** | (a) columna en `content_publications` y `x_posts`; (b) tabla de asignación `publication_id → mode`; (c) seguir con lista de series | (a) migración sobre tablas con datos; (c) el reporte depende de que nadie escriba mal una serie |
| 3 | **Lista de términos vetados** | (a) sigue global en la puerta; (b) por tenant en `tenantRuntimeConfig` | (a) un tenant de otro giro ve vetos que no le tocan; (b) un tenant puede quitarse su propio piso regulatorio |
| 4 | **Quién aprueba en el portal** | (a) puente `portal session → marketing.manage`; (b) rol nuevo `content.approve` | (a) amplía `marketing.manage` a una sesión de portal; (b) suma una capability al vocabulario canónico |
| 5 | **Redes del experimento por defecto** | (a) IG y X (las cableadas); (b) ninguna: el tenant declara | (b) un tenant nuevo no puede probar nada sin configurar |
| 6 | **`piecesPerMode` como objeto por red** | (a) objeto; (b) número único + mezcla fija | (b) obliga a declarar con muestra distinta por red |
| 7 | **Historias dentro de la comparación** | (a) fuera (hoy); (b) dentro si el cambio de métricas se mergea (`replies / reach`) | (b) cambia el diseño del experimento a mitad de camino |
| 8 | **`passes` como parámetro** | (a) sí; (b) fijo en `semanal` | (a) un campo más que nadie cambia; (b) perder la pasada única, que es la más barata cuando el banco ya está probado |

---

## 10. Verificación de este documento

Lo único que se ejecutó fue inspección y `grep`: no hay código nuevo, así que no
hay build ni tests que correr. Rutas y documentos citados, confirmados en disco:

```text
command   ls docs/{MODOS-DE-CONTENIDO,MOTOR-DE-CONTENIDO-Y-MENSAJES,HERENCIA-A-TENANTS,COPY-ADAPTADO,CONTENIDO-A-ESCALA,HERMES-VOICE-TENANTS}.md
scope     docs/
result    6/6 existen

command   ls apps/dashboard/src/lib/content/{topic-bank,draft-generator,ig-metrics,video-duration,humanizer-gate,open-question}.ts
scope     apps/dashboard
result    6/6 existen (video-duration.ts sin seguimiento en git)

command   grep "tenant_runtime_config->'content'" apps/dashboard/src
scope     apps/dashboard
result    draft-generator.ts:212 · api/v1/admin/content/seed/route.ts:55
          → content.region y content.language ya se leen de la config del tenant

command   grep "resolveHumanizerPolicy|resolveVoiceProfile" apps/dashboard/src
scope     apps/dashboard
result    ambos existen: son el patrón que el resolver propuesto imita

command   grep "selectTopicsByMode" (todo el repo)
scope     repository
result    definición en topic-bank.ts + tests; 0 callers en producción
          → IMPLEMENTED — NOT WIRED

command   git status --porcelain
scope     repository
result    M apps/dashboard/src/lib/content/{ig-metrics,topic-bank}.ts
          M apps/dashboard/src/app/api/cron/weekly-digest/route.ts
          M apps/dashboard/src/app/api/v1/admin/schema/ensure/route.ts
          ?? apps/dashboard/src/lib/content/{video-duration.ts,__tests__/content-modes.test.ts}
          ?? docs/MODOS-DE-CONTENIDO.md · docs/METODOLOGIA-CONTENIDO-HERMES.md
          → el cableado de retención/perfil/seguidores NO está commiteado
```

Lo que este documento **no** verificó: que el cambio sin commit funcione contra la
Graph API (no se corrió el colector), ni que el reporte del día 35 se pueda armar
hoy sin la columna `mode` (no se armó). Ambas cosas son `NOT VERIFIED`.

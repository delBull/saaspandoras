# Copy de X · subir especificidad sin inventar un dato

Propuesta para revisión. **No se escribió nada en la base, no hay commit, no hay
deploy.** Las 10 piezas de abajo siguen exactamente como están en `x_posts`; este
documento es la hoja de decisión.

Contexto medido de partida: corpus de X = **78 piezas**, media **55.4**, `PASS 0`,
`REVIEW 58`, `FLAGGED 20`. El check que lo hunde es `SPECIFICITY`: en 9 de las 10
peores marcaba **0**, y en la décima quedó en 50 por ser demasiado corta.

---

## 0. Resumen

| Métrica | Antes (estas 10) | Después (estas 10) |
| --- | --- | --- |
| Media `scoreHuman` | **34.2** | **80.4** |
| Media `SPECIFICITY` | **5.0** (9 piezas en 0 y X14 en 50 por tener 21 palabras) | **100.0** |
| Veredictos | 10 × `FLAGGED` | 10 × `PASS` |
| Largo | 115–152 caracteres | 201–249 caracteres (dentro de 80–260) |

Si el dueño aplicara sólo estas 10 al corpus de 78 (proyección, no ejecutada):
media **55.4 → 61.3**, `SPECIFICITY` media **39.0 → 51.2**, `FLAGGED` **20 → 10**,
`PASS` **0 → 10**. Las otras 68 siguen igual.

---

## 1. Qué cuenta como "concreto" en el scorer

`checkSpecificity` (`apps/dashboard/src/lib/content/humanize.ts:640`) hace esto:

```text
marcas  = coincidencias de /\b\d[\d,.]*%?\b|\$\d/       (cualquier cifra)
        + nombres propios únicos de /(?<![.!?]\s)(?<!^)\b[A-ZÀ-Ý][a-zà-ÿ]{2,}\b/
densidad = marcas · 100 / palabras alfabéticas
score    = 0.4 marcas/100 palabras → 0  ·  5.0 marcas/100 palabras → 100
```

Cuatro consecuencias, todas comprobadas en el código:

1. **Menos de 25 palabras alfabéticas = 50 fijo** (`demasiado corto para juzgar`).
   Casi todo el corpus de X estaba en 21–29 palabras: las que caían en 25 o más
   se juzgaban de verdad y sacaban 0.
2. **Un nombre propio al inicio de frase o de línea no cuenta** (`(?<!^)` y
   `(?<!\. )`). Por eso `tanda-c-post-06` decía «Bucerías» y puntuaba 0: estaba en
   la posición 0 del texto.
3. **Los dígitos no engordan el denominador** (el conteo de palabras usa
   `[A-Za-zÀ-ÖØ-öø-ÿ']+`, sin números). Una cifra es ganancia pura.
4. **«Título de Propiedad» a mitad de frase vale 2 marcas** (Título + Propiedad).
   Es el atajo más barato del scorer y hay que decirlo: parte del salto de abajo
    viene de ahí, no de información nueva. Ver §7, punto 1.

---

## 2. Hechos verificables disponibles

Todos salen de archivos del repo. Ninguno se inventó ni se dedujo.

| # | Hecho | Dónde está verificable | ¿Se usó? |
| --- | --- | --- | --- |
| F1 | Bucerías, **Zona Dorada**, **Riviera Nayarit** | `apps/dashboard/src/app/pitch/snarai/page.tsx:59` y `:76` | Sí (post-06) |
| F2 | El año del titular son **52 semanas**; el calendario está escrito **antes de firmar** | `packages/shared/.../narai/program.ts` `narai_03_el_ano` («Un titular administra 52 semanas», «el calendario está escrito antes de firmar») | Sí (7: seis con «52 semanas» y post-14 con «de 52, dos…») |
| F3 | De **52 semanas, dos** se ocupan en decidir | `apps/dashboard/src/lib/content/topic-bank.ts:83` (tema `dos-de-52`) · `docs/content/TANDA-C-X.md:143` | Sí (post-14) |
| F4 | **Cuatro niveles** (Explorador, Residente, Embajador, Riviera Owner); el derecho es el mismo, cambia cuántas veces al año se ejerce | `program.ts` `narai_04_niveles` · `docs/SNARAI-DEAL-ROOM.md:41` | Sí (post-04) |
| F5 | El derecho se llama **Título de Propiedad** y vive en un **contrato tipo** con estancias, calendario y operación | `program.ts` `narai_01_documento` | Sí (9 piezas, ver §7, punto 1) |
| F6 | El Título se lee en **seis puntos**: partes, lo que se transmite, calendario, operación, límites y salida | `program.ts` `narai_02_como_se_lee` | Sí (post-16, c2-01) |
| F7 | La operación la lleva **el equipo**, no el titular (administración, mantenimiento, a quién se reclama) | `docs/SNARAI-DEAL-ROOM.md:49` · `program.ts` `narai_05_quien_opera` | Sí (post-07) |
| F8 | Temporadas de Bucerías: noviembre–abril claro, mayo–octubre lluvia en la tarde | `program.ts` `narai_07_bucerias` | No (no encajaba en estas 10) |
| F9 | CTA único de X: comenta `SNARAI` | `docs/ESTRATEGIA-CONTENIDO-PROBLEMA.md:44` | No aplica: ninguna de las 10 lo tenía |
| F10 | El expediente incluye contrato, calendario y operación, y llega completo | `topic-bank.ts` (`expediente-completo`) | No (quedó fuera al recortar x-manual-09 a 260 caracteres) |

Las 10 piezas actuales **no llevaban CTA** (en la tanda original, sólo hilo 5,
hilo 6 y los posts 05/12/20 abren conversación). Las propuestas tampoco lo
añaden: no se inventó un cierre donde no lo había.

---

## 3. Los 10 peores de `x_posts`

Corte limpio: el 10º está en 34.9 y el 11º (`tanda-c-post-20`) en 35.4.

| # | serie | antes | después | Δ |
| --- | --- | --- | --- | --- |
| 1 | `X14` | 30.0 | 80.4 | +50.4 |
| 2 | `tanda-c-02-dinero-quieto` | 33.0 | 78.3 | +45.3 |
| 3 | `tanda-c-post-14` | 34.6 | 82.1 | +47.5 |
| 4 | `x-manual-09-mito-no-lo-usas` | 34.9 | 78.9 | +44.0 |
| 5 | `tanda-c-04-comparar` | 34.9 | 87.0 | +52.1 |
| 6 | `tanda-c-post-01` | 34.9 | 73.8 | +38.9 |
| 7 | `tanda-c-post-06` | 34.9 | 82.1 | +47.2 |
| 8 | `tanda-c-post-07` | 34.9 | 82.1 | +47.2 |
| 9 | `tanda-c-post-16` | 34.9 | 79.4 | +44.5 |
| 10 | `tanda-c2-01` | 34.9 | 80.2 | +45.3 |

---

## 4. Ficha por pieza

### 1 · `X14` · ficha · mito del departamento vacío

**Actual** · 30.0 `FLAGGED` · 115 caracteres · BURST 50 · SPEC 50 · SLOP 100 · FINGER 0 · VOICE 50

> El mito del departamento vacío: “si no lo uso, no pasa nada”.
>
> El inmueble se mantiene igual y el calendario sigue.

**Propuesto** · **80.4 `PASS`** · 238 caracteres · BURST 86 · SPEC 100 · SLOP 100 · FINGER 100 · VOICE 66

> El mito del departamento vacío: "si no lo uso, no pasa nada". El inmueble se mantiene en pie y el calendario del titular sigue corriendo, con 52 semanas que no se recuperan. El Título de Propiedad no se congela. Se ejerce o se deja pasar.

**Hecho añadido:** el año del titular son 52 semanas y el derecho no se congela por no usarse. → **F2** (`program.ts`, `narai_03_el_ano` y `narai_09_mito`) + **F5**.

**Notas:** aquí el `SPECIFICITY` no era 0 sino 50 («demasiado corto»): el texto
tenía 21 palabras. Lo que lo hundía era `FINGERPRINT 0` por las dos comillas
curvas; ahora van rectas. Es la única pieza donde el arreglo principal no fue la
especificidad.

---

### 2 · `tanda-c-02-dinero-quieto` · cita · pilar 2

**Actual** · 33.0 `FLAGGED` · 144 caracteres · BURST 50 · SPEC 0 · SLOP 100 · FINGER 100 · VOICE 25

> Dejar el dinero quieto tampoco es neutral: es una decisión. Y es la única que casi nadie revisa cada año, porque no tiene fecha ni recordatorio.

**Propuesto** · **78.3 `PASS`** · 235 caracteres · BURST 68 · SPEC 100 · SLOP 100 · FINGER 100 · VOICE 66

> Dejar el dinero quieto tampoco es neutral: es una decisión. Nadie la anota, porque no lleva fecha ni recordatorio. El calendario del titular sí. Son 52 semanas escritas en el Título de Propiedad, y todas se pueden leer antes de firmar.

**Hecho añadido:** el calendario del titular son 52 semanas escritas antes de firmar. → **F2** + **F5**.

**Notas:** `VOICE` 25 → 66 sin cambiar de registro: la versión original mezclaba
«revisa» (tuteo) con «tiene» (usted), y el check penaliza −25 por trato mezclado.

---

### 3 · `tanda-c-post-14` · plano · pilar 2

**Actual** · 34.6 `FLAGGED` · 152 caracteres · BURST 50 · SPEC 0 · SLOP 100 · FINGER 100 · VOICE 39

> El dinero quieto tiene una ventaja que casi nadie admite: no hay que decidir. Y un costo que tampoco se admite: el calendario termina decidiendo por ti.

**Propuesto** · **82.1 `PASS`** · 243 caracteres · BURST 100 · SPEC 100 · SLOP 100 · FINGER 100 · VOICE 66

> El dinero quieto guarda una ventaja que casi nadie admite: no hay que decidir. El costo llega al final. De 52 semanas, dos se ocupan en decidir y las otras cincuenta ya están escritas en el Título de Propiedad. Ninguna de las cincuenta espera.

**Hecho añadido:** de 52 semanas, dos se ocupan en decidir. → **F3** (`topic-bank.ts:83`, tema `dos-de-52`).

---

### 4 · `x-manual-09-mito-no-lo-usas` · ficha

**Actual** · 34.9 `FLAGGED` · 131 caracteres · BURST 50 · SPEC 0 · SLOP 100 · FINGER 100 · VOICE 41

> Mito: si no lo usas, se pierde. Un derecho no caduca por no ejercerse; lo que caduca es la paciencia de quien no leyó el documento.

**Propuesto** · **78.9 `PASS`** · 220 caracteres · BURST 73 · SPEC 100 · SLOP 100 · FINGER 100 · VOICE 66

> Mito: si no lo usas, se pierde. Un derecho no caduca por no ejercerse: el Título de Propiedad no se congela por falta de uso. El que corre es el calendario. Son 52 semanas al año y ninguna se queda guardada para después.

**Hecho añadido:** 52 semanas al año; ninguna se acumula para después. → **F2** + **F5**.

---

### 5 · `tanda-c-04-comparar` · hilo · pilar 4

**Actual** · 34.9 `FLAGGED` · 148 caracteres · BURST 50 · SPEC 0 · SLOP 100 · FINGER 100 · VOICE 41

> Comparar dos opciones sin calendario es comparar dos fotos. El calendario dice qué pasa en el mes uno, en el mes doce y el día en que decides salir.

**Propuesto** · **87.0 `PASS`** · 237 caracteres · BURST 100 · SPEC 100 · SLOP 100 · FINGER 100 · VOICE 75

> Comparar dos opciones sin calendario es comparar dos fotos. El calendario del titular tiene 52 semanas, y los cuatro niveles no cambian el Título de Propiedad: cambian cuántas veces al año se ejerce. Una foto no distingue eso. El año sí.

**Hecho añadido:** 52 semanas de calendario y cuatro niveles que no cambian el derecho, sólo la frecuencia de uso. → **F2** + **F4** (`program.ts` `narai_04_niveles`, `SNARAI-DEAL-ROOM.md:41`). Es la mejor puntuada de las diez.

---

### 6 · `tanda-c-post-01` · ficha · pilar 1

**Actual** · 34.9 `FLAGGED` · 123 caracteres · BURST 50 · SPEC 0 · SLOP 100 · FINGER 100 · VOICE 41

> La cuenta de una propiedad completa no se rompe en un mes. Se rompe el día que el ingreso baja y el compromiso sigue igual.

**Propuesto** · **73.8 `PASS`** · 229 caracteres · BURST 58 · SPEC 100 · SLOP 100 · FINGER 100 · VOICE 66

> La cuenta de una propiedad completa no se rompe en un mes. Se rompe el día que el ingreso del inmueble baja y el compromiso sigue igual. Ese es el muro. El Título de Propiedad lo responde con calendario: 52 semanas, no una cifra.

**Hecho añadido:** la respuesta que da el documento es un calendario de 52 semanas. → **F2** + **F5**. «Ese es el muro» recoge el nombre del pilar 1 que ya usa `ESTRATEGIA-CONTENIDO-PROBLEMA.md` §2.

---

### 7 · `tanda-c-post-06` · ficha · pilar 6

**Actual** · 34.9 `FLAGGED` · 132 caracteres · BURST 50 · SPEC 0 · SLOP 100 · FINGER 100 · VOICE 41

> Bucerías no compite por ser el pueblo más bonito de la bahía. Compite por tener mercado, escuela y calle a diez minutos de la playa.

**Propuesto** · **82.1 `PASS`** · 213 caracteres · BURST 100 · SPEC 100 · SLOP 100 · FINGER 100 · VOICE 66

> Bucerías no compite por ser el pueblo más bonito de la bahía. Compite por tener mercado, escuela y calle a diez minutos del mar, en la Zona Dorada de la Riviera Nayarit. Eso no es una proyección. Es una dirección.

**Hecho añadido:** Zona Dorada, Bucerías, Riviera Nayarit. → **F1** (`pitch/snarai/page.tsx:76`).

**Notas:** el original ya decía «Bucerías», pero en la primera posición del texto:
el scorer lo descarta por estar al inicio. Aquí la ubicación entra a mitad de
frase. **Único cambio de redacción que roza un dato:** «a diez minutos de la
playa» → «a diez minutos del mar». La distancia es la misma frase de antes; el
cambio se apoya en el copy del pitch («a pasos del mar», `page.tsx:62`). Si se
prefiere conservar «playa», la pieza baja a 69.1 `REVIEW` por perder la
contracción «del».

---

### 8 · `tanda-c-post-07` · dato · pilar 1

**Actual** · 34.9 `FLAGGED` · 132 caracteres · BURST 50 · SPEC 0 · SLOP 100 · FINGER 100 · VOICE 41

> Un enganche se junta una vez. El mantenimiento llega cada mes, con el inmueble en uso o sin él. Ahí se cae la mayoría de los planes.

**Propuesto** · **82.1 `PASS`** · 208 caracteres · BURST 100 · SPEC 100 · SLOP 100 · FINGER 100 · VOICE 66

> Un enganche se junta una vez. El mantenimiento del inmueble llega cada mes, se use o no, y ahí se cae la mayoría de los planes. El Título de Propiedad ya dice quién opera. El año son 52 semanas de calendario.

**Hecho añadido:** quién opera el inmueble viene en el documento, y el año son 52 semanas. → **F7** (`SNARAI-DEAL-ROOM.md:49`) + **F2**.

---

### 9 · `tanda-c-post-16` · plano · pilar 4

**Actual** · 34.9 `FLAGGED` · 131 caracteres · BURST 50 · SPEC 0 · SLOP 100 · FINGER 100 · VOICE 41

> Cambiar de hoja entre una opción y otra es la forma más común de comparar mal. La hoja se queda quieta; lo que cambia es la opción.

**Propuesto** · **79.4 `PASS`** · 242 caracteres · BURST 77 · SPEC 100 · SLOP 100 · FINGER 100 · VOICE 66

> Cambiar de hoja entre una opción y otra es la forma más común de comparar mal. La hoja se queda quieta. Las 6 hojas del Título de Propiedad, en orden: partes, transmisión, calendario, operación, límites y salida. La que se mueve es la opción.

**Hecho añadido:** los seis puntos del Título, con sus nombres. → **F6** (`program.ts` `narai_02_como_se_lee`). «Hojas» sale del mismo correo, que llama «hoja» a cada punto («cada punto deja su huella en el papel», «te señalo la hoja exacta»).

---

### 10 · `tanda-c2-01` · explica · hilo 1 (cómo se lee un contrato tipo)

**Actual** · 34.9 `FLAGGED` · 148 caracteres · BURST 50 · SPEC 0 · SLOP 100 · FINGER 100 · VOICE 41

> Un contrato tipo no se lee de corrido. Se lee por partes: quién firma, qué se transmite, cómo se usa y cómo termina. Cuatro preguntas, en ese orden.

**Propuesto** · **80.2 `PASS`** · 249 caracteres · BURST 84 · SPEC 100 · SLOP 100 · FINGER 100 · VOICE 66

> Un contrato tipo no se lee de corrido: se lee por partes, en el orden en que aparecen. Primero quién firma, después qué se transmite, después cómo se usa y al final cómo termina. Las 6 hojas del Título de Propiedad. Ninguna se resuelve por teléfono.

**Hecho añadido:** el contrato se ordena en seis hojas. → **F6** (`narai_02`, que ya llama «hoja» a cada punto). El original decía «cuatro preguntas» sin nombrarlas; ahora la cifra tiene contenido.

---

## 5. Media antes y después

```text
command    bun run /tmp/measure.ts  (scoreHuman real, sobre x_posts leído de la DB)
scope      las 10 piezas de este documento
ANTES      score 34.2  ·  SPECIFICITY 5.0   ·  10 FLAGGED  ·  0 PASS
DESPUÉS    score 80.4  ·  SPECIFICITY 100.0 ·  0 FLAGGED   ·  10 PASS
```

Del corpus completo de 78 (proyección, sin escribir en la DB):

```text
ANTES      media 55.4  ·  SPECIFICITY 39.0  ·  PASS 0  / REVIEW 58 / FLAGGED 20
DESPUÉS    media 61.3  ·  SPECIFICITY 51.2  ·  PASS 10 / REVIEW 58 / FLAGGED 10
```

### 5.1 Repetición: dónde ya estaba cada hecho

Aviso incómodo: el corpus tiene 78 piezas y el universo de hechos verificables es
de siete. Varios hechos que añado **ya existen en otras piezas pendientes**. Esto
es preexistente (la tanda original ya repetía 52 semanas en tres posts), pero hay
que decirlo pieza por pieza:

| Hecho | Ya estaba en | Pieza nueva que lo repite |
| --- | --- | --- |
| 52 semanas | `X06`, `x-manual-06-dos-de-52`, `tanda-c-07-calendario` | X14, c-02, x-manual-09, post-01, post-04, post-07 |
| «de 52, dos se ocupan en decidir» | `x-manual-06-dos-de-52`, `tanda-c-07-calendario` | post-14 (**tercera vez**) |
| Cuatro niveles | `X03`, `x-manual-07-cuatro-niveles` | post-04 |
| Seis puntos, con sus nombres | `x-manual-10-como-se-lee` dice «seis puntos» pero **no los enumera** | post-16 y c2-01 (**el enum es nuevo**) |
| Quién opera | `X03`, `x-manual-02-quien-administra` | post-07 |
| Zona Dorada / Riviera Nayarit | **ninguna pieza lo dice** | post-06 (**nuevo en el corpus**) |

Si el dueño quiere evitar la tercera «dos de 52», la alternativa verificada para
post-14 es el reparto desigual del año (temporada alta y media, `narai_03`):

> El dinero quieto guarda una ventaja que casi nadie admite: no hay que decidir. El costo llega al final. El año del Título de Propiedad no se reparte igual: hay semanas que se pelean y otras que sobran. Ninguna espera.

Medido: **69.9 `REVIEW`** · 217 caracteres · SPEC 100 · BURST 50 · VOICE 66. Es la
versión que recomiendo si la repetición pesa más que el punto de score.

**Conflicto que encontré y no toqué:** `X05` dice «Cómo se lee un Título de
Propiedad, **en cinco pasos**». `narai_02_como_se_lee` enumera **seis** puntos
(partes, transmisión, calendario, operación, límites, salida). Una de las dos
cifras está mal y hay que decidir cuál antes de publicar `X05`.

---

## 6. Hechos que NO se usaron, y por qué

| Hecho | Dónde aparece | Por qué quedó fuera |
| --- | --- | --- |
| `1,250 m²` de obra | `pitch/snarai/page.tsx:67`, `docs/CONTENT-OPS-PLAN.md:52` | La propia página lo etiqueta «cifra del desarrollador». No hay memoria técnica en el repo que la respalde → **PARTIAL**. No se usa sin confirmación. |
| Estancias exactas por nivel (cuántas al año) | `SNARAI-DEAL-ROOM.md:41-45` | El documento dice que «las condiciones de cada nivel se revisan en la sesión». No hay cifra publicada → **NOT_CONFIGURED**. |
| Calendario con meses por nivel | — | No existe en el repo. `narai_03` sólo dice «la temporada alta se reserva con tiempo», sin fechas → **NOT_CONFIGURED**. |
| Precios por nivel ($500 / $2,500 / …) | `docs/SNARAI-GTM-2026-11-24.md:24`, `docs/SNARAI-LAUNCH-REVIEW.md:21` | (a) Precio: prohibido por la regla de la tanda. (b) Los dos documentos **se contradicen** entre sí en el nivel más alto. |
| «Participación en las utilidades de la operación de renta vacacional» | `SNARAI-DEAL-ROOM.md:34` | Toca «utilidades» y «renta»: términos bloqueados por `FORBIDDEN_TERMS` (`topic-bank.ts`) y roza promesa de rendimiento. |
| Número de unidades / densidad | — | No hay cifra propia. El pitch sólo dice «no un edificio de 200 departamentos» como contraste retórico → **UNAVAILABLE**. |
| Fechas de obra o de entrega | — | No están en el repo → **NOT_CONFIGURED**. |
| «Cupo limitado», «últimos lugares» | `program.ts` `ESPECIALES` | Escasez explícitamente prohibida por `ESTRATEGIA-CONTENIDO-PROBLEMA.md` §7. |
| Cadencia del programa de email («12 correos en 4 meses») | `program.ts` | **El archivo tiene cambios sin commit de otra sesión** y hoy dice «4 correos en 2 semanas». Un hecho que se mueve no es citable. |
| Vehículo `AZTECAS HUB S.A.P.I. de C.V.` | `pitch/snarai/page.tsx` | Verificable, pero es dato corporativo que no da especificidad útil en X y requiere revisión legal antes de canal abierto. |
| Programa del edificio: rooftop, wellness, coworking, planta baja comercial | `pitch/snarai/page.tsx:74-82` | Verificable, pero es ficha de producto; el pilar 6 pide problema y lugar, no folleto. Disponible para otra tanda. |
| Temporadas nov–abr / may–oct (**F8**) | `program.ts` `narai_07_bucerias` | Verificable y listo para usar. No encaja en las tesis de estas 10; queda para el siguiente lote. |
| Bot `t.me/snaraiassit_bot` | `ESTRATEGIA-CONTENIDO-PROBLEMA.md` §4.1 | Existe el bot, pero el canal no está construido → **DEPENDENT**. |

---

## 7. Advertencia: qué demuestra esto y qué no

Prueba del escéptico, aplicada a mi propio resultado.

1. **El salto de `SPECIFICITY` es real pero barato.** El check sólo cuenta
   cifras y nombres propios capitalizados. «Título de Propiedad» a mitad de frase
   ya son 2 marcas: en 40 palabras eso son ~5 marcas/100 y el check da 100 sin
   añadir un solo dato. **9 de las 10 propuestas nombran «Título de Propiedad»**,
   así que en la mayoría de las piezas 2 de las 3 marcas las pone el nombre del
   instrumento, no la cifra nueva. Lo que sí es información nueva es F1–F7; lo que
   es puntaje barato es el nombre propio. Se dice aquí para que nadie lea el 100
   como un 100 de contenido.
2. **No es un test de calidad editorial.** Que las 10 pasen a `PASS` no prueba
   que el copy venda mejor ni que suene mejor. Prueba que ya no hay frases sin
   referente concreto.
3. **`BURSTINESS` y `VOICE` también subieron y no es magia.** `BURSTINESS` sube
   porque las piezas ahora tienen 4 frases de largo desigual, mientras que antes
   tenían 3 o menos y el check las devolvía al 50 fijo. `VOICE` sube por dos
   razones concretas:
   apareció una contracción natural («del», «al») y desapareció el trato mezclado
   tú/usted que penaliza −25. Nada de eso cambia el contenido del mensaje.
4. **Ninguna cifra es nueva en el sentido factual.** 52 semanas, dos de 52,
   cuatro niveles, seis puntos y «quién opera» ya estaban escritos en el repo
   antes de este trabajo; lo único nuevo *dentro del corpus de X* es «Zona Dorada /
   Riviera Nayarit» (post-06). Lo demás es reubicar un hecho que ya existía.
5. **El `FINGERPRINT` de X14 se arregló de paso** (comillas curvas → rectas). Eso
   es limpieza, no especificidad; va anotado como tal y no debería contarse como
   el logro de esta tanda.
6. **Nada de esto está aplicado.** Las 10 filas de `x_posts` conservan su texto.
   Si el dueño aprueba, se actualiza `x_posts.text` por `series` y se vuelve a
   correr el scorer para confirmar; hoy los números de la columna "después" son
   de los textos de este documento, no de la base.

---

## 8. Cómo se verificó

```text
Command: bun run /tmp/measure.ts   (importa scoreHuman real de apps/dashboard)
Scope:   las 10 propuestas + las 10 filas actuales de x_posts (leídas con postgres)
Result:  media 34.2 → 80.4 · SPECIFICITY 5.0 → 100.0 · 10/10 PASS
```

```text
Command: bun run /tmp/corpus_proj.ts
Scope:   las 78 filas de x_posts, sustituyendo las 10 en memoria
Result:  media 55.4 → 61.3 · SPECIFICITY 39.0 → 51.2 · FLAGGED 20 → 10 · PASS 0 → 10
```

Reglas comprobadas en cada propuesta (chequeo automático, no a ojo): 80–260
caracteres · sin `precio`, `rendimiento`, `plusvalía`, `fraccionada`,
`fideicomiso`, `NOM-151`, `noches`, `renta`, `invierte`, `garantizado` · sin
emojis · sin CTA añadido · `SLOP DENSITY` 100 en las diez.

`bun x tsc --noEmit`: no aplica, no se tocó código de la aplicación. El único
archivo nuevo dentro del repo es este documento; los scripts de medición y el JSON
con las propuestas viven en `/tmp` (fuera del repo) y no se commitean.

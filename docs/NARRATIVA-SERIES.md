# Narrativa de series · S'Narai

**Encargo:** el dueño lo dijo así: «si abres sólo un reel, así nada más, no tiene
sentido; no capta la atención; falta naturalidad, historia, seguimiento; cada uno
que lancemos debe tener sentido, a menos que sean historias que siguen su orden».

**Qué resuelve este documento:** el orden. No escribe copy nuevo —eso vive en
`docs/CONTENIDO-PILARES-1-2.md`— sino que declara **tres series con arco**, la
posición de cada pieza, y la regla que hace que cada pieza se sostenga sola aunque
nadie haya visto la anterior.

**Clasificación:** `SPECIFICATION ONLY`. No se agenda nada, no se mueve ninguna
fecha, no se toca la base. `NO commit · NO push · NO deploy`.

**Fuentes leídas:** `docs/AUDITORIA-CONTENIDO.md` · `docs/ESTRATEGIA-CONTENIDO-PROBLEMA.md` ·
`docs/MODOS-DE-CONTENIDO.md` · `docs/CONTENIDO-PILARES-1-2.md` ·
`docs/content/TANDA-A-REELS.md` · `TANDA-B-CARRUSELES.md` · `TANDA-C-X.md` ·
`TANDA-C2-X-EDUCATIVO.md` · `TANDA-D-HISTORIAS.md` ·
`apps/dashboard/src/lib/content/topic-bank.ts`.

---

## 1. El diagnóstico, en términos de estructura

La auditoría ya lo había medido sin llamarlo así: **15 clusters, 154 de 168
piezas (91.7 %) dentro de alguno, y 75 piezas en los cuatro mayores.** Eso no es
un problema de copy: es la consecuencia de producir por tanda y no por arco. Cada
tanda se escribe completa, se numera, se entrega — y cuando se publica, la pieza
que sale el martes no sabe que existe la del miércoles.

Un cluster es la misma frase dicha de otra manera. Una serie es una frase que
**avanza**. La diferencia no está en el texto de cada pieza: está en que la
segunda presupone a la primera y la cuarta cierra lo que la primera abrió.

De ahí las tres reglas que este documento impone y que el copy de
`CONTENIDO-PILARES-1-2.md` ya cumple:

```text
1. arranque autónomo   la primera frase se entiende sin haber visto nada antes:
                       no hay «como vimos», no hay «eso» sin antecedente
2. un dato por pieza   un lugar, una cifra del propio destinatario o un documento;
                       nunca dos, nunca una cifra de dinero
3. cierre que abre     la última frase deja una pregunta que la siguiente contesta,
                       sin anunciar el siguiente vídeo
```

La tercera es la que sostiene el seguimiento. No se pide «sígueme»: se deja una
pregunta abierta que sólo se contesta en la pieza siguiente.

---

## 2. Las tres series

| # | Serie | Promesa: qué aprende quien la sigue de principio a fin | Piezas | Eje |
|---|---|---|---:|---|
| **S1** | **El muro** | por qué comprar entero dejó de cerrar, y cómo medir su propio muro en una hoja | 4 | el monto no es el problema |
| **S2** | **El derecho** | qué es lo que sí se compra y con qué hoja se comprueba: no un saldo, no un refugio, un calendario con fecha | 4 | lo que se tiene se lee |
| **S3** | **La decisión** | cómo se decide con otros y cómo se deja escrita la salida antes de entrar | 4 | decidir es poner fecha |

### S1 · El muro

- **Formato:** 2 reels · 1 post de X · 1 carrusel.
- **Recorrido:** la primera puerta dejó de filtrar a nadie → la cuota que no pasa
  por ningún comité → la fecha que firma otro → el plazo más largo que el plan.
- **Por qué esta serie va primero:** abre con el problema del lector, no con el
  producto. Quien ya no puede comprar entero se reconoce antes de la segunda
  frase. Si la primera pieza de la cuenta explica «qué es un Título», ese lector se
  va antes de que exista la historia.
- **Qué queda aprendido:** el muro no es un monto. Es un calendario.

### S2 · El derecho

- **Formato:** 1 post de X · 2 carruseles · 1 reel.
- **Recorrido:** el saldo no dice lo que alcanza → la cuenta dejó de ser refugio →
  lo que sí se compra se mide en una fecha → decidir tarde se cobra en la confianza
  de quien decide (esa última es la bisagra hacia S3).
- **Por qué va en medio:** S1 cerró con «¿qué se puede comprar cuando no alcanza
  para todo?». Esta serie contesta sin presentar el producto: elimina lo que el
  lector cree que está comprando (un saldo, un refugio) y deja un objeto que se
  lee en un documento con fecha.
- **Qué queda aprendido:** hay una hoja distinta del estado de cuenta, y esa hoja
  es la que se lee.

### S3 · La decisión

- **Formato:** 1 carrusel · 1 reel · 2 posts de X.
- **Recorrido:** casi nunca decide uno → se comparan tres cosas que no son de la
  misma clase → el día de salir pesa un solo comprador → «ahorita lo veo» no tiene
  fecha.
- **Por qué cierra:** es la única serie que pide algo del lector, y lo pide al
  final: una fecha escrita. Si se publicara antes, pediría una decisión a alguien
  que todavía no sabe qué está decidiendo.
- **Qué queda aprendido:** decidir no es firmar; es escribir una fecha y dejarla
  por escrito. Y la salida se lee antes de entrar.

### 2.1 Por qué no son seis series de dos piezas

Dos piezas no hacen arco: hacen par. La auditoría lo muestra en pequeño —`SV-03` y
`SV-07` dicen lo mismo con cuatro días de diferencia y mismo visual—. El mínimo
para que una serie se note como serie es **cuatro**: planteamiento, mecanismo,
consecuencia y cierre. Las doce piezas alcanzan exactamente para tres series de
cuatro; no para cuatro de tres.

---

## 3. Tabla maestra: pieza → serie → posición → gancho → cierre

El gancho es la primera frase (se entiende sin contexto). El cierre es la última
(deja la pregunta que la siguiente contesta). El copy completo, con guion y
caption, está en `docs/CONTENIDO-PILARES-1-2.md`.

**El gancho se dice y se imprime igual.** La columna «Gancho» es una sola forma:
la primera frase que se oye, palabra por palabra, al principio del clip o del
bloque, y el mismo texto literal al principio de cada superficie que el formato
tenga —bloque narrado, placa 1 (o rótulo de la escena 1), guion y caption—. Medido
sobre las doce: **12 de 12 lo dicen primero y 12 de 12 lo tienen literal en todas
las superficies de su formato** (el post de X es una sola: publica, guioniza y
hace de caption con el mismo texto). Las cinco que se corrigieron en la primera
pasada (S1.1, S1.3, S2.2, S2.3 y S3.2) ya lo decían; las cuatro que faltaban
(S1.2, S2.1, S2.4 y S3.1) abrían con una frase autónoma distinta del gancho; y
las cuatro que lo decían pero lo parafraseaban en el rótulo o en el caption (S1.1,
S2.2, S2.3 y S3.2) ya dicen y ya imprimen el gancho literal en todas partes.

En S2.3 y S3.2 el gancho es el **tramo inicial literal de la primera frase**: la
frase hablada sigue después de ese tramo —el audio no se toca— y el rótulo de la
escena 1 dice el gancho, no la frase completa, porque 98 y 86 caracteres no se
leen en el plano 1. Una sola forma del gancho, no dos: lo que se dice primero es
lo que se ve. La medida está en `snarai-studio/out/copy-test/v3/MANIFEST.md` §3 y
§7.

| Pieza | Serie | Pos. | Formato | Modo | Gancho | Cierre que abre |
|---|---|---:|---|---|---|---|
| El filtro cambió de lugar | S1 | 1 | reel | contraste | La primera puerta de una compra ya no es la difícil. | Y esa hoja mensual no la firma el banco. |
| La segunda cuota | S1 | 2 | reel | documento | En una compra completa hay dos cuotas y sólo una aparece en tu expediente. | De las dos, sólo una fecha la eliges tú. |
| La fecha no es tuya | S1 | 3 | post X | documento | Cuando el crédito es la única puerta, la fecha en que sale tu dinero la firma otro. | ¿Cabe en el plan que tienes hoy? |
| Décadas contra ciclos | S1 | 4 | carrusel | contraste | El documento que vas a firmar dura más que el plan con el que llegas. | ¿Qué se puede comprar cuando no alcanza para todo? |
| El saldo no dice lo que alcanza | S2 | 1 | post X | contraste | Tu saldo no dice lo que puedes comprar. Dice lo que tenías. | ¿Cuántas semanas del año tienes previstas? |
| El refugio tenía una condición | S2 | 2 | carrusel | pregunta | El dinero guardado en el banco te cubrió mientras alcanzaba para lo que esperabas. | Lo que sí se compra se lee de otra manera. |
| Se mide en una fecha | S2 | 3 | reel | documento | Lo que sí se compra es el derecho sobre un inmueble. | ¿Y quién la revisa contigo? |
| El costo que no se anota | S2 | 4 | carrusel | contraste | Decidir tarde no se cobra en dinero. Se cobra en otra parte. | Y cuando por fin se sienta a decidir, casi nunca está solo. |
| ¿Quién más firma? | S3 | 1 | carrusel | pregunta | Comprar entero casi nunca lo decide una sola persona. | Comparan tres cosas que no son de la misma clase. |
| Tres naturalezas | S3 | 2 | reel | contraste | No decides porque comparas tres cosas distintas. | La que más pesa el día que quieres salir es el comprador. |
| Una sola dirección | S3 | 3 | post X | contraste | Un inmueble no reparte el riesgo: lo junta en una sola dirección. | ¿Esa salida ya tiene fecha y dueño? |
| La frase sin dueño | S3 | 4 | post X | pregunta | «Ahorita lo veo» no tiene fecha, dueño ni revisión. | Qué parte, con qué reglas y con qué salida. |

Reparto por formato: **4 reels · 4 carruseles · 4 posts de X**.
Reparto por modo: `contraste` 6 · `pregunta` 3 · `documento` 3 · `lugar` 0 (ninguna
de las tres series habla del lugar; el lugar tiene sus propias piezas y su propio
modo en `docs/MODOS-DE-CONTENIDO.md`).

### 3.1 Cómo se comprueba que cada pieza se sostiene sola

Cuatro pruebas por pieza, todas verificables leyendo sólo su propio copy:

| Prueba | Cómo se hace | Qué falla si no pasa |
|---|---|---|
| arranque autónomo | leer sólo la primera frase, sin título ni caption | si necesita un antecedente, hay que reescribir la frase, no el resto |
| gancho hablado | comparar la primera frase del bloque narrado con el gancho de §3, palabra por palabra | si el gancho no se dice, quien escucha recibe una pieza sin gancho — aunque esté en la placa o sólo en esta tabla |
| un solo dato | subrayar los datos concretos, contarlos | dos datos = dos piezas; ninguna cifra de dinero |
| cierre que abre | leer la última frase aislada: ¿es una pregunta o una afirmación que pide la siguiente? | si cierra en seco, la serie se rompe ahí |

Ninguna de las doce usa «como vimos», «en el vídeo anterior», «en el siguiente
vídeo» ni «link en bio». El encadenamiento se hace por pregunta, no por
referencia: así una pieza que llega por recomendación funciona igual que una que
llega en orden.

---

## 4. Cómo se nota que falta historia

Los tres casos van con su copy actual, la razón por la que no se sostiene solo, y
la versión corregida. Los tres son del archivo anterior
(`docs/CONTENIDO-PILARES-1-2.md`, versión previa a esta reorganización).

### Caso 1 · la frase que supone la pieza anterior

| | Texto |
|---|---|
| **Actual** | Gancho de P1.1: «El enganche ya no filtra a nadie.» |
| **Por qué no se sostiene** | «Ya no» compara contra un estado anterior que el lector no vivió en pantalla. Y «filtra» es una metáfora que la pieza nunca aterriza: no hay objeto que filtre. Si esta pieza llega sola —que es como llega—, la frase informa de un cambio que no se explicó. |
| **Corregido** | «La primera puerta de una compra ya no es la difícil.» |
| **Qué cambió** | el sujeto pasa de un concepto del producto (el enganche) a algo que el lector ya vio: una puerta que se cruza en una oficina. La palabra «difícil» da el giro sin pedir contexto. |
| **Cierre que ahora abre** | «Y esa segunda hoja no la firma el banco.» → la pieza siguiente contesta quién la firma. |

### Caso 2 · la pieza que empieza en una abstracción

| | Texto |
|---|---|
| **Actual** | Caption de P2.1: «El costo de esperar no se mide en lo que el dinero pudo dar. Eso nadie lo puede saber, y quien lo calcula está adivinando.» |
| **Por qué no se sostiene** | arranca con el nombre de una categoría («el costo de esperar») que es vocabulario de la estrategia, no del lector. La primera frase niega una medición que nadie propuso. El lector no sabe de qué espera se habla ni desde cuándo. |
| **Corregido** | «Lo que sí se compra no se mide en dinero. Se mide en una fecha.» |
| **Qué cambió** | cambia el sujeto: de una categoría («el costo de esperar») a un objeto («lo que sí se compra»). La segunda frase contesta la primera en cinco palabras y da el único dato de la pieza: una fecha. |
| **Cierre que ahora abre** | «¿Y quién la revisa contigo?» → la pieza siguiente contesta con quién se decide. |

### Caso 3 · la metáfora sin referente

| | Texto |
|---|---|
| **Actual** | Gancho de P2.4: «La cuenta que llega después.» |
| **Por qué no se sostiene** | «La cuenta» puede ser la de un restaurante, la de banco o la de una factura. Cinco palabras y ninguna dice de qué se habla. Funciona como título de una pieza que ya viste; no como primera frase de una pieza que llega sola. |
| **Corregido** | «Decidir tarde no se cobra en dinero. Se cobra en otra parte.» |
| **Qué cambió** | se nombra el hecho (decidir tarde) y se niega la explicación obvia (dinero) para abrir la real. La frase se entiende sin la serie; la serie le da el nombre exacto de «la otra parte» dos placas después. |
| **Cierre que ahora abre** | «Y cuando por fin se sienta a decidir, casi nunca está solo.» → S3 empieza con quién más firma. |

### 4.1 El patrón común a los tres

```text
lo que estaba mal      lo que se hizo
sujeto del producto    sujeto del lector
metáfora sin referente objeto concreto (puerta, hoja, fecha, comprador)
«ya no» / «como vimos» presente simple, sin comparación implícita
cierre en seco          cierre en pregunta
```

No es un problema de tono ni de longitud: los tres textos fallaban en la primera
frase y en la última. El centro de la pieza podía estar bien.

---

## 5. Qué NO cambia con esta reorganización

```text
el banco de tesis            las 25 siguen igual en topic-bank.ts
las tesis de las doce        las mismas doce, con otro orden y otro gancho
el CTA                       «Comenta SNARAI», el único autorizado
los modos                    documento · pregunta · contraste · lugar
lo publicado                 las 8 piezas publicadas no se tocan ni se retiran
lo agendado                  las 65 pendientes conservan su fecha: este documento propone, no mueve
la aprobación                sigue siendo por lote en /admin/content
```

Lo único que esta reorganización declara es **el orden de las doce piezas nuevas y
la unidad en la que se publican**. Nada de eso está cargado a base.

---

## 6. Estado de cada afirmación de este documento

| Afirmación | Evidencia | Sello |
|---|---|---|
| las doce piezas están escritas con arco y dentro de 450 caracteres | `docs/CONTENIDO-PILARES-1-2.md` §8, conteo ejecutado sobre los doce bloques | [MEDIDO] |
| ninguna pieza usa deícticos ni anuncia el siguiente vídeo | el mismo conteo: `deícticos: 0` | [MEDIDO] |
| el gancho se dice en la primera frase hablada y aparece literal en todas las superficies de su formato | 12 de 12 piezas · `snarai-studio/out/copy-test/v3/MANIFEST.md` §3 y §7 | [MEDIDO] |
| ningún término vetado aparece en el copy | `banned: no` sobre los 12 bloques | [MEDIDO] |
| la cuenta tenía 15 clusters y 154 piezas duplicadas | `docs/AUDITORIA-CONTENIDO.md` §5 | [PREEXISTENTE] |
| los cuatro clusters mayores concentran 75 piezas | `docs/AUDITORIA-CONTENIDO.md` §5 | [PREEXISTENTE] |
| el pilar 1 y el 2 suman 13.7 % del corpus | `docs/AUDITORIA-CONTENIDO.md` §6.1 | [PREEXISTENTE] |
| el modo es obligatorio en el banco | `apps/dashboard/src/lib/content/topic-bank.ts` | [PREEXISTENTE] |
| las doce piezas nuevas están producidas | no existen como video ni placa | [NO] |
| las series están cargadas a base | 0 filas; no hay columna `series` | [NO] |
| el calendario se movió | no se movió ninguna fecha | [NO] |

**Clasificación de la entrega:** `SPECIFICATION ONLY` — tres series diseñadas y
doce copys reescritos. Nada cableado a base, nada producido, nada agendado.

---

## 7. Orden de publicación propuesto

Una serie por semana. No se mezclan arcos: si el lunes sale S1 y el miércoles S3,
el lector recibe dos historias a medias y ninguna pregunta contestada.

**Estructura de cada semana (la misma franja que ya usa el calendario):**

| Día | Pieza | Formato |
|---|---|---|
| lunes | posición 1 | el que fija la serie: reel, carrusel o post de X |
| miércoles | posición 2 | idem |
| viernes | posición 3 | idem |
| sábado 09:00 | posición 4 | idem (el carrusel del sábado es la franja de guardado) |

**Las tres semanas:**

| Semana | Serie | Lunes | Miércoles | Viernes | Sábado |
|---|---|---|---|---|---|
| 1 | **S1 · El muro** | S1.1 reel | S1.2 reel | S1.3 post X | S1.4 carrusel |
| 2 | **S2 · El derecho** | S2.1 post X | S2.2 carrusel | S2.3 reel | S2.4 carrusel |
| 3 | **S3 · La decisión** | S3.1 carrusel | S3.2 reel | S3.3 post X | S3.4 post X |

**Semana 4: no se publica serie.** Es la semana de lectura: se cierran las 168 h de
la última pieza y se decide con dato si la siguiente serie se escribe con el mismo
modo o con otro (`docs/MODOS-DE-CONTENIDO.md` §5.4). Publicar una cuarta serie sin
haber leído las tres primeras es volver a producir por tanda.

**Reglas del orden:**

1. La serie se publica completa o no se publica. Media serie es exactamente el
   problema que este documento corrige.
2. Cada serie empieza el lunes con su posición 1. La posición 1 siempre es la que
   se entiende sin contexto, porque es la que va a llegar por recomendación.
3. Entre series no hay piezas de relleno: el domingo sigue libre y la semana 4 es
   de lectura.
4. Si una pieza de la serie no está producida, se retrasa la serie entera una
   semana. No se sustituye por otra pieza del mismo pilar: eso rompe el arco y
   vuelve a llenar el cluster.
5. Nada sale sin `approved = true`. La serie no cambia esa regla.

**Lo que sustituye:** este orden reemplaza el criterio de «una pieza por día según
el pilar». Cuando se autorice, las doce piezas nuevas entran en las semanas 1 a 3
y las pendientes que duplican su tesis se quedan fuera del calendario, como ya
proponía la auditoría (`PUBLICAR` 64 · `GUARDAR` 18 · `RETIRAR` 86).

---

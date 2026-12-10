# Primer contacto · 15 prospectos del job `8971c582`

> **Estado: preparación. Nada enviado, nada aprobado, nada en cola.**
> Los 15 siguen en `NEW` en la base. Aprobar y enviar es un acto humano del dueño,
> desde su propio correo. Este documento no dispara nada.
>
> Fecha de preparación: 10 dic 2026 · Deal Pod `village` · Landing `/pitch/village`
> Fuente de verdad: `nexus_prospects` (filas del job `8971c582-6c9b-42f8-ae55-2b41b7b2a04c`, `status='NEW'`)
> Complemento del corpus: cada dato de empresa, cargo y correo se verificó **contra la URL de la fuente**, no contra la fila.

Consulta con la que se armó el paquete (reproducible, sin datos sensibles):

```sql
select company, person_name, role, email, door, source_type, source_url,
       confidence, raw, source_title, published_at
from nexus_prospects
where job_id = '8971c582-6c9b-42f8-ae55-2b41b7b2a04c' and status = 'NEW'
order by door, confidence desc;
```

---

## 1. Resumen: qué hay realmente en la bandeja

Los 15 registros **no son 15 objetivos**. Son 15 filas, de las cuales dos pares están
duplicados (Braemar dos veces, Omer Acar dos veces): **13 objetivos únicos**.

| Puerta (propuesta) | Filas | Objetivos únicos | Correo en la fila (`email`) | Correo adicional localizable en la fuente | Mensaje base |
| --- | ---: | ---: | ---: | ---: | --- |
| `CONSOLIDATOR` | 6 | 4 | 1 | 2 (fila 9 y fila 10) | §3.1 |
| `PATIENT_CAPITAL` | 3 | 3 | 0 | 0 | §3.2 |
| `BROKER` | 1 | 1 | 0 | 0 | §3.3 |
| `MX_FAMILY` | 0 | 0 | 0 | 0 | §3.4 (sin destinatario) |
| `SOVEREIGN` | 0 | 0 | 0 | 0 | §3.5 (sin destinatario) |
| *Fuera de las cinco puertas* | 5 | 5 | 0 | 0 | no enviar (§2) |
| **Total** | **15** | **13** | **1** | **2** | |

Con dirección utilizable quedan **3 filas / 2 objetivos únicos** (Braemar y Service
Properties Trust). **11 objetivos únicos no tienen ningún correo.**

### Hallazgos que el dueño debe saber antes de aprobar

1. **La columna `door` de la base no sirve como clasificación.** Sólo 3 filas traen
   puerta (`CONSOLIDATOR`) y es un **falso positivo del regex**: el patrón
   `/consolidat|roll-?up|holding hotelero|grupo hotelero/i`
   (`apps/dashboard/src/lib/prospecting/extract.ts:54`) casó con
   *"Consolidated"* de los estados financieros consolidados de TIAA, Ready Capital y
   Capitol Federal. Verificado: la única coincidencia en los tres documentos es
   `Consolidation` / `consolidated` / `Consolidated`.
   Las otras 12 filas traen `door` vacío.
   → En la tabla de §2 la columna **Puerta** es una *propuesta razonada*, marcada como tal;
   la columna *(base)* conserva lo que dice la base.
2. **El job pedía `MX_FAMILY` y no devolvió ninguna oficina de familia mexicana.**
   `spec.doors = ["MX_FAMILY","PATIENT_CAPITAL","CONSOLIDATOR"]`, `spec.query = "hotel investment"`.
   Lo que entró fueron REITs hoteleros de EE. UU., dos bancos, un prestamista, un fondo
   indio y cinco ponentes de conferencia. **Cero family offices de México.**
3. **Cinco de los 15 no encajan en ninguna puerta**: dos bancos (Amerant, Capitol
   Federal), un prestamista de crédito inmobiliario (Ready Capital), una empresa de
   nómina (Payroll Protect) y una OTA (Booking.com). No se les escribió mensaje: mandarles
   el paquete quema el dominio y no produce nada.
4. **Un dato sucio de extracción**: la fila de Amerant trae
   `person_name = "Team Carlos Iafigliola President"`. Leído en la fuente, la persona es
   **Carlos Iafigliola, President, CEO and Director** (desde mayo de 2026). La fila hay que
   corregirla antes de marcarla `APPROVED`.
5. **Braemar está en medio de un proceso de accionistas** (planilla independiente,
   venta de Four Seasons Resort Scottsdale, separación de Ashford). Un correo comercial
   frío en ese momento se pierde o irrita. Recomendación: no enviar a Braemar en esta ola.

---

## 2. Tabla de los 15

Leyenda · **Puerta** = propuesta del sistema (la base sólo dice `CONSOLIDATOR` en las filas 1, 2 y 3) · **Conf.** = `nexus_prospects.confidence` · URL completa en Anexo A.

| # | Empresa | Persona | Cargo | Puerta (base) | Correo | Fuente | Línea personalizada propuesta | Conf. |
| --: | --- | --- | --- | --- | --- | --- | --- | --: |
| 1 | TIAA Real Estate Account | **contacto genérico** | — | `CONSOLIDATOR` (⚠ falso positivo) → propuesta `PATIENT_CAPITAL` | **falta** | 8-K, 31 jul 2026 [A1] | El 8-K del 31 de julio de 2026 describe la cuenta y su mezcla con liquidez; es capital institucional, no un operador hotelero. | 55 |
| 2 | Ready Capital Corp | **contacto genérico** | — | `CONSOLIDATOR` (⚠ falso positivo) → **fuera de las cinco** | **falta** | Suplemento 4T 2025, publicado 26 feb 2026 [A2] | Su suplemento de datos financieros del 4T 2025 describe una cartera de préstamos: prestamista, no comprador. | 55 |
| 3 | Capitol Federal Financial, Inc. | **contacto genérico** | — | `CONSOLIDATOR` (⚠ falso positivo) → **fuera de las cinco** | **falta** | Presentación trimestral, oct 2026 [A3] | Su presentación trimestral de octubre de 2026 es de un banco de ahorro: no tiene mandato hotelero. | 55 |
| 4 | Braemar Hotels & Resorts Inc. | Justin Coe *(contacto de prensa del comunicado)* | Chief Accounting Officer | — → propuesta `CONSOLIDATOR` | `jcoe@ashfordinc.com` | Comunicado, 26 oct 2026 [A4] | El comunicado del 26 de octubre de 2026 presenta la planilla independiente para su nueva etapa; usted firma como contacto. | 76 |
| 5 | Amerant Bancorp Inc. | Carlos Iafigliola *(fila sucia: «Team Carlos…»)* | President, CEO and Director | — → **fuera de las cinco** | **falta** | Presentación de inversionistas, 31 ago 2026 [A5] | La presentación del 31 de agosto de 2026 lo identifica como presidente y CEO desde mayo de 2026. | 66 |
| 6 | KEDAARA CAPITAL INVESTMENT MANAGERS LIMITED | **contacto genérico** | — | — → propuesta `PATIENT_CAPITAL` | **falta** | Form ADV, CRD 165230 [A6] | Su registro Form ADV (CRD 165230) describe un gestor de fondos cerrados con base en India; la fuente no publica persona ni correo. | 53 |
| 7 | H.A Advisors Ltd | Hiro Abe | Managing Director | — → propuesta `BROKER` | **falta** | IHIF Asia 2026, ponentes [A7] | Aparece como Managing Director de H.A Advisors Ltd en la lista de ponentes de IHIF Asia 2026. | 35 |
| 8 | Sunstone Hotel Investors, Inc. | **contacto genérico** | — | — → propuesta `CONSOLIDATOR` | **falta** | Presentación corporativa, dic 2026 [A8] | Su presentación corporativa de diciembre de 2026 se publicó como exhibición de un 8-K; propietario hotelero con activos en operación. | 35 |
| 9 | Braemar Hotels & Resorts Inc. *(duplicado de 4)* | Justin Coe | Chief Accounting Officer | — → propuesta `CONSOLIDATOR` | `jcoe@ashfordinc.com` (en la fuente; la fila lo trae vacío) | Comunicado de cartera, 8 oct 2026 [A9] | El comunicado anuncia el acuerdo para vender Four Seasons Resort Scottsdale y separarse de Ashford para operar como REIT autogestionado. | 35 |
| 10 | Service Properties Trust | Kevin Barry *(en la fuente; la fila no lo trae)* | Senior Director, Investor Relations | — → propuesta `CONSOLIDATOR` | `ir@svcreit.com` (en la fuente; **falta** en la fila) | Resultados 1T 2026, 6 may 2026 [A10] | Los resultados del primer trimestre de 2026 listan a Kevin Barry como contacto de relación con inversionistas. | 35 |
| 11 | Accor — Raffles & Fairmont | Omer Acar | CEO, Raffles & Fairmont Hotels & Resorts | — → propuesta `CONSOLIDATOR` | **falta** | ALIS 2027, ponentes al 2 dic 2026 [A11] | En la lista de ponentes de ALIS 2027 aparece como CEO de Raffles & Fairmont, Accor. | 35 |
| 12 | Payroll Protect | Gabriel Albarian | President | — → **fuera de las cinco** | **falta** | ALIS 2027, ponentes al 2 dic 2026 [A12] | Aparece en ALIS 2027 como presidente de Payroll Protect: empresa de nómina, sin encaje en ninguna de las cinco puertas. | 35 |
| 13 | Starwood Capital Group | Tim Abram | Managing Director, Global Co-Head of Hotels | — → propuesta `PATIENT_CAPITAL` | **falta** | NYU IHIF 2026, ponentes [A13] | La lista de ponentes de NYU IHIF 2026 lo registra como Managing Director y Global Co-Head of Hotels de Starwood Capital Group. | 35 |
| 14 | Accor — Raffles & Fairmont *(duplicado de 11)* | Omer Acar | Chief Executive Officer | — → propuesta `CONSOLIDATOR` | **falta** | NYU IHIF 2026, ponentes [A14] | La lista de NYU IHIF 2026 lo registra como CEO de Raffles and Fairmont, Accor. **Duplicado: un solo envío.** | 35 |
| 15 | Booking.com | Ian Ackland | Managing Director, Americas | — → **fuera de las cinco** | **falta** | NYU IHIF 2026, ponentes [A15] | La lista de NYU IHIF 2026 lo registra como Managing Director, Americas, de Booking.com: distribución, no compra. | 35 |

**Regla de la tabla:** donde dice *contacto genérico* no hay persona identificada en la
fuente. No se inventó ninguna. Para esos casos se propone el buzón institucional del sitio
(ver §5), nunca un nombre supuesto como «Estimado director».

**Nota sobre Braemar (filas 4 y 9):** `jcoe@ashfordinc.com` es el correo de Justin Coe en
**Ashford Inc.**, el asesor de Braemar, no un buzón del REIT. El mismo comunicado ofrece
`Braemar@Longacresquare.com` (Longacre Square Partners, agencia de relación con
inversionistas). Para un primer contacto comercial, el buzón de la agencia es el vehículo
correcto; el de un Chief Accounting Officer no.

**Nota sobre SVC (fila 10):** el documento lista además correos de analistas
(Moody's, S&P, Wells Fargo, B. Riley). **No son prospectos**: son cobertura de deuda.
No se usan.

---

## 3. Mensajes base por puerta

Cada mensaje va de 90 a 130 palabras (sin contar asunto, línea de baja ni firma): el
cuerpo fijo mide entre 93 y 100, y el hecho verificado de la primera línea entre 15 y 25,
de modo que el correo completo queda entre 108 y 125. El **primer párrafo es un hueco**: el
operador lo sustituye por la «línea personalizada» de la tabla, que cita el hecho concreto
ya verificado. Debajo de cada base va un ejemplo armado con un prospecto real de este lote.

Reglas de contenido aplicadas a los cinco: sin precio, sin rendimiento, sin plusvalía,
sin fraccionado, sin fideicomiso, sin NOM-151, sin noches, sin renta, sin «invierte», sin
«garantizado», sin «últimos lugares». Español de México en los que van en español; inglés
en los que están en inglés.

### 3.1 `CONSOLIDATOR` — dueños y operadores hoteleros (inglés)

**Asunto:** Off-market resort, Mexican Pacific — owner direct

> Hello {name},
>
> {one verified fact from the source — e.g.: Your 26 October 2026 release announced the independent board slate for Braemar's next chapter as a self-managed REIT.}
>
> We work with the direct owner of an operating resort on Mexico's Pacific coast: a five-star hotel in operation, an established membership base, commercial space and a golf course. The mandate is owner-direct and off-market, and we are showing it privately to a short list of hotel owners and operators before any wider process. There are no documents attached to this note; we would rather ask first whether the profile is relevant to you at all.
>
> Would an asset of that profile fit your 2027 acquisition review? A one-line yes or no is enough.
>
> Equipo de S'Narai

**Ejemplo armado (fila 4, Braemar):** *«Justin — your 26 October 2026 release announced the independent board slate for Braemar's next chapter as a self-managed REIT. We work with the direct owner of…»* (117 palabras en total)

### 3.2 `PATIENT_CAPITAL` — capital de largo plazo (inglés)

**Asunto:** Single-asset resort, Mexican Pacific — owner direct

> Hello {name},
>
> {one verified fact — e.g.: The NYU IHIF 2026 speaker list has you as Managing Director and Global Co-Head of Hotels at Starwood Capital Group.}
>
> We represent the direct owner of an operating resort on Mexico's Pacific coast: a five-star hotel in operation, a membership base, commercial space and a golf course. It is offered owner-direct and off-market, and we are sharing it first with a short list of long-term institutional holders before any process is opened. No documents are attached here: if the profile is relevant, we will ask before sending anything further.
>
> Is a single-asset position of that profile within your current mandate? A one-line yes or no is enough; a "not our segment" also closes the loop.
>
> Equipo de S'Narai

**Ejemplo armado (fila 13, Tim Abram):** *«Tim — the NYU IHIF 2026 speaker list has you as Managing Director and Global Co-Head of Hotels at Starwood Capital Group. We represent the direct owner of…»*

### 3.3 `BROKER` — asesores de capital markets (inglés)

**Asunto:** Owner-direct resort mandate, Mexican Pacific — first look

> Hello {name},
>
> {one verified fact — e.g.: You appear as Managing Director at H.A Advisors Ltd on the IHIF Asia 2026 speaker list.}
>
> We hold an owner-direct mandate on an operating resort on Mexico's Pacific coast: a five-star hotel in operation, a membership base, commercial space and a golf course. Before the process opens, we are giving a small number of advisers who cover this segment a first look, so we can hear whether the profile is readable to buyers. No documents are attached; we would rather hear your read on the segment first.
>
> Do you cover owner-direct resort mandates in Mexico? One line is enough; "not our segment" also helps.
>
> Equipo de S'Narai

### 3.4 `MX_FAMILY` — oficinas de familia en México (español)

**Sin destinatario en este lote.** El job la pedía y no devolvió ninguna. El mensaje queda
listo para la siguiente ola, cuando exista al menos un nombre verificado.

**Asunto:** Activo en operación, Pacífico mexicano — sin proceso abierto

> Estimado {nombre}:
>
> {hecho verificado — p. ej.: Lo ubico en la lista de ponentes de {conferencia}, donde aparece como {cargo} de {despacho}.}
>
> Representamos directamente al propietario de un resort en operación en el Pacífico mexicano: hotel cinco estrellas operando, base de membresías, plaza comercial y campo de golf. La operación es directa con el dueño y se comparte en privado, con un grupo corto, antes de abrir cualquier proceso. La identidad y la ubicación exacta se entregan al firmar el acuerdo de confidencialidad.
>
> ¿Una ficha de una página sobre el activo entra en su revisión de este trimestre? Con un sí o un no basta.
>
> Equipo de S'Narai

### 3.5 `SOVEREIGN` — fondos soberanos y multilaterales (español; variante EN al final)

**Sin destinatario en este lote.**

**Asunto:** Activo hotelero en operación, Pacífico mexicano — acercamiento privado

> Estimado {nombre}:
>
> {hecho verificado — p. ej.: Su oficina aparece en el directorio público de {fuente} como responsable de {área}.}
>
> Representamos al propietario de un resort integrado en operación en el Pacífico mexicano: hotel cinco estrellas, base de membresías, plaza comercial y campo de golf. No hay proceso abierto: compartimos el activo en privado con un grupo corto de compradores institucionales antes de decidir si se abre uno. Identidad y ubicación exacta, tras el acuerdo de confidencialidad. No hay documentos adjuntos en este primer mensaje.
>
> ¿Tiene sentido una llamada de 20 minutos con su equipo de bienes raíces? Un sí o un no es suficiente.
>
> Equipo de S'Narai

**Variante EN (fragmento de sustitución del párrafo de oferta, para fondos del Golfo o
multilaterales de habla inglesa):**
*«We represent the owner of an operating integrated resort on Mexico's Pacific coast — five-star hotel, membership base, commercial space, golf course. No process is open: we are sharing it privately with a short list of institutional buyers before deciding whether to run one.»* — misma estructura, misma pregunta cerrada, misma firma.

---

## 4. Reglas de envío (duras)

1. **Un mensaje por prospecto, y uno por empresa.** Braemar tiene dos filas y Omer Acar
   tiene dos: se envía **una** vez. Si el dueño ya escribió antes a esa empresa por otro
   canal, no se envía.
2. **Sin seguimiento automático.** No hay secuencia, no hay reenvío programado, no hay
   «segundo toque al día 5». Si no hay respuesta en 10 días hábiles, se cierra y se anota.
   Un solo mensaje y silencio es la regla.
3. **Baja visible.** Al final de cada correo, una línea:
   *«Si no desea recibir más mensajes de nuestra parte, responda "baja" y no volvemos a
   escribir.»* Quien pide baja pasa a `REJECTED` en `nexus_prospects` el mismo día, con
   motivo `baja solicitada`. Esa marca es definitiva.
4. **Nada de adjuntos en el primer correo.** Ni PDF, ni OM, ni teaser, ni tarjeta. Texto
   plano. Si piden el documento, se envía después, con enlace propio y bajo confidencialidad.
5. **Nada de enlaces de radar en el primer correo.** El link `/l/{code}` es de la Onda 1 y
   identifica al destinatario; se reserva para quien ya contestó.
6. **Envío manual, desde el correo del dueño.** No se usa la cuenta transaccional del
   sistema (`EMAIL-PROGRAMA-NARAI.md` es otra cosa: es el programa de la lista propia).
7. **Horario y volumen.** 09:00–14:00 CDMX, máximo 8 correos por día, y nunca dos de la
   misma puerta seguidos el mismo día.
8. **Idioma.** Inglés a los 8 objetivos de este lote (todos angloparlantes: EE. UU., India,
   Asia y los directivos de Accor y Starwood); español a las oficinas de familia mexicanas y
   a los fondos soberanos, que todavía no tienen destinatario.

### Qué NO prometer (lista cerrada)

- **Nada de dinero.** Ni precio, ni rango, ni «valor esperado», ni rendimiento, ni
  plusvalía, ni proyección de ocupación, ni tarifa promedio, ni noches vendidas.
- **Nada de estructura legal.** Ni fideicomiso, ni fracción, ni NOM-151, ni «listo para
  escriturar», ni régimen de propiedad que no esté confirmado en el expediente.
- **Nada de plazo.** No se promete fecha de cierre, ni que el activo siga disponible en
  una fecha, ni exclusividad a nadie.
- **Nada de terceros.** No se afirma que hay otros interesados, que hay un banco
  involucrado, ni que un tercero ya aprobó algo.
- **Nada de certeza sobre el activo.** Si un dato no está en el expediente firmado por el
  dueño, no se dice. Se dice «se entrega bajo confidencialidad» y se detiene ahí.
- **Nada de presión.** Sin «últimos lugares», sin escasez inventada, sin «respuesta
  urgente».
- **Nada de engaño sobre el origen del contacto.** Si preguntan de dónde salió el correo,
  la respuesta es la verdad: la lista de ponentes de la conferencia o el comunicado de la
  empresa. Está en la columna *Fuente* de la tabla.

---

## 5. Qué falta

### 5.1 Correos: 11 objetivos únicos sin dirección

| # | Objetivo | Qué falta | Dónde se busca (ruta concreta) |
| --: | --- | --- | --- |
| 1 | TIAA Real Estate Account | Correo y persona | El 8-K sólo da teléfono (800-842-2252) y `TIAA.org`. Ruta: página institucional de TIAA, sección de relación con inversionistas; si no hay buzón público, formulario del sitio. |
| 2 | Ready Capital Corp | Correo y persona | Página de Investor Relations de la empresa; su `DEF 14A` suele publicar el buzón de IR. |
| 3 | Capitol Federal Financial | Correo y persona | Sección Investor Relations de `cffc.com`; el `DEF 14A` lista el contacto. |
| 5 | Amerant Bancorp | Correo | Investor Relations de `amerantbank.com`; el `DEF 14A` de 2026 trae el buzón. |
| 6 | Kedaara Capital | Correo y persona | **SEC ADV**: `adviserinfo.sec.gov/firm/summary/165230` da dirección y teléfono, no correo. El correo se busca en el sitio del despacho o vía el formulario de contacto. |
| 7 | H.A Advisors (Hiro Abe) | Correo | Sitio del despacho o LinkedIn; la página de ponentes de IHIF Asia no publica correo. |
| 8 | Sunstone Hotel Investors | Correo y persona | Investor Relations de `sunstonehotels.com`; `DEF 14A` de 2026. |
| 11 / 14 | Omer Acar (Accor) | Correo | No hay correo público de un CEO de marca. Ruta: prensa/IR de Accor o un intermediario. **Recomendación: no enviar correo frío a un CEO de marca en la primera ola.** |
| 12 | Payroll Protect (Gabriel Albarian) | Correo | Sitio de la empresa. **Recomendación: no enviar** (fuera de las cinco puertas). |
| 13 | Tim Abram (Starwood Capital) | Correo | `starwoodcapital.com` (contacto) y **SEC ADV** de Starwood Capital Group; el ADV da teléfono, el correo se busca en el sitio. |
| 15 | Ian Ackland (Booking.com) | Correo | LinkedIn corporativo. **Recomendación: no enviar** (distribución, no compra). |

**Dónde NO buscar:** comprar listas, scrapear LinkedIn, adivinar patrones
(`nombre@empresa.com`) y mandar a un buzón supuesto. Un rebote quema el dominio y el
contacto. Si el buzón no es verificable, el prospecto queda en `NEW` con la nota
«sin correo: buscar en la fuente».

### 5.2 Personas: 5 objetivos sin nombre

1, 2, 3, 6 y 8 no tienen persona identificada. Se marcan como **contacto genérico** y se
propone el buzón institucional del sitio (`ir@…`), nunca un nombre supuesto. Si el sitio no
publica buzón, el prospecto no entra a la ola.

### 5.3 Deuda de datos en la bandeja (antes de aprobar)

| Problema | Filas | Acción |
| --- | --- | --- |
| `door` asignada por falso positivo (`consolidated`) | 1, 2, 3 | Reclasificar; no confiar en `door` para segmentar |
| `person_name` sucio (`Team Carlos Iafigliola President`) | 5 | Corregir a `Carlos Iafigliola` |
| Duplicados por URL distinta | 4/9 (Braemar), 11/14 (Omer Acar) | Enviar una sola vez; el dedupe por dominio no los unió |
| `email` vacío aunque la fuente lo trae | 9, 10 | Escribir `jcoe@ashfordinc.com` e `ir@svcreit.com` tras verificar |
| Confianza 35 (umbral mínimo del job) | 7, 8, 9, 10, 11, 12, 13, 14, 15 | Son insumos de investigación, no compradores calificados |
| Cero `MX_FAMILY` pese a que el job la pedía | — | Ampliar `targetUrls` a directorios de family offices MX; la corrida actual no los alcanza |

### 5.4 Lo que este paquete no resuelve

- No hay ninguna prueba de que estos 13 sean compradores del activo. Son propietarios
  hoteleros, un par de asesores y varios ponentes de conferencia.
- No hay OM, teaser ni ficha del activo en este documento. Si el dueño quiere enviar algo
  más que texto, primero hay que decidir qué se comparte y bajo qué confidencialidad.
- No hay enlace de radar asignado a estos 13. Si se quiere medir apertura, hay que crear
  los links (`/l/{code}`) antes de enviar.

---

## Anexo A · Fuentes (URL completa)

| Ref | URL |
| --- | --- |
| A1 | https://www.sec.gov/Archives/edgar/data/946155/000094615526000088/tiaareaq2a02.htm |
| A2 | https://www.sec.gov/Archives/edgar/data/1527590/000162828026012348/readycapital-supplementa.htm |
| A3 | https://www.sec.gov/Archives/edgar/data/1490906/000149090626000036/cffnirdeck0926.htm |
| A4 | https://www.sec.gov/Archives/edgar/data/1574085/000110465926118592/tm2628258d1_ex99-1.htm |
| A5 | https://www.sec.gov/Archives/edgar/data/1734342/000162828026059818/exhibit991-8xk.htm |
| A6 | https://adviserinfo.sec.gov/firm/summary/165230 |
| A7 | https://www.ihifasia.com/ihifasiacom/speakers |
| A8 | https://www.sec.gov/Archives/edgar/data/1295810/000129581026000011/sho-ex99_1.htm |
| A9 | https://www.sec.gov/Archives/edgar/data/1574085/000157408526000151/ex991portfolioupdatepressr.htm |
| A10 | https://www.sec.gov/Archives/edgar/data/945394/000094539426000030/svc_033126xexhibitx992.htm |
| A11 | https://www.alisconference.com/program |
| A12 | https://www.alisconference.com/program |
| A13 | https://www.ihifamericas.com/ihifamericascom/nyu-ihif-speakers |
| A14 | https://www.ihifamericas.com/ihifamericascom/nyu-ihif-speakers |
| A15 | https://www.ihifamericas.com/ihifamericascom/nyu-ihif-speakers |

---

## Anexo B · Evidencia de este documento

| Afirmación | Evidencia | Sello | Estado |
| --- | --- | --- | --- |
| 15 filas `NEW` en el job | `select count(*) … group by status` → `15\|NEW` | [INSPECCIÓN] | Verificado 10 dic 2026 |
| Sólo 1 fila con correo | misma consulta, columna `email` | [INSPECCIÓN] | Verificado |
| `door` sólo en 3 filas | misma consulta, columna `door` | [INSPECCIÓN] | Verificado |
| Falso positivo `CONSOLIDATOR` | las tres URL contienen sólo `Consolidation`/`consolidated`/`Consolidated` casando `/consolidat/i` | [INSPECCIÓN] | Verificado |
| Justin Coe / `jcoe@ashfordinc.com` | cuerpo del comunicado A4 y A9: «Contact: Justin Coe Chief Accounting Officer» | [INSPECCIÓN] | Verificado |
| Kevin Barry / `ir@svcreit.com` | cuerpo de A10, bloque *Investor Relations Contact* | [INSPECCIÓN] | Verificado |
| Carlos Iafigliola, President, CEO and Director | A5: «appointed President, CEO and Director in May 2026» | [INSPECCIÓN] | Verificado |
| Cargos y empresas de los 5 ponentes | A7, A11, A13: tarjetas de ponente con nombre, cargo y empresa | [INSPECCIÓN] | Verificado |
| Los mensajes no se enviaron | este documento no ejecuta código ni correo | [NUEVO] | Nada enviado |
| Correos de los 11 restantes | no localizados | — | **UNKNOWN** |

**Clasificación de la entrega:** documento de contenido y evidencia =
`IMPLEMENTED + WIRED` (existe como archivo, sin código que ejecutar).
La recolección de los 11 correos y la corrección de las filas anotadas en §5.3 =
`SPECIFICATION ONLY`.

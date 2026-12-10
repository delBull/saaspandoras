# Paquete de primer contacto · 31 prospectos `NEW`

> **Estado: preparación. Nada enviado, nada aprobado, nada en cola.**
> Los 31 siguen en `NEW` en la base. Aprobar y enviar es un acto humano del dueño,
> desde su propio correo. Este documento no dispara nada.
>
> Fecha de preparación: 10 dic 2026 · Deal Pod `village` · Landing `/pitch/village`
> Fuente de verdad: `nexus_prospects`, filas con `status='NEW'` (dos jobs: `8971c582` con 27
> filas y `ddc3bc15` con 4).
> Cada dato de empresa, cargo, correo y hecho se verificó **contra la URL de la fuente**
> (`source_url`), y cuando el correo no estaba ahí, contra el folleto Form ADV Parte 2A o
> la página de contacto del despacho — nunca por patrón ni por suposición.

Consulta con la que se armó el paquete (reproducible, sin datos sensibles):

```sql
select job_id, source_type, company, person_name, role, email, door,
       source_url, confidence, source_title, published_at
from nexus_prospects
where status = 'NEW'
order by case source_type
           when 'adv' then 1 when 'formd' then 2
           when 'directory' then 3 when 'sec' then 4 else 5 end,
         confidence desc;
```

---

## 0. Qué cambió respecto del paquete anterior

1. **El paquete anterior ya no describe esta bandeja.** Aquel documento cubría 15 filas
   del job `8971c582`; hoy el mismo job tiene 27 `NEW` y otro job (`ddc3bc15`) aporta 4
   más. El paquete se rehace completo.
2. **La descripción del activo se corrigió.** Los mensajes anteriores afirmaban «hotel
   cinco estrellas en operación, base de membresías, plaza comercial y campo de golf».
   Eso **no aparece** en la copia aprobada de la landing (`apps/dashboard/src/app/pitch/village/page.tsx`)
   ni es legible en el OM (`apps/dashboard/private/deals/village/om.pdf` es un PDF de
   imagen, sin capa de texto). La descripción de este paquete usa solo lo que la landing
   sí afirma: **activo hotelero en operación, con equipo, licencias y contratos
   existentes, en el Pacífico mexicano, fuera de mercado e identificado solo bajo
   confidencialidad**. Si el dueño quiere decir más, tiene que autorizarlo por escrito.
3. **La columna `door` sigue inservible.** 30 de 31 filas la traen vacía. La única que
   trae valor es `CUSTOS FAMILY OFFICE LLC` con `MX_FAMILY`, y es un error: su folleto ADV
   sitúa la oficina principal en Austin, Texas. No hay ninguna oficina de familia mexicana
   en la bandeja. La columna **Puerta** de §2 es propuesta razonada, no dato de la base.
4. **El correo verificado más valioso del lote anterior queda fuera por regla.** Braemar
   (`jcoe@ashfordinc.com`) es un REIT cotizado y el criterio de descarte excluye REITs
   cotizados. Se documenta en §3 por si el dueño decide anular la regla para ese caso.

---

## 1. Recuento

**31 filas → 25 entidades únicas.** Hay **6 filas duplicadas**: `22C Capital` aparece en
4 sociedades del mismo fondo, `Azuro Capital Ventures` en 2 series, `Omer Acar` en 2
listas de ponentes y `Braemar` en 2 comunicados.

| Puerta | Entidades | Enviables hoy | Requieren paso previo |
| --- | ---: | ---: | ---: |
| `PATIENT_CAPITAL` | 3 | 2 | 1 |
| `BROKER` | 1 | 1 | 0 |
| `CONSOLIDATOR` | 1 | 0 | 1 |
| `MX_FAMILY` | 0 | 0 | 0 |
| `SOVEREIGN` | 0 | 0 | 0 |
| **Total** | **5** | **3** | **2** |

| Estado | Entidades | Filas |
| --- | ---: | ---: |
| **Enviables hoy** (correo verificado en fuente propia del destinatario) | **3** | 3 |
| **Requieren un paso previo** (sin correo del destinatario) | **2** | 2 |
| **Descartados** | **20** | 26 |
| **Total** | **25** | **31** |

Por origen, de las 31 filas: `sec` 11 · `formd` 8 · `directory` 6 · `adv` 5 · `press` 1.
De las 25 entidades sobreviven 2 de `adv` (de 5), **3 de `directory` (de 6)** y ninguna de
`formd` (8 filas, 4 entidades), `sec` (11 filas, 10 entidades) ni `press` (1 fila).

---

## 2. Objetivos

**Conf.** = `nexus_prospects.confidence`. **Puerta** = asignación propuesta por este
análisis. La columna *Línea personalizada* es la frase que sustituye el hueco del mensaje
base de §4; cita un hecho que está en la fuente, con fecha.

| # | Empresa | Persona | Cargo | Puerta | Correo | Fuente | Conf. | Estado | Línea personalizada propuesta |
| --: | --- | --- | --- | --- | --- | --- | --: | --- | --- |
| 1 | Custos Family Office, LLC (Austin, TX) | **Mitchell Herr** | Chief Compliance Officer | `PATIENT_CAPITAL` | `mitchell@custosfo.com` | Form ADV Parte 2A, 14 mar 2026, CRD 294025 [A1] | 57 | **Enviable hoy** | «Your Form ADV Part 2A brochure, dated 14 March 2026, publishes this address as the firm's contact for questions about Custos.» |
| 2 | Journey Wealth Management · FSM Wealth Advisors, LLC (Cleveland, OH) | buzón de la firma | — | `PATIENT_CAPITAL` | `info@journey-wealth.com` | Form ADV Parte 2A, 30 mar 2026, CRD 298904 [A2] | 53 | **Enviable hoy** | «Your brochure, filed 30 March 2026, describes the firm as acting as its clients' family office for financial and investment affairs.» |
| 3 | H.A Advisors Ltd (Japón) | **Hiro Abe** (阿部 博秀) | Managing Director / 代表 | `BROKER` | `hiroabe@ha-advisors.com` | IHIF Asia 2026, ponentes [A3] + página de contacto del despacho [A4] | 35 | **Enviable hoy** | «You appear as Managing Director at H.A Advisors Ltd on the IHIF Asia 2026 speaker list.» |
| 4 | Starwood Capital Group | **Tim Abram** | Managing Director and Global Co-Heads of Hotels | `PATIENT_CAPITAL` | **falta** | NYU IHIF 2026, ponentes [A5] | 35 | Paso previo | «The NYU IHIF 2026 speaker list has you as Managing Director and Global Co-Heads of Hotels at Starwood Capital Group.» |
| 5 | Accor — Raffles & Fairmont | **Omer Acar** | Chief Executive Officer | `CONSOLIDATOR` | **falta** | ALIS 2027, programa al 2 dic 2026 [A6] (y NYU IHIF 2026 [A5]) | 35 | Paso previo | «The ALIS 2027 programme, as of 2 December 2026, lists you as CEO of Raffles & Fairmont Hotels & Resorts at Accor.» |

### Notas de la tabla

- **#1 Custos.** El correo pertenece al Chief Compliance Officer, que es a quien el
  folleto señala literalmente como contacto de la firma. Es la vía correcta para entrar a
  la firma; no es la persona que decide una compra. AUM declarado en el folleto:
  USD 346,555,336. Cuenta mínima: USD 1,000,000. Perfil declarado: individuos de
  patrimonio alto, empresas, fundaciones, planes de beneficio, instituciones y patrimonios.
- **#2 Journey.** No es un family office propietario; es un asesor registrado (RIA) que
  opera como family office externalizado para sus clientes. Se conserva porque el folleto
  lo declara con esas palabras y porque administra asuntos de inversión de familias, no
  porque sea un comprador con balance propio. Es el objetivo más débil de los tres.
- **#3 H.A Advisors.** El nombre en la fuente es «Hiro Abe»; el sitio del despacho lo
  publica en japonés como 阿部 博秀, 代表. El correo está publicado en
  `ha-advisors.com/contact` bajo «ご相談・お問い合わせ» (consultas). El despacho es de
  asesoría en hospitalidad con base en Japón y Asia.
- **#4 Starwood.** El cargo se transcribe tal como lo publica la fuente, incluido el
  plural «Co-Heads». El sitio del despacho publica un solo buzón, el de relación con
  inversionistas (`starwoodInvestorRelations@starwood.com`, verificado); no es el buzón
  del equipo de hoteles y no se usa como tal. Ver §6.1.
- **#5 Accor.** Es operador de marca, no comprador: Accor opera con modelo asset-light.
  Su utilidad es de gestión, no de compra. Aparece en dos listas de ponentes (ALIS 2027 y
  NYU IHIF 2026): **un solo envío**, y la segunda fila queda marcada como duplicada en §3.3.
- **Sin objetivos `MX_FAMILY` ni `SOVEREIGN`.** Los dos mensajes de §4.4 y §4.5 quedan
  redactados y sin destinatario: la corrida no devolvió ninguna oficina de familia
  mexicana ni ningún fondo soberano.

---

## 3. Descartados · 26 filas, 20 entidades (21 entradas)

Una de las 21 entradas es un duplicado (fila de `Omer Acar` en NYU IHIF), por eso 21
entradas cubren 26 filas y solo 20 entidades distintas.

Criterio aplicado, en este orden: (1) la lista dura del encargo — bancos, prestamistas,
REITs cotizados, nóminas, empresas de viajes; (2) modelo de negocio que no compra activos
con balance propio; (3) escala o clase de activo incompatible; (4) fila corrupta o
duplicada. Etiquetas: `[regla]` lista dura · `[perfil]` no compra · `[escala]` no alcanza
· `[sin vía]` no hay canal de compra accesible · `[dato]` fila inválida.

### 3.1 `adv` — 3 de 5 descartados

| # | Entidad | Motivo (una línea) | Etiqueta |
| --: | --- | --- | --- |
| 1 | Troutman Wealth (Malvern, PA · CRD 301107) | Asesor de patrimonio registrado que administra cuentas de clientes; no compra activos con balance propio, y su folleto no publica correo (solo teléfono y web). | `[perfil]` |
| 2 | Bourke Wealth Management (Santa Barbara, CA · CRD 297957) | RIA con un servicio de «family office concierge» de tipo administrativo; no asigna capital propio a inmuebles. | `[perfil]` |
| 3 | Shenzhen Bright Private Equity Investment Management Ltd (Shenzhen · CRD 319292) | Gestor de PE en China; su registro no publica persona ni correo y no declara mandato hotelero. | `[sin vía]` |

### 3.2 `formd` — 8 filas, 4 entidades

| # | Entidad | Motivo (una línea) | Etiqueta |
| --: | --- | --- | --- |
| 4 | **22C Capital III, L.P. · III-A, L.P. · III Plus, L.P. · III-A Plus, L.P.** (4 filas, 1 entidad; Nueva York) | Fondo de private equity enfocado en software y data analytics según su propio sitio; su Form D del 4 dic 2026 es un fondo de tecnología, no de hospitalidad. *Correo publicado en su sitio: `info@22ccapital.com`.* | `[perfil]` |
| 5 | ACP Dallas IOS LLC (Beverly Hills, CA) | Industrial outdoor storage: grupo industrial «Commercial», USD 10,000,000 en oferta con USD 2,397,000 colocados y 2 inversionistas. No es hospitalidad. | `[perfil]` |
| 6 | 1010 Mill Creek, LLC (Jacksonville, FL) | Sindicación inmobiliaria local clasificada «Other Real Estate», USD 2,190,632 totalmente colocados entre 18 inversionistas: la escala no alcanza un hotel en operación. | `[escala]` |
| 7 | AI Chip y AI II, series de Azuro Capital Ventures LLC (Miami Beach, 2 filas) | Micro-fondos de venture capital tecnológico: USD 211,000 y USD 410,381, cuatro inversionistas cada uno. | `[perfil]` |

### 3.3 `directory` — 3 filas descartadas (2 entidades + 1 duplicado)

| # | Entidad | Motivo (una línea) | Etiqueta |
| --: | --- | --- | --- |
| 8 | Ian Ackland — Managing Director, Americas, Booking.com | Empresa de viajes y distribución; no compra activos. | `[regla]` |
| 9 | Gabriel Albarian — President, Payroll Protect | Empresa de nómina; sin encaje en ninguna puerta. | `[regla]` |
| 10 | Omer Acar (fila de NYU IHIF 2026) | Duplicado del objetivo #5: un solo envío. | `[dato]` |

### 3.4 `sec` — 11 filas, 10 entidades

| # | Entidad | Motivo (una línea) | Etiqueta |
| --: | --- | --- | --- |
| 11 | Comstock Holding Companies, Inc. (Nasdaq: CHCI) | Compañía inmobiliaria cotizada de uso mixto, oficinas y residencial en el Atlántico medio, sin plataforma hotelera. *Correo verificado: `investorrelations@comstock.com`.* | `[regla]` |
| 12 | Braemar Hotels & Resorts Inc. (NYSE: BHR) — 2 filas | REIT hotelero cotizado, excluido por regla. *Correos verificados en el comunicado del 26 oct 2026: `jcoe@ashfordinc.com` y `Braemar@Longacresquare.com`.* | `[regla]` |
| 13 | Amerant Bancorp Inc. | Banco. Además, la fila trae `person_name` corrupto («Team Carlos Iafigliola President»); la fuente lo identifica como President, CEO and Director desde mayo de 2026. | `[regla]` `[dato]` |
| 14 | Capitol Federal Financial, Inc. | Banco de ahorro; su presentación trimestral no contiene mandato hotelero. | `[regla]` |
| 15 | Ready Capital Corp | Prestamista de crédito inmobiliario comercial (mREIT). | `[regla]` |
| 16 | DiamondRock Hospitality Co (NYSE: DRH) | REIT hotelero cotizado con 34 propiedades. | `[regla]` |
| 17 | Associated Banc-Corp | Banco. | `[regla]` |
| 18 | Service Properties Trust (Nasdaq: SVC) | REIT cotizado de hoteles y net lease: 93 hoteles, 761 propiedades net lease. | `[regla]` |
| 19 | Sunstone Hotel Investors, Inc. (NYSE: SHO) | REIT hotelero cotizado; su presentación de dic 2026 es material para inversionistas. | `[regla]` |
| 20 | TIAA Real Estate Account | Cuenta separada de una aseguradora; el 8-K solo publica un teléfono de atención y no hay contacto de adquisiciones. Su canal son gestores externos para tickets individuales. | `[sin vía]` |

### 3.5 `press` — 1 fila descartada

| # | Entidad | Motivo (una línea) | Etiqueta |
| --: | --- | --- | --- |
| 21 | «Shipping Wealth» (CEOWORLD magazine, 28 sep 2026) | Fila corrupta: `person_name` = «Shipping Wealth» y `role` = «CEO» salen del titular, no de una persona. La nota trata de una participación en Nvidia de una naviera griega, no de un comprador hotelero. | `[dato]` |

---

## 4. Mensajes base por puerta

Cada cuerpo va de **90 a 130 palabras**, contando saludo y el hecho verificado ya
sustituido, y sin contar asunto, línea de baja ni firma. El primer párrafo es un hueco:
lo llena la *Línea personalizada* de §2. Debajo de cada base va el ejemplo armado con un
prospecto real de este lote.

Idioma: inglés a los objetivos angloparlantes (#1 a #4: EE. UU. y Japón, cuyo trato
profesional es en inglés) y español a `MX_FAMILY` y `SOVEREIGN`, que hoy no tienen
destinatario.

### 4.1 `CONSOLIDATOR` — dueños y operadores hoteleros (inglés)

**Asunto:** Operating resort, Pacific Mexico — owner direct

> Hello {name},
>
> {verified fact}
>
> We represent the owner of a hospitality asset on Mexico's Pacific coast. It is running
> today, with its team, licences and operating contracts already installed, so diligence
> starts on an existing record rather than on a construction plan. The mandate is
> owner-direct and off-market: no process is open, and nothing that identifies the asset
> is published. No documents are attached to this note. We would rather ask first whether
> the profile is relevant to you at all.
>
> Would an asset of that profile fit your 2027 review? A one-line yes or no is enough.
>
> Equipo de S'Narai

**Ejemplo armado (#5, Omer Acar):** *«Omer — the ALIS 2027 programme, as of 2 December
2026, lists you as CEO of Raffles & Fairmont Hotels & Resorts at Accor. We represent the
owner of a hospitality asset on Mexico's Pacific coast…»*

### 4.2 `PATIENT_CAPITAL` — capital de largo plazo (inglés)

**Asunto:** Single-asset hospitality asset, Pacific Mexico — owner direct

> Hello {name},
>
> {verified fact}
>
> We represent the owner of a hospitality asset in operation on Mexico's Pacific coast.
> The property is running today, with its team, licences and operating contracts already
> installed; there is a record to review rather than a plan to be built. The mandate is
> owner-direct and off-market, and we are sharing it privately with a short list of
> long-term holders before opening anything. No documents are attached: if the profile is
> relevant, we will ask before sending more.
>
> Is a single-asset position of that profile within your current mandate? A one-line yes
> or no is enough; "not our segment" also closes the loop.
>
> Equipo de S'Narai

**Ejemplo armado (#1, Mitchell Herr):** *«Mitchell — your Form ADV Part 2A brochure, dated
14 March 2026, publishes this address as the firm's contact for questions about Custos.
We represent the owner of a hospitality asset in operation…»*

### 4.3 `BROKER` — asesores y corredores del segmento (inglés)

**Asunto:** Owner-direct hospitality mandate, Pacific Mexico — first look

> Hello {name},
>
> {verified fact}
>
> We hold an owner-direct mandate on a hospitality asset in operation on Mexico's Pacific
> coast: team, licences and operating contracts already installed, so diligence can start
> on an existing record. Before anything opens, we are showing it to a small number of
> advisers who cover this segment, to hear whether the profile reads clearly to buyers in
> your market. Nothing is attached to this first note.
>
> Do you cover owner-direct hospitality mandates in Mexico? One line is enough, and "not
> our segment" helps just as much.
>
> Equipo de S'Narai

**Ejemplo armado (#3, Hiro Abe):** *«Abe — you appear as Managing Director at H.A Advisors
Ltd on the IHIF Asia 2026 speaker list. We hold an owner-direct mandate on a hospitality
asset in operation…»*

### 4.4 `MX_FAMILY` — oficinas de familia en México (español)

**Sin destinatario en este lote.** Ninguna fila de la corrida es una oficina de familia
mexicana. El mensaje queda listo para la siguiente ola.

**Asunto:** Activo hotelero en operación, Pacífico mexicano — sin proceso abierto

> Estimado {nombre}:
>
> {hecho verificado}
>
> Representamos directamente al propietario de un activo hotelero en operación en el
> Pacífico mexicano. Opera hoy, con equipo, licencias y contratos ya instalados, de modo
> que la revisión parte de un expediente existente y no de un plan por construir. La
> operación es directa con el dueño y fuera de mercado: no hay proceso abierto y no se
> publica nada que identifique el activo. La identidad y la ubicación exacta se entregan
> al firmar el acuerdo de confidencialidad. No hay documentos adjuntos en este primer
> mensaje.
>
> ¿Una ficha de una página sobre el activo entra en su revisión de este trimestre? Con un
> sí o un no basta.
>
> Equipo de S'Narai

### 4.5 `SOVEREIGN` — fondos soberanos y multilaterales (español)

**Sin destinatario en este lote.**

**Asunto:** Activo hotelero en operación, Pacífico mexicano — acercamiento privado

> Estimado {nombre}:
>
> {hecho verificado}
>
> Representamos al propietario de un activo hotelero integrado en operación en el Pacífico
> mexicano: equipo, licencias y contratos operativos ya existentes. No hay proceso
> abierto: compartimos el activo en privado con un grupo corto de compradores
> institucionales antes de decidir si se abre uno. La identidad y la ubicación exacta se
> entregan al firmar el acuerdo de confidencialidad. No hay documentos adjuntos en este
> primer mensaje, y no se comparte ninguna cifra económica por escrito en esta etapa.
>
> ¿Tiene sentido una llamada de 20 minutos con su equipo de bienes raíces? Un sí o un no
> es suficiente.
>
> Equipo de S'Narai

---

## 5. Reglas de envío (duras)

1. **Un mensaje por prospecto y uno por empresa.** Omer Acar tiene dos filas y Braemar dos:
   se envía una sola vez. Si el dueño ya escribió a esa empresa por otro canal, no se
   envía.
2. **Sin seguimiento automático.** No hay secuencia, no hay reenvío programado, no hay
   «segundo toque al día 5». Si no hay respuesta en 10 días hábiles, se cierra y se anota.
   Un mensaje y silencio.
3. **Baja visible.** Al final de cada correo, una línea:
   *«Si no desea recibir más mensajes de nuestra parte, responda "baja" y no volvemos a
   escribir.»* En inglés: *«If you would rather not hear from us again, reply "baja" and we
   will not write again.»* Quien pide baja pasa a `REJECTED` en `nexus_prospects` el mismo
   día, con motivo `baja solicitada`. Esa marca es definitiva.
4. **Sin adjuntos en el primer correo.** Ni PDF, ni OM, ni teaser, ni tarjeta. Texto plano.
   Si piden el documento, se envía después, con enlace propio y bajo confidencialidad.
5. **Sin enlaces de radar en el primer correo.** El link `/l/{code}` identifica al
   destinatario; se reserva para quien ya contestó. Hoy hay 25 links creados en
   `nexus_outreach_links`, ninguno asignado a estas filas.
6. **Envío manual, desde el correo del dueño.** No se usa la cuenta transaccional del
   sistema (`EMAIL-PROGRAMA-NARAI.md` es otra cosa: es el programa de la lista propia).
7. **Volumen y horario.** 09:00–14:00 CDMX, máximo 5 correos por día, nunca dos de la
   misma puerta seguidos. Con 3 enviables, esto es una sola tanda.
8. **Un solo envío por dominio.** Custos y Journey son dominios distintos; H.A Advisors
   también. No hay colisión.

### Qué NO prometer (lista cerrada)

- **Nada de cifras.** Ni importe, ni rango, ni retorno esperado, ni revalorización, ni
  proyección de ocupación, ni tarifa promedio.
- **Nada de estructura jurídica.** Ni figura de propiedad, ni instrumento de
  fraccionamiento, ni sellado de tiempo, ni «listo para escriturar». Nada que no esté
  confirmado en el expediente firmado por el dueño.
- **Nada de plazo.** No se promete fecha de cierre, ni que el activo siga disponible en
  una fecha, ni exclusividad a nadie.
- **Nada de terceros.** No se afirma que hay otros interesados, ni que hay un banco
  involucrado, ni que alguien ya aprobó algo.
- **Nada de certeza sobre el activo.** Si un dato no está en la landing aprobada o en el
  expediente firmado, no se dice. Se dice «se entrega bajo confidencialidad» y se detiene
  ahí. Esto incluye categoría de estrellas, número de habitaciones, marcas, membresías y
  campos de golf: **nada de eso está verificado hoy.**
- **Nada de presión.** Sin escasez inventada, sin urgencia, sin recordatorio de que «queda
  poco».
- **Nada de engaño sobre el origen del contacto.** Si preguntan de dónde salió el correo,
  la respuesta es la verdad, y está en la columna *Fuente* de §2: el folleto ADV público,
  la página de contacto del despacho o la lista de ponentes de la conferencia.

---

## 6. Qué falta

### 6.1 Objetivos sin correo del destinatario (2)

| # | Objetivo | Qué falta | Vía concreta |
| --: | --- | --- | --- |
| 4 | Tim Abram — Starwood Capital Group | Correo del equipo de hoteles | `starwoodcapital.com` publica **solo** `starwoodInvestorRelations@starwood.com`, que es relación con inversionistas y no adquisiciones: no se usa. Ruta correcta y ya probada en este lote: el **Form ADV Parte 2A de Starwood Capital Group Management, L.L.C.** (CRD **110148**, número SEC 801-56403, estado ACTIVE) en `adviserinfo.sec.gov/firm/summary/110148` → folleto Parte 2A, que es donde Custos publicó su buzón. Si el folleto no trae correo, el prospecto se queda en `NEW`. |
| 5 | Omer Acar — Accor (Raffles & Fairmont) | Correo del destinatario | No existe buzón público de un CEO de marca. La vía sería prensa o relación con inversionistas corporativos de Accor, que enruta a otra persona. **Recomendación: no enviar en frío.** Es operador de marca, no comprador; el mensaje de §4.1 solo tiene sentido si se busca gestión, y para eso el interlocutor es desarrollo, no el CEO. |

### 6.2 Dónde NO buscar

Comprar listas, raspar LinkedIn, adivinar patrones (`nombre@empresa.com`) y mandar a un
buzón supuesto. Un rebote quema el dominio y el contacto. Si el buzón no es verificable en
una fuente propia del destinatario, el prospecto se queda en `NEW` con la nota «sin
correo: buscar en la fuente».

### 6.3 Deuda de datos que hay que corregir en la base antes de aprobar

| Problema | Filas | Acción |
| --- | --- | --- |
| `door` vacía en 30 de 31 filas | todas menos Custos | No segmentar por `door`; usar §2 de este documento |
| `door = MX_FAMILY` incorrecta (Austin, TX) | Custos | Corregir a `PATIENT_CAPITAL` |
| `person_name` corrupto (`Team Carlos Iafigliola President`) | Amerant | Corregir a `Carlos Iafigliola` si se reactiva |
| `person_name` corrupto (`Shipping Wealth`) | fila `press` | Descartar la fila; no hay persona |
| Duplicados por URL distinta | Omer Acar (2), Braemar (2) | El dedupe por dominio no los unió; enviar una sola vez |
| `email` vacío aunque las fuentes lo publican | Custos, Journey, Hiro Abe | Escribir los tres correos de §2 tras verificar |
| `confidence` 35 en los 6 ponentes de conferencia | 6 filas | Son insumos de investigación, no compradores calificados |
| Cero `MX_FAMILY` pese a que el pod la pide | — | Ampliar `targetUrls` a directorios de family offices MX; esta corrida no los alcanza |

### 6.4 Lo que este paquete no resuelve

- **No hay prueba de que ninguno de los 5 sea comprador del activo.** Tres son asesores
  (dos family offices externalizados y un despacho de hospitalidad), uno es un fondo de
  hoteles y uno es un operador de marca. Ninguno ha visto el activo.
- **El activo no tiene ficha textual verificable.** El OM es un PDF de imagen de 9 MB sin
  capa de texto; la única descripción citable es la copia de la landing. Si se quiere
  mandar algo más que texto, primero hay que decidir qué se comparte y bajo qué
  confidencialidad.
- **No hay enlace de radar asignado a estos 5.** Si se quiere medir apertura, hay que
  crear los links antes de enviar.
- **El criterio de descarte tiene un costo medible:** excluye los cuatro REIT hoteleros
  cotizados (Braemar, DiamondRock, SVC, Sunstone) que, por perfil de activo, eran los
  destinatarios más cercanos de toda la bandeja. Si el dueño quiere anular la regla para
  alguno, el correo verificado de Braemar está documentado en §3.4 y el de SVC
  (`ir@svcreit.com`) aparece en su suplemento del 1T 2026.

---

## Anexo A · Fuentes (URL completa)

| Ref | URL |
| --- | --- |
| A1 | https://files.adviserinfo.sec.gov/IAPD/Content/Common/crd_iapd_Brochure.aspx?BRCHR_VRSN_ID=1040661 (Form ADV Parte 2A, Custos Family Office, 14 mar 2026) |
| A2 | https://files.adviserinfo.sec.gov/IAPD/Content/Common/crd_iapd_Brochure.aspx?BRCHR_VRSN_ID=1031757 (Form ADV Parte 2A, Journey Wealth Management, 30 mar 2026) |
| A3 | https://www.ihifasia.com/ihifasiacom/speakers |
| A4 | https://ha-advisors.com/contact |
| A5 | https://www.ihifamericas.com/ihifamericascom/nyu-ihif-speakers |
| A6 | https://www.alisconference.com/program |
| A7 | https://adviserinfo.sec.gov/firm/summary/294025 |
| A8 | https://adviserinfo.sec.gov/firm/summary/298904 |
| A9 | https://adviserinfo.sec.gov/firm/summary/301107 |
| A10 | https://adviserinfo.sec.gov/firm/summary/297957 |
| A11 | https://adviserinfo.sec.gov/firm/summary/319292 |
| A12 | https://www.sec.gov/Archives/edgar/data/2167586/000216758626000001/primary_doc.xml (22C Capital III) |
| A13 | https://www.sec.gov/Archives/edgar/data/2167588/000216758826000001/primary_doc.xml (22C Capital III-A Plus) |
| A14 | https://www.sec.gov/Archives/edgar/data/2167590/000216759026000001/primary_doc.xml (22C Capital III-A) |
| A15 | https://www.sec.gov/Archives/edgar/data/2167587/000216758726000001/primary_doc.xml (22C Capital III Plus) |
| A16 | https://www.22ccapital.com/ |
| A17 | https://www.sec.gov/Archives/edgar/data/2165941/000216594126000001/primary_doc.xml (ACP Dallas IOS) |
| A18 | https://www.sec.gov/Archives/edgar/data/2045935/000123994426000093/primary_doc.xml (1010 Mill Creek) |
| A19 | https://www.sec.gov/Archives/edgar/data/2163843/000216384326000001/primary_doc.xml (AI Chip) |
| A20 | https://www.sec.gov/Archives/edgar/data/2163845/000216384526000001/primary_doc.xml (AI II) |
| A21 | https://www.sec.gov/Archives/edgar/data/1299969/000162828026056508/q226chciinvestorpresenta.htm (Comstock, 2T 2026) |
| A22 | https://www.sec.gov/Archives/edgar/data/1574085/000110465926118592/tm2628258d1_ex99-1.htm (Braemar, 26 oct 2026) |
| A23 | https://www.sec.gov/Archives/edgar/data/1574085/000157408526000151/ex991portfolioupdatepressr.htm (Braemar, 8 oct 2026) |
| A24 | https://www.sec.gov/Archives/edgar/data/1734342/000162828026059818/exhibit991-8xk.htm (Amerant) |
| A25 | https://www.sec.gov/Archives/edgar/data/1490906/000149090626000036/cffnirdeck0926.htm (Capitol Federal) |
| A26 | https://www.sec.gov/Archives/edgar/data/1527590/000162828026012348/readycapital-supplementa.htm (Ready Capital) |
| A27 | https://www.sec.gov/Archives/edgar/data/1298946/000129894626000041/september2026finalinvest.htm (DiamondRock) |
| A28 | https://www.sec.gov/Archives/edgar/data/7789/000000778926000257/asb3q2026earningspresent.htm (Associated Banc-Corp) |
| A29 | https://www.sec.gov/Archives/edgar/data/945394/000094539426000030/svc_033126xexhibitx992.htm (Service Properties Trust, 1T 2026) |
| A30 | https://www.sec.gov/Archives/edgar/data/1295810/000129581026000011/sho-ex99_1.htm (Sunstone, dic 2026) |
| A31 | https://www.sec.gov/Archives/edgar/data/946155/000094615526000088/tiaareaq2a02.htm (TIAA Real Estate Account, 2T 2026) |

---

## Anexo B · Evidencia

| Afirmación | Evidencia | Sello | Estado |
| --- | --- | --- | --- |
| 31 filas `NEW` | `select source_type, count(*) … group by 1` → `sec 11 · formd 8 · directory 6 · adv 5 · press 1` | [INSPECCIÓN] | Verificado 10 dic 2026 |
| 25 entidades únicas en 31 filas | 6 filas duplicadas: `22C Capital` ×3, `Azuro` ×1, `Omer Acar` ×1, `Braemar` ×1 | [INSPECCIÓN] | Verificado |
| `door` solo en 1 fila | misma consulta, columna `door` → `MX_FAMILY` en Custos; vacía en las otras 30 | [INSPECCIÓN] | Verificado |
| Custos es de Austin, no de México | `adviserinfo.sec.gov` firm 294025 → `officeAddress {city: AUSTIN, state: TX}` | [INSPECCIÓN] | Verificado |
| `mitchell@custosfo.com` | folleto ADV 2A de Custos: «contact our Chief Compliance Officer, Mitchell Herr, at 303-578-7024 or mitchell@custosfo.com» | [INSPECCIÓN] | Verificado |
| Custos: Mitchell Herr es el CCO | mismo folleto, sección de cambios materiales | [INSPECCIÓN] | Verificado |
| Custos: AUM USD 346,555,336 | mismo folleto, Item 4 | [INSPECCIÓN] | Verificado |
| `info@journey-wealth.com` | folleto ADV 2A de Journey: «contact the Firm by telephone at (216) 468-1333 or by email at info@journey-wealth.com» | [INSPECCIÓN] | Verificado |
| Journey actúa como family office de sus clientes | mismo folleto, sección Bill Paying: «Journey functions as our clients' family office» | [INSPECCIÓN] | Verificado |
| Troutman y Bourke no tienen correo en su ADV | `pdftotext` de FSM 1031740 y 1008818: cero direcciones; solo teléfono y web | [INSPECCIÓN] | Verificado |
| Hiro Abe = Managing Director, H.A Advisors Ltd | IHIF Asia 2026, lista de ponentes | [INSPECCIÓN] | Verificado |
| `hiroabe@ha-advisors.com` | `ha-advisors.com/contact`: `mailto:hiroabe@ha-advisors.com` bajo «ご相談・お問い合わせ», tel. +852 9560 1234 | [INSPECCIÓN] | Verificado |
| Tim Abram = MD and Global Co-Heads of Hotels, Starwood | NYU IHIF 2026, tarjeta de ponente | [INSPECCIÓN] | Verificado |
| Omer Acar = CEO Raffles & Fairmont, Accor | ALIS 2027, «Speakers as of December 2, 2026» | [INSPECCIÓN] | Verificado |
| 22C Capital es de software y data analytics | `22ccapital.com`: «companies operating at the intersection of technology enablement and data analytics adoption» | [INSPECCIÓN] | Verificado |
| 22C: `info@22ccapital.com` | mismo sitio, bloque «Contact Us» | [INSPECCIÓN] | Verificado |
| ACP Dallas IOS: USD 10M oferta, USD 2,397,000 colocados, 2 inversionistas | Form D, `offeringSalesAmounts` e `investors` | [INSPECCIÓN] | Verificado |
| 1010 Mill Creek: USD 2,190,632, 18 inversionistas, «Other Real Estate» | Form D | [INSPECCIÓN] | Verificado |
| Azuro: USD 211,000 y USD 410,381, 4 inversionistas, Venture Capital Fund | Form D de AI Chip y AI II | [INSPECCIÓN] | Verificado |
| Comstock: uso mixto y oficinas, sin hoteles | presentación 2T 2026: «Mixed-Use, Transit-Oriented»; línea de negocio en oficinas, residencial y gestión de estacionamientos | [INSPECCIÓN] | Verificado |
| Braemar: `jcoe@ashfordinc.com` y `Braemar@Longacresquare.com` | comunicado del 26 oct 2026, bloque de contacto | [INSPECCIÓN] | Verificado |
| SVC: 93 hoteles + 761 propiedades net lease | suplemento 1T 2026, «Portfolio Composition» | [INSPECCIÓN] | Verificado |
| Sunstone: presentación de dic 2026 | `sho-ex99_1.htm`, «COMPANY PRESENTATION December 2026» | [INSPECCIÓN] | Verificado |
| TIAA: sin contacto de adquisiciones en el 8-K | `tiaareaq2a02.htm`: cero direcciones de correo | [INSPECCIÓN] | Verificado |
| Fila `press` corrupta | `person_name` = «Shipping Wealth», `role` = «CEO»; el titular es sobre Nvidia y una naviera griega | [INSPECCIÓN] | Verificado |
| Los dominios de los 3 correos reciben correo | `dig MX`: `custosfo.com` → o365; `journey-wealth.com` → ppe-hosted; `ha-advisors.com` → google | [INSPECCIÓN] | Verificado (MX, no buzón) |
| Los 5 cuerpos de mensaje: 90–130 palabras | conteo por script sobre los bloques de §4, con el hecho sustituido | [NUEVO] | Verificado |
| Los 5 cuerpos no contienen ningún término prohibido | grep de los 11 términos sobre los bloques de §4 | [NUEVO] | Verificado |
| Ningún mensaje se envió | este documento no ejecuta correo; no hay llamada a proveedor | [NUEVO] | Nada enviado |
| El correo de Tim Abram y de Omer Acar | no localizados en fuente propia del destinatario | — | **UNKNOWN** |
| Que alguno de los 5 compre el activo | sin evidencia; no hay respuesta ni contacto previo | — | **UNKNOWN** |

**Clasificación de la entrega**

| Elemento | Clase |
| --- | --- |
| Este documento (selección, descarte y mensajes) | `IMPLEMENTED + WIRED` (existe como archivo; no hay código que ejecutar) |
| Los 3 correos verificados | `IMPLEMENTED + WIRED` (fuente propia del destinatario, MX válido) |
| Los 2 objetivos sin correo | `BLOCKED` hasta el paso de §6.1 |
| Corregir `door` y limpiar las filas de §6.3 | `SPECIFICATION ONLY` |
| Descripción del activo más allá de la landing | `BLOCKED` (falta autorización escrita del dueño) |

---

## 7. Compradores hoteleros cotizados · DiamondRock y Sunstone

> **Estado: preparación. Nada enviado, nada aprobado, nada en cola.**
> Añadido el 10 dic 2026. Las dos filas siguen en `NEW`: no hay buzón del
> destinatario localizable en su fuente. La excepción está declarada **en el job**
> (`rules.issuerAllowlist`), no en el criterio global de §3, que no se tocó.

### 7.1 Por qué entran ahora y Braemar no

La regla del encargo excluye REIT cotizados (§3.4). El dueño abrió una excepción
por escrito en los dos jobs del pod `village` (`8971c582` y `ddc3bc15`), con
motivo y puerta declarada:

| Emisor | Decisión declarada en el job | Motivo |
| --- | --- | --- |
| `DiamondRock` | lista blanca · puerta `CONSOLIDATOR` | comprador hotelero con mandato activo |
| `Sunstone` | lista blanca · puerta `CONSOLIDATOR` | comprador hotelero con mandato activo |
| `Braemar` | exclusión · `REJECTED` | proceso de venta en curso: excluida del primer contacto hasta que cierre la operación |

Braemar tenía el correo más valioso del lote anterior (`jcoe@ashfordinc.com`,
verificado en su comunicado del 26 oct 2026). Ese correo **no se usa**: la fila
quedó `REJECTED` con el motivo escrito. El «proceso de venta en curso» es la
razón declarada por el dueño; en los dos comunicados de Braemar que están en la
base (`tm2628258d1_ex99-1.htm` del 26 oct 2026 y `ex991portfolioupdatepressr.htm`
del 8 oct 2026) lo que consta es una campaña con accionistas, un acuerdo
definitivo para vender el Four Seasons Resort Scottsdale por USD 372 M y la
transición a REIT autogestionada. No hay en esas fuentes un anuncio de venta de
la compañía: por eso el motivo se registra como **decisión del operador**, no
como hecho verificado.

### 7.2 Las dos filas

| Emisor | Persona | Puerta | Correo | Estado | Conf. | `source_url` |
| --- | --- | --- | --- | --- | --: | --- |
| DiamondRock Hospitality Co (NYSE: DRH) | falta | `CONSOLIDATOR` | falta | `NEW` | 51 | `sec.gov/Archives/edgar/data/1298946/000129894626000041/september2026finalinvest.htm` |
| Sunstone Hotel Investors, Inc. (NYSE: SHO) | falta | `CONSOLIDATOR` | falta | `NEW` | 35 | `sec.gov/Archives/edgar/data/1295810/000129581026000011/sho-ex99_1.htm` |

Las dos filas están en jobs distintos: DiamondRock en `ddc3bc15` y Sunstone en
`8971c582`. La puerta se la asignó la lista blanca del job, no el texto del 8-K
(§7.5).

### 7.3 Mensaje base · DiamondRock Hospitality Co (inglés, 112 palabras)

**Asunto:** Single-asset resort, Pacific Mexico — owner direct

**Hecho verificado, de su propia presentación (`source_url`):** la presentación
de inversionistas de septiembre de 2026 describe el portafolio como «34
properties», 9,400 habitaciones y 26 mercados, y presenta el reciclaje de capital
junto con las adquisiciones como vía de creación de valor.

> Hello {name},
>
> Your September 2026 investor presentation lists DiamondRock at 34 properties,
> 9,400 rooms and 26 markets, and sets capital recycling alongside acquisition as
> the way you create value. We represent the owner of a hospitality asset in
> operation on Mexico's Pacific coast: team, licences and operating contracts
> already installed, so diligence starts on an existing record rather than on a
> construction plan. The mandate is owner-direct and off-market; no process is
> open and nothing that identifies the asset is published. No documents are
> attached to this note. We would rather ask first whether a single-asset resort
> fits the acquisition characteristics you screen for 2027. A one-line yes or no
> is enough.
>
> Equipo de S'Narai

**Línea personalizada (primer párrafo, ya sustituida):** «Your September 2026
investor presentation lists DiamondRock at 34 properties, 9,400 rooms and 26
markets, and sets capital recycling alongside acquisition as the way you create
value.»

### 7.4 Mensaje base · Sunstone Hotel Investors, Inc. (inglés, 113 palabras)

**Asunto:** Single-asset resort, Pacific Mexico — owner direct

**Hecho verificado, de su propia presentación (`source_url`):** la presentación
de la compañía de diciembre de 2026 dice que retiene «investment capacity» para
desplegar en adquisiciones hoteleras, y muestra el portafolio en 13 hoteles y
6,200 habitaciones (cifra pro forma de su propio material).

> Hello {name},
>
> Your December 2026 company presentation states that you retain investment
> capacity to deploy into hotel acquisitions, with the portfolio shown at 13
> hotels and roughly 6,200 rooms. We represent the owner of a hospitality asset
> in operation on Mexico's Pacific coast: team, licences and operating contracts
> already installed, so diligence starts on an existing record. The mandate is
> owner-direct and off-market; no process is open and nothing that identifies the
> asset is published. Nothing is attached to this first note. Before sending
> more, we would like to know whether a single-asset resort in that region falls
> inside the profile you are reviewing for 2027. A one-line yes or no is enough.
>
> Equipo de S'Narai

**Línea personalizada (primer párrafo, ya sustituida):** «Your December 2026
company presentation states that you retain investment capacity to deploy into
hotel acquisitions, with the portfolio shown at 13 hotels and roughly 6,200
rooms.»

### 7.5 Reglas que siguen aplicando

1. **Sin correo verificado no hay envío.** Ninguna de las dos filas tiene buzón
   en su fuente. La vía correcta es la página de relación con inversionistas o
   el folleto Form ADV del asesor de la firma, y el buzón tiene que aparecer
   escrito en una fuente propia del destinatario (§6.2). Las dos filas quedan en
   `NEW` con `reject_reason` = «lista blanca del job (“DiamondRock”/“Sunstone”):
   falta correo del destinatario; la fuente no publica buzón, no se inventa».
2. **Un mensaje por empresa, uno por persona.** DiamondRock tiene una fila y
   Sunstone otra: no hay duplicados que unificar, pero tampoco se envía dos veces
   si aparece una segunda fila en la próxima corrida.
3. **Sin adjuntos, sin cifras, sin estructura, sin plazo** (§5, lista cerrada).
   El único número del mensaje es el dato del propio destinatario, citado de su
   documento; del activo no se da ninguno.
4. **Baja visible y firma**, igual que en §4: el cuerpo mide 112 y 113 palabras y
   no incluye asunto, línea de baja ni firma.
5. **La puerta no la pone el texto.** `DiamondRock` y `Sunstone` son filas `sec`:
   por sí solas entrarían sin puerta. La puerta `CONSOLIDATOR` viene de la
   excepción declarada por el dueño en el job, con el motivo «comprador hotelero
   con mandato activo», y así queda escrito en `raw.doorBasis`
   (`JOB_ISSUER_RULE`). La lista blanca sólo rellena el hueco cuando la fuente no
   asignó puerta: nunca la sustituye.
6. **Nota de consistencia.** El job `ddc3bc15` no declara `CONSOLIDATOR` entre sus
   puertas objetivo (`MX_FAMILY`, `PATIENT_CAPITAL`). La excepción por emisor es
   más específica y por eso prevalece, pero si se quiere que ese job busque
   compradores hoteleros de forma general, hay que añadir la puerta al job, no
   depender de la excepción.

### 7.6 Qué falta para que estas dos filas se puedan enviar

| Falta | Vía concreta | Estado |
| --- | --- | --- |
| Buzón de adquisiciones de DiamondRock | página de relación con inversionistas de `diamondrockhospitality.com` o folleto ADV de su asesor; el buzón debe aparecer escrito | `BLOCKED` |
| Buzón de adquisiciones de Sunstone | misma vía: `sunstonehotels.com` (relación con inversionistas) o folleto ADV del asesor | `BLOCKED` |
| Persona con nombre y cargo | las dos filas no traen `person_name`; sin nombre verificado el saludo queda en «Hello» y el mensaje pierde fuerza | `BLOCKED` |

**Evidencia de esta sección**

| Afirmación | Evidencia | Sello | Estado |
| --- | --- | --- | --- |
| DiamondRock: 34 propiedades, 9,400 habitaciones, 26 mercados | texto de `september2026finalinvest.htm`, bloque «DIAMONDROCK AT A GLANCE» | [INSPECCIÓN] | Verificado 10 dic 2026 |
| Sunstone: capacidad de inversión para adquisiciones; 13 hoteles, 6,200 habitaciones | texto de `sho-ex99_1.htm`, bloques «Investment Capacity» y «HIGH-QUALITY PORTFOLIO» | [INSPECCIÓN] | Verificado |
| Ninguna de las dos fuentes publica correo | `grep` de direcciones sobre los dos documentos: cero coincidencias | [INSPECCIÓN] | Verificado |
| Braemar: acuerdo para vender Four Seasons Scottsdale por USD 372 M | `ex991portfolioupdatepressr.htm`, titular del 8 oct 2026 | [INSPECCIÓN] | Verificado |
| Braemar: proceso de venta de la compañía | no aparece en las dos fuentes de la base | — | **UNKNOWN** (motivo declarado por el dueño) |
| Los dos cuerpos: 112 y 113 palabras | conteo por script sobre los bloques de §7.3 y §7.4, con el hecho ya sustituido | [NUEVO] | Verificado |
| Ningún mensaje se envió | esta sección no ejecuta correo | [NUEVO] | Nada enviado |

| Elemento | Clase |
| --- | --- |
| Excepción por emisor declarada en el job (lista blanca, exclusión, puerta) | `IMPLEMENTED + WIRED` (jsonb del job + runner + pruebas) |
| Puertas recalculadas de las filas de los dos jobs | `IMPLEMENTED + WIRED` (script `prospecting-recompute-doors.ts`, aplicado) |
| Los dos mensajes de §7.3 y §7.4 | `SPECIFICATION ONLY` (texto listo; no hay destinatario) |
| Enviar a DiamondRock o Sunstone | `BLOCKED` hasta tener buzón verificado (§7.6) |


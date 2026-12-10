# Copy adaptado · matriz por audiencia, región, idioma y momento

> **Estado:** `IMPLEMENTED + WIRED` para el correo de primer contacto del outreach
> (`lib/outreach/variants.ts` + `lib/outreach/composer.ts`) y para la **selección
> de idioma/región en redes** (`socialCopy` + `regionConflicts` en el generador de
> X y en la carga de captions de IG). El resto de §7 sigue siendo
> `SPECIFICATION ONLY`.
>
> La **deuda de datos** de país/estado quedó cerrada para filas nuevas:
> `nexus_prospects.country` y `.state` existen (0114) y el runner las llena desde
> `adv`/`formd`. Las 42 filas anteriores no las traían en `raw`: quedan nulas, no
> se inventan.
>
> **Fuente de verdad:** el código. Este documento **copia** la matriz; si el
> documento y `COPY_MATRIX` discrepan, manda el código y el documento está mal.
> Nada de lo que sigue se envía solo: el cron compone `draft` y un humano aprueba
> en `/admin/outreach`.
>
> Fecha: 10 dic 2026 · Ámbito: outreach de un activo hotelero en operación en
> México (Pacífico mexicano / Riviera Maya) para S'Narai y sus tenants.

---

## 0. Qué cambia respecto del paquete anterior

Antes había **una plantilla por puerta** (`DOOR_TEMPLATES`, cinco textos fijos) y
una línea personalizada con el hecho de la fuente. El resultado: un family office
de Austin, un consolidado hotelero y una oficina de familia de Monterrey leían el
mismo párrafo, y dos prospectos del mismo lote recibían aperturas idénticas.

Ahora el copy es una **matriz de 72 celdas** —4 audiencias × 3 regiones × 2
idiomas × 3 momentos— y cada celda aporta cinco piezas: **apertura, gancho
regional, prueba de que se leyó la fuente, cierre y firma**. No hay copy fuera de
esas piezas; la matriz se materializa entera en `COPY_MATRIX` (código), así que se
puede auditar celda a celda y probar con tests.

---

## 1. Cómo se elige la celda

El compositor resuelve las cuatro dimensiones **con datos de la fila** y deja
constancia de la decisión en `payload.variant` de la propuesta.

| Dimensión | De dónde sale | Si falta |
| --- | --- | --- |
| **Audiencia** | `nexus_prospects.door` | Audiencia `fund` (la más genérica) y la propuesta **pierde los 15 puntos** de puerta; `doorAssigned: false` |
| **Idioma** | 1) `language` de la fila · 2) `country` del prospecto (US/CA → `en`, MX/LATAM → `es`, por nombre o código ISO) · 3) `state` (sólo códigos que existen únicamente en México) · 4) puerta (`MX_FAMILY`/`SOVEREIGN` → `es`, resto → `en`) | Inglés (default del documento); `languageSource: "default"` |
| **Región** | 1) región de la fila (cuando el colector la sepa) · 2) `spec.region` **del job** | Celda `neutral`: no nombra costa, no promete cercanía |
| **Momento** | Sólo `first_contact` se compone solo. `follow_up` y `replied` requieren que el operador los pida | `first_contact` (un momento inválido también cae aquí) |

Puerta → audiencia:

| Puerta | Audiencia | Por qué |
| --- | --- | --- |
| `PATIENT_CAPITAL` | `fund` | capital de largo plazo, un solo activo |
| `SOVEREIGN` | `fund` | misma celda: se le habla como tenedor institucional de largo plazo. No se inventa una quinta audiencia para un caso sin destinatario hoy |
| `MX_FAMILY` | `family_office` | oficina de familia |
| `CONSOLIDATOR` | `hotel_consolidator` | dueño u operador hotelero |
| `BROKER` | `broker` | asesor o corredor del segmento |
| *(sin puerta)* | `fund` | mensaje más genérico; se marca `doorAssigned: false` |

**La región es del activo, no del prospecto.** Un comprador de Florida no vuelve
caribeño un activo del Pacífico. Por eso `resolveRegion` lee la fila y el job, y
**nunca** el país o el estado de quien recibe el mensaje. Un valor no reconocido
(`"yucatan"`) no se adivina: cae a `neutral` y se reporta `regionSource:
"default"`.

Región declarada en el job (`nexus_prospect_jobs.spec`, jsonb aditivo):

```json
{"region": "pacifico"}
```

Sin esa llave, el job sigue siendo válido y su copy usa el gancho neutro. Hoy
**ningún job la declara** y por eso las propuestas reales salen neutras.

---

## 2. Las cinco piezas (texto verbatim)

Cada celda es exactamente la concatenación de estas piezas, en este orden:
`apertura` → `prueba de fuente` → `gancho regional` → `cierre` → `línea de baja` →
`firma`. Los párrafos se separan con línea en blanco.

### 2.1 Apertura — cambia con idioma y momento (lista ordenada = rotación)

| Momento | `en` (variantes en orden) | `es` (variantes en orden) |
| --- | --- | --- |
| `first_contact` | 1. `Hello {name},`<br>2. `Hello {name} — one note, no attachments.`<br>3. `Hello {name}, a single question and then silence.` | 1. `Estimado {name}:`<br>2. `Estimado {name}: una nota breve, sin adjuntos.`<br>3. `Estimado {name}: una sola pregunta y nada más.` |
| `follow_up` | 1. `Hello {name}, following up once on the note I sent earlier.`<br>2. `Hello {name}, one last line from us on this.` | 1. `Estimado {name}: retomo una sola vez la nota que envié antes.`<br>2. `Estimado {name}: última línea de nuestra parte sobre este tema.` |
| `replied` | 1. `Hello {name}, thank you for coming back on this.`<br>2. `Hello {name}, good to hear from you. Here is where things stand.` | 1. `Estimado {name}: gracias por responder.`<br>2. `Estimado {name}: con gusto retomo. Este es el punto en el que estamos.` |

Sin nombre verificado se usa la forma sin nombre (`Hello,` / `Buen día:`); nunca
se inventa uno.

### 2.2 Prueba de que se leyó la fuente

| Idioma | Texto |
| --- | --- |
| `en` | `We start from something you published yourself: {verifiedFact}` |
| `es` | `Partimos de algo que usted publicó: {verifiedFact}` |

`{verifiedFact}` sólo se llena con columnas de la fila (`person_name`, `role`,
`company`, `source_title`/`publisher`, `published_at`). Si no alcanza para citar,
**el párrafo se omite entero**: no se rellena con copy.

### 2.3 Gancho regional — cambia con la región y con el tipo de lector

Grupo `investor` = `fund` + `family_office`. Grupo `operator` = `hotel_consolidator` + `broker`.

| Región | `investor` / `en` | `investor` / `es` |
| --- | --- | --- |
| `pacifico` | The asset stands on Mexico's Pacific coast — Cabo, Bucerías, Bahía de Banderas, Nayarit — a second-residence and retirement market whose buyers arrive on a short flight from Texas, California and Arizona. | El activo está en el Pacífico mexicano —Cabo, Bucerías, Bahía de Banderas, Nayarit—, un mercado de segunda residencia y retiro cuyos compradores llegan en un vuelo corto desde Texas, California y Arizona. |
| `caribe` | The asset stands on the Riviera Maya, on Mexico's Caribbean coast: the market Florida and the wider US east coast already work in, one short flight from Miami. | El activo está en la Riviera Maya, en el Caribe mexicano: el mercado en el que Florida y la costa este de Estados Unidos ya trabajan, a un vuelo corto de Miami. |
| `neutral` | The asset stands in Mexico. The region is not named here: it travels with the one-page note, before anything that identifies the property. | El activo está en México. La región no se nombra aquí: viaja con la ficha de una página, antes de cualquier dato que identifique la propiedad. |

| Región | `operator` / `en` | `operator` / `es` |
| --- | --- | --- |
| `pacifico` | The asset stands on Mexico's Pacific coast — Cabo, Bucerías, Bahía de Banderas, Nayarit — with its buyer base a short flight away in Texas, California and Arizona, and a second-residence and retirement market behind it. | El activo está en el Pacífico mexicano —Cabo, Bucerías, Bahía de Banderas, Nayarit—, con su base de compradores a un vuelo corto en Texas, California y Arizona y un mercado de segunda residencia y retiro detrás. |
| `caribe` | The asset stands on the Riviera Maya, on Mexico's Caribbean coast, where the buyer base is the one Florida and the US east coast already work in, one short flight from Miami. | El activo está en la Riviera Maya, en el Caribe mexicano, donde la base de compradores es la que Florida y la costa este de Estados Unidos ya trabajan, a un vuelo corto de Miami. |
| `neutral` | The asset stands in Mexico. The region is not named here: it travels with the one-page note, before anything that identifies the property. | El activo está en México. La región no se nombra aquí: viaja con la ficha de una página, antes de cualquier dato que identifique la propiedad. |

### 2.4 Cierre — mandato de la audiencia + un solo CTA del momento

Mandato (primera frase del cierre):

| Audiencia | `en` | `es` |
| --- | --- | --- |
| `fund` | The mandate is owner-direct and off-market, and the asset is shared privately with a short list of long-term holders before anything opens. | La operación es directa con el propietario y fuera de mercado: el activo se comparte en privado con un grupo corto de tenedores de largo plazo antes de abrir cualquier proceso. |
| `family_office` | The mandate is owner-direct and off-market, and the asset is shared privately with a short list of offices that hold hospitality directly, before anything opens. | La operación es directa con el propietario y fuera de mercado: el activo se comparte en privado con un grupo corto de oficinas que mantienen hotelería de forma directa, antes de abrir cualquier proceso. |
| `hotel_consolidator` | The mandate is owner-direct and off-market: no process is open, and nothing that identifies the asset is published. | La operación es directa con el propietario y fuera de mercado: no hay proceso abierto y no se publica nada que identifique el activo. |
| `broker` | The mandate is owner-direct and off-market, and before anything opens it is shown to a small number of advisers who cover this segment. | La operación es directa con el propietario y fuera de mercado; antes de abrir cualquier proceso se muestra a un número corto de asesores que cubren este segmento. |

CTA (segunda frase, exactamente una por mensaje):

| Momento | `en` | `es` |
| --- | --- | --- |
| `first_contact` | Does a profile like that fit what you are reviewing now? A one-line yes or no is enough, and "not our segment" closes the loop just as well. | ¿Un perfil así entra en lo que están revisando hoy? Con un sí o un no basta; «no es nuestro segmento» también cierra el tema. |
| `follow_up` | A one-line answer either way closes this for good: yes and the one-page note follows, no and we do not write again. | Una línea en cualquier sentido cierra el tema: con un sí envío la ficha de una página; con un no, no volvemos a escribir. |
| `replied` | The next step is a one-page note, and a confidentiality agreement before any identifying detail. Say the word and I will send it. | El siguiente paso es una ficha de una página y un acuerdo de confidencialidad antes de cualquier dato identificativo. Dígame y se la envío. |

### 2.5 Firma

`Equipo de S'Narai` en todas las celdas. El tenant la sustituye con
`emailIdentity.fromName` (ver §9). La celda siempre declara una firma: nunca queda
un mensaje sin cierre.

### 2.6 Asunto

`{prefijo del momento} + {base de la audiencia}`, con la región resuelta:

| Audiencia | `en` | `es` |
| --- | --- | --- |
| `fund` | `Single-asset hospitality asset, {region} — owner direct` | `Activo hotelero de un solo inmueble, {region} — trato directo con el propietario` |
| `family_office` | `Single-asset hospitality property, {region} — owner direct` | `Activo hotelero en operación, {region} — sin proceso abierto` |
| `hotel_consolidator` | `Operating resort, {region} — owner direct` | `Hotel en operación, {region} — sin proceso abierto` |
| `broker` | `Owner-direct hospitality mandate, {region} — first look` | `Mandato hotelero directo con el propietario, {region} — primera revisión` |

`{region}`: `Pacific Mexico` / `Pacífico mexicano` · `Riviera Maya` / `Riviera Maya` · `Mexico` / `México`.
Prefijos: `first_contact` vacío · `follow_up` `Second and last note — ` / `Segunda y última nota — ` · `replied` `Re: `.

---

## 3. Matriz · primer contacto (24 celdas, texto completo)

Ejemplo armado con la fila real de `Custos Family Office, LLC` (Form ADV, 14 mar
2026) para que se vea el hecho sustituido. En producción el hecho sale de cada
fila; si no hay fuente, el párrafo desaparece.

#### `fund.pacifico.en.first_contact`

**Asunto:** Single-asset hospitality asset, Pacific Mexico — owner direct

```text
Hello Mitchell,

We start from something you published yourself: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — recorded in CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 March 2026.

The asset stands on Mexico's Pacific coast — Cabo, Bucerías, Bahía de Banderas, Nayarit — a second-residence and retirement market whose buyers arrive on a short flight from Texas, California and Arizona.

The mandate is owner-direct and off-market, and the asset is shared privately with a short list of long-term holders before anything opens. Does a profile like that fit what you are reviewing now? A one-line yes or no is enough, and "not our segment" closes the loop just as well.

Equipo de S'Narai
```

#### `fund.pacifico.es.first_contact`

**Asunto:** Activo hotelero de un solo inmueble, Pacífico mexicano — trato directo con el propietario

```text
Estimado Mitchell:

Partimos de algo que usted publicó: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — registrado en CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 de marzo de 2026.

El activo está en el Pacífico mexicano —Cabo, Bucerías, Bahía de Banderas, Nayarit—, un mercado de segunda residencia y retiro cuyos compradores llegan en un vuelo corto desde Texas, California y Arizona.

La operación es directa con el propietario y fuera de mercado: el activo se comparte en privado con un grupo corto de tenedores de largo plazo antes de abrir cualquier proceso. ¿Un perfil así entra en lo que están revisando hoy? Con un sí o un no basta; «no es nuestro segmento» también cierra el tema.

Equipo de S'Narai
```

#### `fund.caribe.en.first_contact`

**Asunto:** Single-asset hospitality asset, Riviera Maya — owner direct

```text
Hello Mitchell,

We start from something you published yourself: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — recorded in CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 March 2026.

The asset stands on the Riviera Maya, on Mexico's Caribbean coast: the market Florida and the wider US east coast already work in, one short flight from Miami.

The mandate is owner-direct and off-market, and the asset is shared privately with a short list of long-term holders before anything opens. Does a profile like that fit what you are reviewing now? A one-line yes or no is enough, and "not our segment" closes the loop just as well.

Equipo de S'Narai
```

#### `fund.caribe.es.first_contact`

**Asunto:** Activo hotelero de un solo inmueble, Riviera Maya — trato directo con el propietario

```text
Estimado Mitchell:

Partimos de algo que usted publicó: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — registrado en CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 de marzo de 2026.

El activo está en la Riviera Maya, en el Caribe mexicano: el mercado en el que Florida y la costa este de Estados Unidos ya trabajan, a un vuelo corto de Miami.

La operación es directa con el propietario y fuera de mercado: el activo se comparte en privado con un grupo corto de tenedores de largo plazo antes de abrir cualquier proceso. ¿Un perfil así entra en lo que están revisando hoy? Con un sí o un no basta; «no es nuestro segmento» también cierra el tema.

Equipo de S'Narai
```

#### `fund.neutral.en.first_contact`

**Asunto:** Single-asset hospitality asset, Mexico — owner direct

```text
Hello Mitchell,

We start from something you published yourself: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — recorded in CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 March 2026.

The asset stands in Mexico. The region is not named here: it travels with the one-page note, before anything that identifies the property.

The mandate is owner-direct and off-market, and the asset is shared privately with a short list of long-term holders before anything opens. Does a profile like that fit what you are reviewing now? A one-line yes or no is enough, and "not our segment" closes the loop just as well.

Equipo de S'Narai
```

#### `fund.neutral.es.first_contact`

**Asunto:** Activo hotelero de un solo inmueble, México — trato directo con el propietario

```text
Estimado Mitchell:

Partimos de algo que usted publicó: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — registrado en CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 de marzo de 2026.

El activo está en México. La región no se nombra aquí: viaja con la ficha de una página, antes de cualquier dato que identifique la propiedad.

La operación es directa con el propietario y fuera de mercado: el activo se comparte en privado con un grupo corto de tenedores de largo plazo antes de abrir cualquier proceso. ¿Un perfil así entra en lo que están revisando hoy? Con un sí o un no basta; «no es nuestro segmento» también cierra el tema.

Equipo de S'Narai
```

#### `family_office.pacifico.en.first_contact`

**Asunto:** Single-asset hospitality property, Pacific Mexico — owner direct

```text
Hello Mitchell,

We start from something you published yourself: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — recorded in CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 March 2026.

The asset stands on Mexico's Pacific coast — Cabo, Bucerías, Bahía de Banderas, Nayarit — a second-residence and retirement market whose buyers arrive on a short flight from Texas, California and Arizona.

The mandate is owner-direct and off-market, and the asset is shared privately with a short list of offices that hold hospitality directly, before anything opens. Does a profile like that fit what you are reviewing now? A one-line yes or no is enough, and "not our segment" closes the loop just as well.

Equipo de S'Narai
```

#### `family_office.pacifico.es.first_contact`

**Asunto:** Activo hotelero en operación, Pacífico mexicano — sin proceso abierto

```text
Estimado Mitchell:

Partimos de algo que usted publicó: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — registrado en CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 de marzo de 2026.

El activo está en el Pacífico mexicano —Cabo, Bucerías, Bahía de Banderas, Nayarit—, un mercado de segunda residencia y retiro cuyos compradores llegan en un vuelo corto desde Texas, California y Arizona.

La operación es directa con el propietario y fuera de mercado: el activo se comparte en privado con un grupo corto de oficinas que mantienen hotelería de forma directa, antes de abrir cualquier proceso. ¿Un perfil así entra en lo que están revisando hoy? Con un sí o un no basta; «no es nuestro segmento» también cierra el tema.

Equipo de S'Narai
```

#### `family_office.caribe.en.first_contact`

**Asunto:** Single-asset hospitality property, Riviera Maya — owner direct

```text
Hello Mitchell,

We start from something you published yourself: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — recorded in CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 March 2026.

The asset stands on the Riviera Maya, on Mexico's Caribbean coast: the market Florida and the wider US east coast already work in, one short flight from Miami.

The mandate is owner-direct and off-market, and the asset is shared privately with a short list of offices that hold hospitality directly, before anything opens. Does a profile like that fit what you are reviewing now? A one-line yes or no is enough, and "not our segment" closes the loop just as well.

Equipo de S'Narai
```

#### `family_office.caribe.es.first_contact`

**Asunto:** Activo hotelero en operación, Riviera Maya — sin proceso abierto

```text
Estimado Mitchell:

Partimos de algo que usted publicó: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — registrado en CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 de marzo de 2026.

El activo está en la Riviera Maya, en el Caribe mexicano: el mercado en el que Florida y la costa este de Estados Unidos ya trabajan, a un vuelo corto de Miami.

La operación es directa con el propietario y fuera de mercado: el activo se comparte en privado con un grupo corto de oficinas que mantienen hotelería de forma directa, antes de abrir cualquier proceso. ¿Un perfil así entra en lo que están revisando hoy? Con un sí o un no basta; «no es nuestro segmento» también cierra el tema.

Equipo de S'Narai
```

#### `family_office.neutral.en.first_contact`

**Asunto:** Single-asset hospitality property, Mexico — owner direct

```text
Hello Mitchell,

We start from something you published yourself: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — recorded in CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 March 2026.

The asset stands in Mexico. The region is not named here: it travels with the one-page note, before anything that identifies the property.

The mandate is owner-direct and off-market, and the asset is shared privately with a short list of offices that hold hospitality directly, before anything opens. Does a profile like that fit what you are reviewing now? A one-line yes or no is enough, and "not our segment" closes the loop just as well.

Equipo de S'Narai
```

#### `family_office.neutral.es.first_contact`

**Asunto:** Activo hotelero en operación, México — sin proceso abierto

```text
Estimado Mitchell:

Partimos de algo que usted publicó: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — registrado en CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 de marzo de 2026.

El activo está en México. La región no se nombra aquí: viaja con la ficha de una página, antes de cualquier dato que identifique la propiedad.

La operación es directa con el propietario y fuera de mercado: el activo se comparte en privado con un grupo corto de oficinas que mantienen hotelería de forma directa, antes de abrir cualquier proceso. ¿Un perfil así entra en lo que están revisando hoy? Con un sí o un no basta; «no es nuestro segmento» también cierra el tema.

Equipo de S'Narai
```

#### `hotel_consolidator.pacifico.en.first_contact`

**Asunto:** Operating resort, Pacific Mexico — owner direct

```text
Hello Mitchell,

We start from something you published yourself: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — recorded in CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 March 2026.

The asset stands on Mexico's Pacific coast — Cabo, Bucerías, Bahía de Banderas, Nayarit — with its buyer base a short flight away in Texas, California and Arizona, and a second-residence and retirement market behind it.

The mandate is owner-direct and off-market: no process is open, and nothing that identifies the asset is published. Does a profile like that fit what you are reviewing now? A one-line yes or no is enough, and "not our segment" closes the loop just as well.

Equipo de S'Narai
```

#### `hotel_consolidator.pacifico.es.first_contact`

**Asunto:** Hotel en operación, Pacífico mexicano — sin proceso abierto

```text
Estimado Mitchell:

Partimos de algo que usted publicó: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — registrado en CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 de marzo de 2026.

El activo está en el Pacífico mexicano —Cabo, Bucerías, Bahía de Banderas, Nayarit—, con su base de compradores a un vuelo corto en Texas, California y Arizona y un mercado de segunda residencia y retiro detrás.

La operación es directa con el propietario y fuera de mercado: no hay proceso abierto y no se publica nada que identifique el activo. ¿Un perfil así entra en lo que están revisando hoy? Con un sí o un no basta; «no es nuestro segmento» también cierra el tema.

Equipo de S'Narai
```

#### `hotel_consolidator.caribe.en.first_contact`

**Asunto:** Operating resort, Riviera Maya — owner direct

```text
Hello Mitchell,

We start from something you published yourself: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — recorded in CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 March 2026.

The asset stands on the Riviera Maya, on Mexico's Caribbean coast, where the buyer base is the one Florida and the US east coast already work in, one short flight from Miami.

The mandate is owner-direct and off-market: no process is open, and nothing that identifies the asset is published. Does a profile like that fit what you are reviewing now? A one-line yes or no is enough, and "not our segment" closes the loop just as well.

Equipo de S'Narai
```

#### `hotel_consolidator.caribe.es.first_contact`

**Asunto:** Hotel en operación, Riviera Maya — sin proceso abierto

```text
Estimado Mitchell:

Partimos de algo que usted publicó: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — registrado en CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 de marzo de 2026.

El activo está en la Riviera Maya, en el Caribe mexicano, donde la base de compradores es la que Florida y la costa este de Estados Unidos ya trabajan, a un vuelo corto de Miami.

La operación es directa con el propietario y fuera de mercado: no hay proceso abierto y no se publica nada que identifique el activo. ¿Un perfil así entra en lo que están revisando hoy? Con un sí o un no basta; «no es nuestro segmento» también cierra el tema.

Equipo de S'Narai
```

#### `hotel_consolidator.neutral.en.first_contact`

**Asunto:** Operating resort, Mexico — owner direct

```text
Hello Mitchell,

We start from something you published yourself: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — recorded in CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 March 2026.

The asset stands in Mexico. The region is not named here: it travels with the one-page note, before anything that identifies the property.

The mandate is owner-direct and off-market: no process is open, and nothing that identifies the asset is published. Does a profile like that fit what you are reviewing now? A one-line yes or no is enough, and "not our segment" closes the loop just as well.

Equipo de S'Narai
```

#### `hotel_consolidator.neutral.es.first_contact`

**Asunto:** Hotel en operación, México — sin proceso abierto

```text
Estimado Mitchell:

Partimos de algo que usted publicó: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — registrado en CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 de marzo de 2026.

El activo está en México. La región no se nombra aquí: viaja con la ficha de una página, antes de cualquier dato que identifique la propiedad.

La operación es directa con el propietario y fuera de mercado: no hay proceso abierto y no se publica nada que identifique el activo. ¿Un perfil así entra en lo que están revisando hoy? Con un sí o un no basta; «no es nuestro segmento» también cierra el tema.

Equipo de S'Narai
```

#### `broker.pacifico.en.first_contact`

**Asunto:** Owner-direct hospitality mandate, Pacific Mexico — first look

```text
Hello Mitchell,

We start from something you published yourself: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — recorded in CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 March 2026.

The asset stands on Mexico's Pacific coast — Cabo, Bucerías, Bahía de Banderas, Nayarit — with its buyer base a short flight away in Texas, California and Arizona, and a second-residence and retirement market behind it.

The mandate is owner-direct and off-market, and before anything opens it is shown to a small number of advisers who cover this segment. Does a profile like that fit what you are reviewing now? A one-line yes or no is enough, and "not our segment" closes the loop just as well.

Equipo de S'Narai
```

#### `broker.pacifico.es.first_contact`

**Asunto:** Mandato hotelero directo con el propietario, Pacífico mexicano — primera revisión

```text
Estimado Mitchell:

Partimos de algo que usted publicó: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — registrado en CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 de marzo de 2026.

El activo está en el Pacífico mexicano —Cabo, Bucerías, Bahía de Banderas, Nayarit—, con su base de compradores a un vuelo corto en Texas, California y Arizona y un mercado de segunda residencia y retiro detrás.

La operación es directa con el propietario y fuera de mercado; antes de abrir cualquier proceso se muestra a un número corto de asesores que cubren este segmento. ¿Un perfil así entra en lo que están revisando hoy? Con un sí o un no basta; «no es nuestro segmento» también cierra el tema.

Equipo de S'Narai
```

#### `broker.caribe.en.first_contact`

**Asunto:** Owner-direct hospitality mandate, Riviera Maya — first look

```text
Hello Mitchell,

We start from something you published yourself: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — recorded in CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 March 2026.

The asset stands on the Riviera Maya, on Mexico's Caribbean coast, where the buyer base is the one Florida and the US east coast already work in, one short flight from Miami.

The mandate is owner-direct and off-market, and before anything opens it is shown to a small number of advisers who cover this segment. Does a profile like that fit what you are reviewing now? A one-line yes or no is enough, and "not our segment" closes the loop just as well.

Equipo de S'Narai
```

#### `broker.caribe.es.first_contact`

**Asunto:** Mandato hotelero directo con el propietario, Riviera Maya — primera revisión

```text
Estimado Mitchell:

Partimos de algo que usted publicó: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — registrado en CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 de marzo de 2026.

El activo está en la Riviera Maya, en el Caribe mexicano, donde la base de compradores es la que Florida y la costa este de Estados Unidos ya trabajan, a un vuelo corto de Miami.

La operación es directa con el propietario y fuera de mercado; antes de abrir cualquier proceso se muestra a un número corto de asesores que cubren este segmento. ¿Un perfil así entra en lo que están revisando hoy? Con un sí o un no basta; «no es nuestro segmento» también cierra el tema.

Equipo de S'Narai
```

#### `broker.neutral.en.first_contact`

**Asunto:** Owner-direct hospitality mandate, Mexico — first look

```text
Hello Mitchell,

We start from something you published yourself: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — recorded in CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 March 2026.

The asset stands in Mexico. The region is not named here: it travels with the one-page note, before anything that identifies the property.

The mandate is owner-direct and off-market, and before anything opens it is shown to a small number of advisers who cover this segment. Does a profile like that fit what you are reviewing now? A one-line yes or no is enough, and "not our segment" closes the loop just as well.

Equipo de S'Narai
```

#### `broker.neutral.es.first_contact`

**Asunto:** Mandato hotelero directo con el propietario, México — primera revisión

```text
Estimado Mitchell:

Partimos de algo que usted publicó: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — registrado en CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 de marzo de 2026.

El activo está en México. La región no se nombra aquí: viaja con la ficha de una página, antes de cualquier dato que identifique la propiedad.

La operación es directa con el propietario y fuera de mercado; antes de abrir cualquier proceso se muestra a un número corto de asesores que cubren este segmento. ¿Un perfil así entra en lo que están revisando hoy? Con un sí o un no basta; «no es nuestro segmento» también cierra el tema.

Equipo de S'Narai
```

## 4. Momentos que no son primer contacto

No se generan solos. El cron compone **sólo** `first_contact`; `follow_up` y
`replied` existen cuando el operador los pide y quedan marcados con
`momentSource: "operator"` en `payload.variant`.

Cambian **sólo** tres piezas: la apertura (§2.1), el CTA (§2.4) y el prefijo del
asunto (§2.6). La prueba de fuente, el gancho regional, el mandato de la audiencia
y la firma son los mismos. Ejemplos completos, mismo prospecto, región `pacifico`:

#### `hotel_consolidator.pacifico.en.follow_up`

**Asunto:** Second and last note — Operating resort, Pacific Mexico — owner direct

```text
Hello Mitchell, following up once on the note I sent earlier.

We start from something you published yourself: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — recorded in CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 March 2026.

The asset stands on Mexico's Pacific coast — Cabo, Bucerías, Bahía de Banderas, Nayarit — with its buyer base a short flight away in Texas, California and Arizona, and a second-residence and retirement market behind it.

The mandate is owner-direct and off-market: no process is open, and nothing that identifies the asset is published. A one-line answer either way closes this for good: yes and the one-page note follows, no and we do not write again.

If you would rather not hear from us again, reply "baja" and we will not write again.

Equipo de S'Narai
```

#### `family_office.pacifico.es.follow_up`

**Asunto:** Segunda y última nota — Activo hotelero en operación, Pacífico mexicano — sin proceso abierto

```text
Estimado Mitchell: retomo una sola vez la nota que envié antes.

Partimos de algo que usted publicó: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — registrado en CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 de marzo de 2026.

El activo está en el Pacífico mexicano —Cabo, Bucerías, Bahía de Banderas, Nayarit—, un mercado de segunda residencia y retiro cuyos compradores llegan en un vuelo corto desde Texas, California y Arizona.

La operación es directa con el propietario y fuera de mercado: el activo se comparte en privado con un grupo corto de oficinas que mantienen hotelería de forma directa, antes de abrir cualquier proceso. Una línea en cualquier sentido cierra el tema: con un sí envío la ficha de una página; con un no, no volvemos a escribir.

Si no desea recibir más mensajes de nuestra parte, responda "baja" y no volvemos a escribir.

Equipo de S'Narai
```

#### `hotel_consolidator.pacifico.en.replied`

**Asunto:** Re: Operating resort, Pacific Mexico — owner direct

```text
Hello Mitchell, thank you for coming back on this.

We start from something you published yourself: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — recorded in CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 March 2026.

The asset stands on Mexico's Pacific coast — Cabo, Bucerías, Bahía de Banderas, Nayarit — with its buyer base a short flight away in Texas, California and Arizona, and a second-residence and retirement market behind it.

The mandate is owner-direct and off-market: no process is open, and nothing that identifies the asset is published. The next step is a one-page note, and a confidentiality agreement before any identifying detail. Say the word and I will send it.

If you would rather not hear from us again, reply "baja" and we will not write again.

Equipo de S'Narai
```

#### `family_office.pacifico.es.replied`

**Asunto:** Re: Activo hotelero en operación, Pacífico mexicano — sin proceso abierto

```text
Estimado Mitchell: gracias por responder.

Partimos de algo que usted publicó: Mitchell Herr, Chief Compliance Officer at Custos Family Office, LLC — registrado en CUSTOS FAMILY OFFICE LLC · Form ADV (SEC), 14 de marzo de 2026.

El activo está en el Pacífico mexicano —Cabo, Bucerías, Bahía de Banderas, Nayarit—, un mercado de segunda residencia y retiro cuyos compradores llegan en un vuelo corto desde Texas, California y Arizona.

La operación es directa con el propietario y fuera de mercado: el activo se comparte en privado con un grupo corto de oficinas que mantienen hotelería de forma directa, antes de abrir cualquier proceso. El siguiente paso es una ficha de una página y un acuerdo de confidencialidad antes de cualquier dato identificativo. Dígame y se la envío.

Si no desea recibir más mensajes de nuestra parte, responda "baja" y no volvemos a escribir.

Equipo de S'Narai
```


---

## 5. Índice de las 72 celdas y las dos dimensiones que no se escriben dos veces

Las 72 celdas son el producto cartesiano `4 audiencias × 3 regiones × 2 idiomas ×
3 momentos`, materializado en `COPY_MATRIX`. Las 24 de primer contacto están
escritas arriba (§3); las 48 restantes son **esas mismas piezas** con la apertura y
el CTA del momento (§4) y el prefijo del asunto (§2.6). No hay texto sin listar:

| Dimensión | Qué pieza cambia | Dónde está el texto |
| --- | --- | --- |
| Audiencia | asunto (§2.6) y mandato del cierre (§2.4) | 8 asuntos + 8 mandatos |
| Región | gancho (§2.3) | 12 ganchos (2 grupos × 3 regiones × 2 idiomas) |
| Idioma | todas las piezas | cada tabla está en `en` y `es` |
| Momento | apertura (§2.1), CTA (§2.4), prefijo de asunto (§2.6) | 18 aperturas + 6 CTAs + 3 prefijos |

Identificador de celda: `<audiencia>.<región>.<idioma>.<momento>`, por ejemplo
`family_office.pacifico.es.first_contact` o `broker.neutral.en.replied`. Es
exactamente lo que se guarda en `outreach_proposals.payload.variant.id`.

## 6. Anti-repetición en lote

Problema: dos propuestas de la misma organización en el mismo lote con la misma
apertura se leen como envío masivo aunque el resto del mensaje sea distinto.

Criterio (implementado en `createVariantTracker`):

1. La memoria es **por organización y por lote**: el cron crea un tracker dentro
   del recorrido de cada organización. Un proceso nuevo no hereda el lote de otro,
   y dos tenants nunca comparten memoria.
2. Se compara la **apertura elegida por su texto** (`withName`), no el id de la
   celda: dos celdas distintas con la misma apertura cuentan como repetidas.
3. La segunda propuesta toma la **siguiente apertura de la lista**. El orden de la
   lista es el de §2.1 y es fijo.
4. Si la lista se agota, se repite la última y se marca `openingReused: true`. No
   se inventa una cuarta apertura: la falta se ve en `payload.variant`.
5. Todo queda registrado en `payload.variant` (`id`, `openingIndex`,
   `openingReused`) y la pantalla `/admin/outreach` muestra
   `variante <id> · apertura <n>` bajo cada tarjeta.
6. Una fila que **no** se inserta (conflicto de `unique`, ya existía) consume su
   apertura igual: el efecto es cosmético —la siguiente propuesta usa la
   apertura 2 en lugar de la 1— y nunca se reenvía nada.

Sin tracker, el compositor es puro y usa la primera apertura: la garantía de lote
vive en el cron, no en estado global del módulo.

## 7. Aplicación a los otros formatos ya construidos

Una línea por formato: qué cambia con la matriz y qué **no** cambia. Todos heredan
las reglas duras de §8.

| Formato | Qué cambia | Qué no cambia | Estado |
| --- | --- | --- | --- |
| **Post de X** (`lib/content/draft-generator.ts`, `topic-bank.ts`) | el ángulo del gancho (Pacífico vs Caribe), el idioma de la cuenta y la regla de cierre entran al prompt vía `socialCopy`; una pieza que nombre la otra costa se descarta con `regionConflicts` | una idea por pieza, 80–260 caracteres, humanizador + `scoreHuman`, sin signos de exclamación | `IMPLEMENTED + WIRED` (matriz como decisión; el texto lo escribe el modelo) |
| **Hilo** (`x_posts.thread`, `x-publisher.ts`) | la apertura del primer tuit y la prueba de fuente del segundo | una tesis, partes encadenadas, mismo límite por tuit, sin cifras | `IMPLEMENTED + WIRED` (publicación) · matriz: `SPECIFICATION ONLY` |
| **Carrusel** (`lib/content/snarai-calendar.ts`, `publisher.ts`) | el caption que entra por `content/seed` pasa por el humanizador y por la lista dura; si nombra la otra región se rechaza (422) | número de piezas, formato de imagen, sin texto de precio en ninguna lámina | `IMPLEMENTED + WIRED` (guardarraíles) · gancho de la primera diapositiva: `SPECIFICATION ONLY` |
| **Historia** (`snarai-calendar.ts`, `format: 'story'`) | la misma puerta aplica al caption cuando se carga | una sola acción por historia y el mismo gancho de la pieza madre | `IMPLEMENTED + WIRED` (guardarraíles) · matriz: `SPECIFICATION ONLY` |
| **Asunto de correo** (`variants.ts` §2.6) | audiencia + región + prefijo de momento, como en la tabla | longitud, ausencia de cifras, nada de mayúsculas gritadas | `IMPLEMENTED + WIRED` |
| **Mensaje de Telegram** (`lib/growth/messages.ts`) | el mensaje renderizado pasa por el humanizador (`renderMessage`) | texto plano, sin adjuntos en el primer mensaje, un solo CTA | Humanizador: `IMPLEMENTED + WIRED` · matriz: `SPECIFICATION ONLY` (el adaptador envía; no compone copy de outreach) |
| **Invitación de Discord** (`lib/community/discord.ts`) | el gancho regional de la primera línea y el idioma de la comunidad | el enlace canónico de `projects.extra_config.community.discordInvite`, sin promesas de retorno ni de disponibilidad | `SPECIFICATION ONLY` (el módulo valida el enlace; no redacta) |

### 7.1 Cómo se aplica la matriz a redes (código)

`socialCopy({ language, region })` no copia el cuerpo del correo: expone la
**decisión** (idioma, nombre de la región, ángulo, regla de cierre y lista dura).
El generador de X lo usa para el prompt y `regionConflicts(text, region)` para
rechazar una pieza que nombre la otra costa. Idioma y región de contenido se
declaran en `projects.tenantRuntimeConfig.content.language` / `.region`; sin
declaración, idioma `es` (la cuenta escribe en español) y región `neutral` (la
pieza no puede nombrar costa).

Lo que **no** hace todavía: cablear la matriz al hilo de X, al gancho de la
primera diapositiva o al copy de Discord. Ahí la matriz sigue siendo guía de
redacción.

## 8. Reglas duras (lista cerrada)

1. **Nada de** precio, rendimiento, plusvalía, fraccionada/fraccionado,
   fideicomiso, NOM-151, noches, renta, invierte, garantizado/garantizada. Tampoco
   su espejo inglés: price, yield, guaranteed, fractional, nights, rental, invest,
   appreciation. La lista vive en `FORBIDDEN_COPY_TERMS` y un test recorre las 72
   celdas y sus aperturas.
2. **Sin emojis**, en cuerpo y asunto. Lo comprueba un test sobre los cuerpos
   compuestos.
3. **Máximo un CTA** por mensaje: como mucho una pregunta en todo el cuerpo.
4. **Sin cifras del activo**: ni importe, ni habitaciones, ni categoría, ni
   ocupación. El único número permitido es el dato del propio destinatario citado
   de su documento.
5. **Sin estructura jurídica ni plazos.** La identidad y la ubicación exacta se
   entregan al firmar el acuerdo de confidencialidad; nada más se promete.
6. **Un mensaje por prospecto y por empresa**, con línea de baja visible. El
   seguimiento no es una secuencia: es un acto del operador.

## 9. § herencia · cómo el `voiceProfile` del tenant modula la matriz sin reescribirla

Fuente de verdad: `projects.tenantRuntimeConfig.voiceProfile` (misma llave aditiva
de `messages`, `emailIdentity`, `autonomy`, `storage`). La resuelve
`lib/growth/voice-profile.ts` y **no** se duplica aquí.

| Campo del perfil | Cómo modula la matriz | Estado |
| --- | --- | --- |
| **Firma** | `emailIdentity.fromName` sustituye la firma de la celda; el texto de la celda no se toca. `payload.variant.signatureSource` dice cuál se usó (`tenant`/`cell`) | `IMPLEMENTED + WIRED` |
| **`banned`** (palabras vetadas) | se suma a `FORBIDDEN_COPY_TERMS` **en tiempo de composición**: si una celda contiene una palabra vetada del tenant, la propuesta no se genera y se reporta el motivo. La matriz no se edita | `SPECIFICATION ONLY` (hoy la lista es global) |
| **`tone`, `person`, `contractions`** | modulan el registro de lo que escribe un modelo (`voiceGuide` en `draft-generator`). Sobre copy fijo **no se aplican**: un tono no se logra retocando texto fijo sin reescribirlo, y reescribirlo por tenant duplicaría la matriz | `SPECIFICATION ONLY` (decisión, no deuda) |
| **`examples`** | sirven de ritmo para el modelo, nunca como texto a copiar | `IMPLEMENTED + WIRED` (sólo en el generador de X) |

Regla de oro: el `voiceProfile` **modula** la matriz (firma, vetos, registro del
modelo); no la sustituye. Un tenant que quiera su propio copy pide una celda
propia en `variants.ts`, con sus pruebas — no un prompt que reescriba el mensaje
en cada envío. Así el copy sigue siendo auditable y el test de términos prohibidos
sigue cubriendo lo que se envía.

## 10. Evidencia

| Afirmación | Evidencia | Sello | Estado |
| --- | --- | --- | --- |
| La matriz tiene 72 celdas con sus cinco piezas | `bun x vitest run src/lib/outreach` → `tiene 72 celdas, todas con sus cinco piezas` | [NUEVO] | Verificado |
| Ninguna celda usa términos prohibidos | mismo comando → `ninguna celda contiene un término prohibido, ni siquiera en inglés` (recorre 72 celdas y sus 18 aperturas) | [NUEVO] | Verificado |
| La audiencia sale de la puerta | mismo comando → `cada puerta cae en su audiencia y lo registra` | [NUEVO] | Verificado |
| La región sale del job y sin ella es neutra | mismo comando → `el Pacífico nombra la costa…`, `sin región declarada la celda es neutra…` | [NUEVO] | Verificado |
| El idioma sale del país y, sin país, de la puerta | mismo comando → `US/CA leen inglés y MX/LATAM leen español`, `sin país manda la puerta` | [NUEVO] | Verificado |
| En un lote no se repite apertura | mismo comando → `la segunda propuesta de la misma organización toma la siguiente apertura` (índices 0,1,2) y `agotada la lista, repite la última y lo marca` | [NUEVO] | Verificado |
| El cuerpo mide 90–130 palabras con hecho | mismo comando → `el cuerpo se queda en el rango del documento` | [NUEVO] | Verificado |
| Un momento inválido no finge una conversación | mismo comando → `un momento inválido cae a primer contacto` | [NUEVO] | Verificado |
| Tipos: 0 errores en los archivos tocados | `bun x tsc --noEmit -p apps/dashboard/tsconfig.json` → 21 errores, **ninguno** en `lib/outreach/*`, `lib/prospecting/*` ni `lib/content/humanizer*` (preexistentes: `NexusLoginGate`, `CustomSwap`, `scripts/upload-tenant-media.ts`, `packages/shared/dist`) | [INSPECCIÓN] | Verificado |
| Tres propuestas en seco con su variante | dry run contra la base real (`Braemar` → `fund.neutral.en.first_contact`; `DiamondRock` con región declarada `caribe` → `hotel_consolidator.caribe.en.first_contact`; `ARMADA CAPITAL` → `family_office.pacifico.es.first_contact`), `enviadas: 0, escritas: 0` | [NUEVO] | Verificado |
| `payload.variant` se guarda en la propuesta | `outreach_proposals.payload` (columna aditiva) + `insertDraft({ payload: { variant } })`; la pantalla lo muestra | [NUEVO] | `IMPLEMENTED + WIRED` |
| País/estado del prospecto persisten por fila | `nexus_prospects.country/state` (0114, `add column if not exists`) + `runner.ts` los llena desde `adv` (`MainAddr Cntry/State`) y `formd` (`stateOrCountry`); `prospectsWithoutProposal` los devuelve y el cron los pasa al composer. Filas anteriores: `count(country)=0` de 42 porque `raw` no traía la clave | [NUEVO] | `IMPLEMENTED + WIRED` |
| Región la declara un job real | ningún job tiene `spec.region` hoy: las propuestas reales salen neutras hasta que el operador la declare. En contenido se lee `tenantRuntimeConfig.content.region` y tampoco está declarada | [INSPECCIÓN] | `NOT_CONFIGURED` |
| Matriz aplicada a X e Instagram | §7.1: `socialCopy` en el generador de X y `regionConflicts` en X + `content/seed` | [NUEVO] | `IMPLEMENTED + WIRED` (decisión) |
| Matriz aplicada a hilos y Discord | §7: sigue siendo guía de redacción | — | `SPECIFICATION ONLY` |
| Vetos de `voiceProfile` aplicados al copy | §9: lista global hoy | — | `SPECIFICATION ONLY` |

## 11. Deuda y límites conocidos

- **País/estado de filas anteriores.** Las 42 filas que ya existían no traen
  `country`/`state` en `raw` (`jsonb_object_keys` no las conoce): se quedan nulas.
  Las filas nuevas sí las guardan desde `adv` (`MainAddr`) y `formd`
  (`stateOrCountry`). Para las viejas, el idioma sigue cayendo a la puerta hasta
  que se re-recolecten.
- **`formd` no publica país.** Su `stateOrCountry` se guarda como `state`; el país
  queda nulo. No se deduce del código de estado.
- **Ningún job declara región.** Mientras nadie escriba `spec.region`, todo el copy
  sale con el gancho neutro. Es deliberado: mejor un mensaje que no nombra costa
  que uno que se equivoca de mar.
- **La tercera propuesta del dry run usa un correo de ejemplo**
  (`dry-run@example.invalid`) porque la fila no publica buzón. El cuerpo y el hecho
  son de la fila real; el destinatario es un marcador de posición y nada se envió.
- **Anti-repetición dentro de un lote.** Dos lotes distintos (dos corridas del cron)
  pueden repetir apertura: la memoria no se persiste. Si se quiere garantía entre
  corridas, se lee de `outreach_proposals.payload.variant` de las últimas N
  propuestas de la organización — no se añade estado global ahora.

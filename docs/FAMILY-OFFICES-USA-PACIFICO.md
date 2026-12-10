# Family offices de EE. UU. con interés en el Pacífico mexicano

Documento de trabajo. 10 dic 2026. Define el job de prospección, registra la primera
corrida real y deja escrito **qué señal sí existe y cuál es demasiado débil para
automatizar**. Sin commit, sin push, sin deploy, sin envíos.

Alcance geográfico del objetivo: Cabo, Bucerías, Bahía de Banderas y Riviera Nayarit
(Pacífico mexicano) y Riviera Maya. El prospecto es **el capital de EE. UU.** que ya
mira esa costa, no la oficina mexicana que ya está ahí.

---

## 0. Resumen

| Qué | Estado | Evidencia |
|---|---|---|
| Job creado en `nexus_prospect_jobs` | **IMPLEMENTED + WIRED** | id `93278eb8-6078-4292-853f-0c0e4301c42d`, `pandoras`, `DAILY`, `next_run_at` = ahora |
| Corrida con el runner canónico | **IMPLEMENTED + WIRED** | `bun run scripts/prospect-run.ts 93278eb8-… pandoras 180000` → `DONE` en 19.5 s |
| Prospectos insertados | 6 | todos `PATIENT_CAPITAL` |
| Con correo | **0** | ninguno de los corpus (`adv` XML diario, Form D) publica correo |
| Señal «invierte en el Pacífico mexicano» | **NO existe en la fuente** | ver §4: el ADV y el Form D no dicen destino turístico ni país de inversión |
| Calificación | manual, obligatoria | protocolo en §4.2 |

Conclusión honesta: el job **sí** trae family offices y vehículos inmobiliarios/
hoteleros de EE. UU. que acaban de levantar capital, con URL verificable. **No**
demuestra interés en México. Ese juicio no está en la fuente y no se debe simular
con un `if` sobre palabras.

---

## 1. Perfil del objetivo

### 1.1 Quién es

Tres formas concretas, en orden de facilidad de verificación:

1. **Family office o multi-family office registrado como asesor (Form ADV)** con oficina
   principal en EE. UU. y mandato de patrimonio familiar. Es el comprador natural de
   segunda residencia, fracciones hoteleras y deuda/equity de desarrollo turístico.
2. **Vehículo inmobiliario o hotelero de EE. UU. que acaba de abrir una oferta (Form D)**:
   fund, LLC o LP con «real estate», «hospitality», «resort» o «hotel» en su nombre.
   Es el **originador de capital** que busca deals; no necesariamente el comprador final.
3. **Family wealth manager / private capital boutique**: gestor que asesora a una o
   pocas familias y decide dónde diversifican fuera de EE. UU.

### 1.2 Qué señal lo delata (y qué valor tiene)

| Señal | Fuente | Fuerza |
|---|---|---|
| Registro ADV vigente con domicilio en EE. UU. | feed ADV de la SEC | **media**: prueba que existe y es asesor, no que mire México |
| Nombre con «family office / family wealth / multi-family» | feed ADV | media: identifica el tipo de cliente |
| Nombre con «real estate / hospitality / resort / hotel» | feed ADV y Form D | media: identifica la clase de activo |
| Form D reciente (oferta privada abierta) | EDGAR | **alta como señal de levantamiento**, nula como destino geográfico |
| Mención literal de México / Baja / Cabo / Riviera en el bloque del feed | feed ADV | baja: normalmente es la **dirección** de una oficina en México, no una tesis de inversión |
| Mención de México, resorts o segunda residencia en web o ADV Part 2A | web del fondo, folleto 2A | **la única señal fuerte** — y no está en el feed (§4.2) |

### 1.3 Qué lo descalifica

- Domicilio principal en México o LATAM: es oficina local, no capital de EE. UU.
  La fuente lo manda a `MX_FAMILY`, no a `PATIENT_CAPITAL` (así lo decide
  `advDoor()` por el país del feed, no por el texto).
- Bancos, prestamistas, aseguradoras, nóminas y *registered investment advisers*
  genéricos: el filtro de relevancia por fuente los deja fuera.
- Vehículos sin nombre relacionado con patrimonio o inmobiliario/hotelero.
- Form D en estados fuera del alcance declarado (FL, TX, CA, AZ, CO, NY, NV, WA).
- Emisores bloqueados por el operador (`issuerBlocklist`, con motivo escrito).
- Sin URL verificable: el runner no crea la fila.

---

## 2. El job creado

```text
id           93278eb8-6078-4292-853f-0c0e4301c42d
label        USA · family offices y fondos mirando el Pacífico mexicano
org          pandoras
mode         SEARCH        schedule DAILY        next_run_at = ahora
query        "family office"
sources      ["adv", "formd"]
doors        ["PATIENT_CAPITAL"]   (informativo: la puerta real la asigna la fuente)
maxItemsPerSource 20   minConfidence 30   requireEmail false   maxAgeDays 30 (default)
```

`spec.rules.sourceRelevance` exacto, copiado al jsonb del job (auditable en la fila,
no escondido en el colector):

| Fuente | Términos |
|---|---|
| `adv` | `family office`, `multi-family`, `family wealth`, `private capital`, `private equity`, `real estate`, `hospitality`, `resort`, `Mexico`, `Baja`, `Cabo`, `Riviera`, `second home` |
| `formd` | `hospitality`, `resort`, `hotel`, `real estate`, `Mexico` |

`spec.rules.excludeDomains` = los del módulo (`linkedin.com`, `facebook.com`,
`instagram.com`, `twitter.com`, `x.com`), copiados explícitamente porque
`normalizeSpec()` no los rellena desde `DEFAULT_RULES`.

### 2.1 Por qué cada filtro

- **`sourceRelevance` en vez de `query`**: el ADV es un registro masivo (miles de
  firmas). Si manda la `query`, el filtro exige que *todos* los tokens aparezcan en
  la fila; con `sourceRelevance` manda una lista explícita y auditable, y cada
  término se compara como **frase completa**, sin acentos y tolerando plural
  (`matchesRelevanceTerms`: `family offices` entra por `family office`, `resorts`
  por `resort`). Los términos van sin acentos a propósito; la comparación normaliza
  NFD igual, así que `México` coincide con `Mexico`.
- **`PATIENT_CAPITAL`**: una family office de EE. UU. con mandato de preservación y
  horizonte largo es capital paciente por definición. La puerta **no** se infiere del
  texto: `advDoor()` la asigna por el país del domicilio y el Form D por ser un
  levantamiento (`SOURCE_FUNDRAISING`).
- **`minConfidence 30`**: el techo de una fila «sólo feed» es 35
  (`scoreCandidate` recorta a 35 cuando el texto no alcanza 200 caracteres). Con 50
  se habría descartado todo el ADV diario. 30 deja pasar feed y exige algo más a
  quien tenga cuerpo de texto.
- **`requireEmail false`**: ninguna de las dos fuentes publica correo. Con `true`
  la corrida insertaría **cero**. El correo se resuelve después, a mano.
- **`maxItemsPerSource 20`**: tope duro de `normalizeSpec` y control de costo
  (ADV descarga ~7 MB gz → ~79 MB de XML; Form D baja un documento por filing).

### 2.2 Estados del Form D

`FORMD_STATES` es **variable de entorno del proceso**, no un campo del job:

```bash
FORMD_STATES="FL,TX,CA,AZ,CO,NY,NV,WA"   # la corrida se hizo con esto
```

Sin ella el colector usa `FL,NY,TX,CA,MX`. Consecuencia real: **este alcance no es
heredable por tenant** sin tocar código (§6).

---

## 3. Corrida real (10 dic 2026, 19:59 UTC)

```text
bun run scripts/prospect-run.ts 93278eb8-6078-4292-853f-0c0e4301c42d pandoras 180000
FORMD_STATES=FL,TX,CA,AZ,CO,NY,NV,WA
```

| Métrica | Valor |
|---|---|
| Estado | `DONE` |
| Candidatos | **25** |
| Extraídos | **6** |
| Insertados | **6** |
| Descartados | 19 (18 «fuera de la edad máxima», 1 «sin relevancia para adv») |
| Duración | 19 487 ms de un presupuesto de 180 000 ms |
| Avisos | `descartados por estado: 7 fuera de objetivo, 0 sin estado legible` |

### 3.1 Reparto por fuente

| Fuente | Candidatos | Insertados | ms | Nota |
|---|---|---|---|---|
| `adv` | 20 | **1** | 1 299 | 18 descartados por edad del último filing ADV |
| `formd` | 5 | **5** | 16 261 | 7 filings descartados por estado |

### 3.2 Reparto por puerta

| Puerta | Total | adv | formd |
|---|---|---|---|
| `PATIENT_CAPITAL` | **6** | 1 | 5 |
| `MX_FAMILY` | 0 | 0 | — |
| `CONSOLIDATOR` / `BROKER` / `SOVEREIGN` | 0 | — | — |
| sin puerta | 0 | — | — |

Base de la puerta: 5 × `SOURCE_FUNDRAISING` (Form D) y 1 × `SOURCE_ADDRESS_OTHER`
(ADV con oficina principal en EE. UU.).

### 3.3 Qué entró (las 6 filas)

| Empresa | Persona en la fuente | Fuente | Conf. | Publicado |
|---|---|---|---|---|
| Fidelis Equity & Real Estate Fund B LLC | Sang Yoon | formd | 71 | 2026-12-03 |
| Sixth Street Real Estate Opportunities (A), L.P. | Joshua Peck | formd | 71 | 2026-12-02 |
| Sixth Street Real Estate Opportunities (B-2), L.P. | Joshua Peck | formd | 71 | 2026-12-02 |
| HORIZON FAMILY WEALTH, INC. | — | adv | 57 | 2026-11-23 |
| MSD Hospitality Partners, L.P. | — | formd | 56 | 2026-12-04 |
| DIGITAL ECONOMY REAL ESTATE PARTNERS DATA CENTER FUND I-B LP | — | formd | 56 | 2026-12-03 |

### 3.4 Correo

**0 de 6 con correo.** No es un fallo del job: el XML diario del Form ADV no incluye
buzón (sólo nombre, CRD, SEC#, tipo de registro, domicilio, teléfono y, si acaso,
web) y el Form D **nunca** publica correo. El campo queda `null` y el runner lo
declara en `raw.evidence`; no se inventa `nombre@dominio`. Sólo **3 de 6** traen
persona nombrada en el filing, así que el contacto se resuelve por web o por el
registro, no por la fila.

---

## 4. Límite honesto de la señal

### 4.1 Lo que la fuente sí dice y lo que no

Lo que el ADV dice: *esta firma está registrada como asesora, se llama así, su
oficina principal está en este país/estado y su último filing es de esta fecha*.
Lo que el Form D dice: *este emisor abrió una oferta privada, en este estado, de
este monto, con estas personas relacionadas*.

Lo que **ninguna** de las dos dice: «invierte en México», «compra resorts»,
«quiere segunda residencia». Buscar `Mexico` en el feed ADV normalmente encuentra
la **dirección de una oficina** — por eso esas filas salen con puerta `MX_FAMILY`
y no `PATIENT_CAPITAL`: la fuente está declarando domicilio, no tesis.

Tres consecuencias operativas:

1. Un prospecto `PATIENT_CAPITAL` de este job es **una hipótesis**, no una calificación.
2. El reparto por puerta de la corrida (6/6 `PATIENT_CAPITAL`) **no** mide interés en
   el Pacífico; mide domicilio.
3. Aprobar sin leer la web del fondo produce exactamente el error que el módulo
   ya cerró en las puertas: dejar que una palabra decida autoridad.

### 4.2 Cómo se califica (protocolo manual, ~5 min por fila)

1. **Identidad.** ADV: abrir `adviserinfo.sec.gov/firm/summary/<CRD>` (la URL de la
   fila ya es ésa). Form D: abrir el `primary_doc.xml` y confirmar emisor, estado y
   personas.
2. **Folleto ADV Part 2A.** En la ficha del CRD, descargar el *brochure*. Buscar
   literalmente: `Mexico`, `Baja`, `Los Cabos`, `Cabo`, `Riviera Nayarit`,
   `Riviera Maya`, `Bahía de Banderas`, `Bucerías`, `second home`, `vacation`,
   `resort`, `hospitality`, `fractional`, `cross-border`, `Latin America`.
   Es la única fuente que declara mandato y geografía.
3. **Web del fondo.** Página de tesis, portafolio y equipo. Un fondo con un activo
   hotelero en México o un socio con base en CDMX/Cabo es señal fuerte; una mención
   en un blog, no.
4. **Portafolio y prensa de deals.** Buscar adquisiciones hoteleras o residenciales
   en México (Hotel News Now, Bisnow, GlobeSt, Expansión, El Economista, Reforma).
5. **Presencia en la región.** ALIS (Latin America & Caribbean Hotel Investment
   Conference), Mexico Hotel & Tourism Investment Forum, Cancún Travel Mart,
   foros de Los Cabos. Un asistente/ponente de EE. UU. en estos eventos es la señal
   más limpia de interés real.
6. **Decisión.** Calificado si cumple **2 de 3**: (a) mención explícita de México o
   de la costa en su web o 2A; (b) exposición a hotel/resort/segunda residencia;
   (c) persona nombrada y canal alcanzable. Con menos, se deja en `NEW` y se anota
   qué falta; no se aprueba «por si acaso».
7. **Contacto.** Ningún prospecto de este job trae correo. Se resuelve desde la web
   (formulario o buzón publicado) **antes** de aprobar; `issuerAllowlist` sin correo
   deja la fila en `NEW` con el motivo escrito, por diseño.

### 4.3 Sesgos medidos en esta corrida

- **Edad.** `maxAgeDays 30` (default del módulo) aplica sobre la fecha del último
  filing ADV: 18 de 20 candidatos de `adv` cayeron ahí. El feed de compilación
  incluye firmas cuyo último ADV es antiguo. Es el mayor limitante de rendimiento
  del job, y es un parámetro, no un defecto de la fuente.
- **Ventana de escaneo.** `adv.ts` parsea como máximo 4 000 `<Firm>` y corta al
  llegar a 20 coincidencias. El orden del XML no es de relevancia: la cobertura es
  parcial y no comparable entre corridas.
- **Form D filtra por nombre del emisor.** La relevancia se aplica a
  `row.company` **antes** de descargar el filing. Un fondo hotelero cuyo nombre no
  diga «hotel/resort/hospitality/real estate/Mexico» no se ve, aunque su grupo de
  industria sea hostelero.
- **Códigos de estado.** `STATE_ALIASES` sólo cubre FL, NY, TX, CA y MX. AZ, CO, NV
  y WA entran únicamente si el filing trae el **código** de estado (lo normal); si
  sólo trae descripción, no coincide.
- **Solapamiento con jobs existentes.** Hay dos jobs diarios previos
  (`Village · family offices MX…`, `Village · adquisiciones hoteleras…`) que también
  usan `adv`/`formd`/`sec`. La unicidad es por `canonical_org_id + dedupe_key`: el
  mismo fondo consume cupo en cada job y sólo el primero inserta.

---

## 5. Qué falta para subir el rendimiento

Ordenado por relación esfuerzo/señal. Nada de esto está implementado.

| # | Cambio | Qué resuelve | Dónde | Riesgo |
|---|---|---|---|---|
| 1 | Relevancia de Form D por **grupo de industria** del filing (p. ej. *REITS & Finance*, *Commercial*, *Hotels*) además del nombre | atrapa fondos hoteleros que no llevan la palabra en el nombre | `sources/formd.ts` (el campo `industry` ya se parsea) | medio: cambia el contrato de relevancia de `formd` |
| 2 | **ADV Part 2A** (brochure) por CRD y búsqueda de texto | es donde de verdad aparece «México» y «resort» | nueva fuente o enriquecimiento en `adv.ts` | alto: PDF + costo por firma |
| 3 | Perfil ADV **mensual en CSV** con web y estado (`ADV_FEED_URL` ya lo soporta) | permite barrer por estado (CA/TX/NY/FL) sin recorrer el XML completo y da sitio web | operación: publicar el CSV; sin código | bajo |
| 4 | Fuente `directory` con `ALIS`, `Mexico Hotel & Tourism Investment Forum`, foros de Los Cabos y agendas de Riviera Maya | convierte «asistió al foro de la región» en fila con puerta declarada | `rules.targetDoors` en el job | bajo, ya existe |
| 5 | Fuente `press` para deals hoteleros en México (Hotel News Now, Bisnow, Expansión) | señal de intención con fecha | job nuevo; `press` ya existe | bajo |
| 6 | Enriquecimiento de **contacto** (web corporativa → buzón publicado) | hoy 0 correos; sin esto no hay primer contacto | `corporate` sobre `targetUrls` o paso manual | alto: sólo correo literal, nunca inferido |
| 7 | `maxAgeDays` a 365 o `0` para `adv` | recupera 18 de 25 candidatos de esta corrida | parámetro del job | bajo, pero mezcla firmas sin filing reciente |
| 8 | Alcance de estados **por job** (mover `FORMD_STATES` al spec) | hoy es env global: un tenant no puede tener su propio alcance | `sources/formd.ts` + `spec.ts` | medio: toca el contrato del colector |

---

## 6. Herencia a tenants

El módulo ya está escrito para esto: el job es `canonical_org_id` + `spec` (jsonb) y
la bandeja es `nexus_prospects` por organización. Heredar **no requiere código**:

```ts
createJob({
  orgId: "<canonicalOrgId del tenant>",
  podId: null,
  label: "USA · family offices mirando el Pacífico mexicano",
  mode: "SEARCH",
  query: "family office",
  spec,                       // el mismo jsonb de este job
  schedule: "DAILY",
  createdBy: "operator:<id>",
});
```

Lo que un tenant hereda y lo que **no**:

| Hereda | No hereda (y debe declarar) |
|---|---|
| el `spec` completo: fuentes, términos, confianza, topes | `issuerAllowlist` / `issuerBlocklist`: son política del operador, con motivo escrito |
| la semántica de puertas (fuente manda) | `targetDoors`: sólo si usa `directory`, evento por evento |
| la bandeja, contadores y salud por job | contactos de otro tenant: `dedupeKey` y unicidad son por organización |
| el cron (`/api/cron/prospects`) | alcance de estados del Form D: **hoy es env global** (§5.8) |
| la calificación manual (§4.2) como procedimiento | la memoria/health de la corrida: vive en `stats` del job, por organización |

Advertencias de gobierno:

- Un tenant no puede heredar la etiqueta y quedarse con la autoridad: la puerta la
  sigue asignando la fuente; el operador del tenant sólo puede **declarar
  excepciones con motivo**, no reasignar puertas a voluntad.
- El correo no se hereda: cada tenant resuelve y verifica sus propios contactos.
- `FORMD_STATES` y `ADV_FEED_URL` son del proceso, no del tenant. Mientras sigan en
  env, todos los tenants comparten el mismo alcance de estados y el mismo feed ADV.
  Eso es una limitación de infraestructura, no una decisión de producto.
- Si dos tenants prospectan al mismo fondo, cada uno tendrá su propia fila (la
  unicidad es por organización). Eso es correcto para aislamiento y **no** debe
  «optimizarse» compartiendo prospectos entre tenants.

---

## 7. Evidencia

| Claim | Evidencia | Sello |
|---|---|---|
| Job en `nexus_prospect_jobs` con el spec descrito | `select id,label,schedule,spec from nexus_prospect_jobs where id='93278eb8-…'` → `DAILY`, `adv+formd`, 13 términos `adv`, 5 `formd` | [NUEVO] |
| `next_run_at` = ahora al crear | update a `now()` tras `createJob`; luego la corrida lo movió a `2026-12-11T19:59:54Z` | [NUEVO] |
| Corrida `DONE`, 25/6/6 | salida JSON de `scripts/prospect-run.ts` (§3) | [NUEVO] |
| Reparto por puerta 6 × `PATIENT_CAPITAL` | `select door, source_type, count(*) … where job_id='93278eb8-…' group by 1,2` | [NUEVO] |
| 0 con correo | `select count(*) filter (where email is not null) …` = 0; 3 de 6 con persona nombrada | [NUEVO] |
| ADV asigna puerta por domicilio y Form D por levantamiento | `doors.ts` → `advDoor()`, `FORMD_DOOR`; `raw.doorBasis` = `SOURCE_ADDRESS_OTHER` / `SOURCE_FUNDRAISING` | [PREEXISTENTE] |
| Términos como frase completa, sin acentos, plural tolerado | `spec.ts` → `matchesRelevanceTerms()` | [PREEXISTENTE] |
| Techo de confianza 35 para filas sólo-feed | `extract.ts` → `scoreCandidate()` | [PREEXISTENTE] |
| Form D filtra por nombre antes de descargar | `sources/formd.ts` → `matchesRelevanceTerms(row.company, scoped)` | [INSPECCIÓN] |
| ADV parsea ≤4 000 firmas y corta en el tope | `sources/adv.ts` → `parseXmlFirms(..., Math.min(MAX_SCAN, …))` | [INSPECCIÓN] |
| Estados del Form D viven en env | `sources/formd.ts` → `targetStates()` lee `process.env.FORMD_STATES` | [INSPECCIÓN] |

Comandos usados (no se commiteó nada; los scripts temporales de creación y reporte
se eliminaron después de la corrida):

```bash
cd apps/dashboard
export DATABASE_URL="$(grep -m1 '^DATABASE_URL=' <env.local> | cut -d= -f2-)"
export FORMD_STATES="FL,TX,CA,AZ,CO,NY,NV,WA"
bun run scripts/prospect-run.ts 93278eb8-6078-4292-853f-0c0e4301c42d pandoras 180000
```

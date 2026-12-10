# Prospectos: fondos que apuestan por founders en growth

Documento de trabajo. 9 dic 2026. Extiende `docs/WEB3-Y-FUENTES-DE-LEADS.md` (8 dic) y
`docs/SNARAI-MAQUINA-DE-LEADS.md` (8 dic) hacia dos frentes nuevos: **capital
institucional para Pandora's** y **la plataforma como producto** (el embudo de la
plataforma vive en `docs/PANDORAS-SAAS-EMBUDO.md`).

Alcance: mapa de tipos de prospecto, fuentes públicas verificadas hoy, traducción a
`nexus_prospects` sin inventar puertas, y reglas. **Inspección y verificación de URLs;
sin cambios de código, sin corridas de prospección, sin envíos.**

---

## 0. Estado real del módulo (delta contra el documento del 8 dic)

El documento del 8 dic listaba piezas faltantes. Casi todas ya existen; conviene no volver
a planearlas. Lo que sigue faltando es criterio, no infraestructura:

| Pieza | 8 dic | Hoy (evidencia) |
|---|---|---|
| Pantalla de bandeja | FALTA | **EXISTE, dos veces**: `components/nexus/ProspectingPanel.tsx` montado en `OperationsHubModal` (tab `PROSPECTS`: alta de job, parse, corrida, aprobar y rechazar) y `apps/dashboard/src/app/portal/[organizationSlug]/prospects/page.tsx` (sólo lectura) |
| Cron de prospección | no programado | **PROGRAMADO**: `apps/dashboard/vercel.json` → `/api/cron/prospects`, `30 14 * * *` |
| Runner de secuencias | FALTA | **EXISTE**: `apps/dashboard/src/lib/email/sequence-runner.ts` (`runEmailSequence`), cron `/api/cron/email-sequence` `0 0,15-23 * * *` |
| Fuente `adv` | por construir | **EXISTE**: `apps/dashboard/src/lib/prospecting/sources/adv.ts` |
| Fuente `directory` | por construir | **EXISTE**: `apps/dashboard/src/lib/prospecting/sources/directory.ts` |
| Enlace de la bandeja en el menú del portal | — | **NO**: `portal/[organizationSlug]/` tiene la carpeta `prospects` pero ningún `layout.tsx` del portal la menciona |
| Programa de email propio de la plataforma | — | **NO**: el runner consume `SECUENCIA_BASE` de `packages/shared/src/email-engine/templates/narai/program.ts` y firma el envío con el tag `narai_base` |

Consecuencia: lo que falta no es recolección. Falta **decidir a quién se le habla, con qué
puerta y con qué correo**. Eso es lo que ordena este documento.

---

## 1. Mapa de tipos de prospecto

La puerta no describe a la entidad: describe **la intención de la primera conversación**.
Un mismo fondo puede entrar por dos puertas distintas según lo que venga a hacer. Elegir
la puerta es parte del juicio humano, no del extractor.

| Tipo | Qué busca | Evidencia pública que sí existe | Puerta | Qué NO se le promete |
|---|---|---|---|---|
| **Family office** (ya cubierta) | Preservar patrimonio familiar con vehículos que entienda; relación directa con el operador | Directorio AMEXCAP (filtro «Oficinas de Familia»), Form ADV, prensa de deals | `MX_FAMILY` | Retorno, plazo de salida, protección del capital, liquidez |
| **Fondo de VC growth** | Empresas con ingreso recurrente y un mercado que ya existe; equipo que aguante auditoría | Página de equipo del propio fondo, Form D (levantamientos), Form ADV si es asesor registrado, listas NVCA/LAVCA | `PATIENT_CAPITAL` | Que la plataforma es una tesis nueva; que el activo ancla es «el producto»; métricas que no estén en el dossier |
| **Fondo inmobiliario** | Activos con operación medible y un operador que ya los opere | Preqin/NCREIF (de pago), Form D, prensa de adquisiciones, agenda de conferencias del sector | `CONSOLIDATOR` | Que compre plataforma: compra activo u operación, no software |
| **Family office de Miami** | Diversificación fuera de EE. UU. con contraparte que hable su idioma y su marco | Beacon Council, eMerge Americas, Miami DDA, Form ADV por estado, Form D por estado | `INTL_FAMILY` (**propuesta**, ver §3) | Trato preferente por «ser Miami»; estructura legal que no exista por escrito |
| **Family office de LATAM** | Lo mismo que la mexicana, con más distancia y más desconfianza en lo digital | LAVCA (Full Members), AMEXCAP, Form D, prensa local | `MX_FAMILY` si es México; `INTL_FAMILY` si no | Que el vehículo es «igual» al de su país; acompañamiento legal local que no tenemos |
| **Fondo soberano** | Mandato, gobernanza y escala; comités, no personas | IFSWF (miembros), SWFI (rankings) | `SOVEREIGN` | Nada verbal. Ni una cifra sin documento firmado |
| **Aceleradora** | Un caso que mostrarle a su cohorte; canal, no capital | Portafolios públicos (YC, Techstars, 500), agenda de demo days | `BROKER` si refiere; si no, **no entra** | Que somos su «partner»; uso de su marca |
| **Broker institucional** | Comisión por colocar capital o por cerrar operación; necesita mandato claro | BrokerCheck (FINRA), directorios de asociaciones, agendas | `BROKER` | Exclusividad sin contrato; que el mandato es verbal |

### Cómo se decide en la primera línea

```text
¿trae capital ajeno para un vehículo?        → PATIENT_CAPITAL / SOVEREIGN / *_FAMILY
¿compra u opera el activo?                   → CONSOLIDATOR
¿coloca, refiere o cobra por acercar?        → BROKER
¿sólo quiere aprender del caso?              → no es prospecto: es contenido
```

`SUPUESTO`: la aceleradora sólo se registra cuando refiere a alguien con nombre; de lo
contrario contamina la bandeja y obliga a un envío que nadie pidió.

`SUPUESTO`: la columna «qué busca» es hipótesis comercial, no dato verificado. Se valida
en la primera llamada, no se escribe en un correo como si fuera un hecho del prospecto.

---

## 2. Fuentes públicas verificadas (9 dic 2026)

Medido con `curl -o /dev/null -w "%{http_code}"` y, donde el sitio bloquea clientes
automatizados, con `WebFetch`. El código entre paréntesis es el status observado.

### 2.1 Regulatorio de EE. UU. (el más confiable: estructurado y citable)

| Fuente | URL exacta | Status | Qué se obtiene |
|---|---|---|---|
| IAPD / Form ADV (firm) | `https://adviserinfo.sec.gov/` | 200 | Firma, CRD, domicilio, estatus |
| Feed diario ADV (XML gz) | `https://reports.adviserinfo.sec.gov/reports/CompilationReports/IA_FIRM_SEC_Feed_12_08_2026.xml.gz` | 200 | El feed que ya consume `sources/adv.ts` |
| Archivo histórico ADV | `https://www.sec.gov/foia/docs/form-adv-archive-data.htm` | 200 | Series mensuales para backfill |
| EDGAR búsqueda de texto completo | `https://www.sec.gov/edgar/search/` | 200 | Form D, 8-K, S-1 por palabra |
| EDGAR por formulario (Form D, todas) | `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&type=D&dateb=&owner=include&count=40` | 200 | Levantamientos recientes |
| EDGAR Form D por estado | `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&type=D&state=FL&dateb=&owner=include&count=40` | 200 | Filtro Miami/Florida (cambiar `state` a `NY`, `TX`, …) |
| Índice diario EDGAR | `https://www.sec.gov/Archives/edgar/daily-index/` | 200 | Lote del día para el cron |
| API de submissions | `https://data.sec.gov/submissions/CIK0000320193.json` | 200 | Historial por emisor (cambiar el CIK) |

**Nota operativa verificada:** `sec.gov` responde **403** cuando el `User-Agent` no lleva
un contacto. Con `User-Agent: Pandora's Research research@pandoras.finance` responde 200.
El módulo ya lo hace bien: `apps/dashboard/src/lib/prospecting/http.ts` define
`PandorasProspectingBot/1.0 (+https://pandoras.finance; ops@pandoras.finance)`. Si algún
día ese UA se cambia por uno genérico, la fuente `sec` y la fuente `adv` se caen enteras.

**Límite del Form D:** dice *que* se levantó capital y *cuánto*, no a quién pertenece el
dinero. Es señal de actividad, no una lista de LPs. Tratarlo como «hay un fondo activo
aquí», nunca como «este señor tiene capital disponible».

### 2.2 Miami

| Fuente | URL exacta | Status | Qué se obtiene |
|---|---|---|---|
| Beacon Council · market research | `https://www.beaconcouncil.com/market-research/` | 200 | Informes y cifras del condado |
| Beacon Council · demographics | `https://www.beaconcouncil.com/demographics/` | 200 | Perfil de Miami-Dade |
| Beacon Council · capital e incentivos | `https://www.beaconcouncil.com/capital-and-incentives/` | 200 | Programas y contactos institucionales |
| eMerge Americas · ponentes | `https://emergeamericas.com/conference-expo/speakers/` | 200 | Nombres con cargo, uno por página |
| eMerge Americas · equipo | `https://emergeamericas.com/about/our-team/` | 200 | Quién organiza (canal, no prospecto) |
| Miami DDA · Research & Reports | `https://www.miamidda.com/Business-Development/Data-Research/Research-Reports` | 200 vía navegador · **403 a curl** | Análisis residencial y de oficina del Downtown |
| Miami DDA · datos y demografía | `https://www.miamidda.com/Business-Development/Data-Research/Downtown-Details-Data-and-Demographics` | 200 vía navegador · **403 a curl** | Inventario y pipeline |
| Florida Venture Forum · eventos | `https://www.floridaventureforum.org/events/` | 200 | Agenda donde coinciden fondos y operadores |
| SelectFlorida | `https://www.selectflorida.com/` | 200 | Contacto institucional del estado |

`miamidda.com` **no se puede recolectar automáticamente**: bloquea clientes sin navegador
real. Se usa como lectura previa a una reunión, no como insumo del runner.

El mapa 3D de desarrollo del Miami DDA (*Discover Downtown Miami in 3D*) lista obra activa
y proyectada del CBD, Brickell y el Arts & Entertainment District. Es la mejor fuente
pública de **desarrolladores con pipeline vivo** en esa plaza. Se consulta a mano; el
nombre de cada proyecto se convierte en un `targetUrls` del job siguiente. `SUPUESTO`: la
herramienta se opera por navegador; no se verificó endpoint público de datos.

### 2.3 Fondos: listas de membresía y páginas de equipo

| Fuente | URL exacta | Status | Qué se obtiene |
|---|---|---|---|
| AMEXCAP · directorio de miembros | `https://amexcap.com/membresias/#directorio-miembros` | 200 | 110+ firmas, filtrable por **tipo** (Capital Emprendedor, Capital de Crecimiento, Bienes Raíces, **Oficinas de Familia**) y por estado |
| AMEXCAP · directorio (ruta directa) | `https://www.amexcap.com/directorio/` | 200 | Carga la página «Directorio de miembros»; los filtros por tipo y estado están en la ruta de membresías |
| LAVCA · miembros | `https://www.lavca.org/members/` | 200 | Full Members de LATAM con nombre de firma |
| NVCA · miembros | `https://nvca.org/nvca-members/` | 200 | Tabla pública con nombre, ciudad y estado |
| Y Combinator · companies | `https://www.ycombinator.com/companies` | 200 | Fundadores y etapa |
| Techstars · portfolio | `https://www.techstars.com/portfolio` | 200 | Compañías por programa |
| 500 Global · portfolio | `https://www.500.co/portfolio` | 200 | Compañías por geografía |
| Las Olas VC · equipo | `https://lasolasvc.com/team` | 200 | Nombres con cargo (Miami) |
| TheVentureCity · equipo | `https://www.theventure.city/team` | 200 | Nombres con cargo (Miami) |

**Corrección al documento del 8 dic:** ahí se decía que AMEXCAP era «directorio gratis» a
secas. Es gratis y público, **pero el sitio tiene login** (`https://amexcap.com/login-2/`,
200) para el contenido de socios. El directorio de nombres sí está abierto; los datos de
contacto no. Para el runner eso significa: AMEXCAP entra por `directory` con `targetUrls`
apuntando a `https://amexcap.com/membresias/`, y el correo se busca **después**, en la
página pública de cada firma.

### 2.4 De pago o con registro: se citan, no se recolectan

| Fuente | URL exacta | Status | Por qué no entra al runner |
|---|---|---|---|
| Preqin | `https://www.preqin.com/data` | 200 | Suscripción |
| NCREIF | `https://www.ncreif.org/membership/` | 200 | Sólo miembros |
| Family Office Exchange | `https://www.familyoffice.com/membership` | 200 | Membresía |
| IFSWF | `https://www.ifswf.org/members` | 200 | Lista de miembros del foro (útil para `SOVEREIGN`) |
| SWFI · rankings soberanos | `https://www.swfinstitute.org/fund-rankings/sovereign-wealth-fund` | 200 | Ranking; el detalle es de pago |
| Crunchbase | `https://www.crunchbase.com/` | 200 | Freemium, con límite |

### 2.5 Bloqueadas a clientes automatizados: **no usar**

| URL | Status medido | Motivo |
|---|---|---|
| `https://www.sunbiz.org/` | 403 | Registro mercantil de Florida; bloquea scraping |
| `https://search.sunbiz.org/Inquiry/CorporationSearch/ByName` | 403 | Igual |
| `https://www.miamirealtors.com/` | 403 | Bloqueo |
| `https://www.crefc.org/` | 403 | Bloqueo |
| `https://nvca.org/membership-directory/` | 404 | La ruta correcta es `/nvca-members/` |
| `https://www.ncreif.org/data-products/` | 404 | La ruta correcta es `/membership/` |
| `https://theventurecity.com/team` | 404 | El dominio bueno es `theventure.city` |

Regla que ya está en el código y no cambia: `excludeDomains` incluye redes sociales, y
`politeFetch` respeta `robots.txt` (`apps/dashboard/src/lib/prospecting/http.ts`). Si un
sitio devuelve 403, se anota el motivo en `RunSummary.warnings`; **no se simula contenido**.

---

## 3. Traducción a `nexus_prospects` sin puertas nuevas… casi

Puertas hoy (`apps/dashboard/src/lib/prospecting/types.ts`):

```text
DOORS = ["CONSOLIDATOR", "BROKER", "PATIENT_CAPITAL", "SOVEREIGN", "MX_FAMILY"]
```

| Tipo de prospecto | Puerta | ¿Cabe hoy? |
|---|---|---|
| Family office mexicana | `MX_FAMILY` | Sí |
| Fondo de VC growth | `PATIENT_CAPITAL` | Sí |
| Fondo inmobiliario (compra el activo) | `CONSOLIDATOR` | Sí |
| Fondo soberano | `SOVEREIGN` | Sí |
| Broker institucional | `BROKER` | Sí |
| Aceleradora que refiere | `BROKER` | Sí, con reserva |
| **Family office de Miami** | — | **No**: no hay puerta para una family office fuera de México |
| **Family office de LATAM (fuera de México)** | — | **No**, mismo motivo |

`MX_FAMILY` es una puerta **geográfica**, no de tipo. Usarla para Miami obliga a escribir
un dato falso en un campo que después se usa para enrutar el mensaje. Y el problema no es
teórico: los detectores actuales ya meten todo ahí. En `extract.ts` el patrón es
`/family office|oficina de familia|patrimonio familiar/i` y en `text-to-spec.ts`
`/family offices?|oficinas? de familia|patrimonio familiar|hnw/i`; ambos devuelven
`MX_FAMILY` sin mirar el país. Una family office de Brickell entra hoy etiquetada como
mexicana. Por eso, y sólo por eso, se propone una puerta nueva.

### Propuesta de cambio mínimo: `INTL_FAMILY`

Nombre: `INTL_FAMILY` (family office fuera de México). No se implementa aquí.

Tocaría **cuatro** puntos, y ninguno más:

| # | Archivo | Cambio |
|---|---|---|
| 1 | `apps/dashboard/src/lib/prospecting/types.ts` | agregar `"INTL_FAMILY"` al arreglo `DOORS` |
| 2 | `apps/dashboard/src/lib/nexus/outreach-links.ts` | agregar `"INTL_FAMILY"` a `OUTREACH_DOORS` (sin esto, la semilla `/l/<code>` se crea con `door = null`) |
| 3 | `apps/dashboard/src/lib/prospecting/sources/news.ts` | agregar la etiqueta de búsqueda (`MX_FAMILY: "family office"` → `INTL_FAMILY: "family office Miami"`) |
| 4 | `apps/dashboard/src/lib/prospecting/{extract,text-to-spec}.ts` | separar la detección por país: `MX_FAMILY` sólo con señal de México; `INTL_FAMILY` con `Miami`/`FL`/`LATAM` o ninguna señal local |

Riesgo si se olvida el punto 2: el prospecto se aprueba, el link se crea con `door = null`
y se pierde la atribución de la puerta, que es justo lo que se quiere medir.

`SUPUESTO`: no hace falta migración de base ni cambio de contrato de API. `door` es
`text` en la tabla y `Door` sólo se valida en el spec y en el alta del link. Si al abrir
el archivo aparece un `enum` en la base, hay que agregar el valor por migración y eso
cambia el esfuerzo de un día a un día y medio.

---

## 4. Reglas duras

1. **Sin `source_url` no hay prospecto.** Ya es contrato del runner
   (`RawCandidate.sourceUrl` obligatorio); no se relaja.
2. **Sin fecha de fuente no entra.** `publishedAt` vacío obliga a confianza menor a 50 o a
   descarte. Un nombre sin fecha no se puede presentar como actual.
3. **El envío es humano y aprobado.** Aprobar y rechazar se hace en el panel de Nexus
   (`components/nexus/ProspectingPanel.tsx` → `POST /api/nexus/prospects/[id]/approve`),
   no en el portal, que es de sólo lectura a propósito. Escribir sigue siendo una decisión
   de Marco.
4. **Un prospecto no es un consentimiento.** `email_consents` sólo se llena cuando la
   persona pide algo (`/c/<slug>`, `/join/<slug>`). Un correo encontrado en una web no
   autoriza secuencia.
5. **Cero cifras inventadas.** Si el dossier no tiene el dato, el correo no lo tiene.
6. **Nada de listas compradas** ni de escribir a wallets por haber visto un holder.

---

## 5. Cómo se configuran los jobs (con los campos que ya existen)

Antes de la tabla, un detalle que cambia el diseño: **no todas las fuentes leen
`targetUrls`**. Verificado en código:

| Fuente | Qué usa del `JobSpec` | Consecuencia |
|---|---|---|
| `corporate`, `directory` | `targetUrls` (5 y 8 máximo), `keywords` para filtrar enlaces | son las únicas que van a donde el operador apunta |
| `adv` | `query` + `keywords`; el feed es `ADV_FEED_URL` o el corte diario de la SEC | `targetUrls` se ignora |
| `sec` | `query` + `keywords` sobre EDGAR full-text | `targetUrls` se ignora; **no hay filtro por estado** |
| `press` | `query` en el feed de noticias | titular, sin cuerpo |
| `search` | `query` | apagada en producción |

Por eso el filtro por estado de Florida **no se hace con `sec`**, sino con `corporate`
apuntando a la URL de `browse-edgar` con `state=FL`.

Cuatro jobs, cada uno con su puerta, sus fuentes y sus reglas. Usan `JobSpec` tal como está.

| Job | `doors` | `sources` | `targetUrls` | `query` / `rules` | Por qué así |
|---|---|---|---|---|---|
| **Miami FI** | `INTL_FAMILY` | `adv`, `directory`, `corporate` | `https://www.beaconcouncil.com/`, `https://emergeamericas.com/conference-expo/speakers/`, `https://www.floridaventureforum.org/events/` | `query: "family office Miami"`, `requireEmail: false`, `maxAgeDays: 90` | `adv` aporta firmas registradas; `directory` aporta nombres con cargo; el correo se busca en la firma, después |
| **LATAM FI** | `MX_FAMILY`, `INTL_FAMILY` | `directory` | `https://amexcap.com/membresias/`, `https://www.lavca.org/members/` | `requireEmail: false`, `excludeKeywords: ["pension", "fondo de pensiones"]` | son asociaciones, no personas; el extractor saca firmas |
| **Growth VC** | `PATIENT_CAPITAL` | `sec`, `directory` | `https://nvca.org/nvca-members/`, `https://lasolasvc.com/team`, `https://www.theventure.city/team` | `query: "growth equity fund Miami"`, `maxAgeDays: 365` | el Form D dice actividad; el equipo dice a quién escribir |
| **Consolidadores FL** | `CONSOLIDATOR` | `corporate`, `press` | `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&type=D&state=FL&dateb=&owner=include&count=40` | `maxAgeDays: 30` | la señal es reciente o no es señal |

`SUPUESTO`: la tabla de EDGAR llega a `corporate` como HTML y `WebExtractTool.parseHtml` la
convierte a texto; de ahí se extraen nombres de forma heurística. Los primeros resultados
hay que revisarlos a mano antes de aprobar nada; no se asume precisión de tabla.

Límites reales del código, para no prometer lo que no hace:

- `corporate.ts` corta en `MAX_SITES = 5` y `directory.ts` en `MAX_TARGETS = 8` (cada uno
  sigue hasta 2 páginas del mismo host): más URLs obligan a partir el job.
- `adv.ts` no descomprime ZIP ni devuelve correo: el feed no trae personas.
- `search` sigue apagada en producción (falta `BRAVE_SEARCH_API_KEY`).
- `maxItemsPerSource` por defecto es 8: es un tope sano para revisar a mano.

---

## 6. Lo que no se hace (y por qué)

- **No se escribe a un asesor registrado en masa.** El ADV es público; el buzón no es
  nuestro. Un lote a 4,000 firmas quema el dominio que se acaba de ordenar.
- **No se usa LinkedIn.** Va contra sus términos.
- **No se compra Crunchbase ni Preqin para «tener la lista».** Se consultan cuando hay un
  nombre concreto que verificar.
- **No se inventa una puerta por cada plaza.** `INTL_FAMILY` cubre Miami y LATAM; si algún
  día se abre Europa, se vuelve a discutir con datos, no por simetría.
- **No se promete nada a nadie.** Ni retorno, ni plazo, ni protección del capital, ni
  liquidez. La primera conversación es para escuchar y para entregar un documento.

---

## 7. Lo que necesito que decidas

1. **¿Se agrega `INTL_FAMILY`?** Es un día de trabajo en cuatro archivos (§3). Sin eso,
   Miami y LATAM no tienen puerta honesta.
2. **¿Se sube el tope de URLs semilla** (`MAX_SITES = 5` en `corporate.ts`, `MAX_TARGETS = 8`
   en `directory.ts`) o se parten los jobs? Partirlos conserva el tope y hace la
   trazabilidad por fuente más limpia; subirlo ahorra clics.
3. **¿Quién aprueba** los prospectos de capital: Marco, o Hermes con visto bueno por
   Telegram? La bandeja ya existe; falta el criterio.
4. **¿La primera secuencia de correo para un fondo es la de S'Narai** (`SECUENCIA_BASE`,
   4 pasos activos en los días 0, 3, 7 y 14, y 8 pendientes de recursos) o una carta
   institucional corta? La de S'Narai habla de un inmueble; a un
   fondo de growth le habla de otra cosa. Esto conecta con
   `docs/PANDORAS-SAAS-EMBUDO.md` §5.

Fuente vigente del programa de correo: `docs/EMAIL-PROGRAMA-NARAI.md`.

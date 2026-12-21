# ReelsStudio · ajustes concretos por preset (Pandora's 4 caminos)

Fecha: 2026-12-21. Fuente: `/Users/Marco/Studio/ReelsStudio/src/templates/pandoras/presets/*.json`.
Objetivo: que Marco edite en Studio sólo lo necesario antes de re-renderizar y publicar. No se tocó ningún preset ni se publicó nada.

## Reglas globales

1. **Sin cifras, métricas, ROI, rendimientos, porcentajes ni montos** que no estén verificados.
2. **Sin “Notarizado”, “IPFS verificado”, hashes `Qm...` ni “Fase Fundadora”** (no hay evidencia pública de notarización/IPFS ni fase activa verificada).
3. **Sin CTA “Comenta”**: IG DM está `NOT_CONFIGURED` y FB no tiene auto-DM. Cambiar por un CTA de enlace a landing:
   - M1 `SISTEMA` → `buttonText: "Solicita acceso"` / `subtext: "en pandoras.finance/es/hermes"`
   - M2 `FILTRO` → `buttonText: "Conoce el filtro"` / `subtext: "en pandoras.finance/es/growth#como-opera"`
   - M3 `GROWTH` → `buttonText: "Conoce Growth"` / `subtext: "en pandoras.finance/es/growth"`
   - M4 `RWA` → `buttonText: "Aplica a revisión"` / `subtext: "en pandoras.finance/es/rwa/aplicar"`
   - En los campos `headlineStrong`/`headlineMuted` que dicen “Comenta la palabra X”, cambiar a “Conoce …” o “Revisa …”.
4. **Ojo con `targetPercent: 100` / odómetros / contadores**: representan un 100% no demostrado. Cambiar la escena a texto sin porcentaje o sustituir el bloque por `editorial-strike`/`editorial-diagonal`; no basta con cambiar el `subline`.
5. **“24/7”**: cambiar a “continuo”/“activo”/“en operación” según el caso; no afirmar autonomía total.

## Cambios por preset

### M1 · Sistema operativo (`SISTEMA`)

#### `m1-b-autoempleo.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].truthSub` | `Opera sin depender de ti.` | `Opera contigo y con reglas claras.` |
| `scenes[2]` (odómetro) | `targetPercent: 100` + `subline: "Operación autónoma 24/7 sin improvisación humana."` | Eliminar el odómetro o cambiar a escena sin porcentaje; subline `Operación coordinada con supervisión humana.` |
| `scenes[3].buttonText` | `Comenta` | `Solicita acceso` |
| `scenes[3].subtext` | `y te enviamos el acceso a Pandora's OS` | `en pandoras.finance/es/hermes` |

#### `m1-c-caos.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].totalLost` | `-$180,000` | `PÉRDIDAS NO MEDIDAS` (o eliminar la cifra) |
| `scenes[0].alerts[0..2].amount` | `$55,000`, `$75,000`, `$50,000` | `SIN DATO` / `POR MEDIR` |
| `scenes[1].slowTime` | `45 MIN` | `PROCESO MANUAL` |
| `scenes[1].fastTime` | `1 SEG` | `SISTEMA CONECTADO` |
| `scenes[2].incomingCount` / `qualifiedCount` | `12` / `1` | Eliminar contadores o cambiar de escena |
| `scenes[3].leadMeta` | `100% TRAZABLE · EN VIVO` | `TRAZABLE · CON REGISTRO` |
| `scenes[4].buttonText` / `subtext` | `Comenta` / `y ordena tu operación hoy` | `Solicita acceso` / `en pandoras.finance/es/hermes` |

#### `m1-d-arquitectura.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].card.valuation` | `24/7` | `EN OPERACIÓN` |
| `scenes[1].card.totalValue` | `100% ROI` | `PIPELINE TRAZABLE` |
| `scenes[1].card.fractionsCount` | `360` | Eliminar el número o cambiar de bloque |
| `scenes[2].headlineStrong` | `Notariza tus activos reales` | `Estructura tus activos reales` |
| `scenes[2].headlineMuted` | `con respaldo criptográfico.` | `con evidencia y trazabilidad.` |
| `scenes[2].card.hashPreview` | `QmP9xK4mN2vR7wL8zQ3cJ5bF6tY1aE9sD` | Eliminar hash (no inventar) |
| `scenes[2].card.toLabel` | `Todo Bajo Tu Control` | `Control con trazabilidad` |
| `scenes[2].card.badgeText` | `Respaldo IPFS Verificado` | `Expediente documentado` |
| `scenes[3].headlineStrong` | `Comenta la palabra SISTEMA` | `Solicita acceso al sistema` |
| `scenes[3].headlineMuted` | `para instalarlo hoy.` | `en pandoras.finance/es/hermes` |
| `scenes[3].card.buttonText` / `subtext` | `Comenta` / `para instalarlo en tu empresa` | `Solicita acceso` / `en pandoras.finance/es/hermes` |

#### `m1-e-soberania.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[2]` (odómetro) | `targetPercent: 100` | Eliminar odómetro o cambiar a escena sin porcentaje |
| `scenes[2].subline` | `Instalada directamente dentro de tu operación.` | `Diseñada para operar dentro de tu operación.` |
| `scenes[3].buttonText` / `subtext` | `Comenta` / `y te enviamos el acceso a Pandora's OS` | `Solicita acceso` / `en pandoras.finance/es/hermes` |

#### `m1-f-fundadora.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].card.leftValue` / `rightValue` | `0` / `100` + `% control institucional` | Cambiar por texto cualitativo (`SIN REGISTRO` / `CON TRAZABILIDAD`) |
| `scenes[1].card.rows[1].code` | `ROI` | `GRW` |
| `scenes[1].card.rows[1].subtitle` | `Cada dólar auditado` | `Origen y seguimiento con registro` |
| `scenes[1].card.rows[1].status` | `Verificado` | `Configurado` |
| `scenes[1].card.rows[2].subtitle` | `Respaldo IPFS y firma legal` | `Expediente y reglas documentadas` |
| `scenes[1].card.rows[2].status` | `Soberano` | `Gobernado` |
| `scenes[2].card.pillars[0].title` | `Filtro 24/7` | `Filtro de intención` |
| `scenes[2].card.pillars[1].desc` | `Pipelines y ROI exacto` | `Origen y seguimiento del lead` |
| `scenes[2].card.pillars[3].desc` | `IPFS y firmas criptográficas` | `Evidencia y trazabilidad` |
| `scenes[3].eyebrow` | `FASE FUNDADORA` | `ACCESO ANTICIPADO` |
| `scenes[3].card.helperText` | `para solicitar acceso a Fase Fundadora` | `en pandoras.finance/es/hermes` |
| `scenes[3].card.buttonText` | `Comenta` | `Solicita acceso` |

### M2 · Filtro Pandora's (`FILTRO`)

#### `m2-b-chatbot.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[2]` (odómetro) | `targetPercent: 100` | Eliminar odómetro o cambiar a escena sin porcentaje |
| `scenes[3].buttonText` / `subtext` | `Comenta` / `y conoce el filtro de Pandora's en vivo` | `Conoce el filtro` / `en pandoras.finance/es/growth#como-opera` |

#### `m2-c-contraste.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].headlineStrong` | `100 mensajes en WhatsApp` | `Mensajes sin filtro en WhatsApp` |
| `scenes[0].headlineMuted` | `vs. 100 filtrados por Pandora's.` | `vs. oportunidades filtradas por Pandora's.` |
| `scenes[0].card.leftValue` / `rightValue` | `4h` / `28` | `HORAS` / `CLARO` o eliminar números |
| `scenes[0].card.leftFooter` / `rightFooter` | `respondiendo curiosos` / `listos para cerrar` | `respondiendo sin criterio` / `con siguiente paso` |
| `scenes[1].card.nodes[0].title` | `100 Mensajes Entrantes` | `Mensajes Entrantes` |
| `scenes[1].card.nodes[2].subtitle` | `Leads 100% calificados` | `Leads con siguiente paso` |
| `scenes[1].card.bottomMetric` | `AHORRO: 4 HRS/DÍA` | `MENOS RUIDO EN LA AGENDA` |
| `scenes[2].headlineStrong` | `Comenta la palabra FILTRO` | `Conoce el filtro` |
| `scenes[2].headlineMuted` | `y mira la arquitectura.` | `en pandoras.finance/es/growth#como-opera` |
| `scenes[2].card.eyebrow` | `FILTRO PANDORA'S 24/7` | `FILTRO PANDORA'S` |
| `scenes[2].card.brandSubtitle` | `Calificación de intención y capital en segundos.` | `Calificación de intención y capital con reglas.` |
| `scenes[2].card.buttonText` / `helperText` | `Comenta` / `y mira la arquitectura en vivo` | `Conoce el filtro` / `en pandoras.finance/es/growth#como-opera` |

#### `m2-d-mecanismo.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].card.assetName` | `Motor de Calificación 24/7` | `Motor de calificación` |
| `scenes[0].card.valuation` | `3 SEG` | `EN OPERACIÓN` |
| `scenes[1].card.hashPreview` | `QmFilter8xK2vR9wL4zQ7cJ1bF5tY3aE6sD` | Eliminar hash |
| `scenes[1].card.badgeText` | `Reglas Verificadas en Automático` | `Reglas configurables` |
| `scenes[2].headlineStrong` | `Comenta la palabra FILTRO` | `Conoce el filtro` |
| `scenes[2].headlineMuted` | `para probarlo hoy.` | `en pandoras.finance/es/growth#como-opera` |
| `scenes[2].card.buttonText` / `subtext` | `Comenta` / `para probar el filtro en vivo` | `Conoce el filtro` / `en pandoras.finance/es/growth#como-opera` |

#### `m2-e-agenda.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[1].metricLabel` | `FILTRO SOBERANO 24/7` | `FILTRO CON TUS REGLAS` |
| `scenes[1]` (odómetro) | `targetPercent: 100` | Eliminar odómetro o cambiar a escena sin porcentaje |
| `scenes[2].buttonText` / `subtext` | `Comenta` / `y recupera tu tiempo operativo` | `Conoce el filtro` / `en pandoras.finance/es/growth#como-opera` |

#### `m2-f-fundadora.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].card.rows[2].code` | `0%` | `REG` |
| `scenes[0].card.rows[2].subtitle` | `Reglas claras 24/7` | `Reglas claras` |
| `scenes[1].card.pillars[0].title` | `Filtro 24/7` | `Filtro de intención` |
| `scenes[1].card.pillars[2].desc` | `Notarización real` | `Expediente documentado` |
| `scenes[2].eyebrow` | `FASE FUNDADORA` | `ACCESO ANTICIPADO` |
| `scenes[2].headlineStrong` | `Comenta la palabra FILTRO` | `Conoce el filtro` |
| `scenes[2].headlineMuted` | `y solicita tu acceso.` | `en pandoras.finance/es/growth#como-opera` |
| `scenes[2].card.helperText` | `para solicitar acceso a Fase Fundadora` | `en pandoras.finance/es/growth#como-opera` |
| `scenes[2].card.buttonText` | `Comenta` | `Conoce el filtro` |

### M3 · Growth OS (`GROWTH`)

#### `m3-a-ceguera.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].totalLost` | `-$125,000` | `PÉRDIDAS NO MEDIDAS` |
| `scenes[0].alerts[0..2].amount` | `$45,000`, `$50,000`, `$30,000` | `SIN DATO` / `POR MEDIR` |
| `scenes[1].incomingCount` / `qualifiedCount` | `100` / `100` | Eliminar contadores o cambiar de escena |
| `scenes[2].buttonText` / `subtext` | `Comenta` / `y ordena tu atribución hoy` | `Conoce Growth` / `en pandoras.finance/es/growth` |

#### `m3-c-reportes.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].card.leftValue` / `rightValue` | `30d` / `24` + `tardanza en datos` / `horas en vivo` | `REPORTE MENSUAL` / `PIPELINE EN VIVO` (sin números) |
| `scenes[1].headlineStrong` / `Muted` | `Origen, costo por oportunidad` / `y retorno en tiempo real.` | `Origen, costo por oportunidad` / `y seguimiento del pipeline.` |
| `scenes[1].card.rows[0].subtitle` | `Atribución de campaña 100%` | `Origen de campaña registrado` |
| `scenes[1].card.rows[1].code` / `title` | `CPL` / `Costo por Oportunidad` | `CPO` / `Costo por oportunidad` (si existe el dato; si no, cambiar de fila) |
| `scenes[1].card.rows[1].subtitle` / `status` | `Optimización automática` / `Auditado` | `Lectura del pipeline` / `Registrado` |
| `scenes[1].card.rows[2].code` / `title` | `ROI` / `Retorno Real` | `CIERRE` / `Etapa de cierre` |
| `scenes[1].card.rows[2].subtitle` / `status` | `Conectado a cierre final` / `En Vivo` | `Seguimiento del pipeline` / `Registrado` |
| `scenes[2].headlineStrong` | `Comenta la palabra GROWTH` | `Conoce Growth` |
| `scenes[2].headlineMuted` | `y toma el control.` | `en pandoras.finance/es/growth` |
| `scenes[2].card.buttonText` / `helperText` | `Comenta` / `y toma el control de tu captación` | `Conoce Growth` / `en pandoras.finance/es/growth` |

#### `m3-d-mecanismo.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].card.totalValue` | `100% DATA` | `DATOS CON ORIGEN` |
| `scenes[0].card.fractionsCount` | `4` | Eliminar contador |
| `scenes[0].card.fractionPrice` | `TIEMPO REAL` | `SEGUIMIENTO` |
| `scenes[0].card.tagRight` | `ATRIBUCIÓN EXACTA` | `ATRIBUCIÓN REGISTRADA` |
| `scenes[1].card.hashPreview` | `QmGrowth4vR9wL2zQ7cJ1bF5tY3aE6sD` | Eliminar hash |
| `scenes[1].card.badgeText` | `Retorno Verificado en Automático` | `Cierre registrado en el pipeline` |
| `scenes[2].headlineStrong` | `Comenta la palabra GROWTH` | `Conoce Growth` |
| `scenes[2].headlineMuted` | `y míralo operando.` | `en pandoras.finance/es/growth` |
| `scenes[2].card.buttonText` / `subtext` | `Comenta` / `y mira Growth OS en vivo` | `Conoce Growth` / `en pandoras.finance/es/growth` |

#### `m3-e-soberania.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[1].metricLabel` | `PANDORA'S // INFRAESTRUCTURA PROPIA` | Mantener |
| `scenes[1]` (odómetro) | `targetPercent: 100` | Eliminar odómetro o cambiar a escena sin porcentaje |
| `scenes[2].buttonText` / `subtext` | `Comenta` / `y toma el control de tu crecimiento` | `Conoce Growth` / `en pandoras.finance/es/growth` |

#### `m3-f-fundadora.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].card.beforeValue` / `afterValue` | `0%` / `100%` | `SIN REGISTRO` / `TRAZABLE` |
| `scenes[0].card.kpis[2].label` / `value` | `ROI` / `Auditado` | `CIERRE` / `Registrado` |
| `scenes[1].headlineStrong` | `Sin reportes vacíos.` | `Con trazabilidad del pipeline.` |
| `scenes[1].card.pillars[0].desc` | `Atribución de cada dólar` | `Origen y recorrido del lead` |
| `scenes[1].card.pillars[1].title` | `Filtro 24/7` | `Filtro de intención` |
| `scenes[1].card.pillars[2].desc` | `Patrimonio programable` | `Expediente y gobernanza` |
| `scenes[2].eyebrow` | `FASE FUNDADORA` | `ACCESO ANTICIPADO` |
| `scenes[2].headlineStrong` | `Comenta la palabra GROWTH` | `Conoce Growth` |
| `scenes[2].headlineMuted` | `y solicita tu acceso.` | `en pandoras.finance/es/growth` |
| `scenes[2].card.brandSubtitle` | `Sin reportes vacíos, con trazabilidad total.` | `Trazabilidad del origen al seguimiento.` |
| `scenes[2].card.helperText` | `para solicitar acceso a Fase Fundadora` | `en pandoras.finance/es/growth` |
| `scenes[2].card.buttonText` | `Comenta` | `Conoce Growth` |

### M4 · Activos RWA (`RWA`)

#### `m4-a-escritura.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].totalLost` | `-$850,000` | `PÉRDIDAS NO MEDIDAS` |
| `scenes[0].alerts[0..2].amount` | `$350,000`, `$280,000`, `$220,000` | `SIN DATO` / `POR MEDIR` |
| `scenes[1].headline` | `De procesos lentos al activo digital notarizado.` | `De procesos lentos al activo documentado y gobernable.` |
| `scenes[1].slowTime` / `fastTime` | `90 DÍAS` / `EN VIVO` | `PROCESO EN PAPEL` / `EN REVISIÓN` |
| `scenes[2].eyebrow` | `PATRIMONIO NOTARIZADO` | `PATRIMONIO DOCUMENTADO` |
| `scenes[2].headline` | `Propiedad física con respaldo criptográfico.` | `Propiedad física con expediente y reglas.` |
| `scenes[2].leadMeta` | `IPFS + FIRMA · VERIFICADO` | `EXPEDIENTE Y GOBERNANZA` |
| `scenes[3].buttonText` / `subtext` | `Comenta` / `y revisa cómo tokenizar tus activos` | `Aplica a revisión` / `en pandoras.finance/es/rwa/aplicar` |

#### `m4-b-mito.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].truthSub` | `Hoteles e inmuebles verificados.` | `Activos reales con expediente en revisión.` |
| `scenes[1].topHeadline` | `Respaldamos inmuebles reales con documentación en IPFS...` | `Revisamos inmuebles reales con documentación y evidencia...` |
| `scenes[1].bottomLabel` | `FIRMA CRIPTOGRÁFICA` | `REGLAS Y EVIDENCIA` |
| `scenes[2].targetPercent` | `100` | Eliminar odómetro/porcentaje |
| `scenes[2].subline` | `Cada proyecto validado antes de abrirse.` | `Cada proyecto se revisa antes de abrirse a participantes.` |
| `scenes[2].pillars[0]` / `[1]` | `IPFS.` / `FIRMAS.` | `EXPEDIENTE.` / `REGLAS.` |
| `scenes[3].buttonText` / `subtext` | `Comenta` / `y accede a los protocolos verificados` | `Aplica a revisión` / `en pandoras.finance/es/rwa/aplicar` |

#### `m4-c-evolucion.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].card.rightValue` | `100` + `% notarizado en IPFS` | `EXPEDIENTE` (sin porcentaje) |
| `scenes[1].headlineStrong` / `Muted` | `Cada fracción notarizada,` / `auditada y en tiempo real.` | `Cada activo documentado,` / `con reglas y seguimiento.` |
| `scenes[1].card.rows[0].title` / `subtitle` / `status` | `Notarización Digital` / `Respaldo IPFS inmutable` / `Notarizado` | `Expediente Digital` / `Evidencia organizada` / `Documentado` |
| `scenes[1].card.rows[1].title` / `status` | `Auditoría Continua` / `Auditado` | `Seguimiento del activo` / `Registrado` |
| `scenes[1].card.rows[2].status` | `Soberano` | `Gobernado` |
| `scenes[2].headlineStrong` | `Comenta la palabra RWA` | `Conoce el enfoque RWA` |
| `scenes[2].headlineMuted` | `y conoce el estándar.` | `en pandoras.finance/es/rwa` |
| `scenes[2].card.brandSubtitle` | `La evolución de la propiedad física al activo digital soberano.` | `De la propiedad física al activo documentado y gobernable.` |
| `scenes[2].card.buttonText` / `helperText` | `Comenta` / `y conoce el estándar institucional` | `Aplica a revisión` / `en pandoras.finance/es/rwa/aplicar` |

#### `m4-e-institucional.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].truthSub` | `Respaldo criptográfico y reglas públicas.` | `Evidencia organizada y reglas claras.` |
| `scenes[1].metricLabel` | `TRAZABILIDAD EN IPFS + REGLAS PÚBLICAS` | `TRAZABILIDAD Y REGLAS DOCUMENTADAS` |
| `scenes[1].targetPercent` | `100` | Eliminar odómetro/porcentaje |
| `scenes[1].pillars[0]` | `RESPALDO IPFS.` | `EXPEDIENTE.` |
| `scenes[2].buttonText` / `subtext` | `Comenta` / `y conoce la arquitectura de Pandora's` | `Aplica a revisión` / `en pandoras.finance/es/rwa/aplicar` |

#### `m4-f-fundadora.json`
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].headlineStrong` / `Muted` | `Los mejores activos` / `no esperan en el mercado público.` | `Proyectos con expediente` / `para revisión y estructuración.` |
| `scenes[0].card.beforeValue` / `afterValue` | `0%` / `100%` | `SIN EXPEDIENTE` / `EN REVISIÓN` |
| `scenes[0].card.kpis[0].value` / `[1].value` | `Auditada` / `Verificada` | `En revisión` / `Documentada` |
| `scenes[1].eyebrow` | `FASE FUNDADORA ACTIVA` | `ACCESO ANTICIPADO` |
| `scenes[1].card.rows[0].title` / `status` | `Auditoría Técnica` / `Aprobado` | `Revisión técnica` / `En revisión` |
| `scenes[1].card.rows[1].title` / `subtitle` / `status` | `Respaldo Legal + IPFS` / `Documentación notarizada` / `Verificado` | `Expediente y reglas` / `Documentación organizada` / `Revisado` |
| `scenes[1].card.rows[2].title` / `subtitle` / `status` | `Acceso por Invitación` / `Fase Fundadora activa` / `Abierto` | `Acceso por invitación` / `Por invitación` / `Por invitación` |
| `scenes[2].eyebrow` | `FASE FUNDADORA` | `ACCESO ANTICIPADO` |
| `scenes[2].headlineStrong` / `Muted` | `Comenta la palabra RWA` / `y solicita tu acceso hoy.` | `Aplica a revisión` / `en pandoras.finance/es/rwa/aplicar` |
| `scenes[2].card.brandSubtitle` | `Los mejores proyectos no esperan a que los encuentres.` | `Proyectos con expediente para revisión y estructuración.` |
| `scenes[2].card.buttonText` / `helperText` | `Comenta` / `y solicita acceso a Fase Fundadora` | `Aplica a revisión` / `en pandoras.finance/es/rwa/aplicar` |

### Piezas base (4 caminos)

#### `pandoras-sistema.json` (M1)
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].card.beforeValue` | `42%` + `Fuga mensual estimada` | Eliminar cifra; `SIN MEDICIÓN` |
| `scenes[0].card.afterValue` | `100%` | Eliminar cifra; `CONTROL CON REGISTRO` |
| `scenes[0].card.kpis[0].value` | `24/7` | `CONTINUO` |
| `scenes[0].card.kpis[2].value` | `Notarizado` | `Con expediente` |
| `scenes[1].card.leftValue` / `rightValue` | `0` / `28` | Eliminar números; `SIN FILTRO` / `CON FILTRO` |
| `scenes[2].card.bottomMetric` | `LATENCIA: 1.2s` | `ATENCIÓN CON REGLAS` |
| `scenes[3].headlineMuted` | `Tus activos reales se notarizan.` | `Tus activos reales se documentan.` |
| `scenes[3].card.eyebrow` | `RESPALDO CRIPTOGRÁFICO` | `EVIDENCIA Y GOBERNANZA` |
| `scenes[3].card.rows[0].subtitle` | `Trazabilidad de origen 100%` | `Trazabilidad de origen` |
| `scenes[3].card.rows[1].title` / `subtitle` / `status` | `Hotel Boutique Tulum` / `Activo Real · $2.4M USD` / `Notarizado` | `Activo real en revisión` / `Expediente en due diligence` / `Documentado` |
| `scenes[3].card.rows[2].status` | `Soberano` | `Gobernado` |
| `scenes[4].headlineMuted` | `Protegemos y escalamos tu patrimonio.` | `Trabajamos sobre operación y patrimonio.` |
| `scenes[4].card.pillars[0].title` | `Filtro 24/7` | `Filtro de intención` |
| `scenes[4].card.pillars[1].desc` | `Pipelines y ROI exacto` | `Origen y seguimiento del lead` |
| `scenes[4].card.pillars[3].desc` | `IPFS y firmas criptográficas` | `Evidencia y trazabilidad` |
| `scenes[5].eyebrow` | `FASE FUNDADORA` | `ACCESO ANTICIPADO` |
| `scenes[5].headlineStrong` / `Muted` | `Comenta la palabra SISTEMA` / `y te enviamos el acceso.` | `Solicita acceso` / `en pandoras.finance/es/hermes` |
| `scenes[5].card.buttonText` / `helperText` | `Comenta` / `y recibe tu acceso directo por DM` | `Solicita acceso` / `en pandoras.finance/es/hermes` |

#### `pandoras-filtro.json` (M2)
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].totalLost` | `-$245,000` | `PÉRDIDAS NO MEDIDAS` |
| `scenes[0].alerts[0..2].amount` | `$45,000`, `$120,000`, `$80,000` | `SIN DATO` / `POR MEDIR` |
| `scenes[1].slowTime` / `fastTime` | `4 HRS` / `3 SEG` | `CHATS DISPERSOS` / `CON REGLAS` |
| `scenes[2].card.eyebrow` | `FILTRO PANDORA'S 24/7` | `FILTRO PANDORA'S` |
| `scenes[2].headline` | `No es un chatbot genérico. Filtra capital en segundos.` | `No es un chatbot genérico. Filtra intención y capital con reglas.` |
| `scenes[2].incomingCount` / `qualifiedCount` | `140` / `28` | Eliminar contadores o cambiar de escena |
| `scenes[3].leadMeta` | `11:00 AM · $150,000 USD · CONFIRMADO` | `SIGUIENTE PASO: CITA CONFIRMADA` |
| `scenes[4].buttonText` / `subtext` | `Comenta` / `y te enviamos la demo del filtro en vivo` | `Conoce el filtro` / `en pandoras.finance/es/growth#como-opera` |

#### `pandoras-growth.json` (M3)
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[2]` (odómetro) | `targetPercent: 100` | Eliminar odómetro o cambiar a escena sin porcentaje |
| `scenes[2].subline` | `Cada dólar conectado con el dueño del lead y su cierre.` | `Cada peso conectado con el origen del lead y su seguimiento.` |
| `scenes[3].buttonText` / `subtext` | `Comenta` / `y te enviamos el acceso a Pandora's Growth OS` | `Conoce Growth` / `en pandoras.finance/es/growth` |

#### `pandoras-rwa.json` (M4)
| Campo | Actual | Cambiar a |
|---|---|---|
| `scenes[0].card.assetName` | `Hotel Boutique Tulum` | `Activo real en revisión` |
| `scenes[0].card.valuation` | `$4.8M USD` | Eliminar monto; `EN REVISIÓN` |
| `scenes[1].headlineMuted` | `Es propiedad física en fracciones trazables.` | `Es propiedad física con expediente y reglas.` |
| `scenes[1].card.totalValue` | `$4.8M USD` | Eliminar monto |
| `scenes[1].card.fractionsCount` | `480` | Eliminar número |
| `scenes[1].card.fractionPrice` | `$10,000 USD` | Eliminar monto |
| `scenes[1].card.tagRight` | `RESPALDO REAL: 100%` | `RESPALDO REAL: EXPEDIENTE` |
| `scenes[2].headlineStrong` | `Respaldo IPFS y firmas criptográficas.` | `Expediente, reglas y evidencia.` |
| `scenes[2].headlineMuted` | `De la escritura en papel al patrimonio programable.` | `De la escritura en papel al activo documentado.` |
| `scenes[2].card.hashPreview` | `QmX7b9KpL4vR2tW8nZ3yQ6cJ5mN1aB9eF4sD` | Eliminar hash |
| `scenes[2].card.badgeText` | `Notarizado y Gobernado` | `Documentado y gobernado` |
| `scenes[3].eyebrow` | `FASE FUNDADORA` | `ACCESO ANTICIPADO` |
| `scenes[3].headlineMuted` | `y revisa los protocolos activos.` | `y revisa los criterios de due diligence.` |
| `scenes[3].card.subtext` | `y accede a los protocolos verificados` | `en pandoras.finance/es/rwa/aplicar` |

## Faltantes de inventario (no son edición de copy)

- `m3-b` y `m4-d`: no existe preset, audio ni render. Si se quieren las 24 variantes, crear y renderizar; si no, publicar sólo con las piezas limpias existentes.
- `pandoras-hermes-v2.mp4` y `pandoras-os.mp4`: sin preset vigente; no usar hasta asignar copy.

## Orden mínimo recomendado

1. Corregir CTA + claims de una pieza por camino: `pandoras-sistema`, `pandoras-filtro`, `pandoras-growth`, `pandoras-rwa` (o las variantes `m*-f`).
2. Re-renderizar esas 4 y revisar visualmente que no quede texto con cifras/“Notarizado”/“Fase Fundadora”.
3. Después corregir el resto de variantes. No encolar IG/FB hasta tener el render limpio.

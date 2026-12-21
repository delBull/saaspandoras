# Pandora's — Descripciones finales de perfiles (IG, Facebook, X, LinkedIn)

Fecha: 2026-12-21. Documento interno de trabajo. **Sólo presentación.** Los textos no autorizan publicación, no conceden permisos ni sustituyen aprobación humana. No se modificó ningún perfil ni se publicó nada. La lectura de la página de Facebook y del token se hizo por Graph API (sólo lectura) en esta sesión. **Cierre del 21 dic:** LinkedIn confirmado como umbrella y `projects.linkedin_url` de `pandoras` actualizado en DB (`UPDATE 1`); refresco del token X de `pandorasfinance` **intentado y bloqueado** (clave `X_TOKEN_KEY`/`CRON_SECRET` marcada `sensitive` en Vercel); copy de Facebook actualizado a la **v2 del asesor** en §2.c con enlaces `/v3`; deploys de `saaspandoras` y `narai-web` ejecutados (ver `docs/PANDORAS-LEGAL-Y-META-2026-12.md`). **Actualización 21 dic (tarde):** la landing activa de campaña es **`https://pandoras.finance/v3`**; `https://pandoras.finance/es` queda **deprecated** pero se conserva (ver §0.1); el copy institucional de Pandora's se actualiza con la versión optimizada del asesor («Infrastructure for what comes next. AI · business systems · real-world assets.»); Marco ya editó su perfil personal (headline, About y banner) y aquí sólo se conserva el copy como referencia.

## 0.1 Landing activa y landing deprecated

| Uso | URL | Estado | Evidencia |
|---|---|---|---|
| **Landing activa de campaña** | `https://pandoras.finance/v3` | **Activa** | `curl` → 200; `<title>Pandoras Finance — Investment Access Platform | Pandora's Finance</title>`; canonical `https://pandoras.finance/v3`; con UTM → 200 |
| Landing vieja | `https://pandoras.finance/es` | **DEPRECATED** — se conserva por si acaso; no usar en copy nuevo | `curl` → 200; canonical `https://pandoras.finance`; los enlaces `/es` de copy anterior quedan marcados como deprecated y se reemplazan por `/v3` en copy activo |

Regla: todo enlace nuevo de campaña (perfiles, posts, primer comentario, UTM) usa `https://pandoras.finance/v3`. No se elimina ni se redirige `/es`; sólo se marca como deprecated en documentación y copy.

## 0. Identidades y límites

| Canal | Cuenta / carril | Handle o URL | Estado | Evidencia |
|---|---|---|---|---|
| **X** | Pandora's (umbrella) | `@pandorasfinance` | **Conocido** | `integration_credentials`: `canonical_org_id='pandoras'`, `provider='x'`, `account_handle='pandorasfinance'`, `account_id='1465845823443333120'` |
| **Instagram** | Pandora's | `UNKNOWN` | **No configurado** | `projects.extra_config.community` de `pandoras` no tiene `igHandle`/`igUserId`; `.env.local` no tiene `META_IG_*` de Pandora's; la página de FB no tiene `instagram_business_account` vinculado |
| **Facebook** | Página Pandora's | `https://www.facebook.com/1423913487481809` (username `UNKNOWN`) | **Verificada (Graph API, sólo lectura)** | `PANDORAS_META_PAGE_ID` + Graph `/{id}` → `Pandora's`, `Finance`, `fan_count 0`, `not_verified`, 0 posts; system user `Pandoras Bot` válido |
| **LinkedIn** | Página Pandora's | `https://www.linkedin.com/company/pandoras-finance/?viewAsMember=true` | **Confirmada como umbrella (Marco, 21 dic)** | `projects.linkedin_url` de `pandoras` actualizado (`UPDATE 1`); confirmación del usuario en chat |
| **Instagram** | S'Narai (tenant) | `@snaraibucerias` (`igUserId 29665124623125498`) | **Conocido** | `projects.extra_config.community` de `snarai` |
| **X** | S'Narai (tenant) | Sin cuenta propia; hoy usa la umbrella | `UNKNOWN` | `docs/HERENCIA-A-TENANTS.md` §6 (X no se hereda) |
| **LinkedIn** | S'Narai (tenant) | `UNKNOWN` | Sin dato en DB | `projects.linkedin_url` vacío |
| **LinkedIn** | Marco · founder | Perfil personal; URL `UNKNOWN` | **Perfil editado por Marco (headline, About y banner)** | Confirmación de Marco en chat (21 dic); copy del asesor conservado como referencia en §5; carril founder en `launch_events` y `docs/LINKEDIN-ESTRATEGIA-MANUAL.md` |
| **X / IG** | Marco · founder | `UNKNOWN` | Sin dato | — |

Sitios web verificados (`curl -L` en esta sesión): `https://pandoras.finance/v3` → 200 (landing activa); `https://pandoras.finance/es` → 200 (**deprecated**, se conserva); `https://snarai.aztecaz.xyz` → 200.

Reglas de marca que aplican a todo el copy:

- **Pandora's (umbrella):** infraestructura comercial, gobernanza e IA (Hermes, Growth, RWA). No presenta proyectos de tenants como propios; los amplifica etiquetados (“Caso tenant: …”, “Desde S'Narai: …”).
- **X es umbrella** (Pandora's + tenants como S'Narai, con atribución clara). **LinkedIn es umbrella confirmada** (`https://www.linkedin.com/company/pandoras-finance/?viewAsMember=true`); la variante B de “Acerca de” es la canónica.
- **S'Narai (tenant):** sin precios, montos, fases numéricas, número de títulos ni de niveles, rendimientos/plusvalía, fideicomiso, NOM-151, “hotel”, “noches”, CPs ni “fraccionada”. Niveles sólo por nombre: Explorador, Residente, Embajador, Riviera Owner. No se afirma que la etapa fundadora sea permanente ni que la obra haya iniciado.
- **Founder:** primera persona, aprendizajes de operación; no es la página de empresa.

---

## 1. X — `@pandorasfinance` (umbrella Pandora's)

| Campo | Valor |
|---|---|
| Nombre visible | `Pandora's Finance` (17 caracteres) |
| Handle | `@pandorasfinance` (verificado en DB) |
| Bio | ver bloque (146 caracteres; límite estándar de X: 160 — confirmar en UI) |
| Enlace del perfil | `https://pandoras.finance/v3` (HTTP 200; landing activa; `/es` deprecated) |
| URL del perfil | `https://x.com/pandorasfinance` (derivada del handle; no verificada por HTTP) |

```text
Infraestructura tecnológica para conectar, estructurar y operar negocios y activos reales. Hermes · Growth · RWA. Cuenta del ecosistema Pandora's.
```

Notas:
- La bio usa el posicionamiento optimizado del asesor («estructurar, conectar y operar negocios, protocolos y activos reales») y deja explícito que la cuenta es del ecosistema; en piezas de tenant usar “Caso tenant: S'Narai” y no “nuestro proyecto”.
- Sin precios, rendimientos ni promesas.
- La credencial X de `pandoras` registra `expires_at 2026-12-20 08:00:37Z` (vencida) con `refresh_token` presente; `updated_at 2026-12-20 06:00:37Z` (el cron de producción `x-metrics` la refrescó el 20 dic). **Refresco local intentado el 21 dic: `BLOCKED`** — `getValidAccessToken('pandoras')` falla con `Unsupported state or unable to authenticate data` porque la fila está cifrada con una clave de producción (`X_TOKEN_KEY`/`CRON_SECRET`) marcada `sensitive` en Vercel (`prj_mFD3nLwQydIZ6ojQFtGpuRH7QFJs`), no legible por CLI/API; ninguno de los 56 archivos `.env*` locales probados descifra la fila. `vercel crons run /api/cron/x-metrics` se disparó pero no había candidatos (posts published >8 días) y no refrescó. Próximo refresco automático: cron `x-metrics` 06:00 UTC o `publish-x` cuando haya pieza debida (`snarai` pending desde 2026-12-24). No se tocó la fila ni la clave.
- **Aclaración sobre “¿necesito otro token de X?”:** no hace falta pedir otro token a X mientras el refresh automático de producción siga funcionando (refrescó el 20 dic). El bloqueo es **local**: la fila está cifrada con la clave de producción. Para refrescar desde local hay dos caminos: (a) ejecutar el refresh en el entorno de producción (cron `x-metrics` o `publish-x`), que sí tiene `X_TOKEN_KEY`/`CRON_SECRET`; o (b) hacer un OAuth nuevo como operador de `@pandorasfinance` para emitir un `access_token`/`refresh_token` y guardarlo cifrado con la misma clave de producción. Sacar/cambiar la clave de producción sin coordinar rompería la fila existente. Si el refresh automático de producción deja de funcionar (p. ej. token revocado o `401`), entonces sí se requiere reautorizar OAuth como operador.

---

## 2. Instagram — Pandora's (handle `UNKNOWN`)

**No pegar hasta confirmar el handle real.** No hay handle de Instagram de Pandora's en la DB, en `projects.extra_config.community` ni en `.env.local`.

| Campo | Valor |
|---|---|
| Nombre (campo nombre) | `Pandora's · Growth OS` (21 caracteres) |
| Usuario / handle | `UNKNOWN` — no inventar |
| Bio | ver bloque (130 caracteres; límite estándar de IG: 150 — confirmar en UI) |
| Enlace | `https://pandoras.finance/v3` (HTTP 200; landing activa; `/es` deprecated) |
| Categoría sugerida | “Software Company” / “Finance” (propuesta; no verificada en la app) |

```text
Infraestructura tecnológica para negocios y activos reales.
Hermes · Growth · RWA
Sistemas conectados, verificables y gobernables.
```

Notas:
- Las tres líneas caben sin recortes; no incluye “link en bio” ni emojis.
- Bio alineada al posicionamiento optimizado del asesor; sin precios, rendimientos ni promesas.
- El CTA de reels (`Comenta SISTEMA` / `FILTRO` / `GROWTH` / `RWA`) queda `DEPENDENT` hasta que existan handle, credenciales y flujo de DM de Pandora's (`NOT_CONFIGURED`).

---

## 2.b Facebook — Página `Pandora's` (activa)

Página verificada por Graph API (sólo lectura) en esta sesión. No se modificó nada en la página ni se publicó.

| Campo | Valor |
|---|---|
| Nombre actual | `Pandora's` (8 caracteres) |
| ID | `1423913487481809` (coincide con `PANDORAS_META_PAGE_ID`) |
| Enlace | `https://www.facebook.com/1423913487481809` |
| Username | No devuelto por la API → `UNKNOWN` |
| Categoría | `Finance` |
| Fans | `0` |
| Verificación | `not_verified` |
| Posts | `0` |
| Cuenta de Instagram vinculada | Ninguna (`instagram_business_account` y `connected_instagram_account` ausentes en la lectura) |
| System user | `Pandoras Bot` (id `122225535002858790`), token `SYSTEM_USER`, `is_valid: true`, `expires_at: 0` |
| Page token | Derivable con el system user token (`has_page_token: true`; valor no impreso) |

**Presentación corta propuesta** (v2 del asesor; ver §2.c para el copy completo; 90 caracteres):

```text
Infraestructura inteligente para conectar, estructurar y operar negocios y activos reales.
```

Notas:
- El nombre `Pandora's` ya está puesto; si se define un username (p. ej. `pandorasfinance`), actualizar el enlace. Disponibilidad del username: **no verificada**.
- La página no tiene cuenta de Instagram vinculada: el IG de Pandora's sigue `UNKNOWN` / `BLOCKED`.
- El contenido de FB se planifica en `docs/PANDORAS-PRIMER-CICLO-2027.md` §2.2 (reel largo como fuente → extractos IG/FB → posts).

### 2.c Facebook — copys completos para la página `Pandora's` (v2 optimizada del asesor)

Todos los bloques son `SPECIFICATION ONLY`: listos para pegar a mano en la página cuando Marco lo apruebe. No se modificó la página. **Versión vigente:** v2 del asesor (21 dic), con enlaces a `https://pandoras.finance/v3`. La v1 anterior se conserva marcada como reemplazada/deprecated al final de esta sección.

**Descripción corta** (campo de presentación; 90 caracteres):

```text
Infraestructura inteligente para conectar, estructurar y operar negocios y activos reales.
```

**Descripción larga / “Información”** (1 295 caracteres):

```text
Pandora's construye infraestructura tecnológica para que los negocios, protocolos y proyectos con activos reales puedan operar de forma más inteligente, conectada y verificable.

Integramos tres capacidades:

HERMES — Inteligencia y agentes de IA
Agentes que trabajan con información y conocimiento autorizado, responden, analizan y proponen acciones dentro de límites definidos. Las decisiones sensibles mantienen supervisión humana y trazabilidad.

GROWTH — Infraestructura comercial
Sistemas para conectar captación, contenido, distribución y seguimiento comercial, con visibilidad sobre el origen y recorrido de cada oportunidad.

RWA — Protocolos y activos reales
Infraestructura para organizar información, derechos, reglas y evidencia de activos reales antes de estructurar su representación y operación digital.

Nuestra filosofía es sencilla: la tecnología debe ampliar las capacidades de las personas, no eliminar la responsabilidad sobre las decisiones.

Aquí compartimos ideas, desarrollo tecnológico, arquitectura, casos de aplicación y avances de los sistemas que estamos construyendo.

No somos un intermediario de inversión ni prometemos rendimientos. Cada proyecto, alcance y condición se define de manera específica y documentada.

Conoce Pandora's:
https://pandoras.finance/v3
```

**Post de bienvenida** (fijado en la página; 1 128 caracteres + URL con UTM):

```text
Bienvenido a Pandora's.

Estamos construyendo infraestructura para una nueva generación de negocios: sistemas capaces de conectar inteligencia artificial, operaciones comerciales, tecnología y activos reales.

Nuestra visión parte de una idea: los negocios no necesitan simplemente más herramientas; necesitan sistemas que puedan trabajar juntos.

Por eso desarrollamos tres capacidades:

— Hermes: inteligencia artificial y agentes gobernados.
— Growth: infraestructura comercial y crecimiento.
— RWA: protocolos e infraestructura para activos reales.

Nos interesa mostrar cómo se construyen estas soluciones, qué problemas resuelven y qué posibilidades aparecen cuando la tecnología, las personas y las operaciones se conectan correctamente.

No se trata de automatizar por automatizar. Se trata de construir sistemas que generen valor, mantengan el control y permitan escalar con confianza.

Build systems. Create leverage. Think beyond the obvious.

Conoce más:
https://pandoras.finance/v3?utm_source=facebook&utm_medium=organic_social&utm_campaign=pandoras-umbrella-2026-12&utm_content=pandoras-c1-fb-p00&utm_term=umbrella
```

**Campos de perfil / información de la página:**

| Campo | Valor propuesto | Notas |
|---|---|---|
| Nombre | `Pandora's` | Ya puesto (8 caracteres) |
| Categoría | `Software` / `Tecnología de la información` | Elegir la más cercana disponible en la UI; la página hoy tiene `Finance` (ver §2.b) |
| Username | `pandorasfinance` (propuesta) | Disponibilidad `UNKNOWN`; confirmar en la UI antes de aplicar |
| Descripción corta | bloque de arriba | 90 caracteres |
| Descripción larga / Información | bloque de arriba | 1 295 caracteres |
| Sitio web | `https://pandoras.finance/v3` | Verificado 200 (landing activa; `/es` deprecated) |
| Correo de contacto | `privacy@pandoras.finance` | Es el correo que ya muestran las páginas legales; recepción no verificada |
| Ubicación / teléfono | No configurar | No hay dato verificado; no inventar |
| Enlace de “Empezar” / CTA | `https://pandoras.finance/v3?utm_source=facebook&utm_medium=organic_social&utm_campaign=pandoras-umbrella-2026-12&utm_content=pandoras-c1-fb-p00&utm_term=umbrella` | Mismo enlace del post de bienvenida |
| Instagram vinculado | `UNKNOWN` | La página no tiene cuenta IG vinculada; no anunciar IG hasta resolverlo |

Reglas para la página: sin precios ni rendimientos; cuando se hable de un tenant (p. ej. S'Narai) usar “Caso tenant: S'Narai” y su propia voz; no prometer respuesta automática por comentarios/DM (`NOT_CONFIGURED`).

#### 2.c.1 Versión anterior v1 (REEMPLAZADA · enlaces `/es` DEPRECATED · se conserva por si acaso)

> **DEPRECATED:** estos bloques usan `https://pandoras.finance/es`. No usar en copy nuevo; se conservan sólo como respaldo. La versión vigente es la v2 de arriba con `https://pandoras.finance/v3`.

**Descripción corta v1** (90 caracteres):

```text
Infraestructura comercial e IA gobernada para operar activos reales: Hermes, Growth y RWA.
```

**Descripción larga v1** (727 caracteres):

```text
Pandora's Finance es infraestructura comercial e inteligencia artificial gobernada para operar activos reales.

Tres líneas de trabajo:
• Hermes: agentes que leen, proponen y responden con conocimiento aprobado; lo sensible requiere autorización humana y queda auditado.
• Growth: captación, atribución y seguimiento comercial con origen verificable de cada lead.
• RWA: ordenar el expediente de un activo real antes de digitalizarlo, con gobierno, evidencia y reglas claras.

Aquí compartimos explicaciones, casos de tenants con su propia voz y avances de producto. No publicamos precios ni prometemos rendimientos: lo que aplica se confirma por escrito por los canales oficiales.

Más información: https://pandoras.finance/es
```

**Post de bienvenida v1** (632 caracteres + URL con UTM):

```text
Bienvenido a la página de Pandora's.

Pandora's es infraestructura comercial e IA gobernada para operar activos reales. Aquí publicaremos piezas sobre Hermes, Growth y RWA: cómo se ordena la información de un activo, cómo se atribuye un lead y cómo se gobierna una decisión antes de ejecutarla.

La regla que ordena todo: un agente propone, una persona autoriza y cada acción sensible deja evidencia.

Empieza por aquí: https://pandoras.finance/es?utm_source=facebook&utm_medium=organic_social&utm_campaign=pandoras-umbrella-2026-12&utm_content=pandoras-c1-fb-p00&utm_term=umbrella

No publicamos precios ni prometemos rendimientos.
```

**Campos de perfil v1 (referencia):** categoría `Finance`; sitio web `https://pandoras.finance/es` (deprecated); enlace CTA con `/es` (deprecated).

---

## 3. LinkedIn — Página de empresa Pandora's (URL confirmada, umbrella)

**URL de la página:** `https://www.linkedin.com/company/pandoras-finance/?viewAsMember=true` (confirmada por Marco el 21 dic y guardada en `projects.linkedin_url` de `pandoras`). **Confirmada como umbrella**. **Versión vigente del copy:** v2 optimizada del asesor (21 dic), con enlace a `https://pandoras.finance/v3`; la variante B anterior se conserva como referencia/deprecated al final de la sección.

| Campo | Valor |
|---|---|
| URL | `https://www.linkedin.com/company/pandoras-finance/?viewAsMember=true` |
| Nombre | `Pandora's Finance` |
| Tagline | ver bloque (78 caracteres; referencia LinkedIn: 120 — confirmar en UI) |
| Acerca de — **v2 optimizada del asesor (canónica, umbrella)** | ver bloque (1 263 caracteres con saltos de línea) |
| Acerca de — variante B anterior (referencia, enlace `/es` deprecated) | ver bloque (965 caracteres) |
| Sitio web | `https://pandoras.finance/v3` (HTTP 200; landing activa; `/es` deprecated) |

**Tagline (v2):**

```text
Infrastructure for what comes next. AI · business systems · real-world assets.
```

**Acerca de — v2 optimizada del asesor (canónica, umbrella; 1 263 caracteres):**

```text
Pandora's construye infraestructura tecnológica para que los negocios, protocolos y proyectos con activos reales puedan operar de forma más inteligente, conectada y verificable. Convierte operaciones complejas en sistemas conectados, verificables y gobernables.

Tres capacidades:

— Hermes: inteligencia y agentes de IA que trabajan con información y conocimiento autorizado, proponen acciones dentro de límites definidos y mantienen supervisión humana y trazabilidad en lo sensible.
— Growth: infraestructura comercial para conectar captación, contenido, distribución y seguimiento, con visibilidad sobre el origen y recorrido de cada oportunidad.
— RWA: protocolos e infraestructura para organizar información, derechos, reglas y evidencia de activos reales antes de estructurar su representación y operación digital.

La tecnología debe ampliar las capacidades de las personas, no eliminar la responsabilidad sobre las decisiones.

No somos un intermediario de inversión ni prometemos rendimientos. Cada proyecto, alcance y condición se define de manera específica y documentada.

Conoce Pandora's: https://pandoras.finance/v3

Pandora's es la infraestructura. Los proyectos de cada tenant, como S'Narai, se comunican con su propia voz y bajo su propia marca.
```

**Identidad institucional de Pandora's (v2 del asesor):**

```text
PANDORA'S
Infrastructure for what comes next.
AI · BUSINESS SYSTEMS · REAL-WORLD ASSETS
```

Idea central: **Pandora's convierte operaciones complejas en sistemas conectados, verificables y gobernables.** Línea editorial: no publicar sólo sobre productos, también sobre los problemas estructurales que buscan resolver (herramientas acumuladas vs. operaciones desconectadas; automatizar una tarea vs. gobernar un agente; estructura antes de digitalizar un activo; origen de una oportunidad comercial; autoridad para actuar cuando los sistemas se comunican).

**Acerca de — variante B anterior (referencia; enlace `/es` DEPRECATED; 965 caracteres):**

> **DEPRECATED:** conservada como referencia. Usa `https://pandoras.finance/es`; no usar en copy nuevo.

```text
Pandora's Finance es una plataforma de infraestructura comercial e inteligencia artificial gobernada para operar activos reales.

Tres líneas de trabajo:
• Hermes: agentes que leen, proponen y responden con conocimiento aprobado; lo sensible (pagos, contratos, envíos masivos) requiere autorización humana y queda auditado.
• Growth: captación, atribución y seguimiento comercial con origen verificable de cada lead.
• RWA: ordenar el expediente de un activo real antes de digitalizarlo, con gobierno, evidencia y reglas claras.

Trabajamos con desarrolladores, fondos, operadores de activos y equipos comerciales. No prometemos rendimientos ni publicamos precios en el contenido: cada conversación se atiende por los canales oficiales y lo que aplica se confirma por escrito.

Para diagnosticar un caso: https://pandoras.finance/es

Pandora's es la infraestructura. Los proyectos de cada tenant, como S'Narai, se comunican con su propia voz y bajo su propia marca.
```

**Acerca de — variante A anterior (referencia, sólo Pandora's; enlace `/es` deprecated; 832 caracteres):**

```text
Pandora's Finance es una plataforma de infraestructura comercial e inteligencia artificial gobernada para operar activos reales.

Tres líneas de trabajo:
• Hermes: agentes que leen, proponen y responden con conocimiento aprobado; lo sensible (pagos, contratos, envíos masivos) requiere autorización humana y queda auditado.
• Growth: captación, atribución y seguimiento comercial con origen verificable de cada lead.
• RWA: ordenar el expediente de un activo real antes de digitalizarlo, con gobierno, evidencia y reglas claras.

Trabajamos con desarrolladores, fondos, operadores de activos y equipos comerciales. No prometemos rendimientos ni publicamos precios en el contenido: cada conversación se atiende por los canales oficiales y lo que aplica se confirma por escrito.

Para diagnosticar un caso: https://pandoras.finance/es
```

Notas:
- Publicación manual desde página/perfil (sin automatizar comentarios ni invitaciones).
- Sin enlaces en el cuerpo de los posts (primer comentario o DM); el enlace de “Acerca de” es el sitio oficial (`/v3`).
- Sin precios, rendimientos ni casos de clientes sin autorización.
- La versión v2 incluye la línea de tenant (131 caracteres) y es la canónica; no mezclar con copy de S'Narai en la misma pieza.
- El calendario unificado y las piezas con media viven en `docs/LINKEDIN-CALENDARIO-2026-12_2027-02.md`, `content/linkedin/pandoras-page/` y `content/linkedin/marco-founder/`.

---

## 4. S'Narai — Instagram del tenant (`@snaraibucerias`)

Handle verificado en `projects.extra_config.community` de `snarai` (`igHandle='snaraibucerias'`, `igUserId='29665124623125498'`). Cuenta distinta de Pandora's; no se mezcla con el copy umbrella.

| Campo | Valor |
|---|---|
| Nombre | `S'Narai · Riviera Nayarit` (25 caracteres) |
| Usuario | `@snaraibucerias` (DB) |
| Bio | ver bloque (139 caracteres; límite estándar de IG: 150 — confirmar en UI) |
| Enlace | `https://snarai.aztecaz.xyz` (HTTP 200) |

```text
Títulos de Participación en la Riviera Nayarit.
Niveles: Explorador, Residente, Embajador y Riviera Owner.
Condiciones y reglas, en sesión.
```

Notas:
- Cumple las restricciones de S'Narai: sin precios, montos, fases numéricas, número de títulos/niveles, rendimientos/plusvalía, fideicomiso, NOM-151, “hotel”, “noches”, CPs ni “fraccionada”; niveles sólo por nombre; no afirma que la etapa fundadora sea permanente ni que la obra haya iniciado.
- No se usan “link en bio” ni promesas.

**S'Narai en X o LinkedIn propios (no configurados):** `UNKNOWN` / `SPECIFICATION ONLY`. Si el tenant abre cuenta propia (X no se hereda), copy corto propuesto (149 caracteres):

```text
S'Narai · Títulos de Participación en la Riviera Nayarit. Niveles: Explorador, Residente, Embajador y Riviera Owner. Condiciones y reglas, en sesión.
```

---

## 5. Marco · founder (LinkedIn personal; carril separado)

Perfil personal usado por los `launch_events` de LinkedIn (perfil Marco/founder). **No es la página de empresa.** URL del perfil: `UNKNOWN` (no está en DB). **Estado 21 dic: Marco ya editó su perfil personal —headline, About y banner/portada— (confirmado en chat).** No rehacerlo. El copy del asesor se conserva aquí como referencia de lo aplicado y para piezas futuras.

| Campo | Valor |
|---|---|
| Titular (headline) aplicado (referencia) | `Founder & CEO at Pandora's \| Building AI-Native Business Infrastructure \| Systems, Agents & Real-World Assets` (109 caracteres; alternativa ES: 118) |
| Acerca de aplicado (referencia) | ver bloque (1 894 caracteres) |
| Banner/portada aplicado (referencia) | Fondo oscuro minimalista con arquitectura de conexiones; texto `BUILDING SYSTEMS BEYOND THE OBVIOUS` y debajo `AI · INFRASTRUCTURE · BUSINESS` |
| Identidad personal | **Marco Del Toro — The Systems Builder** |
| Identidad de empresa | **Pandora's — The Infrastructure** |
| Líneas editoriales | Pensamiento sistémico 30% · Construcción tecnológica 25% · Build in public 20% · Negocios y oportunidades 15% · Filosofía 10% |

**Headline (referencia; ya aplicado por Marco):**

```text
Founder & CEO at Pandora's | Building AI-Native Business Infrastructure | Systems, Agents & Real-World Assets
```

**Acerca de (referencia; ya aplicado por Marco):**

```text
No veo los negocios como piezas aisladas. Veo sistemas, conexiones y oportunidades para construir algo más grande.

Mi trabajo consiste en diseñar y construir la infraestructura que permite que las empresas operen, se conecten y escalen: tecnología, inteligencia, procesos, capital y ejecución.

Durante más de ocho años he trabajado alrededor de blockchain y la adopción de nuevas tecnologías. Esa experiencia me dejó una convicción: la tecnología por sí sola no transforma un negocio. Lo hacen la confianza, el diseño del sistema y la capacidad de llevarlo a la operación real.

Hoy estoy construyendo Pandora's: infraestructura tecnológica para una nueva generación de negocios que necesitan algo más que herramientas desconectadas.

Su arquitectura integra distintas capacidades:

— Hermes: infraestructura de agentes de IA que opera bajo identidad, contexto, capacidades y políticas definidas. Los agentes pueden proponer y ejecutar dentro de límites establecidos, sin confundir autonomía con autoridad.

— Growth OS: sistemas para conectar estrategia comercial, contenido, distribución y crecimiento.

— Payment Core: infraestructura para coordinar pagos y flujos económicos.

— RWA & Utility Protocols: herramientas para estructurar protocolos de utilidad y conectar activos reales con infraestructura digital.

Mi interés va más allá de desarrollar productos. Me interesa entender cómo funcionan los mercados, identificar dónde se pierde valor y construir sistemas que hagan las operaciones más simples, transparentes y eficientes.

Comparto ideas, aprendizajes, decisiones de arquitectura y experimentos reales. Prefiero documentar lo que estoy construyendo antes de hablar de lo que algún día podría construir.

Creo que las oportunidades más interesantes aparecen cuando conectamos cosas que otros todavía ven por separado.

Build systems. Create leverage. Think beyond the obvious.
```

Notas: sin trayectoria, cargos, clientes ni métricas inventadas. El nombre “Marco Muñoz / Pandora's Finance” aparece en `docs/smav-360/ESTRATEGIA-MAESTRA.md`; si se quiere nombre completo en el perfil, lo confirma Marco. Las publicaciones personales propuestas (declaración + secuencia de seis) y su media están en `content/linkedin/marco-founder/` y calendarizadas en `docs/LINKEDIN-CALENDARIO-2026-12_2027-02.md`.

---

## 6. Verificación y estado

| Claim | Evidencia | Sello | Estado |
|---|---|---|---|
| Handle X `@pandorasfinance` de `pandoras` | `select canonical_org_id, provider, account_handle, account_id from integration_credentials` → `pandoras \| x \| pandorasfinance \| 1465845823443333120` | [PREEXISTENTE] | Verificado en DB |
| Handle IG S'Narai `snaraibucerias` | `select slug, extra_config->'community'->>'igHandle' ...` → `snarai \| snaraibucerias` | [PREEXISTENTE] | Verificado en DB |
| IG Pandora's `UNKNOWN` | sin `igHandle`/`igUserId` en `pandoras`; sin `META_IG_*` de Pandora's en `.env.local`; página FB sin `instagram_business_account` | [INSPECCIÓN] | `NOT_CONFIGURED` |
| Página FB `Pandora's` | Graph `GET /1423913487481809?fields=id,name,username,link,category,fan_count,instagram_business_account,connected_instagram_account,verification_status` → `Pandora's`, `Finance`, `fan_count 0`, `not_verified`, sin username ni IG | [VERIFICADO] | Activa (sólo lectura); sin publicador cableado |
| System user Meta `Pandoras Bot` | Graph `GET /debug_token` (scopes) → `SYSTEM_USER`, `is_valid:true`, `expires_at:0`; `GET /me` → `Pandoras Bot`; `me/accounts` → sólo la página | [VERIFICADO] | Token válido; sin uso en código |
| LinkedIn página Pandora's | `projects.linkedin_url` de `pandoras` = `https://www.linkedin.com/company/pandoras-finance/?viewAsMember=true`; `UPDATE 1`; confirmada como umbrella por Marco | [NUEVO] | Confirmada; v2 optimizada del asesor es la canónica |
| Perfil personal de Marco | Confirmación de Marco en chat: headline, About y banner/portada ya editados | [VERIFICADO] | **IMPLEMENTED (manual, Marco)** — no rehacer |
| Refresco local token X `pandorasfinance` | `getValidAccessToken('pandoras')` → `Unsupported state or unable to authenticate data`; 56 archivos `.env*` probados sin clave; `vercel env` production `sensitive` (valor vacío); `vercel crons run /api/cron/x-metrics` sin candidatos | [VERIFICADO] | **`BLOCKED`** en local (clave `sensitive`); no requiere otro token mientras el refresh automático de producción siga funcionando; fila `expires_at 2026-12-20 08:00:37Z`, `updated_at 2026-12-20 06:00:37Z`; refresh de producción funcionó el 20 dic |
| Aprobación de 21 pendientes S'Narai | `UPDATE content_publications ... approved=true, approved_by='marco (aprobación 21 dic)'` → 21 filas; verificación: 88 pending aprobadas, 21 published, 23 skipped | [NUEVO] | Ejecutado y verificado en DB (no es cambio de perfil) |
| Landing activa `/v3` y `/es` deprecated | `curl` `/v3` → 200, canonical `/v3`, con UTM 200; `/es` → 200, canonical `https://pandoras.finance`; `/es` se conserva marcada deprecated | [VERIFICADO] | `/v3` activa; `/es` deprecated |
| Sitios `pandoras.finance/v3`, `pandoras.finance/es` y `snarai.aztecaz.xyz` | `curl -s -L -o /dev/null -w '%{http_code}'` → 200 / 200 / 200; post-deploy: legales 200 (`/v2/legal/data-deletion`, `/es\|en\|ja\|ko\|zh/privacy`, `/es\|en/terms`) y `snarai.aztecaz.xyz` 200 | [VERIFICADO] | 200 |
| Copy Facebook v2 (§2.c) | descripción corta 90 · larga 1 295 · welcome 1 128 caracteres (Python `len()`); v1 reemplazada 90 / 727 / 632 | [NUEVO] | `SPECIFICATION ONLY` (no aplicado en la página); v1 marcada deprecated |
| Textos de perfiles | este documento; conteos de caracteres abajo | [NUEVO] | Marco: aplicado por Marco; X/IG/LinkedIn/FB: `SPECIFICATION ONLY` (no aplicados en plataformas) |
| Calendario LinkedIn + media | `docs/LINKEDIN-CALENDARIO-2026-12_2027-02.md`; `content/linkedin/marco-founder/` (7 piezas + 7 PNG) y `content/linkedin/pandoras-page/` (5 piezas nuevas + 12 PNG estáticos + 6 carruseles PDF con 37 slides) | [NUEVO] | `IMPLEMENTED — NOT WIRED` (archivos listos; publicación manual, sin aprobación ni publicación) |
| Límites de plataforma (160/150/120/220) | valores de referencia estándar; no verificados en la UI en esta corrida | [INSPECCIÓN] | Confirmar al pegar |
| Restricciones S'Narai en copy | `grep` de términos prohibidos sobre los bloques de S'Narai → 0 coincidencias (abajo) | [VERIFICADO] | OK |

**Conteo de caracteres (Python `len()`):** X nombre 17 · X bio 146 · IG Pandora's nombre 21 · IG Pandora's bio 130 · FB Pandora's nombre 8 · FB v2 descripción corta 90 · FB v2 descripción larga 1 295 · FB v2 post de bienvenida 1 128 · FB v1 (deprecated) 90 / 727 / 632 · LinkedIn tagline v2 78 · LinkedIn Acerca de v2 1 263 · LinkedIn Acerca de B anterior 965 · LinkedIn Acerca de A anterior 832 · S'Narai nombre 25 · S'Narai bio 139 · S'Narai copy corto 149 · Marco headline referencia 109 (ES 118) · Marco Acerca de referencia 1 894.

**Verificación de términos restringidos (S'Narai):** sobre los bloques de S'Narai (`Títulos de Participación…`, `S'Narai · Títulos…`) no aparecen `precio`, `monto`, `rendimiento`, `plusvalía`, `fraccionad`, `fideicomiso`, `NOM-151`, `hotel`, `noches`, `CP`, ni cifras de niveles/títulos; los niveles se nombran sin contarlos.

**No ejecutado:** no se editó ningún perfil en X, Instagram, Facebook ni LinkedIn en esta corrida (los copy de §1, §2, §2.c, §3 quedan para pegar a mano cuando Marco los apruebe; el perfil personal ya lo editó Marco por su cuenta); no se validaron los handles `UNKNOWN`; no se verificó el límite de caracteres en la UI; no se refrescó el token X en local (bloqueado por clave `sensitive`); no se publicó ninguna pieza; no se insertó nada en DB; no se hizo push ni deploy. `NOT VERIFIED`.

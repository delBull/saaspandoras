# Estrategia de contenido multicanal — Pandora's umbrella + S'Narai + futuros tenants

Fecha: 2026-12-18. Documento interno de trabajo. Extiende `PANDORAS-CONTENIDO-B2B-RWA-2026-12.md`.

## 0. Regla de oro: no confundir umbrella con tenant
- **Pandora's (umbrella):** infraestructura tecnológica para estructurar, conectar y operar negocios, protocolos y activos reales (Hermes, Growth, RWA). **Identidad (21 dic, asesor):** «Infrastructure for what comes next. AI · BUSINESS SYSTEMS · REAL-WORLD ASSETS». **Idea central:** convierte operaciones complejas en sistemas conectados, verificables y gobernables. Habla de metodología, dolor de operadores/desarrolladores, capacidades de la plataforma y problemas estructurales; no sólo de productos. Landing activa: `https://pandoras.finance/v3` (`/es` deprecated, se conserva).
- **S'Narai / futuros tenants:** su marca, su proyecto, su comunidad y su propuesta. Se promocionan desde su propia voz; Pandora's sólo amplifica o hace *spotlight* etiquetado, sin presentar el proyecto como si fuera Pandora's.
- **Marco · founder:** perfil personal; **Marco Del Toro — The Systems Builder**. Perspectiva de fundador, pensamiento sistémico, construcción tecnológica, build in public, negocios y filosofía. No es la página de empresa. Perfil (headline, About, banner) ya editado por Marco el 21 dic; no rehacerlo.
- Toda pieza lleva `lane` (`umbrella` | `tenant` | `founder`) en el Content Studio para que no se cruce el mensaje.

---

## 1. LinkedIn — dos carriles separados

> **Actualización 21 dic (tarde):** calendario unificado, copys y media en `docs/LINKEDIN-CALENDARIO-2026-12_2027-02.md`, `content/linkedin/marco-founder/` y `content/linkedin/pandoras-page/`. Regla de enlaces: todo CTA nuevo usa `https://pandoras.finance/v3` (landing activa); `https://pandoras.finance/es` queda **deprecated** y se conserva. Publicación siempre manual; sin enlaces en el cuerpo (primer comentario o DM); sin automatizar comentarios ni invitaciones.

### A) Página de empresa Pandora's (umbrella confirmada)
- **URL:** `https://www.linkedin.com/company/pandoras-finance/?viewAsMember=true` (guardada en `projects.linkedin_url` de `pandoras`).
- **Voz:** institucional, sobria, B2B/RWA. Primera persona plural (“ordenamos…”, “construimos…”) o impersonal. Identidad: **The Infrastructure** / «Infrastructure for what comes next».
- **Audiencia:** desarrolladores inmobiliarios, fondos/family offices, operadores de activos, brokers, equipos comerciales y dueños de negocio que quieren conectar operaciones.
- **Cadencia:** 2–3 posts/semana, martes a jueves 09:00 CDMX; 1 carrusel o documento al mes (el carrusel de identidad P14 abre la etapa). Calendario DB `pandoras-2026-12` P01–P13 (lun/mié/vie) + piezas nuevas P14–P18.
- **Temas:** dolor de operación (leads sin origen, seguimiento manual, expediente disperso), gobernanza/IA con autorización humana, RWA con límites claros, casos sin promesas, producto (Deal Room, firma, portal), problemas estructurales (herramientas acumuladas vs. operaciones desconectadas; automatizar tarea vs. gobernar agente; estructura antes de digitalizar; origen de una oportunidad; autoridad para actuar).
- **CTAs:** comentar/DM o “hablemos” (sin enlaces en cuerpo; enlace `/v3` con UTM en primer comentario o DM).
- **No:** precios, rendimientos, promesas de liquidez, comparativas agresivas, jerga técnica interna, promocionar S'Narai como si fuera Pandora's, presentar a Pandora's como intermediario de inversión.

### B) Perfil personal de Marco (carril founder, separado de la página)
- **Voz:** primera persona, aprendizajes de construcción y operación, pensamiento sistémico, construcción tecnológica, build in public, negocios y oportunidades, filosofía de construcción. Los 8 eventos LinkedIn actuales de `launch_events` viven aquí; no duplicar el copy en la página de empresa.
- **Identidad:** Marco Del Toro — **The Systems Builder**. Secuencia editorial recomendada por el asesor (21 dic): declaración de posicionamiento + 6 publicaciones (No construyo productos aislados; El problema no es la falta de IA; Un agente sin límites es un riesgo; Ocho años alrededor de blockchain y la confianza; Conectar sistemas crea más valor; Lo que estamos construyendo en Pandora's y por qué).
- **Líneas editoriales y proporción inicial:** Pensamiento sistémico 30% · Construcción tecnológica 25% · Build in public 20% · Negocios y oportunidades 15% · Filosofía 10%.
- **Cadencia:** 3 publicaciones de calidad/semana como objetivo de estado estable; en enero 2027 se aterrizan 2–3/semana alrededor de los eventos ya cargados (una sola acción por día y por perfil). La cadencia previa de `launch_events` era 2 posts + 1 comentario + 1 invitación por quincena; el calendario unificado reconcilia ambas sin modificar DB.
- **Reglas:** publicación manual desde el perfil (no API); sin automatizar comentarios/invitaciones; sin enlaces en cuerpo; sin cifras económicas de terceros; no frases de gurú; cada afirmación con observación, ejemplo o experiencia real; no convertir cada post en venta; complejidad sólo si un no-ingeniero entiende por qué importa.
- **Nota técnica (2026-12-18):** se corrigió el cron de avisos (`apps/dashboard/src/lib/marketing/launches.ts`): un solo aviso de vencido por evento, claim atómico antes de enviar (sin duplicados) y webhook Discord sólo para eventos de `pandoras`. Requiere deploy para producción.

---

## 2. X — estrategia doble umbrella + tenant

- **Cuenta X Pandora's (activa):** es el paraguas. Publica hilos y posts de方法论/operación/RWA/IA y **amplifica** piezas de tenants con etiqueta clara (“Caso tenant: …”, “Desde S'Narai: …”). Nunca habla en primera persona de un inmueble que no es de Pandora's.
- **Cuenta X del tenant (S'Narai y futuros):** publica su proyecto, avances, documentos y disponibilidad con su propia voz. Si un tenant no tiene cuenta, se etiqueta como “Tenant spotlight” desde X Pandora's, con enlace y copy atribuido.
- **Reglas de precisión:**
  - Usar siempre el nombre del tenant en la pieza cuando se habla de su proyecto.
  - No usar “nuestro proyecto” desde Pandora's si el activo es del tenant; sí “nuestro sistema/plataforma”.
  - Un solo CTA por pieza; si amplifica, CTA al tenant y a Pandora's como infraestructura.
  - Evitar hilos con cifras de ventas/rendimientos no verificadas.
- **Cadencia:** 4–5 posts/semana + 1 hilo/semana (Pandora's); 1–2 por semana para tenant spotlight; rotar pilar por día. Triangulación: macro de IG/FB → hilo X → post LinkedIn página con ángulo distinto.

---

## 3. Instagram + Facebook — sistema macro → micro (Facebook activo para Pandora's)

**Actualización 2026-12-21:** Facebook queda activo para Pandora's (página `Pandora's`, id `1423913487481809`, y system user token verificados; ver `docs/PANDORAS-PRIMER-CICLO-2027.md` §2.2). El **reel largo de FB** pasa a ser la pieza fuente (macro) de cada semana; de ahí se extraen los cortes para IG y los reels cortos de FB, más un post de FB con enlace UTM. La publicación en FB sigue `SPECIFICATION ONLY` hasta implementar publicador de video/reels y cola. Instagram de Pandora's sigue `BLOCKED` (sin cuenta vinculada a la página ni credenciales). El texto original se conserva abajo como referencia del sistema por temporadas.

Recomendación: **sí hacerlo, pero con sistema de producción por temporadas**, no publicar por publicar; si no hay capacidad de producir macros con calidad, arrancar sólo con micros reciclados de X/LinkedIn.

### Ciclos y temporadas (estrategias en paralelo)
- **Temporada 1 — “Dueño del activo”** (3–4 semanas): dolor de quien tiene inventario/desarrollos y no logra vender o medir; tokenización como espejismo si falta expediente.
- **Temporada 2 — “Casos y operación”** (3–4 semanas): cómo se ve un embudo instrumentado, Deal Room, firma, onboarding; aprendizaje real (con datos QA o casos permitidos).
- **Temporada 3 — “Comprador informado”**: 5 preguntas antes de invertir en un desarrollo boutique; derechos, gobierno, salida. Sirve para FB comunidades y atrae leads que luego se derivan a tenants.
- Cada temporada tiene: **2–3 macros** (reels 40–60 s IG + FB), **3 micros** de 15 s extraídos de cada macro (o cortes distintos), **1 carrusel** educativo, y **1 post de comunidad FB** con enlace a artículo AEO/WhatsApp.

### Triangulación macro → micro
1. Macro (IG/FB) con hook de dolor + escena + cierre sin promesa.
2. Extraer 2–3 micros con subtítulos (mismo material, distinto hook/entrada).
3. Reescribir el micro como post/hilo de X y como post de LinkedIn página (no copiar pegar; adaptar tono y extensión).
4. Micro vertical para Story con sticker/enlace a WhatsApp/Hermes; clip demo para YouTube cuando aplique.
5. Medir: retención 3 s, guardados/compartidos, clics a landing/herramienta, conversaciones iniciadas (no likes).

### Reglas de creatividad
- Hook en primer segundo: dolor concreto (“tu activo no se vende solo…”, “si tu asesor legal y tu área comercial…”), sin clickbait falso.
- Formato: subtítulos quemados, ritmo alto, fondos/textos sobre b-roll propio o motion; evitar infografía larga.
- Resolver el dolor enseñando el marco, **sin dar la receta interna** (no mostrar pantallas con datos reales, prompts, arquitectura, lógica de scoring).
- CTA blando: “guárdalo”, “escríbenos por WhatsApp”, “pide el diagnóstico de una página”.
- **No**: TikTok por ahora; no publicar métricas/inventario de tenants sin autorización; no usar música con copyright.

---

## 4. YouTube (media)
- 1 video cada 2 semanas: demo de producto con datos QA etiquetados (aceptación → firma → pago → onboarding), entrevista corta con desarrollador/operador, o “cómo se ve un Deal Room”. Reutilizar cortes verticales para IG/FB/X. Título y descripción con términos de búsqueda (Deal Room, RWA, tokenización inmobiliaria, CRM con atribución).

## 5. WhatsApp + Newsletter — canal de conversión con Hermes
- **Hermes** es el canal interno omnipotente, con identidades y tenants separados. Ya existe base de WhatsApp (número maestro y número de S'Narai documentados en `WHATSAPP-SNARAI-APROVISIONAMIENTO.md`).
- **Newsletter semanal** (misma pieza que WhatsApp broadcast/lista con consentimiento):
  - Formato: tema breve + 1 idea práctica + 1 enlace (AEO o diagnóstico) + CTA a respuesta por WhatsApp.
  - Cadencia: semanal, mismo día/hora; respetar consentimiento, baja en un clic y no enviar a contactos de tenants desde la cuenta de otro tenant.
- **Flujos de conversación Hermes:** bienvenida cálida, entrega de recurso, diagnóstico de 3 preguntas, siguiente paso humano; registrar origen y no inventar respuestas. Para Annie/Celeste ver `docs/CELESTE-HERMES-APROVISIONAMIENTO-2026-12.md`.
- Reglas: no automatizar publicación en LinkedIn; no enviar mensajes en frío sin consentimiento/contexto; escalar cuando la persona pide precio/contrato o algo fuera de alcance.

## 6. Matriz de prioridades (resumen)
| Plataforma | Rol | Prioridad | Cadencia inicial |
|---|---|---|---|
| LinkedIn página Pandora's | Umbrella B2B/RWA | Alta | 2–3/semana (P01–P13 + P14–P18) |
| Perfil Marco (founder) | The Systems Builder + build in public | Alta | 3 posts/semana objetivo (2–3/semana ene 2027) + comentarios/invitaciones manuales |
| X Pandora's + tenants | Ecosistema/umbrella + spotlight | Alta | 4–5/semana + hilo + 1–2 spotlight |
| IG/FB Pandora's | Educación visual, compradores/desarrolladores | Media (condicionada a capacidad de macros) | 3 reels/sem + carrusel + post FB |
| YouTube | Confianza y búsqueda | Media | 1/2 semanas |
| WhatsApp + Newsletter (Hermes) | Conversión y nutrición | Alta | Semanal |
| TikTok | Exploratorio | No por ahora | — |

## 7. Medición
- No medir likes como éxito. Medir: vistas/retención 3 s y guardados (IG), impresiones y conversaciones (X/LinkedIn manual), clics UTM a landing, leads con fuente y siguiente paso en Growth, conversaciones iniciadas por WhatsApp/Newsletter y su avance.
- Todo número con fuente y fecha; `UNKNOWN`/`N/D` cuando no hay dato. El Content Studio local concentra calendario, estado y copys; ver `docs/PANDORAS-CONTENT-STUDIO-LOCAL-2026-12.md`.

## 8. Estructura de trabajo creada (sin piezas aún)
- `content/` en `saaspandoras main`: carpetas por plataforma y carril (`linkedin/pandoras-page`, `linkedin/marco-founder`, `x/pandoras-umbrella`, `x/tenants/snarai`, `instagram-facebook/pandoras/seasons`, `youtube/pandoras`, `whatsapp-newsletter/hermes`, `aeo/aprendizaje`, `calendar`, `_templates`).
- La creación de piezas inicia **al terminar código y deploy**; por ahora sólo hay READMEs, plantillas y plan de temporadas.

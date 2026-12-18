# Plan de optimización de landings, flujos, embudos y copys — para validación

Fecha: 2026-12-18. **Estado: PROPUESTA — no se ha modificado el sitio todavía.**
Objetivo: alinear el sitio público con la posición actual (infraestructura comercial, gobernanza e IA; decir **qué** hacemos sin revelar el **cómo**), corregir contradicciones de precio/idioma, y reducir fricción del embudo sin inventar métricas ni promesas.

Fuentes inspeccionadas: `apps/nextjs/src/app/[lang]/...`, `components/marketing/verticals/VerticalLanding.tsx`, `LeadForm.tsx`, `lib/verticals/content.ts`, `api/verticals/lead/route.ts`, `app/v3/page.tsx`, `app/sitemap.ts`, `lib/content/aeo-articles.ts`, `packages/shared/src/platform/product-registry.ts`, `packages/shared/src/email-engine/templates/programs.ts`, `apps/dashboard/src/app/hermes/experience/ExperienceClient.tsx`, DB `projects.tenantRuntimeConfig` y `email_consents`.

---

## P0 — Correcciones de confianza, coherencia y legalidad (hacer primero)

### P0.1 Precio incorrecto en la landing de Growth
- **Hallazgo:** `content.ts` → `GROWTH.plans` muestra Starter **USD $299/mes** y Growth **USD $699/mes**; `PRODUCT_REGISTRY.GROWTH_OS` define **$249** y **$599** (los $299/$699 son de HERMES). RWA ($999/$2,499) y Hermes ($299/$699) sí coinciden con el registro.
- **Riesgo:** contradicción pública de precio; el usuario puede citar el de la landing contra el checkout/contrato.
- **Ajuste propuesto:** una sola fuente de verdad. En la landing de Growth leer los precios de `PRODUCT_REGISTRY` (o del mismo endpoint que usa `dash.pandoras.finance/pricing`), no duplicarlos a mano. Validar antes si el vigente es $249/$599 o si hubo cambio comercial.
- **Decisión requerida:** confirmar precios vigentes de Growth OS (¿$249/$599 o $299/$699?).

### P0.2 Rutas `/en` de verticales sirven el mismo texto en español
- **Hallazgo:** `VerticalLanding` recibe `lang` pero renderiza `VERTICALS[key]` (sólo español). `page.tsx` de hermes/growth/rwa tienen `title`/`description` en español para todos los idiomas, `openGraph.locale: "es_MX"` y `alternates.languages.en-US` apuntando a `/en/...`; el sitemap anuncia `es` y `en`.
- **Riesgo:** contenido duplicado, señales hreflang falsas, mala experiencia para inglés, posible canibalización SEO.
- **Ajuste propuesto (elegir una):**
  - A) Traducir completos `content.ts` (ES/EN) y metadata por idioma (recomendado si el mercado extranjero importa: Huatulco/CDMX/compradores extranjeros y B2B EE. UU.).
  - B) Mientras no haya traducción aprobada: canonicalizar `/en/<vertical>` a `/es/<vertical>`, quitar `en-US` de hreflang y sacar `/en/hermes|growth|rwa` del sitemap. No dejar una página en español con canonical inglés.
- **Decisión requerida:** ¿opción A (traducción) o B (canonical temporal)?

### P0.3 Home y `/v3` contradicen el posicionamiento actual
- **Hallazgo:** `/` (`app/[lang]/(marketing)/page.tsx`) usa `ShimmerDotHero`, `NFTGatingMint`, `TransformTokenDetails`, sponsor y FAQ de la etapa token/inversión. `/v3` (`app/v3/page.tsx`) es una landing de acceso/inversión con “minInvestment”, “PIONEER”, “Quienes llegan antes obtienen condiciones que no volverán a estar disponibles en fases posteriores” y proyectos bloqueados; además `/v3` está en el sitemap (priority 0.8).
- **Riesgo:** el mensaje público principal (home) no corresponde a lo que vendemos hoy (Hermes/Growth/RWA) y `/v3` contiene lenguaje de urgencia/rendimientos incompatible con el discurso “sin promesas”.
- **Ajuste propuesto:** rediseñar `/` como hub umbrella con las tres verticales (hero breve + prueba 72 h + tres tarjetas a `/es/hermes`, `/es/growth`, `/es/rwa` + bloque de confianza + FAQ + enlace a `/aprendizaje`). Decidir qué hacer con `/v3`:
  - retirar del sitemap y redirigir 301 a la nueva home o a una landing legacy aislada; o
  - mantenerla sólo como página de campaña histórica, fuera de navegación y sitemap.
  Revisar también `/invest`, `/activos` y cualquier CTA del navbar para alinear con la oferta vigente.
- **Decisión requerida:** ¿rediseñar home en la nueva línea (sí/no) y qué hacer con `/v3` (redirect/aislar)?

### P0.4 Copys públicos que revelan “cómo” (arquitectura interna)
- **Hallazgo:** las landings muestran secciones “Tecnología/CTO” y capacidades con detalle de implementación: “Identity → Context → Capability → Policy → Resource Scope → Execution”, “vault por niveles y supersesión”, “webhooks HMAC”, “EIP-712 / EVM / despliegue determinista”, “IPFS”, “multi-tenant con alcance por organización”, etc.
- **Riesgo:** contradice la instrucción de comunicar qué hacemos y nunca revelar el cómo (salsa privada).
- **Ajuste propuesto:** reescribir la sección pública a **resultados y garantías verificables**: p. ej. “cada acción sensible requiere autorización y queda registrada”, “cada organización ve sólo su información”, “cada acuerdo queda firmado con evidencia”, “la operación se puede auditar y tu equipo conserva el control”. Mover detalle técnico a `/developers/docs` (o documentación privada), no en la landing pública. Mantener una línea sobria de “infraestructura tecnológica, no asesoría legal/fiscal”.
- **Decisión requerida:** ¿movemos todo el detalle técnico a docs y dejamos solo outcomes en público?

### P0.5 Caso S'Narai con cifras duras sin verificación dinámica
- **Hallazgo:** `content.ts` declara “12 piezas producidas, 8 entregables PDF, 3 series con arco, blog bilingüe” y “Operación real S'Narai opera sobre Pandora's”. En DB hay 8 publicaciones IG bajo `snarai` (diciembre 2026); las cifras del copy pueden estar desactualizadas o no ser verificables tal cual.
- **Riesgo:** afirmación pública sin evidencia actual; si se cuestiona, no se sostiene.
- **Ajuste propuesto:** usar sólo lo verificable hoy (p. ej. “Deal Room, expediente documental, firma electrónica y portal para titulares” + evidencia real del tenant) o actualizar las cifras con query/fecha; validar permiso de S'Narai para el caso público. Evitar “operación real” sin enlace a evidencia.

---

## P1 — Conversión del embudo (impacto comercial)

### P1.1 Formulario de lead con demasiada fricción inicial
- **Hallazgo:** `LeadForm.tsx` pide en un solo paso: nombre, correo, empresa, teléfono/WhatsApp, rol, interés, contexto y consentimiento (7 campos + checkbox). El API ya acepta `company`, `phone`, `role`, `interest`, `message` como opcionales.
- **Ajuste propuesto:**
  - Paso 1: **Nombre + Correo de trabajo + Empresa** (obligatorios) + WhatsApp opcional; consentimiento explícito con texto claro y enlace a términos.
  - Resto (rol, interés, contexto) como paso 2 opcional o campo colapsado “Cuéntanos más (opcional)”.
  - Mantener honeypot y rate limit existentes; errores inline con `aria-live`; éxito con expectativa real: qué sigue, desde qué correo y en qué plazo (sólo si existe SLA real).
  - No prometer respuesta inmediata si no hay equipo cubriendo.
- **Decisión requerida:** aprobar reducción de campos y texto de consentimiento.

### P1.2 Fallo parcial de consentimiento de correo invisible al usuario
- **Hallazgo:** `api/verticals/lead/route.ts` registra lead y luego llama a `/api/v1/public/email-consent`; si esa segunda llamada falla, responde `ok: true` con `emailConsent: false`. El usuario ve éxito pero no entra a la secuencia de correo.
- **Ajuste propuesto:** reintento con idempotencia (o cola/outbox) y log/aviso al equipo cuando `emailConsent=false`; no devolver éxito silencioso sin al menos registrar la incidencia. Medir tasa de fallo antes/después.

### P1.3 Página de prueba 72 h con jerga interna
- **Hallazgo:** `apps/dashboard/src/app/hermes/experience/ExperienceClient.tsx` usa “Tenant Soberano”, “Knowledge Vault Soberano”, “fail-closed gate”, “ledger de créditos”, “canales de distribución autónoma”, “Infraestructura Real · Cero Simulación” y selector `trialTier` (`SOFTWARE_ONLY`/`MEDIA_ENABLED`) expuesto al usuario.
- **Ajuste propuesto:** copy orientado a resultado (“Tu espacio de prueba con Hermes + Growth durante 72 horas, sin tarjeta”), explicar qué incluye y qué pasa con tus datos al terminar, reducir jerga, ocultar decisión técnica de tier (default claro) o traducirla a lenguaje comercial, y un solo CTA. Mantener el aprovisionamiento real intacto.
- **Decisión requerida:** confirmar si el trial debe seguir ofreciendo 2 tiers visibles o uno solo por defecto.

### P1.4 CTAs y siguiente paso
- **Hallazgo:** Hermes/Growth primario “Probar 72 horas gratis” → `dash.pandoras.finance/hermes/experience`; RWA “Solicitar diagnóstico” → `#contacto`. El header usa etiqueta fija (“Diagnóstico”/“Probar 72 h”) distinta del copy del hero. No hay enlace directo a WhatsApp ni agenda en la landing.
- **Ajuste propuesto:** unificar etiquetas con `primaryCta.label`; añadir bloque “¿Qué pasa si pides diagnóstico?” (3 pasos); evaluar botón WhatsApp (sólo si se define horario/respuesta y consentimiento) usando el canal de Hermes; en RWA ofrecer también “ver cómo opera” y caso; añadir microcopy de privacidad junto al CTA.
- **Decisión requerida:** ¿agregamos CTA de WhatsApp con el número maestro de Hermes y horario definido?

### P1.5 Enlaces internos y medición de atribución
- **Hallazgo:** los artículos AEO nuevos no están enlazados desde las landings; el formulario captura UTMs de la URL y los manda al lead, pero no hay cookie de primer toque ni eventos de vista/submit en el sitio.
- **Ajuste propuesto:** bloques “Sigue leyendo” en cada vertical hacia `/aprendizaje/...`; guardar primera fuente/UTM en cookie (30 días) y primer toque en metadata del lead sin sobrescribir con visitas posteriores; medir `landing_view` y `lead_submit` del lado servidor con fuente (sin instalar Meta Pixel hasta que exista Business/Dataset y decisión).

---

## P2 — Crecimiento (SEO/AEO y contenido)

1. **Siguiente tanda AEO** (4 piezas ES/EN): RWA/Deal Room (qué revisar antes de tokenizar), transparencia de costos en infraestructura comercial, WhatsApp/Hermes con autorización humana, y cierre/onboarding de clientes (aceptación, firma, pago, alta). Ya existe la colección `AEO_ARTICLES` y la ruta `/[lang]/aprendizaje/[slug]`.
2. **Schema/SEO:** revisar que cada vertical tenga FAQPage + Service/SoftwareApplication con datos actualizados; añadir `Organization` con `sameAs` a cuentas oficiales verificadas; mantener `llms.txt` actualizado; confirmar que `sitemap` refleja sólo URLs canónicas tras P0.2/P0.3.
3. **Rendimiento y accesibilidad:** medir Core Web Vitals reales (no estimados) antes de tocar; revisar contraste del tema oscuro, foco visible, labels/aria en formularios, `lang` correcto en rutas `[lang]` (hoy el layout raíz usa `lang="es"` fijo).
4. **Prueba social y confianza:** añadir bloque de gobernanza/seguridad/aviso de riesgos con lenguaje claro; no inventar logos, testimonios ni cifras.
5. **Caso y demo:** página de caso S'Narai sólo con permiso y evidencia verificada; demo en video con datos QA etiquetados.

---

## Orden de ejecución propuesto (por partes, con tu validación)
1. **Tanda 1 (P0):** precios Growth + EN/canonical + `/v3` y home + poda de detalle técnico + caso S'Narai. Validación: `tsc`, build, smoke HTTP/HTML de las rutas, sitemap.
2. **Tanda 2 (P1):** formulario reducido + manejo consentimiento + copy de `/hermes/experience` + CTAs/enlaces AEO.
3. **Tanda 3 (P2):** siguiente tanda AEO + schema + medición de atribución.

## Preguntas concretas para validar antes de ejecutar
1. ¿Precios vigentes de Growth OS: **$249/$599** (registro) o **$299/$699** (landing)?
2. ¿Verticales en inglés: traducimos completos (A) o canonicalizamos a `/es` mientras tanto (B)?
3. ¿Home nueva umbrella y `/v3`: redirect 301, página legacy aislada o se mantiene? ¿Qué hacemos con `/invest` y `/activos`?
4. ¿Está bien mover todo el detalle técnico (Identity/Policy/EIP-712/IPFS/HMAC) a docs y dejar sólo outcomes en las landings?
5. ¿Caso S'Narai: hay permiso y qué cifras actuales autoriza a publicar?
6. ¿Formulario reducido a 3 obligatorios + opcionales colapsados? ¿CTA de WhatsApp con horario?

---

## Anexo — Decisiones validadas y ejecución (2026-12-18)

### Decisiones del Fundador
1. **Precio:** se queda en **$299 / $699** y se **unifica la suscripción**: Hermes y Growth se contratan juntos en un solo plan; Enterprise es a medida por contacto. No se venden por separado.
2. **Idiomas:** ambos (ES/EN) obligatorios en verticales; metadata, canonical/hreflang y contenido traducidos.
3. **Home:** se conserva la home actual como principal (identidad enigmática oscura). No se crea nueva home umbrella. Se unifican las landings verticales con esa identidad y se habilita modo claro/oscuro en ellas. `/v3` se sanitiza pero sigue siendo la home principal indexable (con canonical `/v3` y entrada en sitemap).
4. **Público vs interno:** se implementa la separación de la sección “Qué comunicar” (`docs/PUBLICO-VS-INTERNO-QUE-COMUNICAR.md`).
5. **Caso S'Narai:** se retira de las landings sin permiso/cifras; se reemplaza por bloque “Fase fundadora” (fase que abrirá permisos, gastos y casos).
6. **Formulario:** reducido a Nombre + Correo de trabajo + Empresa/Proyecto (obligatorios) y WhatsApp opcional; rol/interés/contexto colapsados; consentimiento explícito; CTA de WhatsApp aprobado.

### Implementado (código de sitio, `saaspandoras main`)
- `apps/nextjs/src/lib/verticals/content.ts` — contenido bilingüe ES/EN para Hermes, Growth y RWA; planes unificados Hermes+Growth ($299/$699/Enterprise A medida); copy público-seguro; sin caso S'Narai; enlaces a aprendizaje.
- `apps/nextjs/src/components/marketing/verticals/VerticalLanding.tsx` + `LandingThemeToggle.tsx` — diseño alineado a la identidad oscura de Pandora's, modo claro/oscuro, labels bilingües, CTA WhatsApp, bloque de lectura AEO.
- `apps/nextjs/src/components/marketing/verticals/LeadForm.tsx` — formulario reducido, campos opcionales colapsados, cookie first-touch (`pandoras_ft`, 30 días), errores accesibles, tracking `landing_view`/`lead_submit`.
- `apps/nextjs/src/app/api/verticals/lead/route.ts` — fallback de first-touch cookie, reintentos de consentimiento (3 intentos), alerta estructurada si falla, `emailSequencePending`.
- `apps/nextjs/src/app/api/verticals/track/route.ts` — endpoint server-side de eventos de landing (log estructurado, sin PII, rate limit).
- `apps/nextjs/src/app/[lang]/{hermes,growth,rwa}/page.tsx` — metadata, keywords, canonical/hreflang y JSON-LD por idioma.
- `apps/nextjs/src/app/layout.tsx` — schema `Organization` + `WebSite`.
- `apps/nextjs/src/app/v3/page.tsx` + `layout.tsx` + `sitemap.ts` — `/v3` sin actividad simulada, sin S'Narai ni promesas de urgencia; conserva `index, follow`, canonical `/v3` y entrada en sitemap (es la home principal actual).
- `scripts/local/content-studio/` — Content Studio local con auto-refresh (15 s) y pestaña de Pendientes.

### Implementado (dashboard, `dulse merge/prod-sync`)
- `apps/dashboard/src/app/pricing/page.tsx` — dos líneas: Pandora's Hermes + Growth (Starter $299, Growth $699, Enterprise a medida) y RWA; copy de suscripción unificada.
- `apps/dashboard/src/lib/billing/subscription.ts` + tests — el fee colapsa HERMES + GROWTH_OS en una sola línea `PANDORAS` al precio del bundle (tier mayor entre ambos); otros productos siguen sumando. Tests 18/18.
- `apps/dashboard/src/app/api/v1/growth/billing/create-intent/route.ts` — intents a $299/$699 con título Hermes + Growth.
- `apps/dashboard/src/app/hermes/experience/ExperienceClient.tsx` — copy orientado a resultado, sin jerga interna, sin selector de tier visible (default `MEDIA_ENABLED`).

### Pendiente / fuera de esta ronda
- **Contenido AEO de la siguiente tanda** (4 piezas ES/EN): diferido a la fase de creación de contenido, junto con redes (estructura creada en `content/`).
- **Deploy:** pendiente de autorización explícita; incluye sitio (`saaspandoras main`) y dashboard (`dulse merge/prod-sync`), además del fix de recordatorios LinkedIn y bienvenida custom de Hermes/Annie.
- **Caso S'Narai y cifras:** se publicarán cuando exista permiso y verificación de la fase fundadora.

### Cierre de gaps no bloqueantes (2026-12-18, segunda pasada)
- **Registro de producto:** `GROWTH_OS.pricing` alineado a $299/$699 en `packages/shared/src/platform/product-registry.ts` y `dist` reconstruido (`SKIP_DTS=1 bun run build`). Ya no quedan precios 249/599 para Growth.
- **Tracking persistente:** nueva tabla `landing_events` (aditiva, creada en DB) + endpoint `apps/dashboard/src/app/api/v1/public/landing-events/route.ts`; `/api/verticals/track` reenvía los eventos con UTM de primer toque (sin PII) y mantiene log de respaldo.
- **`<html lang>`:** `HtmlLangSync` sincroniza el `lang` con el locale de la ruta (`es/en/ja/ko/zh`).
- **Tema claro en home:** `globals.css` separa variables `:root` (claro) y `.dark` (oscuro); `ThemeToggle` agregado al `NavBar`. El default sigue siendo oscuro.
- **Blog público:** `/es/blog` y `/en/blog` daban 307→login y 404 en sitemap; se agregó `blog` a `publicRoute` en `middleware.ts` (sitemap queda válido tras deploy).
- **AEO/GEO:** `x-default` agregado a alternates de artículos; `image`/`publisher.logo` en `Article`; `llms.txt` ampliado con enlaces EN y planes unificados; nuevo `public/llms-full.txt` con contexto completo.
- **Sitemap/SEO audit:** 27 URLs de `pandoras.finance/sitemap.xml`; detectadas y corregidas las 2 únicas no-200 (`/es/blog`, `/en/blog`). Sitemap de dash: 30 URLs, todas 200 (0 errores; 30 warnings de GSC sin detalle, no bloqueantes).

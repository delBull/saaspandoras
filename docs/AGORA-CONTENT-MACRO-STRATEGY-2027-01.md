# Agora — Estrategia macro de contenido 2027-01

**Estado:** propuesta de trabajo para producción de contenido (Marco produce; este documento es guion, sistema y copy base).
**Objetivo inmediato:** lanzamiento de Agora iOS (App Store / TestFlight) + activación de los tenants Forge OS, Rabbitty y Ark dentro del marketplace, sin mezclar marcas ni prometer lo que no existe.
**Base de análisis (solo lectura):**
- Forge OS: `~/Documents/Company/ForgeFitnessExpoClean/forge-os/public/llms.txt`, `manifest.json`, `assets/updates`, `social/keyart`, `social/burena-audio`, `audio`, `nivel`.
- Rabbitty: `~/Documents/Company/Rabbitty/dApp/updates/*.md` (2.5, admin móvil, operación, panel renovado, README).
- Ark: `~/Documents/Company/Harmony/Ark/app/README.md`, `docs/ESTADO-2026-12-06.md`, `docs/ARQUITECTURA-ARK-PLATAFORMA.md`, `docs/MODELO-KITS.md`, `docs/ARK-SHOP.md`, `docs/INVESTOR-MEMO.md`, `docs/ONBOARDING-ESTRATEGIA.md`.

> Regla editorial: **Agora es la infraestructura/marketplace; cada app tenant conserva su marca, su voz y su promesa.** No se presenta un tenant como si fuera Pandora's ni se vende un producto de otro tenant como propio. Toda cifra o claim debe salir de la ficha, documento o dato real; si no existe: `UNKNOWN` y no se publica.

---

## 0. Respuesta corta a las preguntas de negocio

### 0.1 ¿Qué tipo de tenant es cada app?

| App | Qué es en realidad | Tipo de tenant Agora | Vertical de catálogo propuesta | Product nature propuesta | ¿RWA hoy? |
|---|---|---|---|---|---|
| **Agora** | Marketplace curado + app iOS/TMA/web + wallet/PBOX + Hermes | Plataforma (umbrella, no tenant) | — | — | No aplica |
| **S'Narai** | Proyecto inmobiliario real con participación fraccionada y evidencia documental | Tenant RWA | `RWA_REAL_ESTATE` | `FRACTIONAL_RIGHT` | **Sí**, el único RWA real hoy |
| **Forge OS** | Sistema operativo de entrenamiento híbrido para atletas, coaches y boxes; programación, ejecución, memoria, CORTEX y explorador de coaches con Stripe + 10 % solo si cobra | Tenant SaaS + marketplace vertical | `SAAS_SOFTWARE` | `ACCESS_LICENSE` (o `B2B_SERVICE` para boxes/coaches) | **No hoy** |
| **Rabbitty** | Sistema operativo para restaurantes/comercios: POS, cajas, inventario, recetas, reservas, lealtad, membresías, reportes, panel web/iPad/móvil, kiosko QR, menú TV, Bunz y rieles de cobro | Tenant SaaS B2B / comercio | `SAAS_SOFTWARE` | `B2B_SERVICE` (implementación/operación) | **No hoy** |
| **Ark (Ark App / Harmony Ark)** | Plataforma multi-tenant de rescate y bienestar animal: Arkers, expediente del animal, roles, RLS, adopción, apadrinamiento, Ark Shop, tesorería HP, HAF bloqueado por legal | Tenant SaaS + red ciudadana + impacto | `SAAS_SOFTWARE` para organizaciones; segunda ficha `COMMUNITY_MEMBERSHIP` si se abre la cara ciudadana | `B2B_SERVICE` para refugios/clínicas/municipios; `MEMBERSHIP_PASS` o `PRODUCT_OFFER` para apadrinamiento/shop | **No hoy** |

### 0.2 ¿Los metemos todos a RWA?

**No.** RWA no es una etiqueta de marketing; exige activo real identificable, derechos jurídicos, flujo verificable y estructura legal. Hoy solo **S'Narai** califica.

- **Forge**: SaaS y marketplace de coaching. RWA potencial solo si en el futuro se estructura un vehículo legal para ingresos por cobro de coaches/boxes con contratos y auditoría. Hoy: `SAAS_SOFTWARE`.
- **Rabbitty**: POS + comercio + membresías + Bunz. No es activo real fraccionado; es infraestructura operativa. RWA futuro solo con factoraje/recibos o revenue-share legalmente constituido; **no publicar como RWA**.
- **Ark**: impacto real y tesorería, pero **HAF está bloqueado por legal** (1 HAF = 100 MXN en Polygon, sujeto a decisión legal); HP = 1 MXN es tesorería operativa, no token de inversión. Hoy: `SAAS_SOFTWARE`/`B2B_SERVICE`; cara ciudadana como `COMMUNITY_MEMBERSHIP` solo cuando exista producto y consentimiento. RWA/impact-finance únicamente con vehículo legal y contratos reales.
- **Regla de catálogo:** si una app no cumple el checklist RWA (documento de propiedad, derecho exigible, flujo verificable, custodia, legal, riesgo divulgado), se publica como SaaS/servicio/membresía, nunca en `RWA_REAL_ESTATE`.

### 0.3 ¿Cómo se meten las 3 apps al juego?

1. **Agora como capa de descubrimiento y confianza**, no como dueña de las apps: ficha curada por tenant, evidencia, CTA al portal/registro del tenant y UTM.
2. **Cada tenant entra con su propia ficha y su propia voz**. Agora hace *tenant spotlight* etiquetado; no reescribe la marca.
3. **Hermes como capa de orientación** (no autoriza, no cobra, no ejecuta): explica qué hace cada tenant, a quién sirve, cómo empezar y deriva al humano/portal.
4. **Growth como capa de pipeline y seguimiento** con consentimiento: lead → calificación → handoff al tenant → métrica de origen.
5. **No fusionar identidades, ledgers ni pagos ahora**: Forge usa Stripe; Rabbitty usa Stripe/rieles y Bunz cerrado; Ark usa tesorería HP/HAF bloqueado. Agora usa wallet/PBOX. Mezclarlos sin diseño legal sería deuda y riesgo. La integración correcta es por contrato de tenant y tracking, no por base de datos compartida.
6. **Rabbitty queda fuera de redes sociales** por decisión del fundador: su juego es Google/SEO/AEO, LinkedIn B2B, email/WhatsApp con consentimiento, alianzas y Hermes cerrador. No se produce contenido social de Rabbitty.

### 0.4 Duplicación detectada entre los 4 repos

| Capacidad | Forge | Rabbitty | Ark | Agora | Decisión editorial/operativa |
|---|---|---|---|---|---|
| Identidad/auth | propia | propia | propia (JWT/RLS) | Core Agora | No unificar código ahora; sí usar Agora como descubrimiento y medir origen |
| Wallet/pagos | Stripe coaching | Stripe/POS/Bunz | thirdweb/HP/HAF | thirdweb/PBOX/Base | Separar rieles; no presentar PBOX como moneda de los tenants |
| IA/asistente | CORTEX (coaching) | Bunzy (soporte interno) | IA de apoyo (OpenAI) | Hermes | Hermes no reemplaza a CORTEX/Bunzy; puede ser capa de entrada al tenant |
| Growth/CRM | no visible en public | panel clientes/campañas | portal/tesorería | Growth OS + Hermes | Growth de Agora captura y mide; el tenant cierra en su canal |
| Contenido/social | keyart + audio + social | fuera de social | fuerte narrativa de impacto | marca umbrella | Tres carriles separados: Agora, tenant, founder |
| Marketplace | coaches | ofertas/lealtad | Ark Shop | Agora | Agora es el marketplace curado; los marketplaces internos siguen siendo del tenant |

**Lectura:** los repos no compiten entre sí; son **verticales independientes con capabilities repetidas**. La oportunidad no es fusionarlos, es hacer que Agora los conecte sin convertirlos en una sola app. El riesgo es la fragmentación de identidad y de métricas; se resuelve con UTM + leads consentidos + Hermes, no con un login único forzado.

---

## 1. Objetivo y métricas

### 1.1 Objetivo de negocio (2027 Q1)
1. **Instalar y activar Agora iOS** (TestFlight → App Store) con una persona que entienda en menos de 60 segundos: qué es, por qué es curado y cómo empezar.
2. **Activar wallet/PBOX sin fricción** (guest → login Apple/Google/email OTP → avatar → wallet).
3. **Hacer de Agora el lugar donde se descubre el ecosistema**: S'Narai (RWA) + Forge + Rabbitty + Ark, cada uno en su categoría real.
4. **Capturar leads de builders/tenants y de interés por ofertas** con consentimiento y origen medible.
5. **Aprender con datos** qué tenant y qué formato atraen usuarios reales (sin comprar alcance ni inventar métricas).

### 1.2 North Star y métricas por etapa

| Etapa | Métrica | Cómo se mide | Meta inicial (hipótesis, no promesa) |
|---|---|---|---|
| Alcance | Retención 3 s / vistas | IG/FB/YouTube/TikTok insights + UTM | baseline en semana 1; no fijar vanity |
| Interés | Visitas a landing/App Store / clics UTM | Analytics/UTM | medir por pieza, no global |
| Activación | Instalación → guest → login → wallet | eventos de app + `/api/v1/me/pbox/summary` | embudo por paso |
| Retención | D1/D7, sesiones con Hermes, favoritos | eventos app / Core | experimentar 4 semanas |
| Conversión tenant | Leads calificados (builder/tenant, Forge coach, Rabbitty demo, Ark org/aportante) | Growth CRM/UTM/keyword | costo y calidad por canal |
| Referido | Invitaciones `referrals/my` | Core | medir % de activados |
| Confianza | Cuentas eliminadas sin error, reclamos confirmados on-chain | API/ledger | control de integridad |

> Todo resultado no disponible se marca `UNKNOWN` o `N/D`; no se rellena con supuestos.

---

## 2. Audiencias

| Segmento | Dolor / deseo | Qué le sirve de Agora | Tenant que le habla |
|---|---|---|---|
| Explorador digital (App Store, redes) | “No sé qué apps/proyectos son reales y cuáles son humo” | Curaduría humana + evidencia + demo corta | Agora + todos |
| Inversionista/operador RWA | “Quiero ver evidencia antes de decidir” | Ficha, evidencia, whitepaper, contrato | S'Narai |
| Builder/tenant | “Quiero distribuir mi app/proyecto” | Publicar ficha, due diligence, alcance | Agora para builders |
| Coach/box/atleta híbrido | “Entreno sin sistema y no veo progreso” | Programación + ejecución + memoria + coach | Forge OS |
| Dueño de restaurante/gerente | “Opero con 3 sistemas y pierdo dinero” | POS + inventario + reportes + lealtad + admin móvil | Rabbitty |
| Refugio/clínica/municipio/rescatista | “Mi operación vive en WhatsApp y cuadernos” | Expediente, roles, trazabilidad, Shop, tesorería | Ark |
| Aportante/voluntario/adoptante | “No sé a dónde va mi aportación” | Caso real, apadrinamiento, impacto verificable | Ark (cara ciudadana) |
| Comunidad cripto/wallet | “No quiero frase semilla, quiero algo simple” | Login Apple/Google/OTP + Face ID + wallet embebida | Agora |
| Prensa/aliado B2B | “¿Qué está construyendo Pandora's?” | Marco founder + casos con evidencia | Marco + Agora umbrella |

---

## 3. Arquitectura narrativa (storytelling y creatividad)

### 3.1 Tesis central
> **“Un ecosistema no es una lista de apps; es un lugar donde cada cosa tiene evidencia, dueño y siguiente paso.”**

Agora no vende “la app que lo hace todo”. Vende **criterio**: curaduría humana, cuentas sin fricción, wallet sin frase semilla y un asistente que no ejecuta nada sin ti.

### 3.2 Territorios narrativos (pilares)

| Pilar | Idea | Prueba que se muestra | Tenant |
|---|---|---|---|
| **Evidencia** | “Antes de participar, mira el papel” | Ficha, whitepaper, contrato, evidencia | S'Narai / Agora |
| **Sistema** | “Tu operación no necesita más héroes, necesita un sistema” | Pantalla real del producto, antes/después de una operación | Forge / Rabbitty / Ark |
| **Fricción cero** | “Tu wallet no debería pedirte una frase semilla” | Onboarding Apple/Google/OTP + Face ID | Agora |
| **Personas** | “Detrás del sistema hay un coach, un rescatista, un dueño de restaurante” | Historia real con consentimiento | Forge / Ark / Rabbitty |
| **Umbrella** | “Pandora's construye infraestructura para lo que viene: IA, sistemas, activos reales” | Founder + arquitectura sin datos internos | Marco / Agora |

### 3.3 Modos creativos (extensión de `MODOS-DE-CONTENIDO.md`)

| Modo | Uso Agora | Gancho tipo | Duración |
|---|---|---|---|
| **demo real** | pantalla real + reacción, sin stock | “Esto es lo que pasa cuando conectas X” | macro 60–180 s; micro 12–25 s |
| **contraste** | “lo que crees vs. lo que es” | “No es una app store…” | 20–35 s |
| **documento/pregunta** | evidencia RWA/S'Narai | “¿Quién administra…?” | 12–40 s |
| **lugar** | Bahía de Banderas / Puerto Vallarta, Ark, restaurantes locales | “La calle no espera” | 30–45 s |
| **founder build-in-public** | Marco muestra una decisión real sin filtros | “Así decidí…” | macro 90–180 s |

### 3.4 Las tres marcas / carriles (no mezclar)
- **Agora (umbrella):** marketplace curado, wallet/PBOX, Hermes, tenants; voz directa, cínica pero optimista, sin promesas financieras.
- **Tenant (Forge / Rabbitty / Ark / S'Narai):** su nombre, su audiencia, su evidencia; Agora sólo hace spotlight con etiqueta clara.
- **Marco — The Systems Builder:** primera persona, build in public, decisiones y aprendizajes; no es el canal de la empresa.

---

## 4. La estrategia triangular (macro → micro → conversión)

```
                 ┌─────────────────────────────┐
                 │  VÉRTICE A · MACRO (ancla)  │
                 │  Una tesis/historia/demo    │
                 │  60–180 s · 1 por semana    │
                 └─────────────┬───────────────┘
        3–5 cortes distintos  │  hooks, subtítulos y formatos propios
        (nunca el mismo corte │  por plataforma
         dos veces en la misma│
         plataforma)           ▼
                 ┌─────────────────────────────┐
                 │  VÉRTICE B · MICROS (canal) │
                 │  3 cortes · 1 carrusel ·    │
                 │  1 post X/LinkedIn · 1     │
                 │  historia/estado WhatsApp   │
                 └─────────────┬───────────────┘
                               │  un solo CTA medible
                               ▼
                 ┌─────────────────────────────┐
                 │  VÉRTICE C · CONVERSIÓN     │
                 │  App Store / landing /     │
                 │  Hermes / lead magnet /     │
                 │  demo tenant con UTM        │
                 └─────────────┬───────────────┘
                               │  dato real (click, lead, activación)
                               └────────── vuelve al próximo macro
```

### 4.1 Reglas del triángulo
1. **Un macro por semana** (pieza madre de 60–180 s; puede ser entrevista, demo real, caso, founder). Se graba/edita una vez y se agota en cortes.
2. **3 micros por macro** (máximo 3 derivados por plataforma), cada uno con **hook distinto**, entrada distinta, subtítulo distinto y **un solo CTA**.
3. **Nunca dos cortes del mismo clip en la misma plataforma.** Si no hay suficiente material nuevo, no se publica; se guarda.
4. **Un activo de conversión por macro** (una landing, una ficha de tenant, un checklist, un keyword de Hermes o App Store con UTM).
5. **El micro no es un recorte perezoso:** debe entenderse sin el macro, con primera frase autocontenida.
6. **Medición:** cada activo lleva UTM + keyword + origen; el dato de la semana decide el siguiente macro (loop cerrado).

### 4.2 Triángulo de ecosistema (cuatro apps)
- **Agora ↔ Tenant ↔ Marco.** Cada semana: 1 macro Agora/ecosistema + 1 spotlight de tenant (con su voz) + 1 pieza founder (build in public).
- Agora no compite con Forge/Rabbitty/Ark: **los presenta**. El CTA de un spotlight puede ir al tenant o a Agora según objetivo; nunca dos CTA compitiendo.
- **Forge** y **Ark** entran a redes sociales como tenants con contenido propio/labeled spotlight. **Rabbitty** no tiene carril social: entra por SEO/Google/B2B/email/Hermes/Growth.
- S'Narai permanece como caso RWA con su propia voz; Agora amplifica con “tenant spotlight” y evidencia.

---

## 5. Ejes de contenido por app (qué se publica y qué no)

### 5.1 Agora (app iOS / marketplace)
- **Sí:** App Store/TestFlight, curaduría, login sin fricción, wallet/PBOX como utilidad, Hermes de sólo lectura, cómo publicar una app, historias de tenants con evidencia, perfil/avatar, referidos, privacidad/eliminación de cuenta.
- **No:** promesas de rendimiento/precio PBOX, “invierte” en PBOX, métricas inventadas, mostrar tokens/llaves, datos internos de tenants, screens con datos privados.
- **Keywords:** marketplace curado de apps, activos reales, apps verificadas, wallet sin frase semilla, PBOX utilidad, Hermes asistente, publicar app en marketplace, RWA México (con contexto S'Narai).
- **Channels:** IG/TikTok/YouTube Shorts (Agora + founder), X threads, LinkedIn página/founder, App Store, newsletter/WhatsApp consentido, AEO/SEO.

### 5.2 Forge OS (tenant SaaS Fitness)
- **Sí:** sistema de entrenamiento híbrido, programación multi-semana, ejecución con timer/log, memoria de PRs, CORTEX, explorador de coaches gratis (10 % solo si cobra), boxes, calculadora de nivel (`/nivel`), Forja Técnica.
- **No:** RWA, promesas de transformación física, métricas de coaches sin permiso, “garantizado”.
- **Keywords:** app entrenamiento híbrido, software para boxes CrossFit, programación de fuerza, coach online México, calcular nivel fitness, explorador de coaches, CORTEX fitness.
- **Social:** IG/TikTok/YouTube con keyart/audio propios (Ronin/Wolf/Warrior/Scholar, Burena), clips de entrenamiento real.
- **Hermes:** explica qué es Forge, a quién sirve, cómo publicar perfil de coach, cómo usar `/nivel`; deriva al portal.
- **Growth:** lead magnet calculadora de nivel/Forja Técnica → email/WhatsApp consentido → coach/box pipeline.

### 5.3 Rabbitty (tenant SaaS restaurantes) — **sin redes sociales**
- **Sí:** SEO/Google (búsquedas de dueños de restaurante), LinkedIn B2B, email/WhatsApp con consentimiento, casos reales, demos del panel/POS, calculadora de costo operativo, comparativas, Hermes cerrador, Growth pipeline.
- **No:** contenido social de marca, reels, TikTok, IG (decisión del fundador); no inventar cifras de ventas/ahorro.
- **Keywords:** sistema POS para restaurantes México, software para restaurantes, control de inventario restaurante, recetas y costos, punto de venta restaurante, membresías restaurante, lealtad restaurante, menú digital QR, kiosko QR, admin móvil restaurante.
- **Hermes:** responde “¿qué hace Rabbitty?”, “¿cuánto cuesta?”, “¿puedo migrar mi menú?”, “¿cómo funciona Bunz?”, “¿cómo agendo demo?”; califica y handoff humano; no cotiza ni promete sin tenant.
- **Growth:** pipeline B2B por ciudad/vertical, seguimientos, reactivación, partner/reseller.

### 5.4 Ark (tenant SaaS bienestar animal + red ciudadana)
- **Sí:** reportes ciudadanos, Arkers (notificador/conductor/veterinario/Ark Bird/apadrinamiento), expediente del animal, trazabilidad, refugios/clínicas/municipios, Ark Shop, transparencia de tesorería (HP = MXN, nunca promesa de inversión), pilot Bahía de Banderas.
- **No:** decir RWA/HAF invertible (HAF bloqueado por legal), prometer pagos/ingresos a Arkers, exponer datos personales ni casos sensibles sin consentimiento, imágenes explícitas o morbosas, explotar animales.
- **Keywords:** app rescate animal, adoptar perro Bahía de Banderas, refugio de animales software, voluntariado animal, apadrinar perro, reportar animal calle, Ark Shop mascotas, software para clínicas veterinarias.
- **Social:** IG/TikTok/YouTube Shorts con historias reales y consentimiento; documental corto macro (rescate, adopción, Arkers).
- **Hermes:** cómo reportar, qué hace un Arkers, cómo apadrinar, cómo registra una organización, explicar Ark Shop; nunca da diagnóstico veterinario ni promete adopción.
- **Growth:** lead de organizaciones/municipios/patrocinadores/aportantes; seguimiento consentido; métricas de impacto.

### 5.5 S'Narai (tenant RWA real estate — existente)
- Se respeta su política vigente: sin precios/rendimientos/inversión garantizada; evidencia documental; audiencia compradores informados; IG/X/WhatsApp/Telegram/Discord con su voz. Agora sólo hace spotlight etiquetado y deriva a ficha.

---

## 6. Guiones y copy listo para producir

> Formato: **macro** (60–180 s vertical 9:16, subtítulos quemados, audio licenciado propio o voz de Marco). Cada macro tiene 3 micros, un carrusel/post y un activo de conversión. Los timecodes son plantilla de edición; Marco decide tomas finales. No hay cifras inventadas: donde falta dato va `[DATO REAL]`.

### MACRO 1 — Agora / Lanzamiento: “No es una app store. Es una sala de curaduría.”
**Duración:** 90–120 s · **Canal fuente:** IG/FB/YouTube Shorts · **Objetivo:** App Store install + login.

| Tiempo | Visual | Voz / texto en pantalla |
|---|---|---|
| 0:00–0:03 | Pantalla real de Home de Agora, scroll lento; corte seco | **“No es una app store.”** |
| 0:03–0:10 | Tres fichas en pantalla, una con evidencia RWA | “Es el lugar donde apps y activos reales se miran antes de creer.” |
| 0:10–0:25 | Curaduría: nota/due diligence/verificación (sin datos privados) | “Curación humana primero. Métricas después.” |
| 0:25–0:45 | Onboarding: Apple/Google/email OTP + Face ID + wallet | “Entras con Apple, Google o correo. Sin frase semilla. Tu wallet se crea contigo.” |
| 0:45–1:05 | Perfil: avatar, preferencias ES/EN, moneda, referidos | “Tu perfil, tus reglas: idioma, moneda, avatar, privacidad.” |
| 1:05–1:25 | Hermes: pregunta real en pantalla | “Hermes te orienta. Lee información pública y nunca mueve tu dinero.” |
| 1:25–1:40 | Cierre: “Agora. By Pandora's.” + App Store | **“Descárgala. Mira antes de participar.”** |

**3 micros:**
1. `0:00–0:18` “No es una app store” → CTA `Comenta AGORA` / App Store.
2. `0:25–0:40` “Tu wallet no necesita frase semilla” → CTA `Prueba Agora`.
3. `0:45–1:00` “Tu perfil, tus reglas (ES/EN, moneda, privacidad)” → CTA guardar/App Store.

**Copy post:** `No es una app store. Es una sala de curaduría para apps y activos reales. Curación humana, wallet sin frase semilla y Hermes de sólo lectura. Agora ya está en App Store. #Agora #Pandoras #MarketplaceCurado`
**Activo de conversión:** App Store con `utm_content=macro-agora-01` + keyword `AGORA` en Hermes.

### MACRO 2 — Forge OS: “El atleta que entrena sin sistema”
**Duración:** 90–120 s · **Canal fuente:** IG/TikTok/YouTube (Forge) + Agora spotlight · **Objetivo:** coach/box/atleta → ficha Agora + `/nivel` + explorador de coaches.

| Tiempo | Visual | Voz / texto |
|---|---|---|
| 0:00–0:03 | Pizarra llena de rutinas / notas en el celular | **“Tres apps, dos cuadernos y ningún plan.”** |
| 0:03–0:15 | Cambio a pantalla Forge: programa multi-semana; timer/log real | “Un sistema: programa, ejecuta, registra.” |
| 0:15–0:35 | Memoria de PRs / benchmarks / historial (sin datos privados) | “Tu memoria de entrenamiento no vive en tu cabeza.” |
| 0:35–0:55 | CORTEX/Forge Coach explicando adaptación (pantalla demo) | “La IA propone; tú y tu coach deciden.” |
| 0:55–1:15 | Explorador de coaches / perfil de coach | “Publicar tu perfil de coach es gratis. Forge cobra 10 % solo cuando cobras.” |
| 1:15–1:35 | Cierre: nivel, Forja Técnica, App Store | **“Entrena con sistema. Forge OS.”** |

**3 micros:**
1. `0:00–0:15` “Tres apps, dos cuadernos…” → CTA `Comenta NIVEL` (calculadora `/nivel`).
2. `0:15–0:35` “Tu PR no es una anécdota” → CTA ficha Forge en Agora.
3. `0:55–1:15` “Publicar tu perfil de coach es gratis” → CTA `/coaches`.
**Copy:** `No necesitas más disciplina; necesitas un sistema. Forge OS conecta programación, ejecución, memoria y coaching. Publicar como coach es gratis; 10 % solo si cobras. #ForgeOS #EntrenamientoHibrido`
**Activo:** ficha Agora + `https://forgeos.fitness/nivel` + UTM.

### MACRO 3 — Rabbitty: “El restaurante que opera con tres sistemas” (B2B, sin redes sociales)
**Duración:** 120–150 s · **Uso:** demo LinkedIn/email/landing/YouTube B2B, no reels sociales · **Objetivo:** demo/lead calificado.

| Tiempo | Visual | Voz / texto |
|---|---|---|
| 0:00–0:05 | Split screen: POS viejo + hoja de Excel + WhatsApp | “Tres sistemas para operar un restaurante. Y ninguno te dice cuánto ganaste hoy.” |
| 0:05–0:25 | Panel Rabbitty real: resumen operativo, KPIs, dinero y contabilidad | “Una sola operación: pedidos, caja, inventario, reservas.” |
| 0:25–0:55 | Admin móvil: pedidos, catálogo, inventario, reservas | “El dueño ve el día desde el teléfono; la sucursal se valida en servidor.” |
| 0:55–1:20 | Rieles de cobro con desglose real (mostrar pantalla sin datos sensibles) | “Sabes cuánto retiene Rabbitty, cuánto cobra el procesador y cuánto te llega.” |
| 1:20–1:45 | Lealtad/membresías/Bunz/menú TV/kiosko QR | “Lealtad y membresías dentro del mismo sistema.” |
| 1:45–2:10 | Cierre | **“Si operas con tres sistemas, agenda un diagnóstico.”** |

**Cortes B2B (no sociales):**
1. `0:00–0:20` “Tres sistemas, un solo dueño cansado” → LinkedIn/email → demo.
2. `0:25–0:50` “El admin móvil que sí valida la sucursal” → LinkedIn/Google Ads.
3. `0:55–1:15` “Rieles de cobro sin letras chiquitas” → landing/AEO.
**Copy LinkedIn/landing:** `Rabbitty no vende un POS: ordena la operación completa del restaurante. Pedidos, caja, inventario, reservas, lealtad y reportes en un panel web, iPad y móvil.` **CTA:** `Solicita diagnóstico de operación (20 min)`.
**Keyword:** `software para restaurantes México`, `sistema POS restaurante`, `control de inventario restaurante`.

### MACRO 4 — Ark: “La calle no espera”
**Duración:** 120–180 s · **Canal fuente:** IG/TikTok/YouTube (Ark) + Agora spotlight · **Objetivo:** descarga/reporte/apadrinamiento/organización.

| Tiempo | Visual | Voz / texto |
|---|---|---|
| 0:00–0:03 | Calle real en Bahía de Banderas, plano de un animal (sin morbo) | **“La calle no espera al horario de oficina.”** |
| 0:03–0:20 | App: reportar con foto/ubicación; mapa | “Un reporte. Una ubicación. Un expediente que no se pierde.” |
| 0:20–0:45 | Rol Arkers: notificador, conductor, veterinario, refugio | “Cada rol tiene permiso y cada paso queda registrado.” |
| 0:45–1:10 | Timeline del caso: reporte → rescate → atención → adopción | “El mismo animal, un solo historial.” |
| 1:10–1:35 | Ark Shop / apadrinamiento / tesorería transparente | “Aporta, apadrina o compra en Ark Shop; el sistema dice qué se puede pagar y qué no.” |
| 1:35–2:00 | Cierre: refugios/clínicas/municipios y ciudadanos | **“Si rescatar es tu trabajo, Ark es tu sistema.”** |

**3 micros:**
1. `0:00–0:20` “La calle no espera” → CTA `Comenta ARK` / ficha.
2. `0:20–0:40` “Un reporte no es un posteo; es un expediente” → CTA reportar/descargar.
3. `0:45–1:10` “Un perro, un expediente, cero grupos de WhatsApp” → CTA organizaciones.
**Copy:** `Ark conecta reportes, Arkers, veterinarios, refugios y adopciones en un solo expediente. 1 HP = 1 MXN; no es inversión ni promesa de pago. Piloto en Bahía de Banderas. #Ark #BienestarAnimal`
**Activo:** ficha Ark en Agora + landing de organización + `api.harmonyearth.me/updates`.

### MACRO 5 — Founder / Marco: “Lo que nadie te cuenta de construir un ecosistema”
**Duración:** 90–150 s · **Canal:** LinkedIn/X founder + IG founder si aplica · **Objetivo:** confianza y audiencia de builders/aliados.
- Estructura: escena cotidiana → decisión técnica/legal real (sin secretos) → “no construimos demos, construimos infraestructura” → invitación a seguir el build in public.
- 3 micros: “por qué Agora es curado”, “por qué Rabbitty no está en redes”, “por qué Ark no puede prometer pagos”.

---

## 7. Funnels y flujos

### 7.1 Funnel Agora (app)
```
Awareness: macro/micros/SEO/App Store
  → Interest: perfil/landing/ficha tenant (UTM)
  → Install/TestFlight: App Store con utm_content
  → Guest browse: Home/Catálogo/Ofertas/DAOs
  → Sign-in: Apple / Google / email OTP
  → Activation: perfil/avatar + wallet/PBOX + favorito
  → Value: Hermes / referidos / historial / oferta
  → Referral: enlace /referrals
  → Retention: push consentido + nuevas fichas / seguimientos consentidos
```
**Keyword de entrada:** `AGORA`, `WALLET`, `PBOX`, `OFERTA` (respuestas Hermes) → deep link a landing/app.

### 7.2 Funnel Forge
`Reel/Forja Técnica /nivel → resultado nivel o guía → ficha Forge en Agora /coaches → perfil coach o registro box → Stripe si contrata`.
**Lead magnet:** “Calcula tu nivel” + PDF de programación de 4 semanas (solo si existe material aprobado). **Canal:** IG/TikTok + SEO + email/WhatsApp consentido.

### 7.3 Funnel Rabbitty (sin social)
`Google/LinkedIn/AEO → landing diagnóstico → formulario/WhatsApp consentido → Hermes califica → demo 20 min → tenant`.
**No** usar reels ni TikTok. **Sí** Google Business/Ads + SEO local + comparativas + LinkedIn founder/página Panda? (Agora puede hacer post B2B de caso Rabbitty con etiqueta).

### 7.4 Funnel Ark
- **Ciudadano:** reel/historia → App/landing → reportar o apadrinar → notificación/expediente → compartir caso.
- **Organización/municipio:** LinkedIn/email/WhatsApp → ficha Ark → demo/portal → onboarding org.
- **Aportante:** historia real → transparencia tesorería → apadrinamiento → seguimiento consentido.
- **Regla:** nunca publicar datos de un caso sin consentimiento; nunca prometer adopción/rescate ni pago.

### 7.5 Flujos de Hermes (sólo lectura, autorización humana)
| Tenant | Intención | Hermes responde | Handoff |
|---|---|---|---|
| Agora | “¿Qué hace Agora?” | curaduría, wallet, PBOX utilidad, cómo publicar app | App Store / ficha builder |
| S'Narai | “¿Qué es S'Narai?” | información pública de la ficha; sin rendimientos | ficha/lead consentido |
| Forge | “¿Qué es Forge / cómo publico mi perfil?” | explicación de sistema/coach explorer | `forgeos.fitness/coaches` y ficha Agora |
| Rabbitty | “¿Qué hace Rabbitty / demo?” | funcionalidades y siguiente paso | formulario/demo con consentimiento |
| Ark | “¿Cómo reporto / cómo registro mi refugio?” | proceso público y roles | app/portal org; nunca diagnóstico veterinario |
| Cualquiera | “¿Precio/rendimiento/contrato?” | no cotiza ni promete; deriva a humano/tenant | alerta Growth/tenant con consentimiento |

### 7.6 Seguimiento (consentimiento, baja en un clic, idempotencia)
**Secuencia B2B 5 toques (Rabbitty/Forge box/Ark org):**
- D0: entrega del recurso (diagnóstico/guía) + 1 pregunta de calificación.
- D2: caso real/evidencia (sin cifras inventadas) + siguiente paso.
- D5: objeción frecuente (migración, precio, tiempo) + demo.
- D9: prueba social consentida / video corto del producto.
- D14: cierre suave “¿lo dejamos para después o agendamos?” + baja.
**Secuencia usuario Agora:** D0 bienvenida + cómo explorar; D2 “elige una ficha y guarda favorito”; D4 Hermes tip; D7 novedad/tenant spotlight; D14 invitación con consentimiento. **Nunca** dos correos la misma semana; ventana 9–19 CDMX; baja firmada.

---

## 8. Keywords y AEO/GEO

| Marca | TOFU (descubrimiento) | MOFU (evaluación) | BOFU (acción) |
|---|---|---|---|
| Agora | marketplace curado apps, activos reales, app para descubrir proyectos, PBOX qué es | cómo funciona Agora, wallet sin frase semilla, cómo publicar app en Agora, Hermes IA | descargar Agora iOS, crear cuenta Agora, publicar proyecto en Agora, aplicar due diligence |
| S'Narai | activos reales inmobiliarios, inversión fraccionada (según política vigente) | evidencia S'Narai, documento, gobernanza | solicitar ficha/lead (sin promesas) |
| Forge | entrenamiento híbrido, CrossFit, fuerza, nivel fitness | software para boxes, programación multi-semana, CORTEX | explorador de coaches, crear perfil coach, Stripe |
| Rabbitty | sistema POS restaurantes México, software restaurante | inventario/recetas, reservas, lealtad, Bunz, admin móvil | demo diagnóstico, migración de menú |
| Ark | app rescate animal, adoptar perro Bahía de Banderas, voluntariado | software refugios/clínicas/municipios, Ark Shop, apadrinamiento | reportar animal, registrar organización, ser Arkers |

**AEO/GEO:** cada landing/ficha debe tener FAQ visible + schema `FAQPage`; `llms.txt` actualizado (Forge ya lo tiene; Ark y Agora deben mantener); respuestas claras a “qué es”, “a quién sirve”, “cómo empezar”, “qué no es”. Sin precios/rendimientos de tenants.

---

## 9. Calendario primera temporada (4 semanas)

Tema de temporada: **“Cuatro sistemas, una infraestructura”**.

| Semana | Macro (fuente) | Micros (3) | Conversión | Tenant spotlight | Founder |
|---|---|---|---|---|---|
| 1 | Agora “No es una app store” | wallet sin semilla · perfil ES/EN · Hermes | App Store + `AGORA` | S'Narai evidencia | Por qué Agora es curado |
| 2 | Forge “El atleta sin sistema” | 3 apps/2 cuadernos · PR/memoria · coach gratis | `/nivel` + ficha Forge | Forge OS | Construir sistema vs. features |
| 3 | Rabbitty “Tres sistemas” (B2B) | rieles de cobro · admin móvil · inventario | diagnóstico demo | Rabbitty (sin social) | Por qué Rabbitty no está en redes |
| 4 | Ark “La calle no espera” | un reporte = expediente · un perro un historial · roles Arkers | app/portal org | Ark (con consentimiento) | Por qué Ark no promete pagos |

**Producción semanal:** 1 macro editado (2–4 tomas + pantalla real + b-roll propio), 3 micros, 1 carrusel o post X/LinkedIn, 1 historia/estado WhatsApp, 1 email newsletter, 1 ficha/landing con UTM. Rabbitty: sin micros sociales; solo activos B2B.

**Checklist por pieza:**
- [ ] Primer frame se entiende sin sonido.
- [ ] Primeras 8 palabras = escena/pregunta/dolor; no nombre de marca.
- [ ] Un solo CTA medible (keyword o URL con UTM).
- [ ] Evidencia real; sin `UNKNOWN` presentado como dato.
- [ ] No términos prohibidos por tenant (S'Narai: sin precios/rendimientos/fraccionamiento; Ark: sin promesas de pago/HAF; Agora: PBOX utilidad, no inversión).
- [ ] Consentimiento para rostros/datos/casos; subtítulos ES/EN cuando aplique.
- [ ] Ficha/landing existe antes de publicar.

---

## 10. Experimentos y medición

**Semana 1–4:** un experimento por semana, no many variables:
1. Hook de tensión vs. hook de pregunta.
2. Macro demo vs. macro historia.
3. CTA App Store vs. CTA “comenta keyword”.
4. Tenant spotlight vs. founder build-in-public.

**Dashboard mínimo semanal:** vistas/3 s hold, guardados, compartidos, clics UTM, App Store taps, installs, login completados, wallet/PBOX activados, sesiones Hermes, leads por tenant, costo/lead, D1/D7, bajas, errores. Guardar en Content Studio/hoja con fecha, pieza, canal, UTM y resultado; el número sin fuente = `UNKNOWN`.

**Regla de decisión:** si una pieza no llega a guardados/clics/leads en 7 días, se corta; si un tenant genera 3 leads calificados en 2 semanas, se duplica el formato en su canal fuerte (social para Forge/Ark; SEO/B2B para Rabbitty).

---

## 11. Riesgos y guardrails

- **Cumplimiento:** PBOX no es inversión; no prometer rendimiento/precio/redención. Ark HP/HAF: no prometer pagos ni token; HAF bloqueado. Rabbitty: no prometer ahorro en % sin dato. Forge: no prometer resultados físicos.
- **Marca:** no usar “nuestro proyecto” para S'Narai/Forge/Rabbitty/Ark desde Agora; usar “tenant spotlight”.
- **Privacidad:** no mostrar datos de usuarios, leads, wallets, expedientes clínicos ni casos sin consentimiento; no publicar capturas con datos reales.
- **Curaduría:** toda pieza de tenant debe enlazar a ficha/landing con evidencia; si falta, no se publica.
- **Dependencias externas:** APIs/plataformas pueden cambiar; medir sin inventar y no bloquear la producción por una métrica no disponible.

---

## 12. Banco rápido de hooks y copys (para grabar)

### Hooks (primeros 2 s / 8 palabras)
1. “No es una app store.”
2. “Tu wallet no necesita frase semilla.”
3. “Tres apps, dos cuadernos y ningún plan.”
4. “Tu PR no es una anécdota.”
5. “Publicar tu perfil de coach es gratis.”
6. “Tres sistemas para operar un restaurante.”
7. “El admin que sí valida tu sucursal.”
8. “Rieles de cobro sin letras chiquitas.”
9. “La calle no espera al horario de oficina.”
10. “Un reporte no es un posteo: es un expediente.”
11. “Un perro, un expediente, cero grupos de WhatsApp.”
12. “Si rescatar es tu trabajo, Ark es tu sistema.”
13. “Lo que nadie te cuenta de construir un ecosistema.”
14. “No construimos demos; construimos infraestructura.”

### Captions listos
- **Agora:** `Curación humana, wallet sin frase semilla y Hermes de sólo lectura. Descarga Agora y mira antes de participar.`
- **Forge:** `Programa, ejecuta, registra y adapta. Forge OS es el sistema del atleta híbrido. Publicar tu perfil de coach es gratis; 10 % solo si cobras.`
- **Rabbitty (B2B, sin social):** `Si tu restaurante opera con tres sistemas, agenda un diagnóstico de 20 minutos. Pedidos, caja, inventario, reservas, lealtad y reportes en un solo panel.`
- **Ark:** `Reporta, rescata, atiende y adopta con un solo expediente. 1 HP = 1 MXN; no es inversión ni promesa de pago. Piloto en Bahía de Banderas.`
- **Marco founder:** `Estoy construyendo infraestructura, no una demo. Hoy toca explicar por qué [decisión real] importa para quien opera.`

### Asuntos de correo / WhatsApp (B2B consentido)
- Rabbitty: `Tu restaurante no necesita otro POS; necesita orden` · `¿Te muestro cómo se ve tu operación en un panel?`
- Forge: `Tu próximo bloque de entrenamiento, sin hojas sueltas` · `Coach: tu perfil ya se puede descubrir gratis`
- Ark: `Tu refugio no debería vivir en WhatsApp` · `Mira cómo se ve un caso con expediente completo`
- Agora: `Agora ya está en App Store` · `Elige una ficha y guárdala antes de decidir`

### UTM base
`utm_source=<instagram|tiktok|youtube|x|linkedin|whatsapp|newsletter|seo>`
`utm_medium=organic_social|organic_search|email|b2b_outbound`
`utm_campaign=agora-<tenant|lanzamiento>-2027-q1`
`utm_content=<pieza>`

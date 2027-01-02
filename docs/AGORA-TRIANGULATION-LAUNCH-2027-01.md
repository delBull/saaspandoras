# Agora — Triangulación, copy y plan de lanzamiento (2027-01)

**Estado:** `SPECIFICATION / COPY READY` (listo para producir y programar; sin publicaciones ni envíos automáticos en esta iteración).
**Base:** `docs/AGORA-CONTENT-MACRO-STRATEGY-2027-01.md`, `docs/AGORA-CONTENT-PLAYBOOK-AND-LISTING-ARCHITECTURE-2027-01.md`, `docs/AGORA-LAUNCH-STRATEGY-2027-01.md`, `docs/tenant-playbooks/*.md`.
**Regla:** nada se publica hasta que la ficha esté `PUBLISHED` y el enlace responda; los teasers (“Próximamente”) sólo derivan a ficha/Discord, no prometen acceso. Sin cifras inventadas ni promesas financieras.

---

## 0. Decisiones vigentes (aplicadas al plan)

1. **Forge OS, Ark y Rabbitty** se tratan como **tenants externos del ecosistema** (aunque sean nuestros): ficha propia, voz propia, canales y acceso propios; Agora es umbrella y capa de descubrimiento/confianza.
2. **Canales liberados en dash** para los 3: Hermes, Growth, RWA (acceso/membresías) y Developer Hub/API keys (`enable-agora-tenants.mjs`). Los teasers actuales siguen en producción y derivan a Discord/ficha.
3. **DAOs:** S'Narai on-chain; los otros 3 inician con señales off-chain/roadmap y comunidad en Discord. **Chat/comunidad propia queda Fase 3**; ahora se enlaza Discord de Pandora's + canales S'Narai ya cableados.
4. **Precios:** de Pandora's a tenants se aprueban en admin/Nexus; de tenant a usuarios finales los aprueba el tenant en su dash (`/portal/<slug>/agora`).
5. **Village/Patria** quedan como PODs de Nexus para fase posterior; no entran al calendario público de Agora todavía.

---

## 1. Embudo y arquitectura triangular (4 semanas)

```
MACRO (1/semana, 60–180 s o hilo/post ancla)
   ├── 3 MICROS con hooks distintos (no recortar el mismo dos veces en la misma plataforma)
   ├── 1 CARRUSEL / POST nativo por plataforma principal
   └── 1 ACTIVO DE CONVERSIÓN con UTM: ficha Agora / App Store / lead / Discord
```

### 1.1 Roles de canal

| Canal | Uso | Regla |
|---|---|---|
| Agora IG / TikTok / YouTube Shorts | curación, onboarding sin fricción, tenants, evidencia | Un solo CTA por pieza; sin rendimientos |
| Agora X / LinkedIn | hilos de tesis, lanzamiento, founder, ecosistema | Enlazar ficha con UTM |
| Agora Discord | discusiones de DAOs/tenants, comunidad | Invitación `https://discord.gg/mAhnd7pXZW` (override `NEXT_PUBLIC_PANDORAS_DISCORD_URL`) |
| Forge OS social | entrenamiento híbrido, coaches, `/nivel` | Voz Forge; Agora sólo spotlight etiquetado |
| Ark social | rescate/bienestar con consentimiento | Sin morbo, sin datos personales, sin promesas de pago/HAF |
| Rabbitty | **sin redes sociales** | SEO/Google, LinkedIn B2B, email/WhatsApp consentido, Hermes, demos |
| S'Narai | su voz y política RWA vigente | Sin precios/rendimientos; evidencia y gobernanza |
| Marco (founder) | build-in-public, decisiones | Primera persona; no reemplaza canales de marca |

### 1.2 Taxonomía UTM (fija)

- `utm_source`: `instagram | tiktok | youtube | x | linkedin | discord | app_store | email | whatsapp | hermes`
- `utm_medium`: `organic_social | paid_social | community | crm | referral | app`
- `utm_campaign`: `agora-launch-2027-01`, `agora-snarai-2027-q1`, `agora-forge-os-2027-q1`, `agora-ark-2027-q1`, `agora-rabbitty-2027-q1`
- `utm_content`: `macro-<tema>` / `micro-<hook>` / `carousel-<tema>` / `founder-<tema>`
- `utm_term`: keyword o audiencia cuando aplique (`fundador`, `coach`, `restaurante`, `organizacion`).
- Ejemplo: `https://app.pandoras.finance/marketplace/forge-os?utm_source=instagram&utm_medium=organic_social&utm_campaign=agora-forge-os-2027-q1&utm_content=micro-nivel`

---

## 2. Calendario operativo de 4 semanas

| Semana | Macro (ancla) | Tenant spotlight | Founder build-in-public | Conversión / CTA |
|---|---|---|---|---|
| **1** | **Agora**: “No es una app store: es una sala de curaduría.” Onboarding sin fricción + wallet sin semilla + Discord. | **S'Narai**: evidencia, acceso/artefactos, gobernanza; sin rendimientos. | “Por qué construimos Agora como marketplace curado.” | App Store/TestFlight + `/marketplace/snarai` + Discord |
| **2** | **Agora + Forge**: “Tu entrenamiento no necesita otra app: necesita memoria.” | **Forge OS**: sistema, `/nivel`, explorador de coaches, modelo 10% solo si cobra. | “Qué aprende un founder usando su propio producto.” | `/marketplace/forge-os` → `forgeos.fitness/nivel` |
| **3** | **Agora + Ark**: “Del caos de WhatsApp a un expediente.” | **Ark**: Arkers, organizaciones, Ark Shop; sin promesas de pago ni HAF. | “Cómo medimos impacto sin inventar métricas.” | `/marketplace/ark` → `harmonyearth.me` + Discord |
| **4** | **Agora + Rabbitty**: “Tu margen no se pierde en la venta; se pierde entre sistemas.” | **Rabbitty** (B2B): POS, inventario, reservas, lealtad, rieles. Sin social. | “Por qué Rabbitty no está en Instagram.” | `/marketplace/rabbitty` + LinkedIn/SEO/email + demo |

**Publicación semanal sugerida (sin automatizar envíos):**
- Lunes: macro (YouTube/IG/TikTok + hilo X o post LinkedIn según tenant).
- Martes–Jueves: 3 micros con hooks distintos + 1 carrusel/post nativo + 1 historia/estado.
- Viernes: founder post + revisión de métricas reales (UTM/leads/visitas) y ajuste del lunes.

---

## 3. Copy listo para producir

### 3.1 Semana 1 — Agora lanzamiento

**Macro (60–90 s)**
- Hook (0–3 s): “No es una app store. Es una sala de curaduría.”
- 3–20 s: “Cada ficha tiene dueño, evidencia y siguiente paso. Si no se puede verificar, no se publica.”
- 20–45 s: onboarding: “Entras con Apple, Google o correo. Sin frase semilla. La wallet se crea contigo.”
- 45–65 s: “Descubres S'Narai, Forge, Ark y Rabbitty. Participas en su gobernanza y comunidad en Discord.”
- Cierre/CTA: “Descarga Agora. Explora antes de participar.” → App Store/TestFlight + `/marketplace` con UTM.

**3 micros**
1. Hook: “Esto no es para ti si buscas rendimientos garantizados.” → “Agora es curaduría, no promesas.”
2. Hook: “Nadie debería pedirte 12 palabras para entrar.” → “Apple, Google o correo; Face ID opcional.”
3. Hook: “¿En qué se diferencian un RWA real y un SaaS?” → “Cada ficha dice qué es y qué no es.”

**Carrusel / post:** “Las 4 preguntas antes de entrar a cualquier proyecto: ¿qué es?, ¿quién responde?, ¿qué evidencia hay?, ¿qué sigue?”

**Copy corto (IG/X):**
> Agora — By Pandora's. Marketplace curado de activos reales, apps y servicios verificados. Entras sin frase semilla; participas con evidencia. Descarga y explora antes de participar. #Agora #Pandoras

### 3.2 Semana 1 — S'Narai spotlight

**Macro (90–120 s)**
- Hook: “Antes de participar, mira el papel.”
- Escena: ficha, whitepaper, contrato en Base, Access Card/artefactos.
- Prueba: “1 Access Card soulbound por usuario; 1 artefacto = 1 voto transferible; gobernanza on-chain.”
- Cierre: “Sin promesas de rendimiento. Evidencia, términos y gobernanza. Ficha y acceso en Agora.”

**Micros**
1. “1 artefacto = 1 voto. Y el voto sigue al artefacto cuando cambia de manos.”
2. “No es una app: es acceso + artefactos + gobernanza sobre Base.”
3. “La respuesta está en la página cuatro: revisa el whitepaper antes de votar.”

**Discord CTA (en ficha/DAO):** “Discusiones en Discord → comunidad Pandora's / canales S'Narai.”

**Copy corto:**
> S'Narai en Agora: acceso, artefactos y gobernanza on-chain. Revisa ficha, whitepaper y contrato. 1 artefacto = 1 voto. Sin promesas de rendimiento. #SNarai #Agora

### 3.3 Semana 2 — Forge OS spotlight

**Macro (90–120 s)**
- Hook: “Tu entrenamiento no necesita otra app de rutinas: necesita memoria.”
- Dolor: tres apps, un PDF del coach, PRs perdidos.
- Demo: programación multi-semana, timer/log, memoria, CORTEX, explorador de coaches.
- Prueba: “Publicar tu perfil de coach es gratis. Forge cobra 10% sólo cuando cobras.”
- Cierre/CTA: “Calcula tu nivel o explora coaches en Forge. Ficha en Agora.” → `/nivel` + UTM.

**Micros**
1. “Si tu coach te manda el plan en PDF, esto no es para ti.”
2. “Tu PR no es una anécdota: es memoria de entrenamiento.”
3. “La IA propone; tú y tu coach deciden.”

**Copy corto:**
> Forge OS ordena programación, ejecución y memoria para atletas, coaches y boxes. Publica tu perfil de coach gratis; 10% sólo cuando cobras. Ficha en Agora. #ForgeOS #EntrenamientoHibrido

### 3.4 Semana 3 — Ark spotlight

**Macro (120–180 s)**
- Hook: “La calle no espera.”
- Escena real con consentimiento (sin morbo ni datos personales).
- Prueba: expediente único, Arkers/roles, organizaciones, Ark Shop y tesorería transparente.
- Límites explícitos: “HP no es inversión; no prometemos pagos ni rescates.”
- Cierre/CTA: ficha Agora + `harmonyearth.me` + Discord.

**Micros**
1. “Reportar un animal no debería perderse en un chat.”
2. “Cada rol tiene permiso y cada paso queda registrado.”
3. “No prometemos rescates; damos sistema a quienes rescatan.”

**Copy corto:**
> Ark conecta reportes, Arkers, veterinarios, refugios y adopciones en un expediente. 1 HP = 1 MXN; no es inversión ni promesa de pago. Piloto Bahía de Banderas. Ficha en Agora. #Ark #BienestarAnimal

### 3.5 Semana 4 — Rabbitty spotlight (B2B, sin redes sociales)

**Macro (90–120 s, uso interno/LinkedIn/email/landing, no IG/TikTok)**
- Hook: “Tu margen no se pierde en la venta; se pierde entre sistemas.”
- Dolor: POS + cuaderno + hoja de cálculo + tres apps que no se hablan.
- Prueba: panel real (sin datos sensibles), inventario/recetas, reservas, lealtad, rieles de cobro.
- Cierre/CTA: “Solicita diagnóstico de operación (20 min).” → ficha Agora + lead.

**Copy LinkedIn/landing:**
> Rabbitty no vende un POS: ordena la operación completa del restaurante. Pedidos, caja, inventario, reservas, lealtad y reportes en un panel web, iPad y móvil. Sin promesas de ahorro; revisa el desglose real de rieles antes de contratar. Ficha en Agora.

**SEO keywords:** sistema POS para restaurantes México, software para restaurantes, control de inventario restaurante, recetas y costos, punto de venta restaurante, membresías restaurante, lealtad restaurante, menú digital QR, kiosko QR, admin móvil restaurante.

### 3.6 Founder build-in-public (semanal)
- Semana 1: “Por qué Agora no es una app store.”
- Semana 2: “Cómo convertimos a Forge en tenant externo de su propio marketplace.”
- Semana 3: “Medir impacto sin inventar métricas.”
- Semana 4: “Por qué Rabbitty no está en Instagram y por qué eso es una ventaja.”

---

## 4. Activación de producto y medición

### 4.1 Antes de publicar cada semana
- [ ] Ficha Agora `PUBLISHED` y enlace 200.
- [ ] CTA y UTM funcionando; en teaser sólo ficha + Discord (sin CTA de compra).
- [ ] `links.discord` presente para discusiones.
- [ ] Copy revisado contra prohibiciones (sin rendimientos, sin pagos prometidos, sin PII).
- [ ] Activo de conversión listo (landing/ficha/lead/App Store).

### 4.2 Métricas a leer (sin inventar)
- `marketplace_events`: vistas, clics, leads por listing/canal/UTM (`/api/v1/catalog`, `/api/v1/marketplace/listings`, trackers de la app).
- Leads consentidos en Growth (por tenant, origen).
- Hermes: conversaciones y handoffs (sólo agregados; sin PII).
- Activación app: instalación → guest/login → wallet → notificaciones activas.
- Discord: ingresos/roles/actividad de canales; S'Narai gobernanza: propuestas/votos/ejecución.
- Si falta dato: `UNKNOWN` / `N/D`; no rellenar con supuestos.

---

## 5. Orden de ejecución inmediato

1. Aplicar `enable-agora-tenants.mjs --apply` y deploy para dejar perfiles/Discord/redes y productos activos (requiere autorización).
2. Confirmar emails/wallets de owner de Forge/Rabbitty/Ark para magic link y primeras llaves DEV_ACCESS.
3. Completar fichas desde `/portal/<slug>/agora` (readiness ≥80).
4. Producir Semana 1 (Agora + S'Narai) y programar micros/carrusel; Discord activo.
5. Semanas 2–4 según calendario; medir cada viernes y ajustar hooks.
6. Village/Patria: dejar en Nexus PODs; retomar cuando se apruebe la fase Private Deals.

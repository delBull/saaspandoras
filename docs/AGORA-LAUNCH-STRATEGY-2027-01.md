# Agora — Plan paralelo de entrada de tenants, DAOs, comunicación y lanzamiento (2027-01)

**Estado:** `SPECIFICATION / PLAN` (no ejecuta cambios de código ni publicaciones).
**Base:** `AGORA-TENANT-ONBOARDING-OPERATIVO-2027-01.md`, `AGORA-CONTENT-MACRO-STRATEGY-2027-01.md`, `AGORA-TENANT-PRODUCTS-ACCESS-MEMBERSHIPS-2027-01.md`, `AGORA-HERMES-INTEGRACION-2027-01.md`, ADR-022/023/024.
**Regla editorial:** nada se promociona sin ficha publicada, enlace 200 y claim verificable. Lo que no existe se marca `UNKNOWN` / `SPEC`; no se inventan precios, tokens, DAOs ni métricas.

---

## 0. Resumen ejecutivo

Agora ya tiene un caso real (S'Narai RWA + DAO on-chain con artefactos) y tres tenants SaaS/impacto onboardeados en modo teaser (Forge OS, Rabbitty, Ark). El siguiente tramo no es “meter más apps”: es **convertir Agora en el sistema operativo de descubrimiento, confianza y participación del ecosistema Pandora's** y usarlo como prueba comercial para vender el modelo a tenants externos.

Prioridades en paralelo, sin soltar la promoción actual de S'Narai y Pandora's:

1. **Cerrar la entrada de los 2 nuevos tenants** con el SOP existente (ficha, acceso/membresía real, CTA, UTM, Hermes, notificaciones) — sin convertirlos en RWA ni inventar DAOs.
2. **Gobernanza por capas:** S'Narai on-chain real; los otros tenants empiezan con **señales off-chain** (sin gas, sin token) y sólo suben a on-chain si existe derecho/credencial verificable y legal revisado.
3. **Comunicación:** no construir un chat realtime genérico todavía; usar Hermes + notificaciones in-app + leads y, si se valida demanda, **comunidades cerradas por credencial** apoyadas en canales existentes (WhatsApp/Telegram/Discord) antes que un chat propio.
4. **Lanzamiento triangular:** un macro semanal del ecosistema, 3 micros con hooks propios, un activo de conversión (ficha/App Store/landing), medición por UTM y deep links; los 4 tenants se promocionan con su propia voz y Agora como umbrella.
5. **Village, Patria y similares** no son listings públicos: son **deals privados con NDA/POF**; se enlazan desde Agora como “acceso restringido/cualificado”, no como RWA pública ni token.
6. **Monetización:** Agora vende infraestructura + curaduría + distribución (planes SaaS/implementación/servicios y rieles de tenants); el caso de los 4 tenants es el demo comercial para tenants externos.

---

## 1. Estado actual y supuestos

| Activo | Estado real | Rol en Agora | ¿Blockchain? |
|---|---|---|---|
| **S'Narai** | Proyecto 17, ficha live/featured, Access Card + Artifacts v2 en Base, DAO `W2EGovernor`, checkout `/pay/snarai/[fase]` | Tenant RWA de referencia y caso de gobernanza real | Sí: acceso (card soulbound), artefactos (1=1 voto), propuestas/votos/ejecución |
| **Forge OS** | Tenant onboardeado en teaser (`Próximamente`) | SaaS fitness + marketplace de coaches | No hoy (Stripe/portal propio); credencial SBT opcional futura |
| **Rabbitty** | Tenant onboardeado en teaser; **sin redes sociales por decisión del fundador** | SaaS B2B restaurantes/POS | No hoy; SEO/LinkedIn/email/WhatsApp/Hermes |
| **Ark** | Tenant onboardeado en teaser | SaaS bienestar animal + red ciudadana | No hoy; HAF bloqueado por legal; HP operativo |
| **2 nuevos tenants** | A definir (nombre/slug/vertical) | Aplican el mismo SOP; no se asume categoría | Sólo si hay derecho/credencial verificable con legal |
| **Village / Patria** | Deal Pods privados con NDA/POF, landings `/pitch/*` y `/deal/*` | Pipeline off-market, no listing público | No token; confidencialidad por NDA |

**Supuesto:** los “2 nuevos tenants” son distintos de Forge/Rabbitty/Ark (si son esos, ya están onboardeados en teaser y sólo falta activarles acceso/membresía real). Confirmar nombres y modelo comercial antes de crear promoción.

---

## 2. Entrada de los 2 nuevos tenants: qué, cómo y qué parte es blockchain

### 2.1 Secuencia (mismo SOP, sin duplicar infraestructura)

```
Intake → clasificación real → alta projects → ficha marketplace_listings
→ verificación de acceso/entrega/precio → publicación humana
→ Hermes pack → notificaciones/UTM → contenido
```

**Gate de activación (pasar de “Próximamente” a “Disponible”):**
- [ ] Producto real comprable/activable y flujo de acceso respondiendo 2xx (propio o checkout acordado).
- [ ] Precio real configurado o `gratis` explícito; si no hay precio, no se muestra precio.
- [ ] Soporte/SLA y responsable del tenant definidos.
- [ ] Legal/claims revisados: sin rendimientos ni “inversión” si no es RWA.
- [ ] `allowed_domains`, links, CTA, badges reales; sin badges de verificación inventados.
- [ ] Ficha `PUBLISHED`, UTM y deep link listos; notificaciones/lead captura operativas.

### 2.2 Qué parte es blockchain y qué parte es interacción

| Capa | Qué es | Dónde vive | Regla |
|---|---|---|---|
| **Descubrimiento** | Ficha curada, categoría, evidencia, CTA, favoritos, búsqueda | Agora Core + web/app | Siempre Agora; no requiere cadena |
| **Acceso/membresía al tenant** | Licencia/suscripción/cuenta en el portal del tenant | Sistema del tenant; Agora muestra estado cuando exista 2xx real | Agora no inventa entitlement ni cobra por el tenant sin acuerdo |
| **Pago** | Riel real de cada tenant (Stripe, POS, thirdweb, etc.) | Tenant / checkout acordado | No mezclar ledgers ni presentar PBOX como moneda del tenant |
| **Credencial verificable** | SBT no financiero, soulbound, sin valor de mercado | Base (si se aprueba legal) | Opcional, fase posterior; nunca transferible ni especulativo |
| **Gobernanza** | Señal/consulta o voto vinculante | Off-chain primero; on-chain sólo con derecho real | S'Narai es el único con voto on-chain hoy |
| **Registro/auditoría** | Evidencia, eventos, hash/auditoría | Agora/Core | Sin PII on-chain; PHI fuera de UX pública |

**Regla de oro:** el tenant conserva su marca, su base de datos y su riel; Agora conecta por contrato de tenant + API/links + tracking. No fusionar identidades ni pagos en Fase 1.

---

## 3. DAOs en los 3 (y en el ecosistema): modelo por capas

Hoy sólo S'Narai tiene DAO on-chain real. Forzar tokens/DAOs financieros en Forge/Rabbitty/Ark sería riesgo legal y de producto. Propuesta:

### Capa 0 — Señal off-chain (disponible ya con `governance_events`)
- Propuestas de texto/roadmap con estado y fechas; visibles en la ficha/DAO del tenant vía `OffChainSignalsList`.
- Sin gas, sin token, sin promesa económica. Sirve para validar participación y priorizar roadmap.
- Requisito: identidad Agora verificada para crear/votar señal; moderación humana y límites anti-spam.

### Capa 1 — Comunidad/miembros verificados (cuando exista producto)
- Acceso a señal/voto ligado a membresía/licencia real del tenant (verificada server-side en el sistema del tenant o espejo de estado con contrato).
- Opcional: credencial SBT no financiera (soulbound) como badge; **no** es token de voto transferible ni activo financiero.
- Voto “1 miembro = 1 voto” off-chain o firma EIP-712 si se quiere prueba criptográfica; no requiere gobernador on-chain.

### Capa 2 — DAO on-chain (sólo cuando haya derecho real)
- Aplica donde exista activo/participación tokenizada y legal revisado (hoy S'Narai).
- Reutilizar el patrón `W2EGovernor` + artefactos cuando corresponda; nunca copiar el modelo a un SaaS sin derecho subyacente.
- Toda propuesta on-chain debe llevar: contrato/acción concreta, quórum, timelock, ejecución y comunicación in-app.

### Reglas de diseño para los 3 tenants
- **Forge OS:** consejo de coaches/atletas y roadmap de CORTEX/producto → señal off-chain; credencial de coach (SBT) opcional.
- **Rabbitty:** consejo de dueños de restaurantes / prioridades de producto → señal off-chain; sin redes sociales; foco en mesa de operadores y feedback de producto.
- **Ark:** consejo de organizaciones/Arkers; transparencia de impacto y prioridades de Shop → señal off-chain; HAF/HP no se presentan como DAO financiera.
- Agora muestra cada DAO con su naturaleza real (`Señal off-chain` vs `On-chain`) para no confundir.

---

## 4. Chats internos / comunicación: viabilidad y recomendación

### Qué existe hoy
- Hermes como guía de sólo lectura/chat con sesión Agora (no autoriza ni ejecuta).
- Leads/contacto desde ficha y notificaciones in-app (Fase 1 recién cableada).
- Canales de los tenants (WhatsApp/Telegram/Discord/email) que ya operan; no compartir PII entre tenants.

### Evaluación
El chat realtime interno (DMs + canales por tenant + grupos) es **viable técnicamente pero caro en gobernanza**: moderación, abuso/spam, PII, aislamiento por tenant, retención/eliminación de datos, notificaciones, App Store guidelines y soporte. No es el cuello de botella para validar el modelo en las próximas semanas.

### Recomendación escalonada
1. **Ahora (Fase 1):** Hermes + notificaciones in-app + leads + soporte enlazado al canal real del tenant. Medir volumen y preguntas repetidas.
2. **Fase 2 (si hay demanda):** “Comunidad” por tenant con credencial/membresía verificada, primero sobre canales existentes (WhatsApp/Telegram/Discord con invite gated) y foro ligero/anuncios en Agora; moderadores humanos; sin DMs abiertos.
3. **Fase 3:** chat propio sólo si hay MAU/necesidad demostrada; evaluar `messages` tenant-scoped, rate limit, reportes/bloqueos, retención, moderación y aislamiento; nunca mezclar identidades entre tenants.

---

## 5. Triangulación con contenido y lanzamiento de Agora

Se alinea con `AGORA-CONTENT-MACRO-STRATEGY-2027-01.md` y añade calendario operativo.

### 5.1 Arquitectura del triángulo
- **Macro (1/semana):** pieza ancla 60–180 s (historia/demo real/founder) que presenta Agora o un tenant con evidencia.
- **Micros (3 por macro):** cortes distintos por plataforma (hook propio, primer segundo autocontenido, un solo CTA).
- **Conversión (1 activo por macro):** ficha Agora (`/marketplace/<slug>`), App Store/TestFlight, `/pay/snarai/<fase>` o lead de builder/tenant, con UTM + deep link.
- **Medición:** vistas/3s, clics UTM, visitas a ficha, leads, instalaciones, activaciones wallet, votos/señales. Sin métricas inventadas; baseline en semana 1.

### 5.2 Calendario tipo (4 semanas, rotativo)

| Semana | Macro Agora/umbrella | Tenant spotlight | Founder build-in-public | Conversión |
|---|---|---|---|---|
| 1 | “No es una app store: es una sala de curaduría” | S'Narai (evidencia + DAO, sin rendimientos) | Por qué construimos Agora | App Store/TestFlight + ficha S'Narai |
| 2 | “Tu wallet no debería pedir frase semilla” | Forge OS (sistema de entrenamiento) | Decisión de diseño/onboarding | Ficha Forge + `/nivel` |
| 3 | “Del caos de WhatsApp a un expediente” | Ark (rescate/bienestar; sin promesas de pago) | Cómo medimos impacto | Ficha Ark + organización |
| 4 | “El restaurante que opera con tres sistemas” | Rabbitty (B2B; sin redes sociales: LinkedIn/SEO/email) | Por qué Rabbitty no está en IG | Ficha Rabbitty + demo B2B |

- **S'Narai y Pandora's no se pausan:** mantener contenido RWA/evidencia y founder; los spots de otros tenants se etiquetan como tenant spotlight y no compiten con el CTA de S'Narai.
- **Canales por tenant:** Forge y Ark pueden social con su voz; Rabbitty sólo SEO/LinkedIn/email/WhatsApp/Hermes; S'Narai con su política vigente; Agora umbrella en IG/TikTok/YouTube/X/LinkedIn/App Store.
- **Nuevos tenants (2):** entran al calendario sólo cuando su ficha esté `PUBLISHED` y su flujo de acceso verificado; antes, como máximo un teaser “Próximamente” si curaduría lo aprueba.

### 5.3 Agora Launch (App Store/TestFlight + web/TMA)
- **Pre-lanzamiento:** onboarding sin fricción (Apple/Google/email + wallet externa opcional), notificaciones activas, 4 fichas vivas, Hermes con packs actualizados, enlaces UTM por canal.
- **Día de lanzamiento:** macro de lanzamiento + carrusel de tenants + hilo founder + email/WhatsApp consentido + push a quienes activaron notificaciones; CTA único a App Store/landing.
- **Post-lanzamiento (30 días):** medir activación por paso, retención, leads por tenant y origen; iterar onboarding y contenido con datos reales; no abrir chat ni DAOs nuevos sin señal de demanda.

---

## 6. Village, Patria y otros proyectos: cómo entran a Agora

### Regla: no son listings públicos RWA
Village y Patria son operaciones **off-market con NDA y POF**; publicar ficha pública con nombre/precio/ubicación rompería confidencialidad legal. Tratamiento:

1. **“Agora Private / Qualified Deals”** (sección de acceso restringido): tarjeta genérica sin nombre del activo, sin precio, sin ubicación; CTA a `/pitch/<pod>` o `/deal/<publicId>`; medición por `/l/<code>` y atribución `?src/utm`.
2. **Gate real:** NDA firmado + POF se mantienen en el Deal Room/Nexus; Agora sólo muestra estado (“Proceso privado · acceso con NDA”) y no promete disponibilidad ni rendimiento.
3. **No tokenizar** Village/Patria ni crear DAO pública sin vehículo legal, estructura y aprobación; si en el futuro hay vehículo RWA, pasar el checklist RWA como S'Narai.
4. **Pipeline de otros proyectos:** evaluar con los mismos gates: activo real con derecho exigible → RWA verificado; SaaS/servicio → tenant normal; deal confidencial → Private Deals; idea sin producto → no se publica.

---

## 7. Modelo de negocio: de prueba interna a venta a tenants externos

- **Qué vende Agora:** descubrimiento curado + confianza + onboarding sin fricción + Hermes + notificaciones + analítica de origen + acceso a comunidad; no vende “una app más”.
- **Líneas de ingreso (a validar con cada tenant; precios de `AGORA-TENANT-PRODUCTS...` son propuesta, no públicos):**
  1. Planes SaaS/implementación por tenant (Forge, Rabbitty, Ark y externos).
  2. Servicios de curaduría/onboarding/implementación B2B.
  3. En el vertical RWA: fees del protocolo/checkout según contrato vigente (S'Narai).
  4. Add-ons futuros: credenciales verificables, comunidad cerrada, prioridad de listing (siempre etiquetado, sin vender “verificación”).
- **Qué NO vende:** tokens/inversiones, PBOX como inversión, rendimientos, verificación falsa, datos personales.
- **Caso comercial:** los 4 tenants + S'Narai se documentan como casos reales con métricas reales (no inventadas) y se empaquetan para prospección de tenants externos (mismo SaaS multi-tenant, misma ficha, mismo funnel).
- **Conflicto de interés:** tenants propios vs externos deben recibir el mismo estándar de ficha/curaduría; hacer explícito el modelo de propiedad cuando aplique.

---

## 8. Roadmap 30 / 60 / 90 días

| Tramo | Entregables |
|---|---|
| **0–30 días** | Aplicar migración/notificaciones Fase 1 y probar en dispositivo; cerrar definición de los 2 nuevos tenants (intake, categoría, acceso/precio real); publicar ADR-024 en UI/copy; activar calendario triangular semana 1–4; medir baseline; revisar `W2ELicense` cierre propuesta 1 |
| **31–60 días** | Activar acceso/membresía real de tenants que cumplan gate; señales off-chain por tenant; notificaciones de gobernanza con cron productivo; Hermes packs de los nuevos; primer spotlight pagado/medido; Private Deals para Village/Patria con gate NDA/POF |
| **61–90 días** | Evaluar demanda de comunidad/chat (datos de leads/Hermes); si aplica, piloto de comunidad cerrada sobre canal existente; credenciales SBT no financieras sólo con legal; paquete comercial para tenants externos con casos y métricas reales |

---

## 9. Decisiones abiertas (necesitan respuesta del Fundador)

1. **¿Cuáles son exactamente los 2 nuevos tenants** (nombre, slug, qué venden, canal de acceso/pago)? Sin eso no se crea ficha ni se promociona.
2. **¿Los 3 tenants SaaS (Forge/Rabbitty/Ark) abren acceso/membresía real ahora o siguen teaser** hasta tener precio/legal?
3. **¿Se autoriza “Agora Private / Qualified Deals”** como sección de Village/Patria (sin nombre/precio/ubicación, con NDA/POF)?
4. **¿Chat/comunidad ahora o fase 3?** Recomendación: no construir chat propio todavía.
5. **¿Quién aprueba precios/planes** de los tenants (hoy son propuesta) y quién es dueño de cada riel de cobro?


---

## 10. Decisiones actualizadas (2027-01-02)

- **Forge OS, Ark y Rabbitty** se tratan como tenants externos del ecosistema; canales Hermes, Growth, RWA/accesos y Developer Hub liberados desde dash (`scripts/enable-agora-tenants.mjs`).
- **Teasers** de los 3 siguen publicados en producción como “Próximamente” con enlaces a ficha y Discord; acceso/membresía real se construye con el gate de cada tenant.
- **Comunicación:** chat/comunidad propia queda en Fase 3; se enlaza Discord de Pandora's y canales S'Narai ya cableados desde ficha, DAO y perfil del tenant.
- **Precios:** Pandora's→tenant se aprueba en admin/Nexus; tenant→usuario final lo aprueba el tenant desde `/portal/<slug>/agora`.
- **Perfil Agora:** el tenant configura su ficha desde dash; readiness opcional sincronizado con readiness global del hub (80% Agora / 20% hub).
- **Village/Patria:** quedan como PODs en Nexus para fase posterior (Private Deals).

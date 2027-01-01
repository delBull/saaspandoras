# Agora — Productos, servicios, accesos y membresías de Forge OS, Rabbitty y Ark (2027-01)

**Estado:** `SPECIFICATION ONLY` + propuesta comercial en borrador. **No** se publica promoción ni se libera acceso hasta cumplir el gate de cada tenant.
**Objetivo:** definir qué vende cada tenant, cómo se adquiere, qué incluye el acceso/membresía, cómo se verifica y qué flujo opera en Agora sin convertirlos en RWA ni exponerlos como inversión.
**Regla:** los precios marcados como **PROPUESTA** son borradores para aprobación del tenant; **no** son precios públicos ni configurados en checkout. Hasta que existan, el precio real es `UNKNOWN` y la ficha sigue en **Próximamente**.
**Fuentes leídas (sólo lectura):**
- Forge OS: `/Users/Marco/Documents/Company/ForgeFitnessExpoClean/forge-os/public/llms.txt`
- Rabbitty: `/Users/Marco/Documents/Company/Rabbitty/dApp/updates/README.md`, `2026-12-26-panel-renovado-y-mejoras.md`, `2026-12-01-mejoras-operacion.md`, `2026-12-01-admin-movil-abierto.md`
- Ark: `/Users/Marco/Documents/Company/Harmony/Ark/app/docs/ARK-SHOP.md`, `ARQUITECTURA-ARK-PLATAFORMA.md`, `ESTADO-2026-12-06.md`, `HOJA-DE-RUTA.md`

---

## 0. Principios comunes (aplican a los 3 tenants)

1. **No son RWA.** No se les etiqueta `RWA_REAL_ESTATE`, no hay rendimiento, precio esperado, reparto de utilidades ni redención fiat.
2. **Tres capas distintas de identidad/acceso** (no confundirlas):
   ```
   Cuenta Agora (identidad)  →  Acceso al tenant (licencia/membresía/servicio)  →  Credencial verificable (SBT/insignia)
   ```
   - La cuenta Agora no concede acceso a un tenant.
   - La licencia/membresía del tenant se resuelve en el sistema del tenant (o en Core como espejo de estado) y se verifica server-side.
   - La credencial SBT es **reconocimiento verificable no financiero**, no un token de inversión ni transferible.
3. **Cada tenant conserva su riel de pago real** (Forge: Stripe Checkout; Rabbitty: su riel con Stripe/terceros; Ark: thirdweb/shop). Agora **enlaza y muestra evidencia**, no cobra por el tenant ni inventa precio.
4. **Acceso = permiso, compra = riel del tenant.** El botón de Agora lleva al portal/checkout/registro real del tenant; nunca simula una compra ni marca “entregado” sin 2xx real del tenant.
5. **Credenciales SBT:** no financieras, no transferibles (soulbound), sin valor de mercado, revocables por fraude/contracargo/pérdida de vigencia; datos personales **fuera** de la cadena (sólo hash/tipo/vigencia). Requieren gate legal y contrato aprobado antes de emitir.
6. **Privacidad y consentimiento:** email/WhatsApp sólo con consentimiento registrado y baja en un clic; analítica anónima; sin compartir PII ni leads entre tenants.
7. **Curación humana:** una ficha pasa de **Próximamente** a **Disponible** sólo cuando: producto real comprable/activable, checkout o flujo de acceso 2xx verificado, soporte y SLA definidos, legal revisado, precio real configurado y, si hay SBT, contrato desplegado/verificado.

---

## 1. Forge OS — “Entrenar con sistema”

### 1.1 Qué es y qué no es
- **Qué es:** sistema operativo de entrenamiento híbrido para atletas, coaches y boxes: programación multi-semana, ejecución con runtime/log, memoria de entrenamiento (PRs/benchmarks/historial), CORTEX (IA de coaching), explorador de coaches, calculadora de nivel `/nivel`, Forja Técnica `/tecnica`, Forja Mental `/forja`, dashboard de coach y gestión de Box.
- **Qué NO es:** suplementos, plan nutricional médico, promesa de resultados físicos, token, inversión, “mini-RWA” financiera.
- **Modelo real ya existente:** perfil de coach gratis en el explorador; Forge cobra **10% sobre pagos confirmados de coaching** (Stripe Checkout); sin cuota mensual de listado.

### 1.2 Catálogo de productos y servicios (propuesta)

| # | Producto/servicio | Para quién | Qué incluye | Entrega | Estado comercial |
|---|---|---|---|---|---|
| F1 | **Forge Free** | Atletas | Cuenta, calculadora de nivel, Forja Técnica/Mental, explorador de coaches, programa básico | App web/iOS/Android | **EXISTENTE** (gratis) |
| F2 | **Forge Pass** (membresía atleta) | Atletas que ya entrenan | Programación adaptativa multi-semana, ejecución completa, memoria/PRs, CORTEX, retos y beneficios de miembro; credencial SBT opcional | Suscripción in-app | **SPEC** — requiere configurar plan/checkout en Forge |
| F3 | **Coach Explorer + pago de coaching** | Coaches y atletas | Perfil público gratis, contacto gratis, sesión/plan pagado vía Stripe; Forge retiene 10% sólo cuando cobras | Marketplace de coaches | **EXISTENTE** (modelo 10%) |
| F4 | **Coach Pro** | Coaches activos | Dashboard completo (programas, roster, retención, earnings), herramientas avanzadas, verificación y **Forge Coach Credential** | Suscripción + credencial | **SPEC** |
| F5 | **Forge Box OS** | Boxes/gimnasios | Gestión de clases, horarios, check-in, miembros, retención, pagos; licencia por box | SaaS B2B | **EXISTENTE en parte** (módulos listados); empaquetado/licencia **SPEC** |
| F6 | **Implementación Box/Federación** | Boxes, federaciones, corporativos | Configuración, migración de programas/atletas, capacitación, soporte de lanzamiento | Servicio B2B | **SPEC** |
| F7 | **Forja Técnica / Mental (educación)** | Atletas y coaches | Contenido educativo gratuito; lead magnet hacia Forge Pass o Coach Pro | Web/contenido | **EXISTENTE** |

### 1.3 Accesos, membresías y credenciales

| Acceso | Tipo | Qué desbloquea | Cómo se obtiene | Verificación | Renovación/revocación |
|---|---|---|---|---|---|
| Cuenta Forge | Registro gratis | App básica, calculadora de nivel, explorador | Registro en Forge | Sesión del tenant | Baja del usuario |
| **Forge Pass** | Membresía de pago | CORTEX, programación adaptativa, memoria, retos, beneficios | Checkout real de Forge (Stripe/plan in-app) | Estado de suscripción server-side en Forge; Agora muestra badge “Miembro” sólo con 2xx | Renueva por periodo; se revoca beneficio si se cancela/reembolsa |
| **Forge Coach Credential** | SBT no transferible | Badge de coach verificado en explorador/Agora; elegibilidad para ciertos programas | Perfil completo + verificación de identidad/credenciales + aceptación del acuerdo 10% | Contrato SBT en Base + verificación QR/URL en Agora | Anual o mientras tenga pagos/cumpla reglas; revocable por fraude |
| **Forge Box License** | Licencia B2B | Módulos de Box OS para el box | Contrato/alta de box + pago | Panel del box + estado de licencia | Mensual/anual; suspensión por impago |
| **Forge Pass SBT** (opcional) | SBT de miembro | Insignia de miembro vigente del periodo, sin valor económico | Emitida sólo con Forge Pass activo y consentimiento | QR/URL; caducidad en metadata | Caduca al terminar el periodo o cancelar |

### 1.4 Estrategia y flujos
- **Posicionamiento:** “El sistema operativo del entrenamiento híbrido: programa, ejecuta, recuerda y adapta.”
- **Canales permitidos:** social sí (Forge puede), SEO/AEO (`/nivel`, `/tecnica`, `/forja`, `/coaches`), Google, email/WhatsApp consentido, partners (boxes/coaches), eventos.
- **Flujo Atleta:** hook de entrenamiento → `/nivel` o Forja Técnica → registro Forge Free → activación (completa perfil + primera sesión) → upsell Forge Pass → opcional SBT de miembro → retención/retos.
- **Flujo Coach:** SEO “coach híbrido/CrossFit online” → `/coaches` → perfil gratis → verificación → Coach Credential → primera sesión pagada (10% Forge) → Coach Pro.
- **Flujo Box:** LinkedIn/email/WhatsApp B2B → demo → diagnóstico operativo → implementación (F6) → licencia Box OS → onboarding de staff → credencial/panel verificado.
- **Hermes:** explica qué es Forge, diferencia planes, resuelve dudas de coaches; no cotiza fuera de lista, no promete resultados, no da consejo médico; handoff a `support@forgeos.fitness` / equipo Forge.
- **Métricas North Star:** atletas activos semanales; coaches con primera sesión pagada; boxes activos. Funnel: alcance → clic ficha → registro → activación → membresía → retención.

### 1.5 Precio (PROPUESTA — borrador, no publicar)
| Oferta | Propuesta | Nota |
|---|---|---|
| Forge Free | $0 | Existente |
| Forge Pass | **$9.99 USD/mes o $79 USD/año** (propuesta) | Validar con Forge/Stripe/App Store |
| Coach Explorer | Gratis + **10%** por pago confirmado | **EXISTENTE** (llms.txt) |
| Coach Pro | **$19 USD/mes** (propuesta) | Validar con Forge |
| Forge Box OS | **desde $49 USD/mes por box o $490 USD/año** (propuesta) | Validar alcance/módulos |
| Implementación Box | **desde $490 USD una vez** (propuesta) | Validar horas/alcance |

---

## 2. Rabbitty — “Operar mi restaurante” (B2B, sin redes sociales)

> **Restricción obligatoria:** Rabbitty **no** hace contenido/promoción en redes sociales. Crecer con SEO/Google, LinkedIn B2B, email/WhatsApp consentido, referidos de negocios, Hermes cerrador y Growth.

### 2.1 Qué es y qué no es
- **Qué es:** plataforma SaaS para operar restaurantes/negocios de comida: admin web/iPad + admin móvil `/m`, carta/productos/recetas/inventario/compras/proveedores/tienda/precios/menú TV, reservaciones reales con calendario, equipo/reloj checador, reportes (inteligencia financiera + cuadre/auditoría), lealtad y membresías con KPIs (miembros/MRR/retención/churn), portal de negocios `/business`, Rabbitty Pay (riel de cobro con desglose: 1% Rabbitty + Stripe 3.6% + $3 + IVA + comisión de marketplace si está activa), Bunzy (asistente con guías), impresos PDF, facturas, lista de espera, kiosko QR.
- **Qué NO es:** software contable certificado, banco, procesador de pagos propio, token/inversión; no promete porcentajes de ahorro ni “multiplicar ventas”.

### 2.2 Catálogo de productos y servicios (propuesta)

| # | Producto/servicio | Para quién | Qué incluye | Entrega | Estado comercial |
|---|---|---|---|---|---|
| R1 | **Rabbitty Core** | Restaurantes, cafeterías, bares, food trucks | POS/pedidos, carta, productos/recetas, inventario, compras/proveedores, tienda, precios, reservaciones, equipo, reportes, panel web/iPad/móvil | SaaS por negocio | **EXISTENTE**; empaquetado en planes **SPEC** |
| R2 | **Rabbitty Pay** | Negocios con cobro | Riel de cobro con desglose exacto, conciliación | Integrado en Core | **EXISTENTE** (1% riel + costos Stripe); condiciones a validar |
| R3 | **Lealtad & Membresías** | Negocios con clientes recurrentes | Planes de membresía, KPIs miembros/MRR/retención/churn, analíticas avanzadas | Módulo add-on | **EXISTENTE**; empaquetado/venta **SPEC** |
| R4 | **Portal `/business` + Kiosko QR + Menú TV** | Negocios con vitrina/pedidos | Portal propio, ofertas, pedidos, clientes, campañas, libro contable, reportes, kiosko QR, pantalla TV | Incluido/add-on | **EXISTENTE** (portal v2, kiosko, TV) |
| R5 | **Implementación y migración** | Negocios que migran de POS/hojas | Carga de carta/recetas/inventario, configuración de pagos, capacitación de equipo, acompañamiento | Servicio B2B | **SPEC** |
| R6 | **Bunzy + Growth (WhatsApp/email)** | Dueños de negocio | Asistente con guías, campañas, seguimiento consentido, reportes | Incluido/add-on | **EXISTENTE en parte**; add-on Agora **SPEC** |
| R7 | **Rabbitty Business Pass Credential** | Dueños/operadores | Credencial SBT de negocio operando en Rabbitty, badge de tenant verificado | SBT | **SPEC** |

### 2.3 Accesos, membresías y credenciales

| Acceso | Tipo | Qué desbloquea | Cómo se obtiene | Verificación | Renovación/revocación |
|---|---|---|---|---|---|
| Cuenta Rabbitty | Registro | Portal `/business` y app comprador (sin negocio) | Registro | Sesión | Baja |
| **Rabbitty Core / Pro / Multi** | Licencia SaaS por negocio | Módulos operativos según plan | Alta de negocio + checkout/contract real de Rabbitty | Estado de licencia server-side en Rabbitty | Mensual/anual; suspensión por impago |
| **Rabbitty Pay** | Habilitación | Cobro con tarjeta/riel y conciliación | Activar en configuración del negocio + verificación de datos fiscales/proveedor | Panel y riel reales | Revocable por riesgo/contracargo |
| **Lealtad & Membresías** | Add-on | Planes, KPIs, analíticas | Add-on del plan | Panel | Según plan |
| **Business Pass (SBT)** | Credencial no financiera | Badge de negocio verificado/activo en Agora y comunidad de dueños | Negocio activo + onboarding completo + verificación de identidad/fiscal + consentimiento | QR/URL + estado de licencia | Renueva con la licencia; revocable por fraude/baja |
| Comunidad de dueños | Foro/espacio cerrado (SBT-gated) | Intercambio entre operadores | Business Pass activo | Membership gate | Revocable con la credencial |

### 2.4 Estrategia y flujos (sin redes)
- **Posicionamiento:** “El sistema para operar tu restaurante: ventas, cocina, inventario, reservas, lealtad y dinero en un solo panel.”
- **Canales:** SEO/Google (landings por módulo: inventario, reservas, lealtad, kiosko, menú TV), LinkedIn B2B, email/WhatsApp consentido, referidos de dueños, partners (contadores, proveedores, distribuidores), Hermes cerrador y Growth. **No social.**
- **Flujo negocio:** búsqueda/local/LinkedIn → landing módulo → diagnóstico/demo → alta de negocio → **implementación** (carta/inventario/pagos) → activación (primer pedido/reserva/pago real) → Business Pass → upsell Lealtad/Multi-sucursal → referidos.
- **Flujo consumidor:** escanea QR/kiosko/portal → pedido/reserva/membresía del negocio (no necesita cuenta Agora).
- **Hermes:** califica tipo de negocio, módulos y tamaño; agenda demo; no cotiza fuera de lista, no promete ahorros, no da asesoría fiscal; handoff a equipo Rabbitty.
- **Métricas North Star:** negocios activos con pedido/reserva en 7 días; retención de negocios; margen por negocio. Funnel: impresión/lead → demo → alta → activación → retención → upgrade.

### 2.5 Precio (PROPUESTA — borrador, no publicar)
| Oferta | Propuesta | Nota |
|---|---|---|
| Rabbitty Core | **$39 USD/mes por negocio** (propuesta) | 1 sucursal; validar con Rabbitty |
| Rabbitty Pro | **$79 USD/mes** (propuesta) | multi-módulos/analíticas |
| Multi-sucursal | **desde $149 USD/mes** (propuesta) | Validar |
| Implementación | **desde $490 USD una vez** (propuesta) | Migración/capacitación |
| Lealtad & Membresías | **+$29 USD/mes** (propuesta) | Add-on |
| Rabbitty Pay | **1% del riel + costos Stripe reales** (EXISTENTE en el desglose del panel) | No inventar comisiones de marketplace; validar |
| Business Pass | **$0 con licencia activa** (propuesta) | SBT no financiero |

---

## 3. Ark — “Rescatar, cuidar y sumar” (bienestar animal)

### 3.1 Qué es y qué no es
- **Qué es:** plataforma multi-tenant de bienestar animal para ciudadanos (Arkers) y organizaciones (fundaciones, refugios, clínicas, hospitales, veterinarios, municipios): reportes de animales en calle **sin necesidad de organización**, adopción, padrinazgo, voluntariado, educación, feed, alertas; gestión de animales/historial médico/tareas/voluntarios/tesorería/reportes para organizaciones; **Ark Shop** con vendedores verificados (organizaciones/refugios 10%, comercios 15%, aliados 12%, clínicas 8%, veterinarios 8%, plataforma 0% margen), inventario, pedidos, pago thirdweb (webhook idempotente), QR de recolección `ark://pickup/<código>`, envío, reseñas/reputación, liquidación por lote, CJ/dropshipping; HP (puntos operativos, un solo ledger).
- **Qué NO es:** token, inversión, promesa de pagos/reembolsos, moneda (HAF/HP no son monedas de mercado), garantía de rescate o resultados médicos; **no** etiquetar como RWA.

### 3.2 Catálogo de productos y servicios (propuesta)

| # | Producto/servicio | Para quién | Qué incluye | Entrega | Estado comercial |
|---|---|---|---|---|---|
| A1 | **Ark Ciudadano (Arker)** | Cualquier persona | Reportar animal en calle, explorar adopciones, apadrinar/donar (según org), voluntariado, educación, feed, HP | App/web gratis | **EXISTENTE** (app + 57 tablas; orgs activas pocas) |
| A2 | **Ark para Organizaciones** | Fundaciones, refugios, clínicas, hospitales, veterinarios, municipios | Licencia por organización con *entitlements*: intake, animales, historial médico, adopciones, voluntarios, alertas, tesorería, reportes, panel admin; RLS/multi-tenant | SaaS B2B | **EXISTENTE**; licencias/planes **SPEC** |
| A3 | **Ark Shop** | Vendedores verificados y compradores | Catálogo, pedidos, pagos thirdweb, QR recolección, envío, reseñas, liquidación | Marketplace | **EXISTENTE** (API + app + webhook) |
| A4 | **Verificación de Organización/Vendedor** | Organizaciones y vendedores | Revisión documental, alta verificada, badge “Verificado por Ark”, habilitación de Shop | Servicio de confianza | **EXISTENTE en parte** (verify endpoint); proceso **SPEC** |
| A5 | **Implementación para municipios/clínicas** | Gobierno local, hospitales | Configuración, migración, capacitación, soporte | Servicio B2B | **SPEC** |
| A6 | **Apadrinamiento / adopción / campañas** | Ciudadanos y empresas | Flujos de padrinazgo, adopción responsable, campañas de donación de organizaciones (no de Agora) | App + portal org | **EXISTENTE en parte**; paquetes **SPEC** |
| A7 | **Arker Credential / Impact Badges** | Arkers, adoptantes, voluntarios, organizaciones | SBT no transferible de identidad de impacto y verificaciones; **Arker Credential** gratuita, **Org Verified** y **Impact Badge** | SBT | **SPEC** |
| A8 | **Arker Comunidad** | Arkers con credencial | Espacio de comunidad, retos, eventos, contenido educativo; no es producto financiero | Membresía gratuita | **SPEC** |

### 3.3 Accesos, membresías y credenciales

| Acceso | Tipo | Qué desbloquea | Cómo se obtiene | Verificación | Renovación/revocación |
|---|---|---|---|---|---|
| Cuenta Arker | Registro gratis | Reportar, adoptar, voluntariado, feed, educación, comprar en Shop | Registro | Sesión | Baja |
| **Arker Credential (SBT)** | Credencial gratuita | Badge de Arker verificado y acceso a comunidad/impacto | Perfil completo + consentimiento + verificación de cuenta | QR/URL on-chain | Permanente salvo revocación por fraude/eliminación de cuenta |
| **Impact Badge (SBT)** | Credencial por hito | Insignia de adopción/voluntariado/apadrinamiento/rescate verificado; sin valor económico | Evento verificado en Ark (adopción cerrada, horas de voluntariado, reporte validado) | Evento en Core/Ark + SBT | Revocable si el evento se invalida; no transferible |
| **Arker Comunidad** | Membresía gratuita | Comunidad, eventos, beneficios no financieros | Arker Credential activa | Gate por credencial | Revocable con la credencial |
| **Org Plan** (Fundación/Clínica/Municipio) | Licencia SaaS | Módulos/entitlements de la organización | Alta + verificación + contrato/checkout real | Panel + estado de licencia | Mensual/anual; suspensión por impago |
| **Verified Organization / Seller** | Badge + credencial | Publicar en Shop, vender, recibir liquidación | Verificación documental Ark + identidad | Endpoint verify/panel + badge | Revocable por incumplimiento |
| **Arker Patrocinador** | Membresía opcional (futuro) | Reconocimiento público/badge de apoyo, sin derecho a rendimiento ni devolución de donativo | Donativo/membresía real de la organización | Recibo de la org + badge | Periodo definido; sin promesas fiscales sin legal |

> **Regla de Ark:** donativos y pagos van a la organización o vendedor reales; Agora no inventa donativo deducible, no promete “recompensas” financieras ni pagos por rescatar. HP es utilidad operativa de Ark, no token.

### 3.4 Estrategia y flujos
- **Posicionamiento:** “Tecnología para rescatar, cuidar y financiar el bienestar animal: ciudadanos, organizaciones y municipios en una sola red.”
- **Canales:** social sí con consentimiento e historias reales (educación/rescate, evitando morbo y sin exponer datos personales), SEO/AEO (`llms.txt`, landings para organizaciones/veterinarios/municipios), Google, LinkedIn B2B, email/WhatsApp consentido, partners (clínicas, veterinarias, marcas aliadas), eventos.
- **Flujo ciudadano:** reporte en app (sin tenant) → moderación/verificación → organización toma el caso → adopción/apadrinamiento/voluntariado → Impact Badge → comunidad.
- **Flujo organización:** búsqueda/local/LinkedIn → landing por tipo (refugio/clínica/municipio) → demo → verificación → contrato/licencia → onboarding → Shop habilitado → liquidaciones.
- **Flujo vendedor Shop:** alta → verificación → publicar productos/servicios → pedido → pago thirdweb → QR/entrega → reseña → liquidación.
- **Hermes:** orienta reportes y trámites; **no** da diagnóstico veterinario ni promete rescates/pagos; canaliza a organización o emergencia local; handoff a equipo Ark.
- **Métricas North Star:** casos atendidos/animales con custodia; Arkers activos; organizaciones activas; ventas Shop conciliadas. Funnel: alcance → reporte/registro → participación → credencial → donativo/compra/voluntariado.

### 3.5 Precio (PROPUESTA — borrador, no publicar)
| Oferta | Propuesta | Nota |
|---|---|---|
| Ark Ciudadano / Arker Credential | **$0** | Gratis; credencial no financiera |
| Organización pequeña (fundación/refugio) | **$29 USD/mes** (propuesta) | Validar con Ark |
| Clínica / veterinario / hospital | **$79 USD/mes** (propuesta) | Validar módulos |
| Municipio | **Cotización / desde $1,500 USD por implementación** (propuesta) | Requiere contrato público |
| Ark Shop | **Comisiones EXISTENTES por tipo: 10% org/refugio, 15% comercio, 12% aliado, 8% clínica, 8% veterinario; plataforma 0% margen** | Ya definido en `ARK-SHOP.md`; no inventar |
| Impact Badge / Org Verified | **$0** con verificación | No vender credenciales |

---

## 4. Arquitectura común de acceso y credenciales (SPEC ONLY)

### 4.1 Modelo de datos propuesto (aditivo, sin tocar contratos congelados)
```
tenant_memberships        -- relación usuario Agora ↔ tenant, plan, estado, vigencia, riel
tenant_credentials        -- tipo (PASS/COACH/BUSINESS_CREDENTIAL/ARKER/IMPACT/ORG_VERIFIED),
                          -- wallet, token_id, token_uri, emisor, estado, emitted_at, expires_at, revoked_at
credential_issuance_log   -- solicitud, verificación, consentimiento, tx_hash, actor, motivo
```
- La **fuente de verdad de autorización** sigue en el tenant/Core; Agora sólo muestra estado verificado vía API server-side (no confiar en `localStorage` ni en IDs del cliente).
- `tenantId`, `userId`, `credentialId`, `wallet` enviados por cliente son propuestas; el servidor resuelve el scope.
- Eventos de emisión/revocación se registran en outbox/auditoría (`marketplace_events` con tipo correspondiente cuando exista contrato).

### 4.2 Flujo de emisión de membresía/credencial (determinista)
```
1. Usuario solicita acceso/membresía en el tenant (o Agora enlaza al tenant)
2. Tenant/Core verifica identidad + pago/licencia/onboarding (2xx real)
3. Usuario otorga consentimiento explícito para credencial on-chain
4. Servidor prepara metadata SIN PII (tipo, tenant, vigencia, hash)
5. Worker autorizado (minter) emite SBT en Base 8453 (ERC-5192 no transferible)
6. Se registra tx_hash + estado ACTIVE; reintento idempotente por (tenant, userId, tipo, periodo)
7. Agora muestra badge y verificación QR/URL: /api/v1/credentials/<id> → ACTIVE | EXPIRED | REVOKED | UNKNOWN
8. Renovación/revocación por cron/webhook del tenant; nunca automática sin consentimiento
```
- **Requisitos técnicos/legales antes de implementar:** contrato ERC-5192/ERC-721 soulbound con `revoke`/`pause`; minter worker sin admin de Safe; Safe Admin/Treasury existentes; revisión legal de “credencial no financiera” por tenant; textos de consentimiento; política de datos on-chain; gas sponsoring definido.
- **No** reutilizar PBOX como credencial ni crear token con suministro/mercado.

### 4.3 Flujo de acceso Agora → tenant
```
Ficha Agora (Próximamente) ──liberar──▶ Ficha Disponible
  → CTA real (label ES/EN + mode): VIEW_PROJECT | OPEN_APP | INSTALL | CONTACT | REQUEST_ACCESS | BUY/CHECKOUT
  → Redirige al dominio verificado del tenant (allowed_domains)
  → Tenant resuelve login/pago/membresía con su propia sesión y riel
  → Agora recibe evento anónimo (click/lead) y muestra estado verificado si el tenant lo expone
```
- `links.web` sólo con dominio real en `allowed_domains`; `cta` y `badges` reales (sin “Verificado” si no hay verificación formal).
- Prohibido mostrar precio inventado; si el tenant no expone precio, la ficha muestra “Ver en el portal” / `UNKNOWN`.

---

## 5. Copy de ficha para cuando se liberen (borrador, no publicar hoy)

### Forge OS
- **Título:** Forge OS
- **Tagline ES:** “Entrena con sistema: programa, ejecuta, recuerda y adapta.”
- **Tagline EN:** “Train with a system: program, execute, remember and adapt.”
- **Qué es (ES):** “Sistema operativo de entrenamiento híbrido para atletas, coaches y boxes. Programación multi-semana, ejecución con registro, memoria de entrenamiento, CORTEX y explorador de coaches.”
- **Qué no es (ES):** “No es suplemento, plan médico, token ni inversión; no promete resultados físicos.”
- **Badges propuestos:** `App iOS/Android` · `Coaches verificados` · `Próximamente` (hasta liberar)
- **CTA al liberar:** `Probar Forge` (`OPEN_APP`) o `Explorar coaches` (`VIEW_PROJECT`) → `https://forgeos.fitness`

### Rabbitty
- **Título:** Rabbitty
- **Tagline ES:** “Opera tu restaurante: ventas, cocina, inventario, reservas y lealtad en un solo panel.”
- **Tagline EN:** “Run your restaurant: sales, kitchen, inventory, reservations and loyalty in one panel.”
- **Qué es (ES):** “Plataforma SaaS para restaurantes y negocios de comida: admin web/iPad/móvil, carta, inventario, reservas, reportes, lealtad y membresías, portal de negocio y Rabbitty Pay.”
- **Qué no es (ES):** “No es software contable certificado, banco, token ni inversión; no promete porcentajes de ahorro o ventas.”
- **Badges propuestos:** `SaaS B2B` · `Multi-sucursal` · `Sin redes sociales` · `Próximamente`
- **CTA al liberar:** `Conocer Rabbitty` (`VIEW_PROJECT`) o `Agendar demo` (`CONTACT`) → `https://rabbitty.me`

### Ark
- **Título:** Ark
- **Tagline ES:** “Rescata, cuida y suma: ciudadanos, organizaciones y municipios por el bienestar animal.”
- **Tagline EN:** “Rescue, care and contribute: citizens, organizations and municipalities for animal welfare.”
- **Qué es (ES):** “Plataforma para reportar animales en calle, adoptar, apadrinar y gestionar refugios/clínicas/municipios; incluye Ark Shop con vendedores verificados y pago en línea.”
- **Qué no es (ES):** “No es token, inversión ni moneda; no garantiza rescates, diagnósticos ni pagos.”
- **Badges propuestos:** `App iOS/Android` · `Multi-organización` · `Shop verificado` · `Próximamente`
- **CTA al liberar:** `Abrir Ark` (`OPEN_APP`) o `Conocer Ark` (`VIEW_PROJECT`) → `https://harmonyearth.me`

> Todos los textos son borradores de curaduría; requieren aprobación de cada tenant y revisión legal antes de reemplazar el teaser `Próximamente`.

---

## 6. Gate de liberación (checklist por tenant)

Para cambiar `cta` de `Próximamente` a disponible y actualizar `links`/`badges` de cada listing:

- [ ] Producto/servicio real comprable o activable en el portal del tenant (2xx verificado).
- [ ] Precio real configurado en el riel del tenant (o “Contactar” si es B2B) — sin precio inventado en Agora.
- [ ] Flujo de acceso/membresía probado end-to-end (registro → plan → activación).
- [ ] Legal/compliance revisado: no RWA, no token, claims permitidos, privacidad/consentimiento, términos.
- [ ] Soporte y SLA definidos; contacto de handoff para Hermes/Growth.
- [ ] Playbook del tenant aprobado (`docs/tenant-playbooks/<slug>.md`).
- [ ] Si hay credencial SBT: contrato desplegado/verificado, metadata sin PII, minter/worker, flujo de revocación y consentimiento.
- [ ] Copy ES/EN aprobado por el tenant; enlaces `allowed_domains`; `links` y `cta` actualizados en DB; correr `scripts/onboard-agora-tenants.mjs` y verificar `/api/v1/marketplace/listings` y `/api/v1/catalog`.
- [ ] Después: primera pieza de contenido/promoción apuntando a la ficha viva con UTM.

**Estado actual:** los 3 tenants permanecen `Próximamente`, sin links ni oferta en `/catalog`. Este documento es `SPECIFICATION ONLY`; no cambia DB, contratos, precios ni copy público.

---

## 7. Plan de implementación sugerido (cuando se autorice)

| Fase | Qué | Depende de |
|---|---|---|
| 1 | Aprobar oferta/precio y copy de cada tenant; crear playbooks | Este documento + dueños de tenant |
| 2 | Implementar planes/checkout/lógica de acceso en cada tenant (Forge Stripe, Rabbitty planes, Ark licencias) | Cada tenant |
| 3 | `tenant_memberships` + API de estado verificado + badge en Agora (sin SBT aún) | Core |
| 4 | SBT piloto (empezar por `Forge Coach Credential` o `Arker Credential`) con legal/contrato | Legal + Core + worker |
| 5 | Liberar fichas: actualizar `links`/`cta`/precios reales y correr onboarding | Fases 1–3 |
| 6 | Contenido/funnels/UTM y medición 4 semanas | Fichas liberadas |

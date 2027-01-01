# Agora — Herencia a tenants y catálogo de add-ons (2027-01)

**Estado:** spec operativa. Los primeros tenants (S'Narai, Forge OS, Rabbitty, Ark) son el **caso piloto/prueba** de este sistema; lo que se valida con ellos se hereda a los siguientes.
**Objetivo:** que todo lo construido para Agora (identidad, contenido, storytelling, copy, funnels, Hermes, Growth, evidencias, legal/seguridad) sea reutilizable por cada tenant, primero como acompañamiento incluido y después como **add-ons vendibles**, sin acoplar marcas ni bases de datos.

---

## 0. Qué se hereda (inventario de activos)

| Bloque | Activo ya construido | Ruta / fuente | Reutilizable por tenant |
|---|---|---|---|
| **1. Identidad y acceso** | Cuenta Agora, login Apple/Google/email OTP, wallet embebida thirdweb, Face ID, perfil/avatar, recuperación/passkey, eliminación de cuenta | `apps/agora-mobile/src/auth`, `src/profile`, `apps/dashboard/src/app/api/profile`, `api/v1/me/*` | Como guía de UX/seguridad; no se force un login único al inicio |
| **2. Confianza/curaduría** | Ficha Agora, evidencia, verificación de tenant, badges, lead consentido, UTM | `apps/dashboard/src/app/marketplace`, `components/agora`, `lib/marketplace` | Plantilla de ficha + evidencia + lead |
| **3. Contenido y copy** | Estrategia macro, triángulo, hooks, storytelling, modos, calendario, UTM | `docs/AGORA-CONTENT-MACRO-STRATEGY-2027-01.md`, `docs/AGORA-CONTENT-PLAYBOOK-AND-LISTING-ARCHITECTURE-2027-01.md`, `docs/MODOS-DE-CONTENIDO.md`, `docs/MOTOR-DE-CONTENIDO-Y-MENSAJES.md`, `docs/SOCIAL-PLATFORM-PLAYBOOK.md` | **Sí**: es el núcleo heredable |
| **4. Hermes** | Asistente de lectura, sugerencias, SLA, respuestas con conocimiento del tenant, handoff humano | `docs/AGORA-HERMES-INTEGRACION-2027-01.md`, `apps/dashboard/src/app/api/v1/me/hermes`, `packages/hermes-core` | Como capa de orientación/cierre; no autoriza ni ejecuta |
| **5. Growth** | CRM/leads, seguimiento consentido, email sequences, UTMs, dashboard, leads por tenant | `apps/dashboard/src/app/portal`, `lib/growth`, `docs/MOTOR-DE-CONTENIDO-Y-MENSAJES.md` | Como pipeline y medición por tenant |
| **6. Add-ons** | Portal/addons existente de Hermes/Growth | `apps/dashboard/src/app/portal/[organizationSlug]/addons` | Base para vender paquetes de contenido/crecimiento |
| **7. On-chain utilidad (spec)** | Credenciales SBT, pases de membresía, certificados, comunidades/DAO; sin token financiero | `docs/AGORA-CONTENT-PLAYBOOK-AND-LISTING-ARCHITECTURE-2027-01.md` §3–4 | Solo con consentimiento y gate legal por tenant |
| **8. Seguridad/legal** | Reglas de autoridad, datos honestos, consentimiento, baja, eliminación de cuenta, PBOX no inversión, evidencias | `docs/AGORA-APPSTORE-REVIEW-GUIDELINES-2027-01.md`, `docs/AGORA-LEGAL-COMPLIANCE-MAINNET-2027-01.md`, `docs/AGORA-ECONOMIA-PBOX-SOSTENIBLE-2027-01.md` | Obligatorio como base de cualquier add-on |

### Lo que NO se hereda automáticamente
- La marca Agora/Pandora's como si fuera del tenant; cada tenant conserva su nombre y voz.
- PBOX, HP, HAF, Bunz, Stripe o cualquier ledger/pago: cada uno tiene su riel y su marco legal.
- Datos de usuarios, leads, expedientes o métricas de otro tenant.
- Promesas de rendimiento, precios o resultados que no estén documentados por el tenant.

---

## 1. Dónde y cómo se hereda (arquitectura de entrega)

### 1.1 Capas de herencia
```
Capa 0 — Biblioteca madre (Agora)          docs/ + content/_templates/ + playbooks
Capa 1 — Tenant Playbook (por tenant)      docs/tenant-playbooks/<slug>.md (derivado del template)
Capa 2 — Activos del tenant                contenido/copys/calendario/fichas en su propio espacio
Capa 3 — Superficies de uso               Agora (ficha) + portal tenant + Hermes + Growth + app
Capa 4 — Medición y retorno               UTM, leads, learning log → mejora la biblioteca madre
```

### 1.2 Dónde vive cada cosa en el repo
| Qué | Ubicación | Quién edita |
|---|---|---|
| Playbooks madre | `docs/AGORA-CONTENT-*.md`, `docs/AGORA-TENANT-HERENCIA-ADDONS-2027-01.md` | Agora/Founder |
| Plantilla de tenant | `docs/tenant-playbooks/_TEMPLATE.md` | Agora |
| Playbook de cada tenant | `docs/tenant-playbooks/<tenant-slug>.md` | Agora + tenant (aprobación) |
| Plantillas de contenido/copy | `content/_templates/` | Agora |
| Contenido por tenant | `content/<canal>/<tenant>/` (cuando exista) | Tenant/operador con aprobación |
| Ficha pública Agora | `marketplace_listings` (DB) + `marketplace/[slug]` | Curaduría humana |
| Preferencias/identidad Agora | `users.tags` (`agora_profile_pref:`), `/api/v1/me/*` | Core |
| Aprendizajes | `docs/tenant-playbooks/<slug>.md` §Learning log + métricas | Agora + tenant |

### 1.3 Regla de herencia práctica (4 pasos)
1. **Copy del template** a `docs/tenant-playbooks/<slug>.md`.
2. **Adaptar 5 bloques**: promesa (qué es/qué no es), para quién sí/no, 3 hooks propios, 1 lead magnet, 1 CTA/Keyword y métrica.
3. **Aprobar el tenant** (voz, claims, legal) y publicar ficha + primer activo.
4. **Medir 4 semanas**; lo que funcione se copia de vuelta a la biblioteca madre como caso/plantilla; lo que no, se documenta como anti-patrón.

### 1.4 Ciclo de vida de un tenant en Agora
```
Lead tenant → intake (tipo de oferta, vertical, acceso, entrega, verificación, estado regulatorio)
 → tenant playbook (template + adaptación)
 → ficha Agora (plantilla por tipo) + evidencia
 → contenido (macro/micros/copy) + Hermes knowledge + Growth pipeline
 → lanzamiento/medición 4 semanas
 → upgrade a add-ons (más canales, automatización, mini-RWA de utilidad, comunidad/DAO)
```

---

## 2. Catálogo de add-ons (qué se vende más adelante)

> Los precios quedan `UNKNOWN` hasta definir costos/margen; aquí se define **qué incluye, para quién y cómo se entrega**.

| Add-on | Qué incluye | Para quién | Entregable | Estado |
|---|---|---|---|---|
| **A. Ficha curada Agora** | Listing con identidad, evidencia, plantilla, CTA, UTM y lead consentido | Todo tenant | Ficha publicada + reporte de origen | Incluido en entrada (piloto) |
| **B. Tenant Playbook** | Playbook de marca/voz, “qué es/qué no es”, para quién sí/no, 10 hooks, 1 lead magnet, keywords | Todo tenant | `docs/tenant-playbooks/<slug>.md` | Incluido en piloto; vendible después |
| **C. Content Engine** | 1 macro/mes + 4 micros + carrusel/post + calendario + copys + shotlist + UTM | Tenants con canal social (Forge, Ark, Agora) | Paquete mensual de contenido | Add-on |
| **D. Search & AEO/SEO** | Keywords, landings/FAQs/schema, `llms.txt`, artículo AEO, Google Business si aplica | Rabbitty, Forge, Ark organizaciones | Landings + contenido de búsqueda | Add-on |
| **E. Hermes Concierge** | Ingesta de conocimiento del tenant, respuestas, SLA, handoff, guiones de cierre | Todos | Configuración Hermes + respuestas aprobadas | Add-on |
| **F. Growth Pipeline** | Captura, calificación, secuencias consentidas, seguimiento, dashboard y reporte | B2B: Rabbitty, Forge boxes/coaches, Ark org/municipios | Pipeline + reporte semanal | Add-on |
| **G. Utility Pass / Credencial SBT** | Diseño de membresía/acceso/credencial, reglas, contrato Base no financiero, verificación QR/on-chain | Forge, Ark, Rabbitty; futuros | Spec + contrato + ficha | Add-on (spec) |
| **H. Comunidad/DAO de participación** | Reglas de comunidad, credenciales/reputación, votos operativos, moderación | Ark, Forge, futuros | Reglamento + espacio + flujo | Add-on (spec) |
| **I. Compliance Pack** | Checklist legal/regulatorio por tenant, “qué no prometer”, contratos, privacidad | Todos; obligatorio para RWA/financiero | Checklist firmado + gates | Incluido como gate |
| **J. RWA/evidencia real** | Due diligence documental, evidencia, contrato, ficha RWA | Solo activos que califican | Dossier RWA | Solo RWA verificado |

### 2.1 Bundles sugeridos (para después)
- **Starter** = A + B + I (ficha, playbook, compliance).
- **Growth** = Starter + D + F + E (búsqueda, pipeline, Hermes).
- **Social** = Starter + C + E (contenido social; no disponible para Rabbitty).
- **Utility** = Starter + G (+ H) (credenciales/pases/comunidad, sin token financiero).
- **RWA** = Starter + J + I reforzado (solo con legal/evidencia).

### 2.2 Regla de medición de add-ons
Cada add-on se vende con una métrica de resultado, no de actividad:
- A/B: ficha publicada y visitas/leads con UTM.
- C: retención 3 s, guardados, clics.
- D: impresiones/clics/posición y leads de búsqueda.
- E: conversaciones resueltas, handoffs y tiempo de primera respuesta.
- F: leads calificados, tasa de cierre y costo por lead.
- G/H: credenciales emitidas/verificadas, participación comunitaria, incidents=0.
- J: evidencia verificada y due diligence completa.

---

## 3. Aplicación práctica por tenant (pilotos = pruebas)

### 3.1 S'Narai (RWA real)
- **Tipo:** RWA_REAL_ESTATE / FRACTIONAL_RIGHT.
- **Herencia:** playbook de evidencia, modo “documento”, política de copy del tenant, funnel due diligence.
- **Add-ons:** A, B, I, J; no social sin su política; no mini-RWA de utilidad.
- **Métrica:** leads calificados con evidencia, sin precios/rendimientos.

### 3.2 Forge OS
- **Tipo:** SAAS_SOFTWARE / ACCESS_LICENSE o B2B_SERVICE; aisle “Entrenar con sistema”.
- **Herencia:** playbook de rendimiento, hooks de entrenamiento (Gary Vee/Klaric), lead magnet `/nivel` y Forja Técnica, Hermes onboarding, Growth coaches/boxes.
- **Mini-RWA utilidad:** Forge Pass / Coach Credential SBT (nivel, coach verificado, reto); no token.
- **Add-ons:** A, B, C (social), D (SEO), E, F, G.
- **Métrica:** perfiles de coach, coaches activos, boxes, leads a Stripe, credenciales verificadas.

### 3.3 Rabbitty
- **Tipo:** SAAS_SOFTWARE / B2B_SERVICE; aisle “Operar mi restaurante”.
- **Herencia:** playbook B2B, caso “tres sistemas”, keywords de búsqueda, email/WhatsApp consentido, Hermes cerrador, Growth pipeline. **Sin add-on C social.**
- **Mini-RWA utilidad:** Rabbitty Business Pass / certificado de operador/equipo (SBT), comunidad de dueños; Bunz sigue cerrado, no crypto.
- **Add-ons:** A, B, D, E, F, G, H (comunidad de operadores); I.
- **Métrica:** demos agendadas, leads calificados, activación de negocio, retención, margen por negocio.

### 3.4 Ark
- **Tipo:** SAAS_SOFTWARE / B2B_SERVICE (orgs) + COMMUNITY_MEMBERSHIP/PRODUCT_OFFER (ciudadanía) cuando aplique; aisle “Rescatar y donar / gestionar bienestar animal”.
- **Herencia:** playbook de impacto, historias con consentimiento, `llms.txt`/landing, Hermes de orientación, Growth de organizaciones/municipios/patrocinadores; no prometer pagos ni HAF.
- **Mini-RWA utilidad:** Arker Credential SBT no transferible, badges de impacto, pase de comunidad/apadrinamiento; HP operativo no token.
- **Add-ons:** A, B, C (social con consentimiento), D, E, F, G, H, I; J solo cuando legal/HAF lo permita.
- **Métrica:** reportes, Arkers activos, adopciones/apadrinamientos, organizaciones, tiempo de respuesta, credenciales de impacto.

---

## 4. Proceso de herencia a un tenant nuevo (SOP)

1. **Intake** (15 min): tipo de oferta, vertical, acceso, entrega, verificación, estado regulatorio, activos disponibles, consentimiento de contenido, canales permitidos (social sí/no), restricciones legales.
2. **Crear `docs/tenant-playbooks/<slug>.md`** desde `docs/tenant-playbooks/_TEMPLATE.md`.
3. **Definir promesa**: una frase de qué es, una de qué no es, “para quién sí/no”, 3 pruebas.
4. **Elegir 1 aisle + 1 plantilla de listing + 1 CTA medible**.
5. **Copy kit**: 10 hooks (rotación de fórmulas), 1 macro, 3 micros, 1 lead magnet, 1 secuencia de seguimiento, keywords.
6. **Hermes**: cargar 10–20 preguntas frecuentes verificadas y límites (no cotiza/no promete/no ejecuta).
7. **Growth**: configurar origen/UTM, consentimiento, etapa y SLA; definir handoff humano.
8. **Publicar ficha Agora** (curaduría humana) y activar enlaces en portal tenant.
9. **Medir 4 semanas** y hacer retro: qué se queda en biblioteca madre, qué se adapta, qué se descarta.
10. **Upgrade a add-ons** según datos, no por intuición.

### 4.1 Criterios de “listo para heredar”
- [ ] Ficha con evidencia y “qué es/qué no es”.
- [ ] Playbook del tenant aprobado por su dueño.
- [ ] 1 activo de conversión vivo (landing/App Store/portal/WhatsApp).
- [ ] Hermes con límites y handoff.
- [ ] Consentimiento y baja funcionando.
- [ ] UTM/medición definidos.
- [ ] Gate legal revisado (especialmente si hay token/pago/RWA).

---

## 5. Gobernanza de la biblioteca madre

- **Versión:** cada cambio de playbook madre se registra en git; los playbooks de tenant citan la versión/fecha de la biblioteca que usaron.
- **Autoría:** Agora/Founder mantiene la biblioteca; el tenant aprueba su playbook y sus claims.
- **No copiar datos:** los aprendizajes de un tenant se comparten anonimizados/patrones, nunca PII, leads ni expedientes.
- **Devolución:** cada tenant debe devolver al menos 1 aprendizaje por mes (qué hook/canal/objeción funcionó) para enriquecer la biblioteca.
- **Retiro:** si un tenant sale, su ficha se suspende/archiva; su playbook se conserva como histórico privado.

---

## 6. Próximo paso operativo (orden pedido por Marco)

1. **Sincronizar web/iPad con la app nativa** (perfil, prefs ES/EN, moneda, Hermes, wallet/PBOX, referidos, transacciones) y colocar enlaces a Agora en portal/tenant de forma destacada pero sutil.
2. Después: aprobar lenguaje público, primera macro Agora, credenciales SBT piloto Forge/Ark/Rabbitty, contrato de listing con facetas y producción de contenido.
3. Este documento queda como **fuente de verdad de herencia**; cada tenant nuevo empieza copiando `docs/tenant-playbooks/_TEMPLATE.md`.

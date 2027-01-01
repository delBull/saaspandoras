# Tenant Playbook — `ark`

> Hereda de: `docs/AGORA-TENANT-HERENCIA-ADDONS-2027-01.md` (2027-01) y `docs/AGORA-TENANT-PRODUCTS-ACCESS-MEMBERSHIPS-2027-01.md`.
> Estado: `DRAFT` (no publicar promoción hasta aprobación del tenant y gate de liberación).

## 1. Identidad y encuadre
- **Nombre público:** Ark
- **Dueño/aprobador:** equipo Ark
- **Tipo de oferta Agora:** `SAAS` (organizaciones) + `COMMUNITY_MEMBERSHIP` (Arkers) + `PRODUCT_OFFER` (Shop) + `CERTIFICATE` (credenciales SBT)
- **Vertical:** `ANIMAL_WELFARE`
- **Modelo de acceso:** `FREE` (ciudadano) + `SUBSCRIPTION` (organizaciones) + `SERVICE` (implementación municipios/clínicas) + `MEMBERSHIP` gratuita (comunidad)
- **Entrega:** `APP` + `WEB` + `LOCAL_IRL`/`PHYSICAL` (Shop, QR recolección)
- **Verificación:** `TENANT_VERIFIED`, `COMMUNITY_VERIFIED`, `ONCHAIN_ISSUED` (SBT fase posterior)
- **Estado regulatorio:** `UTILITY_ONLY` / `NOT_FINANCIAL` (no HAF/token)

## 2. Promesa y límites
- **Qué es:** plataforma multi-tenant de bienestar animal: ciudadanos reportan animales en calle y adoptan/apadrinan/voluntariado; organizaciones (fundaciones, refugios, clínicas, hospitales, veterinarios, municipios) gestionan animales, historial, adopciones, voluntarios, tesorería y reportes; Ark Shop con vendedores verificados y pago thirdweb.
- **Qué NO es:** token, inversión, moneda, garantía de rescate/diagnóstico/pago; no es RWA.
- **Para quién sí:** Arkers, organizaciones animalistas, clínicas/veterinarios, municipios, vendedores verificados.
- **Para quién NO:** quien busca rendimiento financiero o pagos por rescatar.
- **Evidencia:** Ark App multi-tenant (RLS/entitlements), Ark Shop con comisiones 8–15% y liquidación, QR `ark://pickup/<código>`, webhook thirdweb idempotente, HP ledger operativo.
- **Prohibiciones de copy:** no “invierte”, no prometer pagos/HAF, no diagnóstico médico, no morbo con datos personales.

## 3. Ficha Agora
- **Slug:** `ark` (categoría `ANIMAL_RESCUE_FAUNA`)
- **Aisle:** “Rescatar y donar / gestionar bienestar animal”
- **CTA propuesto al liberar:** `Abrir Ark` (`OPEN_APP`) / `Conocer Ark` (`VIEW_PROJECT`) → `https://harmonyearth.me`
- **Lead magnet:** guía de reporte ciudadano / demo para organizaciones
- **UTM base:** `utm_source=agora&utm_medium=listing&utm_campaign=agora-ark-2027-q1&utm_content=...`

## 4. Oferta
| Oferta | Qué incluye | Precio |
|---|---|---|
| Ark Ciudadano / Arker | reportes, adopción, voluntariado, educación, HP | $0 (existente) |
| Organización pequeña (fundación/refugio) | licencia con módulos/entitlements | **PROPUESTA** $29/mes (validar) |
| Clínica / veterinario / hospital | licencia con módulos clínicos | **PROPUESTA** $79/mes (validar) |
| Municipio | implementación + licencia | **PROPUESTA** desde $1,500 implementación (validar) |
| Ark Shop | catálogo/pedidos/pagos/QR/liquidación | **EXISTENTE** comisión por vendedor: org/refugio 10%, comercio 15%, aliado 12%, clínica 8%, veterinario 8%; plataforma 0% margen |
| Arker Credential / Impact Badge / Org Verified | credenciales SBT no financieras | **$0** con verificación |

## 5. Accesos y credenciales (SPEC)
- **Cuenta Arker:** gratis; reporta sin depender de organización.
- **Arker Credential (SBT):** perfil completo + consentimiento; badge y acceso a comunidad; revocable por fraude.
- **Impact Badge (SBT):** por evento verificado (adopción cerrada, horas de voluntariado, apadrinamiento, reporte validado); no transferible; revocable si se invalida.
- **Organization License:** estado de licencia en Ark; módulos por entitlements.
- **Verified Organization/Seller:** verificación documental + identidad; habilita Shop y liquidación; revocable.
- **Arker Comunidad:** membresía gratuita con credencial activa; sin beneficios financieros.
- **Arker Patrocinador (futuro):** apoyo/badge sin rendimiento ni promesa fiscal sin legal.

## 6. Copy y canales
- **Hooks:** “Reportar un animal en la calle no debería depender de que exista un refugio.” / “Si buscas rendimiento financiero, Ark no es para ti.” / “Cada rescate verificable, cada apoyo trazable.”
- **Caption base:** “Ark conecta ciudadanos, organizaciones y municipios para rescatar y cuidar animales. Reporta, adopta, apadrina o gestiona tu organización; compra en Ark Shop con vendedores verificados.”
- **Keywords:** app reportar animal calle, software refugios, gestión clínica veterinaria, adopción responsable, padrinazgo animal, Ark Shop.
- **Canales:** social con consentimiento e historias reales, SEO/AEO (`llms.txt`, landings por tipo de organización), Google, LinkedIn B2B, email/WhatsApp consentido, partners (veterinarias/marcas aliadas), eventos.

## 7. Hermes y Growth
- **Hermes:** orienta reportes y trámites; no da diagnóstico veterinario, no promete rescates/pagos; canaliza a organización/emergencia local; handoff a Ark.
- **Growth:** funnel ciudadano (reporte/registro → participación → credencial → donativo/voluntariado) y B2B (lead → demo → verificación → licencia → Shop habilitado).

## 8. Métricas
- **North Star:** animales con custodia/casos atendidos; Arkers activos; organizaciones activas; ventas Shop conciliadas.
- **Datos semana 1–4:** `UNKNOWN` hasta liberar ficha y medir.

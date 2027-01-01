# Tenant Playbook — `rabbitty`

> Hereda de: `docs/AGORA-TENANT-HERENCIA-ADDONS-2027-01.md` (2027-01) y `docs/AGORA-TENANT-PRODUCTS-ACCESS-MEMBERSHIPS-2027-01.md`.
> Estado: `DRAFT` (no publicar promoción hasta aprobación del tenant y gate de liberación).
> **Restricción:** Rabbitty **no** usa redes sociales.

## 1. Identidad y encuadre
- **Nombre público:** Rabbitty
- **Dueño/aprobador:** equipo Rabbitty
- **Tipo de oferta Agora:** `SAAS` + `SERVICE` + `MEMBERSHIP` (Business Pass)
- **Vertical:** `FOOD_BEVERAGE`
- **Modelo de acceso:** `SUBSCRIPTION` (planes por negocio) + `SERVICE` (implementación) + `ACCESS` (portal/Shop)
- **Entrega:** `WEB` + `APP` (admin móvil/comprador) + `LOCAL_IRL` (kiosko/QR/impresos)
- **Verificación:** `TENANT_VERIFIED`; `Business Pass` SBT fase posterior
- **Estado regulatorio:** `UTILITY_ONLY` / `NOT_FINANCIAL`

## 2. Promesa y límites
- **Qué es:** SaaS para operar restaurantes y negocios de comida: admin web/iPad/móvil, carta/inventario/compras, reservas reales, reportes/cuadre, lealtad y membresías, portal `/business`, Rabbitty Pay, Bunzy.
- **Qué NO es:** banco, contabilidad certificada, token, inversión; no promete ahorro/ventas.
- **Para quién sí:** restaurantes, cafeterías, bares, food trucks con operación real.
- **Para quién NO:** negocios que sólo buscan presencia social o “crecer en redes”.
- **Evidencia:** panel renovado (admin web/iPad/móvil), reservas CRUD reales, desglose de riel (% real, Stripe), reportes, lealtad/membresías, portal v2, kiosko QR, menú TV, Bunzy.
- **Prohibiciones de copy:** no cifras de ahorro/crecimiento inventadas, no “token”, no prometer resultados fiscales.

## 3. Ficha Agora
- **Slug:** `rabbitty` (categoría `SAAS_SOFTWARE`)
- **Aisle:** “Operar mi restaurante”
- **CTA propuesto al liberar:** `Conocer Rabbitty` (`VIEW_PROJECT`) / `Agendar demo` (`CONTACT`) → `https://rabbitty.me`
- **Lead magnet:** diagnóstico operativo / demo guiada
- **UTM base:** `utm_source=agora&utm_medium=listing&utm_campaign=agora-rabbitty-2027-q1&utm_content=...`

## 4. Oferta
| Oferta | Qué incluye | Precio |
|---|---|---|
| Rabbitty Core | POS/pedidos, carta, inventario, reservas, reportes, panel | **PROPUESTA** $39/mes (validar) |
| Rabbitty Pro | más módulos/analíticas | **PROPUESTA** $79/mes (validar) |
| Multi-sucursal | varias sucursales | **PROPUESTA** desde $149/mes (validar) |
| Implementación | carga de carta/recetas/inventario, capacitación | **PROPUESTA** desde $490 (validar) |
| Lealtad & Membresías | add-on de planes/KPIs | **PROPUESTA** +$29/mes (validar) |
| Rabbitty Pay | riel con desglose exacto | **EXISTENTE** 1% riel + costos Stripe reales; validar |
| Business Pass | credencial SBT con licencia activa | **PROPUESTA** $0 con licencia activa |

## 5. Accesos y credenciales (SPEC)
- **Licencia por negocio:** estado resuelto en Rabbitty; Agora sólo enlaza y, si se expone, muestra estado verificado.
- **Rabbitty Pay:** habilitación tras verificación del negocio; revocable por riesgo/contracargo.
- **Business Pass (SBT):** negocio activo + onboarding completo + identidad/fiscal; badge en Agora y acceso a comunidad de dueños; revocable.

## 6. Copy y canales
- **Hooks:** “¿Tu equipo todavía anota pedidos en papel?” / “Si no puedes ver tu margen real por platillo, esto no es para ti.” / “Reservas, inventario y lealtad en un solo panel, sin montar tres sistemas.”
- **Caption base:** “Rabbitty ordena ventas, cocina, inventario, reservas, lealtad y dinero de tu restaurante. Implementación real, no plantillas.”
- **Keywords:** software restaurantes, POS restaurante México, control de inventario restaurante, reservaciones restaurante, lealtad restaurante, kiosko QR menú.
- **Canales:** SEO/Google, LinkedIn B2B, email/WhatsApp consentido, referidos, partners (contadores/proveedores), Hermes y Growth. **Sin social.**

## 7. Hermes y Growth
- **Hermes:** califica tipo de negocio, módulos y sucursales; agenda demo; no cotiza fuera de lista, no promete ahorros, no da asesoría fiscal; handoff a Rabbitty.
- **Growth:** funnel búsqueda/lead → demo → alta → implementación → primer pedido/reserva real → Business Pass → add-ons/referidos.

## 8. Métricas
- **North Star:** negocios activos con pedido/reserva en 7 días; retención; margen por negocio.
- **Datos semana 1–4:** `UNKNOWN` hasta liberar ficha y medir.

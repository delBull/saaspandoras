# Agora — Onboarding operativo de tenants (2027-01)

**Estado:** aplicado a los primeros 3 tenants nuevos (Forge OS, Rabbitty, Ark). S'Narai ya existía.
**Objetivo:** que una app/tenant pueda entrar a Agora de forma ordenada, verificable y repetible, sin convertirlo en RWA si no lo es.

---

## 1. Flujo de entrada (de solicitud a ficha publicada)

```
1. Solicitud / intake
   → tipo de oferta, vertical, acceso, entrega, estado regulatorio
2. Alta del tenant en `projects`
   → slug único, title, tagline, description, website, logo/cover, business_category,
     allowed_domains, page_layout_type, status='live', is_simulation_mode=false
3. Creación de ficha en `marketplace_listings`
   → project_id + canonical_org_id, category, links.web, cta, badges, platforms
   → estado DRAFT → IN_REVIEW → APPROVED → PUBLISHED (curaduría humana)
4. Verificación de la ficha pública
   → GET /api/v1/marketplace/listings y /api/v1/marketplace/listings/[slug]
   → GET /api/v1/catalog (si aplica oferta/vertical)
5. Playbook del tenant + copy + Hermes/Growth (después de publicar la ficha)
6. Contenido y promoción (solo cuando la ficha ya responde 200)
```

**Regla:** no se promociona una app en contenido hasta que su ficha Agora esté publicada y el enlace responda. El contenido apunta a una ficha viva, no a una promesa.

### 1.1 Campos mínimos del tenant (`projects`)
- `title`, `slug`, `description`, `tagline`
- `website`, `logo_url`, `cover_photo_url`
- `business_category` (enum existente), `page_layout_type` (`access` / `membership` / null)
- `allowed_domains` (sólo dominios reales del tenant; `catalog` valida el enlace contra esta lista)
- `status='live'`, `is_simulation_mode=false`, `is_deleted=false`
- `organization_id` se genera por DB; `canonical_org_id` de la ficha sale de ahí.
- **No** se inventan `price`, `token_price_usd`, `estimated_apy`, `contract_address`, `deployment_status`, `legal_config` certificado ni `tenant_runtime_config` hasta que exista de verdad (evita badges/claims falsos).

### 1.2 Ficha (`marketplace_listings`)
- `tenant_slug` = `slug` del proyecto; `slug` = mismo slug (URL `/marketplace/<slug>`).
- `category`:
  - `FITNESS` → Forge OS
  - `SAAS_SOFTWARE` → Rabbitty
  - `ANIMAL_RESCUE_FAUNA` → Ark
  - `RWA_REAL_ESTATE` → solo S'Narai (RWA real verificado)
- `links.web` = website real; `allowed_domains` debe incluirlo (si no, `catalog` devuelve targetUrl null y CTA Contactar).
- `cta` = label + mode (`VIEW_PROJECT`, `CONTACT`, `OPEN_APP`, `INSTALL`, `REQUEST_ACCESS`).
- `badges` = descriptores reales, no “verificado” si no hay verificación formal.
- `status='PUBLISHED'`, `approved_by='curation:agora'`, `approved_at=NOW()` solo con revisión humana.
- `featured` se decide por curaduría, no por defecto.

### 1.3 Categorías actuales y su significado
| Tipo real | Categoría marketplace | productNature en `/catalog` (derivada) | RWA? |
|---|---|---|---|
| Activo real inmobiliario | `RWA_REAL_ESTATE` | `FRACTIONAL_RIGHT` | Sí, con evidencia/legal |
| SaaS fitness | `FITNESS` | según `page_layout_type` (`ACCESS_LICENSE` o `MEMBERSHIP_PASS`) | No |
| SaaS operativo/comercio | `SAAS_SOFTWARE` | `ACCESS_LICENSE` | No |
| Bienestar animal / comunidad | `ANIMAL_RESCUE_FAUNA` | `MEMBERSHIP_PASS`/`PRODUCT_OFFER` | No |
| Servicios de crecimiento | `GROWTH_SERVICES` | `B2B_SERVICE` | No |
| Otros | `OTHER` | `ACCESS_LICENSE`/`PRODUCT_OFFER` | No |

> La taxonomía facetada de 6 ejes (tipo de oferta, vertical, acceso, entrega, verificación, estado regulatorio) queda como evolución del contrato de listing; hoy se opera con el contrato actual y `page_layout_type`/`business_category`/`allowed_domains`.

---

## 2. Tenants onboardeados ahora

Script idempotente: `scripts/onboard-agora-tenants.mjs`.
Ejecución de producción:
`node --env-file=apps/dashboard/.env.production scripts/onboard-agora-tenants.mjs`

| Tenant | Slug | Categoría | Website | Tipo real | Estado actual | RWA |
|---|---|---|---|---|---|---|
| Forge OS | `forge-os` | `FITNESS` | `https://forgeos.fitness` | SaaS fitness + marketplace de coaches | **Próximamente** (teaser, sin links ni oferta) | No |
| Rabbitty | `rabbitty` | `SAAS_SOFTWARE` | `https://rabbitty.me` | SaaS B2B restaurantes | **Próximamente** (teaser, sin links ni oferta) | No |
| Ark | `ark` | `ANIMAL_RESCUE_FAUNA` | `https://harmonyearth.me` | Plataforma rescate/bienestar animal | **Próximamente** (teaser, sin links ni oferta) | No |
| S'Narai (existente) | `snarai` | `RWA_REAL_ESTATE` | `https://snarai.aztecaz.xyz` | RWA inmobiliario real | **Disponible** (featured, media HTTPS, en `/catalog`) | Sí |

- Los 3 nuevos usan `cta { label: 'Próximamente', mode: 'REQUEST_ACCESS' }`, `links: {}` y badge `Próximamente`. `/api/v1/catalog` los excluye de Ofertas hasta liberar acceso/membresía; el marketplace los muestra como teaser.
- Para liberar un tenant: definir membresía/acceso/credencial, actualizar `links` y `cta`, revisar precios/legal y volver a correr el onboarding. Sólo entonces aparece en Ofertas y contenido/promo.
- S'Narai queda `featured=true`, `icon_url=https://app.pandoras.finance/brands/snarai/logo-gold-transparent.png`, `cover_url=https://app.pandoras.finance/images/snarai_cov.png`; el DTO resuelve también `ipfs://` como fallback.

- Cada uno tiene `projects` (`status='live'`, `is_simulation_mode=false`, `allowed_domains`) y `marketplace_listings` `PUBLISHED`.
- No se crearon contratos, tokens, precios ni flags de verificación legal.
- La ficha aparece en la API pública; tras deploy de la web, en Home/Catálogo/Ofertas y en la app nativa (la app las consume de la misma API).

---

## 3. Cómo entrará un tenant nuevo (SOP corto)

1. **Intake** y clasificación real (SaaS/servicio/membresía/comunidad/RWA).
2. **Alta en `projects`** con dominios permitidos y sin claims no verificados.
3. **Ficha `marketplace_listings`** en `IN_REVIEW`; revisar copy, enlaces, evidencia y categoría.
4. **Aprobar/publicar** (`APPROVED` → `PUBLISHED`, `approved_by` humano).
5. **Verificar** `/api/v1/marketplace/listings/<slug>` y `/api/v1/catalog`.
6. **Crear playbook** desde `docs/tenant-playbooks/_TEMPLATE.md` y adaptar copy/CTA.
7. **Activar Hermes/Growth** sólo con conocimiento verificado y consentimiento.
8. **Recién entonces** producir contenido/promoción con UTM a la ficha.

## 4. Checklist de “listo para promocionar”
- [ ] Ficha `PUBLISHED` responde 200 y link `website` válido.
- [ ] `allowed_domains` correcto; sin enlaces rotos.
- [ ] Descripción sin promesas financieras ni métricas inventadas.
- [ ] Categoría correcta (no RWA si no es RWA).
- [ ] Playbook del tenant aprobado.
- [ ] CTA y UTM definidos.
- [ ] Hermes/Growth con límites y handoff (si aplica).

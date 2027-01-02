# Agora — Onboarding seamless de tenants externos (2027-01)

**Estado:** `IMPLEMENTED (scripts + portal)` — operación lista para repetir con tenants externos.
**Objetivo:** que recibir, curar y liberar un tenant externo en Agora sea un flujo repetible de 10–20 minutos, con autoridad clara y sin tocar el core de Agora para cada caso.

---

## 1. Flujo end-to-end

```
1. Intake (manifest/JSON con datos reales)
   ↓
2. node --env-file=apps/dashboard/.env.production scripts/agora-onboard-tenant.mjs --manifest=tenant.json --apply
   → crea/actualiza projects + marketplace_listings (IN_REVIEW por defecto)
   → guarda applicant_email del owner
   ↓
3. Owner entra a https://dash.pandoras.finance/portal/<slug>/agora
   (magic link con su email o sesión admin/wallet autorizada)
   → completa perfil Agora (identidad, links/redes, capturas, oferta/acceso, precio)
   → ve su Agora readiness (80% perfil + 20% hub global)
   ↓
4. Operador Pandora's revisa ficha/claims (curaduría humana) y publica:
   node scripts/agora-onboard-tenant.mjs --manifest=tenant.json --apply --publish
   (o edición controlada en admin)
   ↓
5. Si el plan lo incluye: operador asigna producto/canal en admin/Nexus
   (HERMES / GROWTH_OS / TOKENIZATION / DEV_ACCESS / MEDIA_CO)
   → owner genera sus API keys en /portal/<slug>/developers
   ↓
6. Ficha PUBLISHED + enlace 200 → recién entonces promoción/contenido
```

## 2. Piezas ya cableadas

| Pieza | Dónde | Estado |
|---|---|---|
| Alta genérica de tenant | `scripts/agora-onboard-tenant.mjs` (dry-run por defecto; `--apply`; `--publish`) | Listo |
| Perfil público del tenant + readiness | `/portal/[organizationSlug]/agora` + `lib/agora/tenant-profile.ts` | Listo (pendiente deploy) |
| Permisos del portal | `agora.profile.read` / `agora.profile.write` (owner/admin/operator) | Listo |
| Developer Hub / API keys | `/portal/[organizationSlug]/developers` + `DEV_ACCESS` | Existente; habilitado para tenants |
| Enlaces sociales/Discord | `marketplace_listings.links` + ficha web/mobile + DAO | Listo |
| Enablement masivo de nuestros 3 tenants | `scripts/enable-agora-tenants.mjs` | Aplicado en prod (2027-01-02) |
| Credenciales locales de nuestros 3 tenants | `scripts/provision-agora-tenant-credentials.mjs` | Ejecutado; claves en env locales ignorados por git + backup local 600 |

## 3. Reglas para que siga siendo simple

1. **Un solo `projects` + una sola `marketplace_listings` por tenant**: Agora no duplica el core del tenant.
2. **Nada se publica sin revisión humana**; el tenant puede editar su ficha publicada, pero no `status`, `featured` ni badges de verificación.
3. **El tenant no puede inventar precios/claims**: el precio público lo aprueba el tenant en su dash; los claims legales se revisan en curaduría.
4. **Los productos/canales de Pandora's→tenant se asignan en admin/Nexus**, no en el dash del tenant. El tenant sólo gestiona sus llaves en `/developers`.
5. **Sin contratos/tokens por defecto**: blockchain sólo cuando exista derecho/credencial verificable y legal (ver ADR-025).
6. **Readiness informativo, no bloqueante**: sirve para incentivar fichas completas y sincronizar con el readiness global del hub.

## 4. Checklist de liberación (tenant externo)

- [ ] `slug`/`title`/`description` reales y sin claims no verificables.
- [ ] `website` HTTPS y `allowed_domains` correctos.
- [ ] Owner email/wallet configurado para acceso al portal.
- [ ] Perfil Agora completado (readiness ≥80 recomendado), redes y Discord añadidos.
- [ ] CTA y oferta reales (no “Próximamente” si se libera acceso).
- [ ] Productos/canales asignados según contrato (si aplica).
- [ ] `DEV_ACCESS`/API keys generadas por el owner si va a integrar.
- [ ] Ficha `PUBLISHED` y enlace 200 verificado.
- [ ] Notificaciones/UTM listos antes de cualquier promoción.

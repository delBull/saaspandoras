# I18N — Portales (ES/EN)

Alcance: portales de tenant (Hermes Portal, Growth OS, RWA/Ecosystem) y login de portal.
No aplica a admin/Nexus ni a landings públicas salvo que se migren explícitamente.

## Cómo funciona

- **Locale del portal:** `resolvePortalLocale(organizationSlug)` en `apps/dashboard/src/lib/i18n/portal-locale.server.ts`.
  1. Cookie `portal_locale` (`es` | `en`) si el usuario eligió idioma.
  2. `projects.tenant_runtime_config.language` (default del tenant, editable en Settings → Kernel Hermes AI).
  3. Header `Accept-Language`.
  4. Fallback `es`.
- **Provider cliente:** `PortalI18nProvider` (`apps/dashboard/src/components/i18n/PortalI18nProvider.tsx`).
  - `usePortalI18n()` devuelve `{ locale, setLocale, tr }`.
  - `tr(es, en)` devuelve el texto en el idioma activo.
  - `PortalLanguageToggle` cambia cookie y recarga para aplicar el idioma también en Server Components.
- **Server Components:** usar `resolvePortalLocale(slug)` + `pickPortalCopy(locale, es, en)`.

## Regla de mantenimiento (obligatoria)

**Toda página/componente de portal que se edite (textos, labels, empty states, botones,
modales, toasts, errores de UI) debe actualizar AMBOS idiomas en el mismo cambio.**
No dejar texto hardcodeado en un solo idioma.

- En Client Components: `const { tr } = usePortalI18n();` y `tr('Texto en español', 'English text')`.
- En Server Components: `const locale = await resolvePortalLocale(organizationSlug);`
  y `pickPortalCopy(locale, 'Texto en español', 'English text')`.
- Si se agrega un nuevo portal/layout, envolverlo en `PortalI18nProvider` con `resolvePortalLocale`.
- Verificar que el idioma se pueda cambiar desde `PortalLanguageToggle` y que el tenant pueda
  fijar su default en Settings (`language: es | en`).

## Estado actual (2026-12-26)

Migrados a ES/EN con `tr` / `pickPortalCopy`:
- `app/portal/login` (layout + página)
- `components/sovereign-mesh/SovereignHeader.tsx`
- `components/hermes-portal/PortalSidebar.tsx`
- `components/hermes-portal/policies/PoliciesDashboard.tsx`
- `components/hermes-portal/knowledge/*` (header, métricas, health, sources, verified, business context, advanced)
- `app/portal/[organizationSlug]/settings/SettingsClient.tsx` (encabezados, tabs, labels principales y modal)
- `app/portal/[organizationSlug]/developers/*` y `app/ecosystem/[organizationSlug]/developers/page.tsx`
- `app/portal/[organizationSlug]/activity/ActivityClient.tsx`
- `app/growth-os/organizations/[organizationSlug]/components/GrowthOsSidebar.tsx`
- `app/growth-os/organizations/[organizationSlug]/developer/DeveloperHubClient.tsx`

Pendiente de migración incremental (al tocarlas, aplicar la regla anterior):
- Resto de páginas/componentes de Hermes Portal, Growth OS y RWA que aún tengan copy
  hardcodeado (Media Studio, Demand, Conversations, Journeys, Audience, CRM, Billing,
  Calendar, Add-ons, Engage, etc.).
- `@pandoras/display-engine` widget (textos propios; migrar con su propio provider o props `locale`).

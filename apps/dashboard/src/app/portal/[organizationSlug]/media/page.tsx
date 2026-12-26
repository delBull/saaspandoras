import React from 'react';
import { MediaStudioDashboard } from '@/components/hermes-portal/media/MediaStudioDashboard';
import { MediaLibrary } from './MediaLibrary';
import { MediaComposer } from './MediaComposer';
import { MediaTabs } from './MediaTabs';
import { listTenantAssets } from '@/lib/media/tenant-assets';
import { ContentRunwayPanel } from '@/components/content/ContentRunwayPanel';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';

export const dynamic = 'force-dynamic';

/**
 * /portal/[organizationSlug]/media — Media Studio del tenant.
 *
 * Antes esta ruta redirigía a `/demand`, lo que dejaba el Media Studio
 * (`MediaStudioDashboard`, con la recarga de saldo) sin ninguna página que lo
 * montara: el tenant no podía recargar créditos desde el Portal.
 *
 * La autorización NO depende de esta página: el `layout` del portal resuelve la
 * sesión (`resolvePortalContext`) y redirige a login/unauthorized, y las APIs
 * que consume el dashboard (`/api/v1/hermes/media/*`) validan sesión de portal.
 */
export default async function MediaStudioPage({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}) {
  const { organizationSlug } = await params;
  // Assets para el compositor (si falla, el formulario sigue usable con URL manual).
  const assets = await listTenantAssets(organizationSlug, 24).catch(() => []);
  const locale = await resolvePortalLocale(organizationSlug);

  return (
    <div className="space-y-4">
      <ContentRunwayPanel org={organizationSlug} variant="portal" locale={locale} />
      {/*
        Una vista a la vez. Antes se apilaban compositor + biblioteca + estudio GPU
        + recarga, y la sección se sentía cargada. Cada vista conserva sus permisos
        y sus llamadas: esto es sólo presentación.
      */}
      <MediaTabs
        composer={<MediaComposer organizationSlug={organizationSlug} assets={assets} />}
        library={<MediaLibrary organizationSlug={organizationSlug} />}
        account={<MediaStudioDashboard organizationSlug={organizationSlug} />}
      />
    </div>
  );
}

import { redirect } from 'next/navigation';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';
import HermesSettingsClient from './HermesSettingsClient';

export const dynamic = 'force-dynamic';

/**
 * Hermes Agent Studio — configuración del tenant.
 *
 * La sesión y la pertenencia se resuelven en servidor con `resolvePortalContext`.
 * El slug del query es solo contexto de ruteo: nunca autoridad.
 */
export default async function HermesSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string }>;
}) {
  const { slug } = await searchParams;
  const requestedSlug = (slug || '').trim();
  if (!requestedSlug) {
    redirect('/portal/login?return=/growth-os/hermes/settings');
  }

  const ctx = await tryResolvePortalContext(requestedSlug);
  if (!ctx) {
    redirect(`/portal/login?return=${encodeURIComponent(`/growth-os/hermes/settings?slug=${requestedSlug}`)}`);
  }

  const canEdit =
    ctx.tenant.permissions.includes('growth.content') ||
    ctx.tenant.permissions.includes('settings.write');
  if (!canEdit) {
    redirect(`/portal/${encodeURIComponent(ctx.organization.slug)}/overview?error=unauthorized`);
  }

  return <HermesSettingsClient initialSlug={ctx.organization.slug} />;
}

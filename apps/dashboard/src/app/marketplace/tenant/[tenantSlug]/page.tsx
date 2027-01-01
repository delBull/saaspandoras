import type { Metadata } from 'next';
import { AgoraTenantClient } from '@/components/agora/AgoraTenantClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Tenant · Agora — By Pandora's",
  description: 'Ficha de tenant, evidencia y ofertas publicadas en Agora.',
};

export default async function MarketplaceTenantPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  return <AgoraTenantClient tenantSlug={String(tenantSlug || '').toLowerCase()} />;
}

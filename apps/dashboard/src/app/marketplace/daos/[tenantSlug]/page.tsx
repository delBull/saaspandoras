import type { Metadata } from 'next';
import { AgoraDaoClient } from '@/components/agora/AgoraDaoClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ tenantSlug: string }> }): Promise<Metadata> {
  const { tenantSlug } = await params;
  const slug = String(tenantSlug || '').toLowerCase();
  return {
    title: `DAO ${slug} · Agora — By Pandora's`,
    description: 'Gobernanza on-chain, propuestas, miembros y tesorería del tenant en Agora.',
  };
}

export default async function MarketplaceDaoPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenantSlug: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ tenantSlug }, query] = await Promise.all([params, searchParams]);
  return <AgoraDaoClient tenantSlug={String(tenantSlug || '').toLowerCase()} initialTab={query?.tab} />;
}

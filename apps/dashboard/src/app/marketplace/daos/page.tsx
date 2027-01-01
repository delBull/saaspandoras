import type { Metadata } from 'next';
import { AgoraDaosClient } from '@/components/agora/AgoraDaosClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "DAOs · Agora — By Pandora's",
  description: 'Espacios DAO y propuestas on-chain de tenants publicados en Agora.',
};

export default function MarketplaceDaosPage() {
  return <AgoraDaosClient />;
}

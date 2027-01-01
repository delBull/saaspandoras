import type { Metadata } from 'next';
import { AgoraOffersClient } from '@/components/agora/AgoraOffersClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Ofertas · Agora — By Pandora's",
  description: 'Ofertas y participaciones de tenants verificados en Agora.',
};

export default function MarketplaceOffersPage() {
  return <AgoraOffersClient />;
}

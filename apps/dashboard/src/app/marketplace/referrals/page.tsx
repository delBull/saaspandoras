import type { Metadata } from 'next';
import { AgoraReferralsClient } from '@/components/agora/AgoraReferralsClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Referir amigos · Agora — By Pandora's",
  description: 'Comparte tu enlace de invitación y sigue tus referidos en Agora.',
};

export default function MarketplaceReferralsPage() {
  return <AgoraReferralsClient />;
}

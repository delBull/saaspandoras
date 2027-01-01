import type { Metadata } from 'next';
import { AgoraActivityClient } from '@/components/agora/AgoraActivityClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Actividad · Agora — By Pandora's",
  description: 'Actividad pública anónima de fichas publicadas en Agora.',
};

export default function MarketplaceActivityPage() {
  return <AgoraActivityClient />;
}

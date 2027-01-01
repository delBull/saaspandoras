import type { Metadata } from 'next';
import { AgoraContactsClient } from '@/components/agora/AgoraContactsClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Contactos · Agora — By Pandora's",
  description: 'Contactos guardados en este dispositivo.',
};

export default function MarketplaceContactsPage() {
  return <AgoraContactsClient />;
}

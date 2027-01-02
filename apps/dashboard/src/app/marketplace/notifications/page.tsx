import type { Metadata } from 'next';
import { AgoraNotificationsClient } from '@/components/agora/AgoraNotificationsClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Notificaciones · Agora — By Pandora's",
  description: 'Bandeja in-app de compras, gobernanza, wallet y avisos de Agora by Pandora’s.',
};

export default function MarketplaceNotificationsPage() {
  return <AgoraNotificationsClient />;
}

import type { Metadata } from 'next';
import { AgoraTransactionsClient } from '@/components/agora/AgoraTransactionsClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Historial · Agora — By Pandora's",
  description: 'Historial de transacciones y reclamos PBOX de tu cuenta Agora.',
};

export default function MarketplaceTransactionsPage() {
  return <AgoraTransactionsClient />;
}

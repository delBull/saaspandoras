import type { Metadata } from 'next';
import { AgoraPboxClient } from '@/components/agora/AgoraPboxClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Wallet y PBOX · Agora — By Pandora's",
  description: 'Saldo y reclamos de PBOX, token de utilidad de Agora by Pandora’s.',
};

export default function MarketplaceWalletPage() {
  return <AgoraPboxClient />;
}

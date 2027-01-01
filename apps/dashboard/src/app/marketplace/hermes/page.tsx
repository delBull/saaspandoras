import type { Metadata } from 'next';
import { AgoraHermesClient } from '@/components/agora/AgoraHermesClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Hermes · Agora — By Pandora's",
  description: 'Hermes, guía de sólo lectura sobre tenants, ofertas, DAOs y PBOX de Agora.',
};

export default function MarketplaceHermesPage() {
  return <AgoraHermesClient />;
}

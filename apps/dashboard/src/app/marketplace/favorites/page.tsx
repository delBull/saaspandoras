import type { Metadata } from 'next';
import { AgoraFavoritesClient } from '@/components/agora/AgoraFavoritesClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Favoritos · Agora — By Pandora's",
  description: 'Fichas guardadas en este dispositivo.',
};

export default function MarketplaceFavoritesPage() {
  return <AgoraFavoritesClient />;
}

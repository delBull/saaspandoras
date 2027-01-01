import type { Metadata } from 'next';
import { AgoraCatalogClient } from '@/components/agora/AgoraCatalogClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Catálogo · Agora — By Pandora's",
  description: 'Catálogo curado de apps, activos reales y servicios verificados de Pandora’s.',
};

export default function MarketplaceCatalogPage() {
  return <AgoraCatalogClient />;
}

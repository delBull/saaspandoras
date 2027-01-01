import type { Metadata } from 'next';
import { AgoraAccountClient } from '@/components/agora/AgoraAccountClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Perfil · Agora — By Pandora's",
  description: 'Tu perfil, avatar, preferencias y seguridad en Agora.',
};

export default function MarketplaceAccountPage() {
  return <AgoraAccountClient />;
}

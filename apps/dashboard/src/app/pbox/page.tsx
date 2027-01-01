import type { Metadata } from 'next';
import { AgoraPboxClient } from '@/components/agora/AgoraPboxClient';
import { AgoraWebProvider } from '@/components/agora/AgoraWebProvider';
import { AgoraWebShell } from '@/components/agora/AgoraWebShell';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Mi PBOX · Agora — By Pandora's",
  description: 'Saldo y reclamos de PBOX, token de utilidad de Agora by Pandora’s.',
};

export default function PboxPage() {
  return (
    <AgoraWebProvider>
      <AgoraWebShell>
        <AgoraPboxClient />
      </AgoraWebShell>
    </AgoraWebProvider>
  );
}

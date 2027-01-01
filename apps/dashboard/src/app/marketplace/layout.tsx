import React from 'react';
import { AgoraWebProvider } from '@/components/agora/AgoraWebProvider';
import { AgoraWebShell } from '@/components/agora/AgoraWebShell';

export const dynamic = 'force-dynamic';

export default function MarketplaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <AgoraWebProvider>
      <AgoraWebShell>{children}</AgoraWebShell>
    </AgoraWebProvider>
  );
}

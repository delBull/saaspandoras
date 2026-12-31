'use client';

import React from 'react';
import type { NexusAuthContext } from '@saasfly/shared';
import { NexusShell } from '@/components/nexus/shell/NexusShell';
import { NexusSidebar } from '@/components/nexus/shell/NexusSidebar';
import { NexusHeader } from '@/components/nexus/shell/NexusHeader';
import { NexusContextBar } from '@/components/nexus/shell/NexusContextBar';
import { PasskeySecurityNudge } from '@/components/auth/PasskeySecurityNudge';

/**
 * Marco de shell Nexus para páginas que no son el Command Center ni el
 * Operations Hub (p. ej. SMAV). Mantiene sidebar, header, context bar y la
 * alerta de biometría sin abrir una pantalla aislada.
 */
export function NexusPageFrame({
  auth,
  children,
}: {
  auth: NexusAuthContext;
  children: React.ReactNode;
}) {
  const handleAction = (action: string) => {
    if (action === 'SETTINGS') {
      window.location.href = '/nexus/settings';
      return;
    }
    window.location.href = '/nexus';
  };

  return (
    <NexusShell>
      <div className="flex flex-1 w-full overflow-hidden relative min-h-0">
        <NexusSidebar auth={auth} hermesEnabled={false} onAction={handleAction} />
        <div className="flex-1 flex flex-col min-w-0 bg-[#0A0A0E]">
          <NexusHeader
            role={auth.role}
            permissions={auth.permissions as unknown as Record<string, boolean | undefined>}
          />
          <div className="flex-1 flex overflow-y-auto min-h-0 relative">
            <div className="flex-1 min-w-0">{children}</div>
          </div>
        </div>
      </div>
      <NexusContextBar auth={auth} />
      <PasskeySecurityNudge mode="dashboard" />
    </NexusShell>
  );
}

'use client';

import React from 'react';
import { Rocket } from 'lucide-react';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

interface GrowthOsFooterProps {
  slugId: string;
}

export function GrowthOsFooter({ slugId }: GrowthOsFooterProps) {
  const { tr } = usePortalI18n();
  return (
    <footer className="h-10 bg-[#060608] border-t border-white/10 flex items-center justify-between px-4 sm:px-6 shrink-0 z-30 text-[11px] font-mono text-zinc-500 backdrop-blur-md select-none">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1.5 text-zinc-400">
          <Rocket className="w-3.5 h-3.5 text-violet-400" />
          <span>GROWTH OS KERNEL V2.1</span>
        </div>
        <span className="hidden sm:inline text-zinc-700">•</span>
        <span className="hidden sm:inline text-zinc-500">{tr('Tenant', 'Tenant')}: <strong className="text-zinc-300">{slugId}</strong></span>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>{tr('PIPELINE ENGINE ONLINE', 'PIPELINE ENGINE ONLINE')}</span>
        </div>
      </div>
    </footer>
  );
}

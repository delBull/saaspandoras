'use client';

import React from 'react';
import Link from 'next/link';
import { Rocket, Layers, Bot, Landmark, LogOut } from 'lucide-react';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

interface GrowthOsHeaderProps {
  slugId: string;
  orgName: string;
}

export function GrowthOsHeader({ slugId, orgName }: GrowthOsHeaderProps) {
  const { tr } = usePortalI18n();
  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (err: unknown) {
      console.warn('[GrowthOsHeader] Logout API warning:', err);
    }

    const cookiesToClear = [
      'pandoras_portal_session',
      'pandoras_nexus_token',
      'nexus_token',
      'auth_token',
      '__pbox_sid',
      'pbox_session_v3',
      'wallet-address',
      'thirdweb:wallet-address',
      'pd_current_tenant',
      'portal_slug',
      'snarai_project_slug',
    ];
    cookiesToClear.forEach((name) => {
      document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0;`;
    });

    try {
      localStorage.removeItem('wallet-session');
      localStorage.removeItem('wallet-address');
      localStorage.setItem('wallet-logged-out', 'true');
      localStorage.removeItem('snarai_wallet');
      localStorage.removeItem('thirdweb:active-wallet');
      sessionStorage.clear();
    } catch (storageErr: unknown) {
      console.warn('[GrowthOsHeader] Storage cleanup warning:', storageErr);
    }

    window.location.href = '/accessv2';
  };

  return (
    <header className="h-12 bg-[#09090D] border-b border-white/10 flex items-center justify-between px-4 shrink-0 text-xs font-mono z-30 backdrop-blur-xl">
      {/* Left: Brand Identity & Tenant */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 bg-violet-500/10 px-2.5 py-1 rounded-lg border border-violet-500/20">
          <Rocket className="w-3.5 h-3.5 text-violet-400" />
          <span className="font-bold text-violet-300 tracking-wider">GROWTH OS</span>
          <span className="text-[10px] bg-violet-500/20 text-violet-300 px-1.5 py-0.2 rounded font-mono">ENGINE</span>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-zinc-400">
          <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-pulse" />
          <span className="text-[11px] text-zinc-300 font-semibold">{orgName}</span>
        </div>
      </div>

      {/* Center: Cross-Plane Seamless Switcher */}
      <div className="hidden md:flex items-center gap-1.5 bg-black/40 p-1 rounded-xl border border-white/5">
        <Link
          href={`/ecosystem/${slugId}`}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-zinc-400 hover:text-amber-300 hover:bg-amber-500/10 border border-transparent hover:border-amber-500/20 transition-all text-[11px] font-medium"
          title={tr('Ecosystem Hub Central', 'Central Ecosystem Hub')}
        >
          <Layers className="w-3.5 h-3.5 text-amber-400" />
          <span>{tr('Ecosystem Hub', 'Ecosystem Hub')}</span>
        </Link>
        <div className="h-3 w-px bg-white/10" />
        <Link
          href={`/portal/${slugId}`}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-zinc-400 hover:text-emerald-300 hover:bg-emerald-500/10 border border-transparent hover:border-emerald-500/20 transition-all text-[11px] font-medium"
          title={tr('Hermes AI OS', 'Hermes AI OS')}
        >
          <Bot className="w-3.5 h-3.5 text-emerald-400" />
          <span>{tr('Hermes AI', 'Hermes AI')}</span>
        </Link>
        <div className="h-3 w-px bg-white/10" />
        <Link
          href={`/profile/projects/${slugId}/manage`}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-zinc-400 hover:text-indigo-300 hover:bg-indigo-500/10 border border-transparent hover:border-indigo-500/20 transition-all text-[11px] font-medium"
          title={tr('Protocol Tokenomics & Capital', 'Protocol Tokenomics & Capital')}
        >
          <Landmark className="w-3.5 h-3.5 text-indigo-400" />
          <span>{tr('Tokenomics', 'Tokenomics')}</span>
        </Link>
      </div>

      {/* Right User State & Logout */}
      <div className="flex items-center gap-2.5">
        <div className="px-2 py-0.5 bg-violet-500/10 border border-violet-500/20 rounded-lg text-violet-300 text-[10px] font-mono">
          {tr('⚡ ADQUISICIÓN ACTIVA', '⚡ ACQUISITION ACTIVE')}
        </div>
        <button
          onClick={handleLogout}
          className="p-1.5 rounded-lg text-white/30 hover:text-white/80 hover:bg-white/[0.06] transition-all cursor-pointer"
          title={tr('Cerrar Sesión', 'Log Out')}
        >
          <LogOut size={14} />
        </button>
      </div>
    </header>
  );
}

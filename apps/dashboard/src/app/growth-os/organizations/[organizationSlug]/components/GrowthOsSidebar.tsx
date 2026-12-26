'use client';

/**
 * 🏛️ Growth OS Sidebar & Mobile Drawer Navigation
 * apps/dashboard/src/app/growth-os/organizations/[organizationSlug]/components/GrowthOsSidebar.tsx
 *
 * Implements desktop collapsible sidebar and mobile slide-over drawer with backdrop blur,
 * matching Hermes Portal's modern aesthetic and enabling cross-plane hybrid navigation.
 */

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  CalendarDays,
  Target,
  Users,
  Mail,
  Sparkles,
  Wallet,
  ShieldAlert,
  Activity,
  BarChart2,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Lock,
  ShieldCheck,
  Compass,
  Code2,
} from 'lucide-react';
import { toast } from 'sonner';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

interface GrowthOsSidebarProps {
  slugId: string;
  orgName: string;
  hasHermes?: boolean;
  enabledCapabilities?: string[];
}

interface GrowthNavItem {
  label: string;
  labelEn?: string;
  href: string;
  icon: React.ElementType;
  section: 'ops' | 'gov';
  capability?: string;
}

export function GrowthOsSidebar({ slugId, orgName, hasHermes: _hasHermes, enabledCapabilities = [] }: GrowthOsSidebarProps) {
  const pathname = usePathname();
  const { tr } = usePortalI18n();
  const labelOf = (item: GrowthNavItem) => tr(item.label, item.labelEn ?? item.label);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [loadingIntent, setLoadingIntent] = useState<string | null>(null);

  const handleLockedClick = async (e: React.MouseEvent, capability?: string, label?: string) => {
    e.preventDefault();
    if (!capability) return;
    
    // Simple debouncing/visual feedback
    if (loadingIntent === capability) return;
    setLoadingIntent(capability);

    try {
      const res = await fetch('/api/v1/growth/upgrade-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ capability, label })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      toast.info(
        tr(
          `"${label || 'Este módulo'}" no está incluido en tu plan actual. Registramos tu interés para el equipo.`,
          `"${label || 'This module'}" is not included in your current plan. We shared your interest with the team.`,
        ),
      );
    } catch (error) {
      console.error('Failed to send upgrade intent', error);
      toast.error(
        tr(
          `"${label || 'Este módulo'}" no está disponible en tu plan actual. No se pudo registrar la solicitud.`,
          `"${label || 'This module'}" is not available in your current plan. We could not record your request.`,
        ),
      );
    } finally {
      setTimeout(() => setLoadingIntent(null), 1000);
    }
  };

  const basePath = `/growth-os/organizations/${slugId}`;

  const navItems: GrowthNavItem[] = [
    { label: 'Overview', labelEn: 'Overview', href: '', icon: LayoutDashboard, section: 'ops' },
    { label: 'SMAV & Visibilidad', labelEn: 'SMAV & Visibility', href: '/smav', icon: Compass, section: 'ops' },
    { label: 'Campañas de Crecimiento', labelEn: 'Growth Campaigns', href: '/growth/marketing', icon: BarChart2, section: 'ops', capability: 'growth.email' },
    { label: 'Calendario', labelEn: 'Calendar', href: '/calendar', icon: CalendarDays, section: 'ops' },
    { label: 'Mission Control', labelEn: 'Mission Control', href: '/missions', icon: Target, section: 'ops' },
    { label: 'Pipeline & CRM', labelEn: 'Pipeline & CRM', href: '/pipeline', icon: Users, section: 'ops', capability: 'growth.crm' },
    { label: 'Developer Hub', labelEn: 'Developer Hub', href: '/developer', icon: Code2, section: 'ops' },
    { label: 'Aprobaciones', labelEn: 'Approvals', href: '/approvals', icon: ShieldCheck, section: 'gov' },
    { label: 'Email Marketing', labelEn: 'Email Marketing', href: '/email', icon: Mail, section: 'ops', capability: 'growth.email' },
    { label: 'NFT Lab & Passes', labelEn: 'NFT Lab & Passes', href: '/nft-lab', icon: Sparkles, section: 'ops', capability: 'growth.nft' },
    { label: 'Pay & Finanzas', labelEn: 'Pay & Finance', href: '/finance', icon: Wallet, section: 'ops', capability: 'growth.finance' },
    { label: 'Governance Center', labelEn: 'Governance Center', href: '/governance', icon: ShieldAlert, section: 'gov', capability: 'growth.governance' },
    { label: 'Activity & Audit', labelEn: 'Activity & Audit', href: '/activity', icon: Activity, section: 'gov', capability: 'growth.governance' },
  ];

  const hasAccess = (capability?: string) => {
    if (!capability) return true;
    return enabledCapabilities.includes(capability);
  };

  const isActive = (href: string) => {
    const fullPath = `${basePath}${href}`;
    return href === '' ? pathname === basePath : pathname.startsWith(fullPath);
  };

  const opsItems = navItems.filter((i) => i.section === 'ops');
  const govItems = navItems.filter((i) => i.section === 'gov');

  return (
    <>
      {/* ── MOBILE HEADER (NAVBAR) ── */}
      <div className="md:hidden flex items-center justify-between h-16 px-4 bg-[#050505] border-b border-white/10 shrink-0 sticky top-0 z-30 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center text-white font-bold text-xs shadow-md">
            G
          </div>
          <div>
            <h2 className="text-white font-bold text-sm leading-tight">Growth OS</h2>
            <p className="text-zinc-400 text-xs truncate max-w-[150px]">{orgName}</p>
          </div>
        </div>
        <button
          onClick={() => setIsMobileOpen(true)}
          className="p-2 rounded-xl bg-white/[0.04] text-zinc-300 hover:text-white hover:bg-white/[0.08] transition-colors border border-white/10"
          aria-label={tr('Abrir Menú', 'Open Menu')}
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* ── MOBILE SLIDE-OVER DRAWER & BACKDROP ── */}
      {isMobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          {/* Backdrop with a11y keyboard listener */}
          <button
            type="button"
            className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity cursor-pointer border-0 w-full h-full text-left"
            onClick={() => setIsMobileOpen(false)}
            aria-label={tr('Cerrar navegación lateral', 'Close side navigation')}
          />

          {/* Drawer Panel */}
          <div className="relative flex-1 flex flex-col max-w-[280px] w-full bg-[#050505] border-r border-white/10 text-zinc-300 z-50 h-full shadow-2xl">
            <div className="flex items-center justify-between h-16 px-4 border-b border-white/10">
              <Link
                href={`/ecosystem/${slugId}`}
                onClick={() => setIsMobileOpen(false)}
                className="flex items-center gap-2.5 group"
                title="Regresar al Hub Central"
              >
                <div className="w-7 h-7 rounded-lg bg-violet-600 flex items-center justify-center text-white font-bold text-xs group-hover:scale-105 transition-transform">
                  G
                </div>
                <div>
                  <span className="text-white font-bold text-sm tracking-tight group-hover:text-amber-300 transition-colors">Growth OS</span>
                  <span className="text-[10px] text-zinc-400 block -mt-0.5">← Hub Central</span>
                </div>
              </Link>
              <button
                onClick={() => setIsMobileOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                aria-label={tr('Cerrar Menú', 'Close Menu')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
              <div className="px-2 pb-1 text-[10px] font-bold text-zinc-500 uppercase tracking-wider font-mono">
                {tr('Operaciones', 'Operations')}
              </div>
              {opsItems.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                const access = hasAccess(item.capability);
                return (
                  <Link
                    key={item.href}
                    href={access ? `${basePath}${item.href}` : '#'}
                    onClick={(e) => {
                      if (!access) {
                        void handleLockedClick(e, item.capability, labelOf(item));
                      } else {
                        setIsMobileOpen(false);
                      }
                    }}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      !access 
                        ? 'opacity-50 cursor-not-allowed text-zinc-500' 
                        : active
                        ? 'bg-violet-600/20 text-violet-300 border border-violet-500/30 font-semibold'
                        : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${!access ? 'text-zinc-600' : active ? 'text-violet-400' : 'text-zinc-400'} shrink-0`} />
                    <span className="truncate flex-1">{labelOf(item)}</span>
                    {!access && <Lock className="w-3.5 h-3.5 text-zinc-600 shrink-0" />}
                  </Link>
                );
              })}

              <div className="px-2 pt-4 pb-1 text-[10px] font-bold text-zinc-500 uppercase tracking-wider font-mono">
{tr('Gobernanza & Auditoría', 'Governance & Audit')}
              </div>
              {govItems.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                const access = hasAccess(item.capability);
                return (
                  <Link
                    key={item.href}
                    href={access ? `${basePath}${item.href}` : '#'}
                    onClick={(e) => {
                      if (!access) {
                        void handleLockedClick(e, item.capability, labelOf(item));
                      } else {
                        setIsMobileOpen(false);
                      }
                    }}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      !access 
                        ? 'opacity-50 cursor-not-allowed text-zinc-500' 
                        : active
                        ? 'bg-violet-600/20 text-violet-300 border border-violet-500/30 font-semibold'
                        : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${!access ? 'text-zinc-600' : active ? 'text-violet-400' : 'text-zinc-400'} shrink-0`} />
                    <span className="truncate flex-1">{labelOf(item)}</span>
                    {!access && <Lock className="w-3.5 h-3.5 text-zinc-600 shrink-0" />}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* ── DESKTOP SIDEBAR ── */}
      <aside
        className={`hidden md:flex flex-col shrink-0 bg-[#050505] border-r border-white/10 text-zinc-300 transition-all duration-300 backdrop-blur-xl h-full overflow-hidden select-none ${
          isCollapsed ? 'w-16 items-center' : 'w-64'
        }`}
      >
        <div className={`border-b border-white/10 w-full ${isCollapsed ? 'p-3.5 flex justify-center' : 'p-5'}`}>
          <div className="flex items-center justify-between w-full">
            <Link
              href={`/ecosystem/${slugId}`}
              className={`flex items-center group transition-all ${isCollapsed ? 'justify-center w-full' : 'gap-3 min-w-0'}`}
              title="Regresar al Hub Central"
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center text-white font-bold text-sm shadow-md shrink-0 group-hover:scale-105 group-hover:ring-2 group-hover:ring-amber-500/50 transition-all">
                G
              </div>
              {!isCollapsed && (
                <div className="overflow-hidden">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-white font-bold text-base tracking-tight truncate group-hover:text-amber-300 transition-colors">Growth OS</h2>
                  </div>
                  <p className="text-xs text-zinc-400 truncate flex items-center gap-1 group-hover:text-zinc-300">
                    ← Hub Central ({orgName})
                  </p>
                </div>
              )}
            </Link>
          </div>
        </div>

        <nav className={`flex-1 py-4 space-y-1.5 overflow-y-auto w-full ${isCollapsed ? 'px-1 items-center' : 'px-3'}`}>
          {!isCollapsed && (
            <div className="px-2 pt-1 pb-1 text-[10px] font-bold text-zinc-500 uppercase tracking-wider font-mono">
              {tr('Operaciones', 'Operations')}
            </div>
          )}
          {opsItems.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            const access = hasAccess(item.capability);
            return (
              <Link
                key={item.href}
                href={access ? `${basePath}${item.href}` : '#'}
                onClick={(e) => {
                  if (!access) {
                    void handleLockedClick(e, item.capability, labelOf(item));
                  }
                }}
                title={isCollapsed ? (access ? labelOf(item) : `${labelOf(item)} (Locked)`) : undefined}
                className={`flex items-center ${
                  isCollapsed ? 'justify-center p-3 w-12 h-12 mx-auto' : 'gap-3 px-3 py-2.5'
                } rounded-xl text-sm font-medium transition-all ${
                  !access 
                    ? 'opacity-50 cursor-not-allowed text-zinc-500' 
                    : active
                    ? 'bg-violet-600/20 text-violet-300 border border-violet-500/30 font-semibold shadow-sm'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <div className="relative">
                  <Icon className={`w-4 h-4 ${!access ? 'text-zinc-600' : active ? 'text-violet-400' : 'text-zinc-400'} shrink-0`} />
                  {!access && isCollapsed && (
                    <Lock className="w-2.5 h-2.5 text-zinc-500 absolute -bottom-1 -right-1" />
                  )}
                </div>
                {!isCollapsed && <span className="truncate flex-1">{labelOf(item)}</span>}
                {!isCollapsed && !access && <Lock className="w-3.5 h-3.5 text-zinc-600 shrink-0" />}
              </Link>
            );
          })}

          {!isCollapsed && (
            <div className="px-2 pt-4 pb-1 text-[10px] font-bold text-zinc-500 uppercase tracking-wider font-mono">
              Gobernanza & Auditoría
            </div>
          )}
          {govItems.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            const access = hasAccess(item.capability);
            return (
              <Link
                key={item.href}
                href={access ? `${basePath}${item.href}` : '#'}
                onClick={(e) => {
                  if (!access) {
                    void handleLockedClick(e, item.capability, labelOf(item));
                  }
                }}
                title={isCollapsed ? (access ? labelOf(item) : `${labelOf(item)} (Locked)`) : undefined}
                className={`flex items-center ${
                  isCollapsed ? 'justify-center p-3 w-12 h-12 mx-auto' : 'gap-3 px-3 py-2.5'
                } rounded-xl text-sm font-medium transition-all ${
                  !access 
                    ? 'opacity-50 cursor-not-allowed text-zinc-500' 
                    : active
                    ? 'bg-violet-600/20 text-violet-300 border border-violet-500/30 font-semibold shadow-sm'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <div className="relative">
                  <Icon className={`w-4 h-4 ${!access ? 'text-zinc-600' : active ? 'text-violet-400' : 'text-zinc-400'} shrink-0`} />
                  {!access && isCollapsed && (
                    <Lock className="w-2.5 h-2.5 text-zinc-500 absolute -bottom-1 -right-1" />
                  )}
                </div>
                {!isCollapsed && <span className="truncate flex-1">{labelOf(item)}</span>}
                {!isCollapsed && !access && <Lock className="w-3.5 h-3.5 text-zinc-600 shrink-0" />}
              </Link>
            );
          })}

        </nav>

        {/* Standardized Seamless Collapse Toggle */}
        <div className="mt-auto pt-2 pb-2 px-2 w-full border-t border-white/5 shrink-0 bg-[#050505]">
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className={`w-full flex items-center ${
              isCollapsed ? 'justify-center py-2.5' : 'justify-between px-3 py-2'
            } rounded-xl text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] border border-transparent hover:border-white/5 transition-all text-xs font-mono group cursor-pointer`}
            title={isCollapsed ? tr('Expandir barra lateral', 'Expand sidebar') : tr('Comprimir barra lateral', 'Collapse sidebar')}
            aria-label={isCollapsed ? tr('Expandir barra lateral', 'Expand sidebar') : tr('Comprimir barra lateral', 'Collapse sidebar')}
          >
            {!isCollapsed && (
              <span className="text-[11px] text-zinc-500 group-hover:text-zinc-300 transition-colors">
                {tr('Comprimir', 'Collapse')}
              </span>
            )}
            <div className={`p-1 rounded-md bg-white/[0.02] group-hover:bg-white/[0.08] text-zinc-500 group-hover:text-white transition-all ${isCollapsed ? '' : 'ml-auto'}`}>
              {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
            </div>
          </button>
        </div>
      </aside>
    </>
  );
}

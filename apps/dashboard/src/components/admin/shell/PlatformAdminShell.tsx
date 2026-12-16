'use client';

/**
 * 🏛️ PLATFORM ADMIN SHELL (F9.3)
 * apps/dashboard/src/components/admin/shell/PlatformAdminShell.tsx
 *
 * Master shell layout for Pandora's Platform Governance Plane.
 * Features the Hermes Portal drawer architecture, responsive sidebar (w-16/w-64),
 * topbar with status badges, and unified inspector.
 *
 * RBAC: Every nav item declares allowedRoles. Items are filtered at render-time
 * against actor.role so each role only sees what they're authorized to access.
 */

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  LayoutDashboard,
  Building2,
  Cpu,
  ShieldCheck,
  UserCheck,
  ShieldAlert,
  Wrench,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Layers,
  Sparkles,
  Zap,
  Briefcase,
  Compass,
  Loader2,
  CreditCard,
  Bot,
  ClipboardList,
  GraduationCap,
  Activity,
  MailCheck,
  MessagesSquare,
  FileText,
} from 'lucide-react';
import { PlatformInspectorProvider } from '../inspector/PlatformInspectorContext';
import { PlatformInspectorDrawer } from '../inspector/PlatformInspectorDrawer';
import type { PlatformActor, PlatformRole } from '@saasfly/shared';
import type { LucideIcon } from 'lucide-react';
import { openHQPortalAction } from '@/app/admin/actions/open-hq-portal';

interface PlatformAdminShellProps {
  actor: PlatformActor;
  children: React.ReactNode;
  activeSection?: string;
}

export function PlatformAdminShell({ actor, children, activeSection = 'overview' }: PlatformAdminShellProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isPortalPending, startPortalTransition] = useTransition();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // If activeSection isn't passed accurately, we deduce it from the URL
  const currentTab = searchParams.get('tab') ?? (pathname === '/admin' ? 'overview' : (pathname.split('/').pop() ?? 'overview'));

  // Use currentTab as activeSection if activeSection is the default 'overview' but currentTab is different
  const effectiveSection = (activeSection === 'overview' && currentTab !== 'overview') ? currentTab : activeSection;

  // ── RBAC visibility helper ──────────────────────────────────────────────────
  // Each nav item declares the roles that can see it. Items are filtered at
  // render time — roles NOT in allowedRoles never see the nav entry.
  const ALL_ROLES: PlatformRole[] = [
    'SUPER_ADMIN',
    'ADMIN',
    'ADMIN_OPERATIONS',
    'ADMIN_MARKETING',
    'ADMIN_COMPLIANCE',
    'TENANT_ADMIN',
    'OPERATOR',
    'MARKETING',
    'VIEWER'
  ];

  interface PlatformNavItem {
    id: string;
    label: string;
    href?: string;
    icon: LucideIcon;
    active: boolean;
    allowedRoles: PlatformRole[];
    isPortalButton?: boolean;
    badge?: string;
  }

  const platformNavItems: PlatformNavItem[] = [
    {
      id: 'overview',
      label: 'HQ Overview',
      href: '/admin',
      icon: LayoutDashboard,
      active: currentTab === 'overview',
      allowedRoles: ALL_ROLES,
    },
    {
      id: 'guides',
      label: 'Guías del Ecosistema',
      href: '/admin?tab=guides',
      icon: Compass,
      active: currentTab === 'guides',
      allowedRoles: ALL_ROLES,
    },
    {
      id: 'billing',
      label: 'GPU & Contabilidad',
      href: '/admin?tab=billing',
      icon: Cpu,
      active: currentTab === 'billing',
      allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'ADMIN_OPERATIONS', 'VIEWER'] as PlatformRole[],
    },
    {
      id: 'media-usage',
      label: 'Consumo de media',
      href: '/admin/finance/media-usage',
      icon: Activity,
      active: pathname.startsWith('/admin/finance/media-usage'),
      allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'ADMIN_OPERATIONS'] as PlatformRole[],
    },
    {
      id: 'payments',
      label: 'Pagos & Tesorería',
      href: '/admin/payments',
      icon: CreditCard,
      active: currentTab === 'payments',
      allowedRoles: ['SUPER_ADMIN'] as PlatformRole[], // Strictly Super Admin (Marco)
    },
    {
      id: 'crm',
      label: 'HQ Deal Room',
      href: '/admin?tab=crm',
      icon: Briefcase,
      active: currentTab === 'crm',
      allowedRoles: ['SUPER_ADMIN', 'ADMIN_OPERATIONS', 'ADMIN'] as PlatformRole[],
    },
    {
      id: 'marketing',
      label: 'Marketing & Campaigns',
      href: '/admin/marketing',
      icon: Sparkles,
      active: currentTab === 'marketing',
      allowedRoles: ['SUPER_ADMIN', 'ADMIN_MARKETING', 'MARKETING', 'ADMIN'] as PlatformRole[],
    },
    {
      id: 'outreach',
      label: 'Contacto (un clic)',
      href: '/admin/outreach',
      icon: MailCheck,
      active: pathname.startsWith('/admin/outreach'),
      allowedRoles: [
        'SUPER_ADMIN',
        'ADMIN',
        'ADMIN_OPERATIONS',
        'ADMIN_MARKETING',
        'MARKETING',
      ] as PlatformRole[],
    },
    {
      id: 'engagement',
      label: 'Engagement (comentar)',
      href: '/admin/engagement',
      icon: MessagesSquare,
      active: pathname.startsWith('/admin/engagement'),
      allowedRoles: [
        'SUPER_ADMIN',
        'ADMIN',
        'ADMIN_OPERATIONS',
        'ADMIN_MARKETING',
        'MARKETING',
      ] as PlatformRole[],
    },
    {
      id: 'blog',
      label: 'Blog',
      href: '/admin/blog',
      icon: FileText,
      active: pathname.startsWith('/admin/blog'),
      allowedRoles: [
        'SUPER_ADMIN',
        'ADMIN',
        'ADMIN_OPERATIONS',
        'ADMIN_MARKETING',
      ] as PlatformRole[],
    },
    {
      id: 'growth',
      label: 'HQ Growth OS',
      icon: ExternalLink,
      active: false,
      isPortalButton: true,
      allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'ADMIN_OPERATIONS', 'ADMIN_MARKETING', 'OPERATOR', 'MARKETING'] as PlatformRole[],
    },
    {
      id: 'identity',
      label: 'Directorio de Usuarios',
      href: '/admin/users',
      icon: UserCheck,
      active: currentTab === 'users' || currentTab === 'identity',
      allowedRoles: ['SUPER_ADMIN', 'ADMIN_COMPLIANCE', 'ADMIN_OPERATIONS', 'ADMIN'] as PlatformRole[],
    },
    {
      id: 'collaborators',
      label: 'Staff',
      href: '/admin/collaborators',
      icon: ClipboardList,
      active: currentTab === 'collaborators',
      allowedRoles: ['SUPER_ADMIN', 'ADMIN_OPERATIONS', 'ADMIN'] as PlatformRole[],
    },
    {
      id: 'security',
      label: 'Seguridad & Bóveda',
      href: '/admin?tab=security',
      icon: ShieldAlert,
      active: currentTab === 'security',
      allowedRoles: ['SUPER_ADMIN', 'ADMIN_COMPLIANCE', 'VIEWER'] as PlatformRole[],
    },
    {
      id: 'operations',
      label: 'Operaciones & Fleet',
      href: '/admin?tab=operations',
      icon: Wrench,
      active: currentTab === 'operations',
      allowedRoles: ALL_ROLES,
    },
    {
      id: 'hermes',
      label: 'Hermes OS Admin',
      href: '/admin/hermes',
      icon: Bot,
      active: currentTab === 'hermes',
      allowedRoles: ['SUPER_ADMIN', 'ADMIN_OPERATIONS', 'ADMIN'] as PlatformRole[],
    },
    {
      id: 'academy',
      label: 'Academy Managers',
      href: '/admin/academy/managers',
      icon: GraduationCap,
      active: currentTab === 'managers' || pathname.includes('/admin/academy/managers'),
      allowedRoles: ['SUPER_ADMIN', 'ADMIN'] as PlatformRole[],
    },
  ].filter(item => item.allowedRoles.includes(actor.role));

  const tenantNavItems: PlatformNavItem[] = [
    {
      id: 'tenants',
      label: 'Directorio Tenants',
      href: '/admin?tab=tenants',
      icon: Building2,
      active: currentTab === 'tenants',
      badge: 'Read-Only',
      allowedRoles: ALL_ROLES,
    },
    {
      id: 'rwa',
      label: 'Pipeline RWA',
      href: '/admin?tab=rwa',
      icon: ShieldCheck,
      active: currentTab === 'rwa',
      badge: 'Deal Room',
      allowedRoles: ['SUPER_ADMIN', 'ADMIN_OPERATIONS'] as PlatformRole[],
    },
  ].filter(item => item.allowedRoles.includes(actor.role));

  // ── Portal Bridge handler ───────────────────────────────────────────────────
  const handleOpenPortal = () => {
    startPortalTransition(async () => {
      const result = await openHQPortalAction();
      if (result.success) {
        window.open(result.redirectTo, '_blank');
      } else {
        console.error('[Portal Bridge]', result.error);
        // Fallback: open portal directly in new tab
        window.open('/portal/pandoras', '_blank');
      }
    });
  };

  return (
    <PlatformInspectorProvider>
      <div className="fixed inset-0 bg-[#08080A] text-white font-sans flex overflow-hidden">
        {/* Responsive Sidebar */}
        <aside
          className={`h-full bg-[#0C0C12] border-r border-white/[0.08] flex flex-col justify-between transition-all duration-300 z-30 shrink-0 select-none ${isCollapsed ? 'w-16' : 'w-64'
            }`}
        >
          {/* Sidebar Header */}
          <div>
            <div className="h-16 flex items-center px-4 border-b border-white/[0.08] justify-between">
              <Link href="/admin" className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center font-bold text-white shadow-md shadow-purple-900/30 shrink-0">
                  🏛️
                </div>
                {!isCollapsed && (
                  <div className="truncate">
                    <span className="font-semibold text-xs text-white tracking-wide block">
                      PANDORA&apos;S OS
                    </span>
                    <span className="text-[10px] text-purple-400 font-mono block">
                      Platform Governance
                    </span>
                  </div>
                )}
              </Link>
            </div>

            {/* Navigation Lists */}
            <div className="p-3 space-y-6 overflow-y-auto max-h-[calc(100vh-140px)] scrollbar-none">
              {/* Category 1: Platform Internal */}
              <div>
                {!isCollapsed && (
                  <span className="px-3 text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-semibold mb-2 block">
                    Plataforma (Uso Interno)
                  </span>
                )}
                <nav className="space-y-1">
                  {platformNavItems.map((item) => {
                    const Icon = item.icon;
                    // Portal Bridge: renders as button, not Link
                    if (item.isPortalButton) {
                      return (
                        <button
                          key={item.id}
                          onClick={handleOpenPortal}
                          disabled={isPortalPending}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all text-zinc-400 hover:text-white hover:bg-white/[0.04] disabled:opacity-50 disabled:cursor-wait"
                          title={isCollapsed ? item.label : undefined}
                        >
                          {isPortalPending
                            ? <Loader2 className="w-4 h-4 shrink-0 text-purple-400 animate-spin" />
                            : <Icon className="w-4 h-4 shrink-0 text-zinc-400" />
                          }
                          {!isCollapsed && (
                            <span className="truncate flex items-center gap-1.5">
                              {item.label}
                              {!isPortalPending && <ExternalLink className="w-3 h-3 opacity-50" />}
                            </span>
                          )}
                        </button>
                      );
                    }
                    // Standard Link
                    return (
                      <Link
                        key={item.id}
                        href={item.href!}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${item.active
                          ? 'bg-purple-600/15 text-purple-300 border border-purple-500/30 shadow-sm'
                          : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                          }`}
                        title={isCollapsed ? item.label : undefined}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${item.active ? 'text-purple-400' : 'text-zinc-400'}`} />
                        {!isCollapsed && <span className="truncate">{item.label}</span>}
                      </Link>
                    );
                  })}
                </nav>
              </div>

              {/* Category 2: Tenant Oversight */}
              <div>
                {!isCollapsed && (
                  <span className="px-3 text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-semibold mb-2 block">
                    Supervisión Tenants
                  </span>
                )}
                <nav className="space-y-1">
                  {tenantNavItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.id}
                        href={item.href ?? '#'}
                        className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${item.active
                          ? 'bg-cyan-600/15 text-cyan-300 border border-cyan-500/30 shadow-sm'
                          : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                          }`}
                        title={isCollapsed ? item.label : undefined}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon className={`w-4 h-4 shrink-0 ${item.active ? 'text-cyan-400' : 'text-zinc-400'}`} />
                          {!isCollapsed && <span className="truncate">{item.label}</span>}
                        </div>
                        {!isCollapsed && item.badge && (
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-400 border border-white/[0.08]">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </nav>
              </div>
            </div>
          </div>

          {/* Sidebar Footer & Collapse Toggle */}
          <div className="p-3 border-t border-white/[0.08] space-y-2">
            <Link
              href="https://nexus.pandoras.finance"
              className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.04] transition-all"
              title={isCollapsed ? 'Volver a Nexus' : undefined}
            >
              <Layers className="w-4 h-4 text-purple-400 shrink-0" />
              {!isCollapsed && <span className="truncate">Volver a Nexus</span>}
            </Link>

            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="w-full flex items-center justify-center p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.04] transition-all"
              aria-label={isCollapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
            >
              {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {/* Topbar */}
          <header className="h-16 px-6 border-b border-white/[0.08] flex items-center justify-between bg-[#0C0C12]/80 backdrop-blur-md z-20 shrink-0">
            {/* Breadcrumb / Section info */}
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-xs font-mono text-zinc-500">PLATFORM GOVERNANCE</span>
              <span className="text-zinc-600">/</span>
              <h1 className="text-sm font-semibold text-white truncate">
                {effectiveSection === 'overview' && 'HQ Global Overview'}
                {effectiveSection === 'billing' && 'Hermes GPU Compute & Internal Billing'}
                {effectiveSection === 'tenants' && 'Directorio Maestro de Tenants'}
                {effectiveSection === 'rwa' && 'Pipeline RWA & Capital Structuring'}
                {effectiveSection === 'crm' && 'HQ Deal Room (B2B CRM)'}
                {effectiveSection === 'security' && 'Seguridad & Bóveda Soberana K25'}
                {effectiveSection === 'operations' && 'Operaciones & Serverless Fleet'}
                {(effectiveSection === 'identity' || effectiveSection === 'users') && 'Directorio de Usuarios'}
                {effectiveSection === 'hermes' && 'Hermes OS Admin'}
              </h1>
            </div>

            {/* Status Pills & Actor Badge */}
            <div className="flex items-center gap-3">
              {/* Network Pill */}
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-mono text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Base Mainnet
              </div>

              {/* Pooler Pill */}
              <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-[10px] font-mono text-cyan-400">
                <Zap className="w-3 h-3" />
                Neon Pooler
              </div>

              {/* Actor Role Badge */}
              <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-white/[0.05] border border-white/[0.1] text-xs">
                <span className="text-sm">
                  {actor.role === 'SUPER_ADMIN' ? '👑' : '🛡️'}
                </span>
                <span className="font-semibold text-white font-mono text-[11px]">
                  {actor.role}
                </span>
              </div>
            </div>
          </header>

          {/* Body Content */}
          <main className="flex-1 overflow-y-auto p-6 md:p-8 scrollbar-thin scrollbar-thumb-zinc-800">
            {children}
          </main>

          {/* Footbar */}
          <footer className="h-9 px-6 border-t border-white/[0.08] bg-[#0C0C12]/90 backdrop-blur-md flex items-center justify-between text-[11px] font-mono text-zinc-500 shrink-0">
            <div className="flex items-center gap-4">
              <span>Hermes Kernel: v2.4-Sovereign</span>
              <span className="hidden sm:inline">|</span>
              <span className="hidden sm:inline">Growth OS: Active Fabric</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-zinc-400">All Systems Nominal</span>
            </div>
          </footer>
        </div>

        {/* Universal Portal Drawer */}
        <PlatformInspectorDrawer />
      </div>
    </PlatformInspectorProvider>
  );
}

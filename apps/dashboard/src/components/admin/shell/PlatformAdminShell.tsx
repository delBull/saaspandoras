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

import React, { useEffect, useRef, useState, useTransition } from 'react';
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
  ChevronDown,
  ExternalLink,
  LogOut,
  UserCircle,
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
  FileText,
  CalendarClock,
  BarChart3,
  Store,
  Coins,
} from 'lucide-react';
import { PlatformInspectorProvider } from '../inspector/PlatformInspectorContext';
import { PlatformInspectorDrawer } from '../inspector/PlatformInspectorDrawer';
import type { PlatformActor, PlatformRole } from '@saasfly/shared';
import type { LucideIcon } from 'lucide-react';
import { openHQPortalAction } from '@/app/admin/actions/open-hq-portal';
import { PasskeySecurityNudge } from '@/components/auth/PasskeySecurityNudge';

interface PlatformAdminShellProps {
  actor: PlatformActor;
  children: React.ReactNode;
  activeSection?: string;
}

export function PlatformAdminShell({ actor, children, activeSection = 'overview' }: PlatformAdminShellProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const [isPortalPending, startPortalTransition] = useTransition();

  useEffect(() => {
    if (!isUserMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsUserMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isUserMenuOpen]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch (err) {
      console.warn('[AdminShell] Logout request failed:', err);
    }
    try {
      localStorage.removeItem('wallet-session');
      localStorage.removeItem('wallet-address');
      localStorage.setItem('wallet-logged-out', 'true');
      sessionStorage.clear();
    } catch {
      /* sin almacenamiento: la cookie ya se borró en servidor */
    }
    window.location.href = '/';
  };

  const actorLabel = actor.name || actor.email || actor.walletAddress || actor.id || 'Admin';
  const actorInitials = actorLabel
    .replace(/^0x/i, '')
    .slice(0, 2)
    .toUpperCase();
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
      id: 'funnel',
      label: 'Embudo & medición',
      href: '/admin/marketing/funnel',
      icon: BarChart3,
      active: pathname.startsWith('/admin/marketing/funnel'),
      allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'ADMIN_OPERATIONS', 'ADMIN_MARKETING'] as PlatformRole[],
    },
    {
      id: 'launch-events',
      label: 'Lanzamientos manuales',
      href: '/admin/launch-events',
      icon: CalendarClock,
      active: pathname.startsWith('/admin/launch-events'),
      allowedRoles: [
        'SUPER_ADMIN',
        'ADMIN',
        'ADMIN_MARKETING',
        'COMMUNITY_MANAGER',
        'MARKETING',
      ] as PlatformRole[],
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
      id: 'marketplace',
      label: 'Marketplace Agora',
      href: '/admin?tab=marketplace',
      icon: Store,
      active: currentTab === 'marketplace',
      allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'ADMIN_OPERATIONS'] as PlatformRole[],
    },
    {
      id: 'pbox',
      label: 'PBOX · Claims',
      href: '/admin?tab=pbox',
      icon: Coins,
      active: currentTab === 'pbox',
      allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'ADMIN_OPERATIONS'] as PlatformRole[],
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

  // ── Secciones colapsables del sidebar ──────────────────────────────────────
  // El estado abierto/cerrado es UI local (no persistencia). La sección que
  // contiene la ruta activa se abre automáticamente.
  const platformSectionDefs: { id: string; label: string; itemIds: string[] }[] = [
    { id: 'operacion', label: 'Operación', itemIds: ['overview', 'crm', 'marketing', 'funnel', 'launch-events', 'outreach'] },
    { id: 'finanzas', label: 'Finanzas', itemIds: ['payments', 'billing', 'media-usage', 'pbox'] },
    { id: 'personas', label: 'Personas', itemIds: ['identity', 'collaborators', 'academy'] },
    { id: 'sistema', label: 'Sistema', itemIds: ['hermes', 'security', 'operations', 'guides', 'growth'] },
    { id: 'contenido', label: 'Contenido', itemIds: ['blog', 'marketplace'] },
  ];

  const platformSections = platformSectionDefs
    .map((section) => ({
      id: section.id,
      label: section.label,
      items: section.itemIds
        .map((id) => platformNavItems.find((item) => item.id === id))
        .filter((item): item is PlatformNavItem => Boolean(item)),
    }))
    .filter((section) => section.items.length > 0);

  const TENANT_SECTION_ID = 'supervision-tenants';
  const activePlatformSectionId =
    platformSections.find((section) => section.items.some((item) => item.active))?.id ?? null;
  const tenantSectionActive = tenantNavItems.some((item) => item.active);

  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (activePlatformSectionId) initial[activePlatformSectionId] = true;
    if (tenantSectionActive) initial[TENANT_SECTION_ID] = true;
    return initial;
  });

  useEffect(() => {
    const ids = [
      ...(activePlatformSectionId ? [activePlatformSectionId] : []),
      ...(tenantSectionActive ? [TENANT_SECTION_ID] : []),
    ];
    if (ids.length === 0) return;
    setOpenSections((prev) => {
      const missing = ids.filter((id) => !prev[id]);
      if (missing.length === 0) return prev;
      const next = { ...prev };
      for (const id of missing) next[id] = true;
      return next;
    });
  }, [activePlatformSectionId, tenantSectionActive]);

  const toggleSection = (id: string) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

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

  const renderPlatformNavItem = (item: PlatformNavItem) => {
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
            ? <Loader2 className="w-4 h-4 shrink-0 text-[#C5A059] animate-spin" />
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
          ? 'bg-[#C5A059]/10 text-[#E4C88A] border border-[#C5A059]/30 shadow-sm'
          : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
          }`}
        title={isCollapsed ? item.label : undefined}
      >
        <Icon className={`w-4 h-4 shrink-0 ${item.active ? 'text-[#C5A059]' : 'text-zinc-400'}`} />
        {!isCollapsed && <span className="truncate">{item.label}</span>}
      </Link>
    );
  };

  return (
    <PlatformInspectorProvider>
      <div className="fixed inset-0 bg-[#09090D] text-white font-sans flex overflow-hidden">
        {/* Responsive Sidebar */}
        <aside
          className={`h-full bg-[#09090D] border-r border-white/[0.08] flex flex-col justify-between transition-all duration-300 z-30 shrink-0 select-none ${isCollapsed ? 'w-16' : 'w-64'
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
            <div className="p-3 space-y-2 overflow-y-auto max-h-[calc(100vh-140px)] scrollbar-none">
              {/* Platform Internal — secciones colapsables */}
              {platformSections.map((section) => {
                const isOpen = openSections[section.id] ?? false;
                return (
                  <div key={section.id} className="pb-1">
                    {!isCollapsed && (
                      <button
                        type="button"
                        onClick={() => toggleSection(section.id)}
                        aria-expanded={isOpen}
                        className="w-full flex items-center justify-between px-3 py-1.5 mb-1 rounded-lg text-[10px] font-mono uppercase tracking-wider text-zinc-500 hover:text-zinc-300 transition-colors"
                      >
                        <span className="font-semibold">{section.label}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-0 text-[#C5A059]' : '-rotate-90 text-zinc-600'}`}
                        />
                      </button>
                    )}
                    {(isCollapsed || isOpen) && (
                      <nav className="space-y-1">
                        {section.items.map((item) => renderPlatformNavItem(item))}
                      </nav>
                    )}
                  </div>
                );
              })}

              {/* Tenant Oversight — conserva tenantNavItems y sus badges */}
              <div className="pt-1 border-t border-white/[0.06]">
                {!isCollapsed && (
                  <button
                    type="button"
                    onClick={() => toggleSection(TENANT_SECTION_ID)}
                    aria-expanded={openSections[TENANT_SECTION_ID] ?? false}
                    className="w-full flex items-center justify-between px-3 py-1.5 mb-1 rounded-lg text-[10px] font-mono uppercase tracking-wider text-zinc-500 hover:text-zinc-300 transition-colors"
                  >
                    <span className="font-semibold">Supervisión Tenants</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${openSections[TENANT_SECTION_ID] ? 'rotate-0 text-[#C5A059]' : '-rotate-90 text-zinc-600'}`}
                    />
                  </button>
                )}
                {(isCollapsed || openSections[TENANT_SECTION_ID]) && (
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
                )}
              </div>
            </div>
          </div>

          {/* Sidebar Footer: usuario (perfil / cerrar sesión) + colapsar en la misma línea */}
          <div ref={userMenuRef} className="relative p-3 border-t border-white/[0.08]">
            {isUserMenuOpen && (
              <div
                className={`z-50 rounded-xl border border-white/10 bg-[#0F0F16] shadow-2xl overflow-hidden ${
                  isCollapsed
                    ? 'absolute bottom-3 left-16 w-56'
                    : 'absolute bottom-full left-3 right-3 mb-2'
                }`}
              >
                <div className="px-3 py-2.5 border-b border-white/[0.06]">
                  <p className="text-xs font-semibold text-white truncate">{actorLabel}</p>
                  <p className="text-[10px] font-mono text-zinc-500 truncate">
                    {actor.email || actor.walletAddress || actor.id}
                  </p>
                  <p className="text-[9px] font-mono uppercase tracking-wider text-purple-300/80 mt-0.5">
                    {actor.role}
                  </p>
                </div>
                <Link
                  href="/profile"
                  onClick={() => setIsUserMenuOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 text-xs text-zinc-300 hover:bg-white/[0.05] hover:text-white transition-colors"
                >
                  <UserCircle className="w-3.5 h-3.5 text-[#C5A059]" />
                  Ver perfil
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/10 hover:text-rose-200 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Cerrar sesión
                </button>
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsUserMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={isUserMenuOpen}
                title={isCollapsed ? `${actorLabel} · ${actor.role}` : 'Ver perfil o cerrar sesión'}
                className="flex items-center gap-2.5 flex-1 min-w-0 rounded-xl p-1.5 text-left hover:bg-white/[0.04] transition-colors"
              >
                <span className="w-8 h-8 shrink-0 rounded-full bg-gradient-to-tr from-purple-500/30 to-amber-500/20 border border-white/15 flex items-center justify-center text-[10px] font-bold text-white">
                  {actorInitials}
                </span>
                {!isCollapsed && (
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-white truncate">{actorLabel}</span>
                    <span className="block text-[9px] font-mono uppercase tracking-wider text-purple-300/80 truncate">
                      {actor.role}
                    </span>
                  </span>
                )}
              </button>

              <button
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="shrink-0 flex items-center justify-center p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.04] transition-all"
                aria-label={isCollapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
              >
                {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {/* Topbar */}
          <header className="h-16 px-6 border-b border-white/[0.08] flex items-center justify-between bg-[#09090D]/80 backdrop-blur-md z-20 shrink-0">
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
          <footer className="h-9 px-6 border-t border-white/[0.08] bg-[#09090D]/90 backdrop-blur-md flex items-center justify-between text-[11px] font-mono text-zinc-500 shrink-0">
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

        {/* Alerta de biometría para admin.pandoras.finance (passkey con rpId del host) */}
        <PasskeySecurityNudge mode="dashboard" settingsHref="/admin?tab=security" />
      </div>
    </PlatformInspectorProvider>
  );
}

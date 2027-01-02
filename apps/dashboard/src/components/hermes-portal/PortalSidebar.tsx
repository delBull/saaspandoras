'use client';

/**
 * PortalSidebar — Canonical Hermes Operating System Navigation
 * src/components/hermes-portal/PortalSidebar.tsx
 * 
 * Clean, compact icon-focused navigation for the Hermes Customer Operating Console.
 * Media Studio is included as the canonical Phase 7+ AI media generation suite.
 */

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { PortalPermission } from '@saasfly/shared';
import { tenantHasProduct } from '@saasfly/shared';
import type { PortalOrganization } from '@saasfly/shared';
import type { LucideIcon } from 'lucide-react';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';
import {
  LayoutDashboard,
  CalendarDays,
  BookOpen,
  Activity,
  Shield,
  Settings,
  Lock,
  ChevronLeft,
  ChevronRight,
  Boxes,
  Sparkles,
  Target,
  CreditCard,
  Landmark,
  Code2,
  Users,
  MessageSquare,
  MessageCircle,
  Send,
  Bot,
  BarChart3,
  Store,
  Building2
} from 'lucide-react';

interface NavItem {
  label: string;
  labelEn?: string;
  href: string;
  icon: LucideIcon;
  requiredPermission: PortalPermission;
  section?: 'primary' | 'footer' | 'internal';
  externalUrl?: (slug: string) => string;
  /** Productos que habilitan el ítem. Sin esto, siempre visible. */
  requiredProducts?: string[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Overview',
    labelEn: 'Overview',
    href: '',
    icon: LayoutDashboard,
    requiredPermission: 'organization.read',
    section: 'primary',
  },
  {
    label: 'Demand & Distribution',
    labelEn: 'Demand & Distribution',
    href: '/demand',
    icon: Sparkles,
    requiredPermission: 'organization.read',
    section: 'primary',
    requiredProducts: ['HERMES'],
  },
  {
    label: 'Calendario',
    labelEn: 'Calendar',
    href: '/calendar',
    icon: CalendarDays,
    requiredPermission: 'organization.read',
    section: 'primary',
    requiredProducts: ['HERMES', 'GROWTH_OS'],
  },
  {
    label: 'Engagement',
    labelEn: 'Engagement',
    href: '/engagement',
    icon: MessageSquare,
    requiredPermission: 'organization.read',
    section: 'primary',
    requiredProducts: ['HERMES', 'GROWTH_OS'],
  },
  {
    label: 'Conversaciones WhatsApp',
    labelEn: 'WhatsApp Conversations',
    href: '/conversations',
    icon: MessageCircle,
    requiredPermission: 'conversations.read',
    section: 'primary',
    requiredProducts: ['HERMES'],
  },
  {
    label: 'Mensajes y seguimientos',
    labelEn: 'Messages & follow-ups',
    href: '/messages',
    icon: Send,
    requiredPermission: 'settings.read',
    section: 'primary',
    requiredProducts: ['HERMES'],
  },
  {
    label: 'Cerrador IA & Seguimientos',
    labelEn: 'AI Closer & Follow-ups',
    href: '/closer',
    icon: Bot,
    requiredPermission: 'conversations.read',
    section: 'primary',
    requiredProducts: ['HERMES'],
  },
  {
    label: 'Knowledge Base',
    labelEn: 'Knowledge Base',
    href: '/knowledge',
    icon: BookOpen,
    requiredPermission: 'knowledge.read',
    section: 'primary',
    requiredProducts: ['HERMES'],
  },
  {
    label: 'Audiencia & Ops',
    labelEn: 'Audience & Ops',
    href: '/audience',
    icon: Users,
    requiredPermission: 'identity.read',
    section: 'primary',
    requiredProducts: ['HERMES', 'GROWTH_OS'],
  },
  {
    label: 'Reportes y medición',
    labelEn: 'Reports & measurement',
    href: '/reportes',
    icon: BarChart3,
    requiredPermission: 'organization.read',
    section: 'primary',
  },
  {
    label: 'Growth OS',
    labelEn: 'Growth OS',
    href: '/growth',
    icon: Target,
    requiredPermission: 'growth.market_attack',
    section: 'internal',
    externalUrl: (slug: string) => `/growth-os/organizations/${slug}`,
    requiredProducts: ['GROWTH_OS'],
  },
  {
    label: 'Media Studio',
    labelEn: 'Media Studio',
    href: '/media',
    icon: Sparkles,
    requiredPermission: 'organization.read',
    section: 'primary',
    requiredProducts: ['HERMES', 'MEDIA_CO'],
  },
  {
    label: 'RWA / Tokenización',
    labelEn: 'RWA / Tokenization',
    href: '/capital',
    icon: Landmark,
    requiredPermission: 'organization.read',
    section: 'primary',
    externalUrl: (slug: string) => `/ecosystem/${slug}/capital`,
    requiredProducts: ['TOKENIZATION'],
  },
  {
    label: 'Actividad',
    labelEn: 'Activity',
    href: '/activity',
    icon: Activity,
    requiredPermission: 'activity.read',
    section: 'primary',
  },
  {
    label: 'Perfil Agora',
    labelEn: 'Agora Profile',
    href: '/agora',
    icon: Store,
    requiredPermission: 'agora.profile.read',
    section: 'primary',
  },
  {
    label: 'Organización',
    labelEn: 'Organization',
    href: '/organization',
    icon: Building2,
    requiredPermission: 'organization.read',
    section: 'primary',
  }
];

const FOOTER_ITEMS: NavItem[] = [
  {
    label: 'Ajustes',
    labelEn: 'Settings',
    href: '/settings',
    icon: Settings,
    requiredPermission: 'settings.read',
    section: 'footer',
  },
  {
    label: 'Políticas',
    labelEn: 'Policies',
    href: '/policies',
    icon: Shield,
    requiredPermission: 'policies.read',
    section: 'footer',
  },
  {
    label: 'Desarrolladores',
    labelEn: 'Developers',
    href: '/developers',
    icon: Code2,
    requiredPermission: 'developer.api',
    section: 'footer',
  },
  {
    label: 'Plan y facturación',
    labelEn: 'Plan & billing',
    href: '/billing',
    icon: CreditCard,
    requiredPermission: 'settings.read',
    section: 'footer',
  },
  {
    label: 'Add-ons',
    labelEn: 'Add-ons',
    href: '/addons',
    icon: Boxes,
    requiredPermission: 'organization.read',
    section: 'footer',
  }
];

interface PortalSidebarProps {
  organization: PortalOrganization;
  permissions: PortalPermission[];
  collapsed: boolean;
  onToggle: () => void;
  organizationSlug: string;
  onNavClick?: () => void;
  /** Productos instalados del tenant (keys canónicas). Filtra la navegación. */
  installedProducts?: string[];
}

export function PortalSidebar({
  organization,
  permissions,
  collapsed,
  onToggle,
  organizationSlug,
  onNavClick,
  installedProducts,
}: PortalSidebarProps) {
  const pathname = usePathname();
  const { tr } = usePortalI18n();
  const basePath = `/portal/${organizationSlug}`;
  const labelOf = (item: NavItem) => tr(item.label, item.labelEn ?? item.label);

  // Sin lista (compatibilidad) se muestra todo; con lista, sólo lo instalado.
  const isVisible = (item: NavItem): boolean => {
    if (!item.requiredProducts?.length) return true;
    if (!installedProducts || installedProducts.length === 0) return true;
    return item.requiredProducts.some((p) => tenantHasProduct(installedProducts, p as any));
  };

  const isActive = (href: string) => {
    const fullPath = `${basePath}${href}`;
    if (href === '') {
      return pathname === basePath || pathname === `${basePath}/`;
    }
    return pathname.startsWith(fullPath);
  };

  const visiblePrimary = NAV_ITEMS.filter(isVisible);
  
  const visibleFooter = FOOTER_ITEMS.filter(isVisible);

  const primaryItems = visiblePrimary.filter((i) => i.section === 'primary' || !i.section);
  const internalItems = visiblePrimary.filter((i) => i.section === 'internal');

  return (
    <>
      {/* MOBILE DRAWER CONTENT */}
      <aside
        className="md:hidden flex flex-col w-[280px] h-full bg-[#0C0C12] border-r border-white/[0.08] text-white p-4 overflow-y-auto"
        role="navigation"
        aria-label={tr('Menú principal móvil', 'Mobile main menu')}
      >
        <div className="px-2 py-3 mb-4 border-b border-white/[0.08]">
          <Link
            href={`/ecosystem/${organizationSlug}`}
            onClick={onNavClick}
            className="flex items-center gap-3 group"
            title={tr('Regresar al Hub Central', 'Back to Hub Central')}
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
              <span className="text-white text-xs font-bold">H</span>
            </div>
            <div className="overflow-hidden">
              <p className="font-semibold text-sm truncate text-white group-hover:text-amber-300 transition-colors">{organization.name}</p>
              <p className="text-[10px] text-zinc-400 font-mono">← Hub Central (Hermes AI OS)</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 flex flex-col gap-1">
          {primaryItems.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                const hasAccess = permissions.includes(item.requiredPermission);
                return (
                    <Link
                        key={item.href}
                        href={hasAccess ? `${basePath}${item.href}` : '#'}
                        onClick={(e) => { if (!hasAccess) e.preventDefault(); }}
                        className={`relative flex ${collapsed ? 'flex-col items-center justify-center p-3 w-14 h-14' : 'items-center justify-start px-3 py-3 w-full h-11 gap-3'} rounded-xl transition-all group ${
                            !hasAccess
                                ? 'cursor-not-allowed text-zinc-400 border border-transparent'
                                : active 
                                ? 'text-purple-400 bg-purple-500/10 border border-purple-500/30 shadow-[0_0_12px_rgba(168,85,247,0.15)]' 
                                : 'text-zinc-300 hover:text-zinc-200 hover:bg-white/5 border border-transparent'
                        }`}
                        title={collapsed ? (hasAccess ? labelOf(item) : `${labelOf(item)} (${tr('Bloqueado', 'Locked')}) - ${tr('Adquiere este módulo', 'Upgrade to unlock')}`) : undefined}
                    >
                        <div className="relative shrink-0">
                          <Icon className="w-5 h-5" />
                          {!hasAccess && collapsed && (
                            <Lock className="w-3 h-3 text-zinc-300 absolute -bottom-1 -right-1 bg-[#09090C] rounded-full p-0.5" />
                          )}
                        </div>
                        {collapsed ? (
                           <span className="text-[9px] font-mono mt-1 opacity-70 group-hover:opacity-100">{labelOf(item).slice(0, 4)}</span>
                        ) : (
                           <>
                             <span className="text-sm font-medium tracking-wide  flex-1 truncate">{labelOf(item)}</span>
                             {!hasAccess && <Lock className="w-4 h-4 text-zinc-600 shrink-0" />}
                           </>
                        )}
                    </Link>
                );
            })}

          {internalItems.length > 0 && (
              <div className="mt-4 mb-2">
                  <div className="text-[10px] font-mono tracking-wider text-emerald-300 uppercase px-3">
                      Growth OS
                  </div>
                  {internalItems.map((item) => {
                        const active = isActive(item.href);
                        const Icon = item.icon;
                        const destination = item.externalUrl ? item.externalUrl(organizationSlug) : `${basePath}${item.href}`;
                        const hasAccess = permissions.includes(item.requiredPermission);
                        return (
                            <Link
                                key={item.href}
                                href={hasAccess ? destination : '#'}
                                onClick={(e) => { if (!hasAccess) e.preventDefault(); }}
                                className={`relative flex ${collapsed ? 'flex-col items-center justify-center p-3 w-14 h-14' : 'items-center justify-start px-3 py-3 w-full h-11 gap-3'} rounded-xl transition-all group ${
                                    !hasAccess
                                        ? 'cursor-not-allowed text-zinc-400 border border-transparent'
                                        : active 
                                        ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 shadow-[0_0_12px_rgba(16,185,129,0.15)]' 
                                        : 'text-zinc-300 hover:text-emerald-400/80 hover:bg-emerald-500/5 border border-transparent'
                                }`}
                                title={collapsed ? (hasAccess ? labelOf(item) : `${labelOf(item)} (${tr('Bloqueado', 'Locked')}) - ${tr('Adquiere este módulo', 'Upgrade to unlock')}`) : undefined}
                            >
                                <div className="relative shrink-0">
                                  <Icon className="w-5 h-5" />
                                  {!hasAccess && collapsed && (
                                    <Lock className="w-3 h-3 text-zinc-300 absolute -bottom-1 -right-1 bg-[#09090C] rounded-full p-0.5" />
                                  )}
                                </div>
                                {collapsed ? (
                                   <span className="text-[9px] font-mono mt-1 opacity-70 group-hover:opacity-100">{labelOf(item).slice(0, 4)}</span>
                                ) : (
                                   <>
                                     <span className="text-sm font-medium tracking-wide  flex-1 truncate">{labelOf(item)}</span>
                                     {!hasAccess && <Lock className="w-4 h-4 text-zinc-600 shrink-0" />}
                                   </>
                                )}
                            </Link>
                        );
                    })}
              </div>
          )}
        </nav>

        {/* Footer Items for Mobile */}
        <div className="mt-8 border-t border-white/[0.08] pt-4 flex flex-col gap-1">
          {visibleFooter.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                const hasAccess = permissions.includes(item.requiredPermission);
                return (
                    <Link
                        key={item.href}
                        href={hasAccess ? `${basePath}${item.href}` : '#'}
                        onClick={(e) => { if (!hasAccess) e.preventDefault(); }}
                        className={`relative flex ${collapsed ? 'flex-col items-center justify-center p-3 w-14 h-14' : 'items-center justify-start px-3 py-3 w-full h-10 gap-3'} rounded-xl transition-all group ${
                            !hasAccess
                                ? 'cursor-not-allowed text-zinc-400 border border-transparent'
                                : active 
                                ? 'text-zinc-200 bg-white/10 border border-white/20' 
                                : 'text-zinc-300 hover:text-zinc-300 hover:bg-white/5 border border-transparent'
                        }`}
                        title={collapsed ? (hasAccess ? labelOf(item) : `${labelOf(item)} (${tr('Bloqueado', 'Locked')}) - ${tr('Adquiere este módulo', 'Upgrade to unlock')}`) : undefined}
                    >
                        <div className="relative shrink-0">
                          <Icon className="w-4 h-4" />
                          {!hasAccess && collapsed && (
                            <Lock className="w-2.5 h-2.5 text-zinc-300 absolute -bottom-1 -right-1 bg-[#09090C] rounded-full p-0.5" />
                          )}
                        </div>
                        {collapsed ? (
                           <span className="text-[8px] font-mono mt-1 opacity-70 group-hover:opacity-100">{labelOf(item).slice(0, 3)}</span>
                        ) : (
                           <>
                             <span className="text-[13px] font-medium tracking-wide  flex-1 truncate">{labelOf(item)}</span>
                             {!hasAccess && <Lock className="w-3.5 h-3.5 text-zinc-600 shrink-0" />}
                           </>
                        )}
                    </Link>
                );
           })}
        </div>
      </aside>

      {/* DESKTOP SIDEBAR */}
      <aside className={`hidden md:flex flex-col items-center pt-3 pb-12 h-screen bg-[#09090C] border-r border-white/10 shrink-0 z-30 select-none transition-all duration-300 overflow-hidden ${collapsed ? 'w-16' : 'w-64 items-start px-3'}`}>
        <div className={`mb-4 ${collapsed ? '' : 'w-full px-2 mt-2'}`}>
          <Link
            href={`/ecosystem/${organizationSlug}`}
            className={`flex items-center group transition-all ${collapsed ? 'justify-center' : 'gap-3 w-full'}`}
            title={tr('Regresar al Hub Central', 'Back to Hub Central')}
          >
            <div className="w-8 h-8 shrink-0 rounded-lg bg-purple-500/10 border border-purple-500/30 flex items-center justify-center shadow-lg text-purple-400 group-hover:scale-105 group-hover:ring-2 group-hover:ring-amber-500/50 transition-all">
              <span className="text-xs font-bold font-mono">H</span>
            </div>
            {!collapsed && (
              <div className="flex-1 overflow-hidden">
                <div className="text-sm font-semibold text-white truncate group-hover:text-amber-300 transition-colors">Hermes OS</div>
                <div className="text-[10px] text-zinc-300 font-mono truncate group-hover:text-zinc-400">← Hub Central ({organization.name})</div>
              </div>
            )}
          </Link>
        </div>
        
        <div className={`flex-1 min-h-0 overflow-y-auto flex flex-col gap-0.5 w-full ${collapsed ? 'items-center' : 'px-1'}`}>
            {primaryItems.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                    <Link
                        key={item.href}
                        href={`${basePath}${item.href}`}
                        className={`relative flex ${collapsed ? 'flex-col items-center justify-center p-3 w-14 h-14' : 'items-center justify-start px-3 py-3 w-full h-11 gap-3'} rounded-xl transition-all group ${
                            active 
                                ? 'text-purple-400 bg-purple-500/10 border border-purple-500/30 shadow-[0_0_12px_rgba(168,85,247,0.15)]' 
                                : 'text-zinc-300 hover:text-zinc-200 hover:bg-white/5 border border-transparent'
                        }`}
                        title={collapsed ? labelOf(item) : undefined}
                    >
                        <Icon className="w-5 h-5 shrink-0" />
                        {collapsed ? (
                           <span className="text-[9px] font-mono mt-1 opacity-70 group-hover:opacity-100">{labelOf(item).slice(0, 4)}</span>
                        ) : (
                           <span className="text-sm font-medium tracking-wide ">{labelOf(item)}</span>
                        )}
                    </Link>
                );
            })}
            
            {/* HQ / INTERNAL SECTION (Growth OS) */}
            {internalItems.length > 0 && (
                <div className={`mt-4 mb-2 w-full flex flex-col ${collapsed ? 'items-center' : ''}`}>
                    <div className={`w-8 h-px bg-emerald-500/20 my-2 ${!collapsed && 'w-full'}`} />
                    {!collapsed && (
                        <span className="px-3 py-1 text-[10px] font-mono tracking-wider text-emerald-300 uppercase">
                            Growth OS
                        </span>
                    )}
                    {internalItems.map((item) => {
                        const active = isActive(item.href);
                        const Icon = item.icon;
                        const destination = item.externalUrl ? item.externalUrl(organizationSlug) : `${basePath}${item.href}`;
                        return (
                            <Link
                                key={item.href}
                                href={destination}
                                className={`relative flex ${collapsed ? 'flex-col items-center justify-center p-3 w-14 h-14' : 'items-center justify-start px-3 py-3 w-full h-11 gap-3'} rounded-xl transition-all group ${
                                    active 
                                        ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 shadow-[0_0_12px_rgba(16,185,129,0.15)]' 
                                        : 'text-zinc-300 hover:text-emerald-400/80 hover:bg-emerald-500/5 border border-transparent'
                                }`}
                                title={collapsed ? labelOf(item) : undefined}
                            >
                                <Icon className="w-5 h-5 shrink-0" />
                                {collapsed ? (
                                   <span className="text-[9px] font-mono mt-1 opacity-70 group-hover:opacity-100">{labelOf(item).slice(0, 4)}</span>
                                ) : (
                                   <span className="text-sm font-medium tracking-wide ">{labelOf(item)}</span>
                                )}
                            </Link>
                        );
                    })}
                </div>
            )}
        </div>
        
        {/* FOOTER CONFIG SECTION */}
        <div className={`mt-auto pt-2 w-full shrink-0 flex flex-col gap-0.5 border-t border-white/10 ${collapsed ? 'items-center' : 'px-1'}`}>
           {visibleFooter.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                    <Link
                        key={item.href}
                        href={`${basePath}${item.href}`}
                        className={`relative flex ${collapsed ? 'flex-col items-center justify-center p-3 w-14 h-14' : 'items-center justify-start px-3 py-3 w-full h-10 gap-3'} rounded-xl transition-all group ${
                            active 
                                ? 'text-zinc-200 bg-white/10 border border-white/20' 
                                : 'text-zinc-300 hover:text-zinc-300 hover:bg-white/5 border border-transparent'
                        }`}
                        title={collapsed ? labelOf(item) : undefined}
                    >
                        <Icon className="w-4 h-4 shrink-0" />
                        {collapsed ? (
                           <span className="text-[8px] font-mono mt-1 opacity-70 group-hover:opacity-100">{labelOf(item).slice(0, 3)}</span>
                        ) : (
                           <span className="text-[13px] font-medium tracking-wide ">{labelOf(item)}</span>
                        )}
                    </Link>
                );
           })}
        </div>

        {/* Standardized Seamless Collapse Toggle */}
        <div className="mt-auto pt-2 pb-2 px-2 w-full shrink-0 border-t border-white/5">
          <button 
            onClick={onToggle}
            className={`w-full flex items-center ${
              collapsed ? 'justify-center py-2.5' : 'justify-between px-3 py-2'
            } rounded-xl text-zinc-300 hover:text-zinc-200 hover:bg-white/[0.05] border border-transparent hover:border-white/5 transition-all text-xs font-mono group cursor-pointer`}
            title={collapsed ? "Expandir barra lateral" : "Comprimir barra lateral"}
            aria-label={collapsed ? "Expandir barra lateral" : "Comprimir barra lateral"}
          >
            {!collapsed && (
              <span className="text-[11px] text-zinc-300 group-hover:text-zinc-300 transition-colors">
                Comprimir
              </span>
            )}
            <div className={`p-1 rounded-md bg-white/[0.02] group-hover:bg-white/[0.08] text-zinc-300 group-hover:text-white transition-all ${collapsed ? '' : 'ml-auto'}`}>
              {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
            </div>
          </button>
        </div>
      </aside>
    </>
  );
}

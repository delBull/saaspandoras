"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { 
  Command, 
  CheckSquare, 
  AlertOctagon, 
  Building2, 
  Briefcase, 
  Handshake, 
  BookOpen, 
  Code2, 
  BrainCircuit, 
  Users, 
  ShieldCheck, 
  Settings,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  MonitorPlay,
  CalendarDays,
  Package,
  type LucideIcon,
} from "lucide-react";
import type { NexusAuthContext } from "@saasfly/shared";

interface NexusSidebarProps {
  auth: NexusAuthContext;
  /**
   * Hermes conversacional sólo funciona con sesión de Portal en ESTE host
   * (cookie host-only). Sin ella, el panel llamaba a una API que respondía
   * NO_SESSION: se oculta el acceso en vez de ofrecer algo que falla.
   * Server-derived, no una preferencia del cliente.
   */
  hermesEnabled?: boolean;
  onAction?: (action: string) => void;
}

interface NavigationItem {
  name: string;
  href: string;
  icon: LucideIcon;
  exact?: boolean;
  show?: boolean;
  external?: boolean;
  action?: string;
  /** Contador de trabajo pendiente (se limpia al atenderlo). */
  badge?: number;
}

interface NavigationSection {
  label: string;
  items: NavigationItem[];
}

export function NexusSidebar({ auth, hermesEnabled = false, onAction }: NexusSidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [tabSlug, setTabSlug] = useState<string | null>(null);
  /**
   * Pendientes de la bandeja (gobernanza + altas A2A). Sólo para admins: es un
   * indicador de UI, la autorización real vive en cada API. Se refresca al
   * navegar y cuando una bandeja resuelve algo (`nexus:pending-changed`), así el
   * número desaparece sin recargar.
   */
  const [pending, setPending] = useState(0);

  useEffect(() => {
    const role = String(auth.role ?? '').toUpperCase();
    if (role !== 'SUPER_ADMIN' && role !== 'ADMIN') return;

    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch('/api/nexus/pending-counts', { cache: 'no-store' });
        const data = await res.json().catch(() => ({}));
        if (!cancelled && res.ok && data.ok) setPending(Number(data.total ?? 0));
      } catch {
        // Silencioso a propósito: un badge que falla no debe romper la navegación.
      }
    };

    void load();
    const onChange = () => void load();
    window.addEventListener('nexus:pending-changed', onChange);
    return () => {
      cancelled = true;
      window.removeEventListener('nexus:pending-changed', onChange);
    };
  }, [auth.role, pathname]);

  useEffect(() => {
    const read = () => {
      try {
        setTabSlug(new URLSearchParams(window.location.search).get("tab"));
      } catch {
        setTabSlug(null);
      }
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [pathname]);
  const permissions = auth.permissions || {} as Record<string, boolean>;

  const navigation: NavigationSection[] = [
    {
      label: "OPERATIONS",
      items: [
        { name: "Command Center", href: "/nexus", icon: Command, exact: true },
        { name: "Unified Index", href: "#", action: "UNIFIED_INDEX", icon: LayoutDashboard },
        { name: "My Work", href: "/nexus/ops?tab=work", icon: CheckSquare },
        { name: "Approvals", href: "/nexus/ops?tab=approvals", icon: ShieldCheck, badge: pending },
        { name: "Activity & Incidents", href: "/nexus/ops?tab=activity", icon: AlertOctagon },
      ]
    },
    {
      label: "VERTICALES",
      items: [
        { name: "Hermes", href: "https://pandoras.finance/es/hermes", icon: BrainCircuit, external: true },
        { name: "Growth", href: "https://pandoras.finance/es/growth", icon: Briefcase, external: true },
        { name: "RWA", href: "https://pandoras.finance/es/rwa", icon: Building2, external: true },
      ]
    },
    {
      label: "CLIENTS & GROWTH",
      items: [
        { name: "Clients & CRM", href: "/nexus/ops?tab=clients", icon: Building2 },
        { name: "Agenda", href: "/nexus/agenda", icon: CalendarDays },
        { name: "Deal Rooms", href: "/nexus/rooms", icon: Handshake, show: permissions.dealRoom },
      ]
    },
    {
      label: "KNOWLEDGE",
      items: [
        { name: "Knowledge", href: "/nexus/ops?tab=knowledge", icon: BookOpen },
        { name: "Presentations", href: "/nexus/presentations", icon: MonitorPlay },
      ]
    },
    {
      label: "SYSTEMS",
      items: [
        { name: "Developers", href: "/nexus/developers", icon: Code2, show: auth.role === "SUPER_ADMIN" || auth.role === "ADMIN" || (permissions as any).developer === true },
      ]
    },
    {
      label: "HERMES",
      items: [
        { name: "Hermes OS", href: "#", icon: BrainCircuit, action: "hermes", show: hermesEnabled },
      ]
    },
    {
      label: "ADMIN",
      items: [
        { name: "Deal Pods", href: "/nexus/ops?tab=pods", icon: Package, show: String(auth.role) === "SUPER_ADMIN" || String(auth.role) === "OWNER" },
        { name: "Collaborators", href: "/nexus/ops?tab=cohorts", icon: Users, show: auth.role === "SUPER_ADMIN" },
        { name: "Settings", href: "/nexus/settings", icon: Settings, show: permissions.settings },
      ]
    }
  ];

  return (
    <div 
      className={`shrink-0 flex flex-col bg-[#07070B] border-r border-white/[0.08] transition-all duration-300 ${
        collapsed ? "w-[72px]" : "w-[240px]"
      } z-30 h-full overflow-y-auto custom-scrollbar`}
    >
      <div className="flex items-center justify-between p-4 shrink-0 h-16 border-b border-white/[0.08]">
        {!collapsed && (
          <span className="text-xs font-mono tracking-[0.2em] text-zinc-300 font-bold uppercase">Pandora&apos;s Nexus</span>
        )}
        <button 
          onClick={() => setCollapsed(!collapsed)}
          className={`p-1.5 rounded-md hover:bg-white/10 text-zinc-400 transition-colors ${collapsed ? 'mx-auto' : ''}`}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-4 space-y-6">
        {navigation.map((section, idx) => {
          const visibleItems = section.items.filter(item => item.show !== false);
          if (visibleItems.length === 0) return null;

          return (
            <div key={idx} className="px-3">
              {!collapsed && (
                <h3 className="mb-2 px-2 text-[10px] font-mono tracking-wider text-zinc-500 uppercase">
                  {section.label}
                </h3>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  if (item.action && onAction) {
                    return (
                      <button
                        key={item.name}
                        onClick={() => onAction(item.action!)}
                        title={collapsed ? item.name : undefined}
                        className={`flex w-full items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all group text-zinc-400 hover:bg-white/5 hover:text-white ${collapsed ? "justify-center" : ""}`}
                      >
                        <item.icon className={`w-4 h-4 shrink-0 group-hover:text-amber-300 ${item.action === 'hermes' ? 'text-purple-400 group-hover:text-purple-300' : 'text-zinc-500'}`} />
                        {!collapsed && <span>{item.name}</span>}
                      </button>
                    );
                  }

                  const [itemPath, itemQuery] = item.href.split("?");
                  const isActive = (() => {
                    if (item.exact) return pathname === item.href;
                    if (pathname !== itemPath && !pathname.startsWith(`${itemPath}/`)) return false;
                    if (!itemQuery) return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
                    const wantedTab = new URLSearchParams(itemQuery).get("tab");
                    return tabSlug === wantedTab;
                  })();
                    
                  const LinkEl = item.external ? "a" : Link;
                  const linkProps = item.external 
                    ? { href: item.href, target: "_blank", rel: "noopener noreferrer" }
                    : { href: item.href };

                  return (
                    <LinkEl
                      key={item.name}
                      {...linkProps}
                      title={collapsed ? item.name : undefined}
                      className={`relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all group ${
                        isActive 
                          ? "bg-amber-500/10 text-amber-400" 
                          : "text-zinc-400 hover:bg-white/5 hover:text-white"
                      } ${collapsed ? "justify-center" : ""}`}
                    >
                      <item.icon className={`w-4 h-4 shrink-0 ${isActive ? "text-amber-400" : "text-zinc-500 group-hover:text-zinc-300"}`} />
                      {!collapsed && <span>{item.name}</span>}
                      {collapsed && item.badge ? (
                        <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-400" />
                      ) : null}
                      {!collapsed && item.badge ? (
                        <span className="ml-auto min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-mono flex items-center justify-center">
                          {item.badge > 99 ? '99+' : item.badge}
                        </span>
                      ) : null}
                      {!collapsed && item.external && (
                        <span className="ml-auto text-[9px] uppercase tracking-wider bg-white/10 px-1.5 py-0.5 rounded text-zinc-400">Ext</span>
                      )}
                    </LinkEl>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {!collapsed && (
        <div className="p-4 mt-auto border-t border-white/5 bg-[#050508]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onAction?.('SETTINGS')}
              title="Ver mi perfil y configuración"
              className="flex items-center gap-3 flex-1 min-w-0 text-left p-1.5 -ml-1.5 rounded-lg hover:bg-white/5 transition-all group cursor-pointer focus:outline-none focus:ring-1 focus:ring-amber-500/40"
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500/20 to-purple-500/20 border border-white/10 flex items-center justify-center shrink-0 group-hover:border-amber-500/40 group-hover:scale-105 transition-all overflow-hidden relative">
                {auth.image ? (
                  <Image
                    src={auth.image}
                    alt={auth.name ?? "Avatar"}
                    fill
                    className="object-cover"
                    sizes="32px"
                  />
                ) : (
                  <span className="text-xs font-bold text-white group-hover:text-amber-300">
                    {auth.name ? auth.name.substring(0, 2).toUpperCase() : "OP"}
                  </span>
                )}
              </div>
              <div className="flex flex-col overflow-hidden flex-1 min-w-0">
                <span className="text-sm text-white font-medium truncate group-hover:text-amber-200 transition-colors">{auth.name ?? "Operator"}</span>
                <span className="text-[10px] font-mono text-amber-500/80 truncate flex items-center gap-1">
                  <span>{auth.role}</span>
                  <Settings className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </div>
            </button>
            <button 
              onClick={async () => {
                try {
                  await fetch('/api/auth/logout', { method: 'POST' });
                } catch (logoutErr) {
                  console.warn('[Logout]', logoutErr);
                }
                window.location.href = '/';
              }}
              title="Cerrar sesión"
              className="p-2 rounded-md hover:bg-white/10 text-zinc-500 hover:text-white transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

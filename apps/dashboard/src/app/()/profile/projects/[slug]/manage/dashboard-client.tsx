'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BuildingLibraryIcon,
  CurrencyDollarIcon,
  Cog6ToothIcon,
  Bars3Icon,
  XMarkIcon,
  UsersIcon,
  EyeIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { LegalTab } from './tabs/LegalTab';
import { DaoTreasuryTab } from './tabs/DaoTreasuryTab';
import { NetworkTab } from './tabs/NetworkTab';
import { EventsTab } from '@/components/shared/tabs/EventsTab';
import { ProjectDaoProtocolSection } from './components/ProjectDaoProtocolSection';
import { TokenomicsBotsTab } from './tabs/TokenomicsBotsTab';
import { UnifiedResourceHubTab } from './tabs/UnifiedResourceHubTab';
import { ProtocolSandboxPreviewModal } from '@/components/projects/ProtocolSandboxPreviewModal';
import type { Project } from '@/types/admin';
import GovernancePage from '@/components/governance/GovernancePage';
import { useProfile } from '@/hooks/useProfile';
import {
  WalletInfo,
  WalletSecurity,
  KycInfo,
  AddressInfo,
  AccountStatus,
  TelegramLinkCard,
  KycModal,
} from '@/components/profile';
import { ReferralShareCard } from '@/components/ReferralShareCard';
import { useActiveAccount, useDisconnect, useActiveWallet } from 'thirdweb/react';
import {
  Layers,
  Bot,
  Rocket,
  Landmark,
  ExternalLink,
  Copy,
  CheckCircle2,
  FileText,
  ChevronLeft,
  ChevronRight,
  Shield,
  User,
  LogOut,
  Sparkles,
  Vote,
  Lock,
} from 'lucide-react';

export interface ProjectPhaseConfig {
  id: string;
  name: string;
  isSoftCap?: boolean;
  type: string;
  limit: number | string;
  tokenPrice?: number | string;
  isActive: boolean;
}

export interface ProjectW2EConfig {
  treasuryAddress?: string;
  governorAddress?: string;
  phases?: ProjectPhaseConfig[];
  [key: string]: unknown;
}

export interface DashboardProjectData {
  id: number | string;
  slug: string;
  title: string;
  status?: string;
  chainId?: number | null;
  description?: string | null;
  createdAt?: string | Date | null;
  created_at?: string | Date | null;
  raised_amount?: number | string | null;
  raisedAmount?: number | string | null;
  target_amount?: number | string | null;
  targetAmount?: number | string | null;
  totalValuationUsd?: number | string | null;
  tokenType?: string | null;
  treasury_address?: string | null;
  governorContractAddress?: string | null;
  contractAddress?: string | null;
  w2eConfig?: unknown;
  [key: string]: unknown;
}

export interface PurchaseItem {
  id: number;
  buyerAddress?: string;
  amount: number | string;
  tokenCount: number | string;
  createdAt: string | Date;
}

interface ProjectFounderDashboardProps {
  project: DashboardProjectData;
  hasGrowthOs?: boolean;
  activeModules?: string[];
}

function parseSafeNumber(val: unknown): number {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^0-9.-]+/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
  }
  return 0;
}

type MainTab =
  | 'overview'
  | 'purchases'
  | 'network'
  | 'events'
  | 'treasury_dao'
  | 'governance'
  | 'tokenomics_bots'
  | 'legal'
  | 'resource_hub'
  | 'profile'
  | 'settings'
  | 'pandoras_governance';

export default function ProjectFounderDashboard({ project, hasGrowthOs: _hasGrowthOs, activeModules = [] }: ProjectFounderDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<MainTab>('overview');
  const [isLoadingPhase, setIsLoadingPhase] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [copiedWallet, setCopiedWallet] = useState(false);

  // Sub-tab states for consolidated views
  const [treasurySubTab, setTreasurySubTab] = useState<'treasury' | 'dao'>('treasury');

  const account = useActiveAccount();
  const wallet = useActiveWallet();
  const { disconnect } = useDisconnect();

  const fetchPendingCount = useCallback(async () => {
    if (!account?.address) return;
    try {
      const res = await fetch(`/api/v1/projects/${project.id}/admin/purchases`, {
        headers: { 'x-wallet-address': account.address },
      });
      if (res.ok) {
        const data: unknown = await res.json();
        setPendingCount(Array.isArray(data) ? data.length : 0);
      }
    } catch (error) {
      console.error(error);
    }
  }, [account?.address, project.id]);

  useEffect(() => {
    void fetchPendingCount();
  }, [fetchPendingCount]);

  let config: ProjectW2EConfig = {};
  try {
    if (typeof project.w2eConfig === 'string') {
      config = JSON.parse(project.w2eConfig) as ProjectW2EConfig;
    } else if (project.w2eConfig && typeof project.w2eConfig === 'object') {
      config = project.w2eConfig as ProjectW2EConfig;
    }
  } catch (e) {
    console.error('Error parsing w2eConfig', e);
  }
  const treasuryAddress = config.treasuryAddress ?? project.treasury_address;

  const handleTogglePhase = async (phaseId: string, currentStatus: boolean) => {
    try {
      setIsLoadingPhase(phaseId);
      const response = await fetch(`/api/projects/${project.id}/phases`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phaseId, isActive: !currentStatus }),
      });

      if (!response.ok) throw new Error('Failed to update phase');

      toast.success(currentStatus ? 'Fase pausada' : 'Fase activada');
      router.refresh();
    } catch (error) {
      toast.error('Error al actualizar la fase');
      console.error(error);
    } finally {
      setIsLoadingPhase(null);
    }
  };

  const copyAddress = () => {
    if (account?.address) {
      void navigator.clipboard.writeText(account.address);
      setCopiedWallet(true);
      toast.success('Dirección copiada');
      setTimeout(() => setCopiedWallet(false), 2000);
    }
  };

  const handleLogout = () => {
    try {
      if (wallet) disconnect(wallet);
    } catch (e) {
      console.error('Error during disconnect', e);
    }
    document.cookie = 'pandoras_portal_session=; Max-Age=0; path=/';
    document.cookie = 'wallet-address=; Max-Age=0; path=/';
    document.cookie = 'thirdweb:wallet-address=; Max-Age=0; path=/';
    localStorage.setItem('wallet-logged-out', 'true');
    window.location.href = '/accessv2';
  };

  
  const hasHermesAccess = activeModules.length === 0 || activeModules.includes('HERMES');
  const hasGrowthAccess = activeModules.length === 0 || activeModules.includes('GROWTH_OS');

  const menuItems = [
    { id: 'overview' as MainTab, label: 'Resumen General', icon: BuildingLibraryIcon, short: 'RES' },
    { id: 'purchases' as MainTab, label: 'Inversiones', icon: CurrencyDollarIcon, short: 'INV', count: pendingCount },
    { id: 'network' as MainTab, label: 'Gestores Patrimoniales', icon: UsersIcon, short: 'GES' },
    { id: 'events' as MainTab, label: 'Eventos & Calendario', icon: ClockIcon, short: 'EVE' },
    { id: 'treasury_dao' as MainTab, label: 'Tesorería', icon: Landmark, short: 'TES' },
    { id: 'governance' as MainTab, label: 'Gobernanza del Proyecto', icon: Vote, short: 'GOB' },
    { id: 'tokenomics_bots' as MainTab, label: 'Tokenomics & Bots', icon: Cog6ToothIcon, short: 'TOK' },
    { id: 'legal' as MainTab, label: 'Legal & Riesgos', icon: Shield, short: 'LEG' },
    { id: 'resource_hub' as MainTab, label: 'Hub de Recursos', icon: FileText, short: 'HUB' },
    { id: 'profile' as MainTab, label: 'Mi Perfil & Wallet', icon: User, short: 'PER' },
  ];

  const chainName =
    project?.chainId === 8453
      ? 'Base Mainnet (8453)'
      : project?.chainId === 84532
      ? 'Base Sepolia (84532)'
      : project?.chainId === 1
      ? 'Ethereum Mainnet (1)'
      : project?.chainId === 11155111
      ? 'Ethereum Sepolia (11155111)'
      : 'EVM Sovereign Network';

  return (
    <div className="fixed inset-0 bg-[#050505] text-zinc-300 font-sans flex flex-col overflow-hidden select-none selection:bg-indigo-500/20 selection:text-indigo-300 z-20">
      {/* ── TOP NAVBAR (FULL WIDTH HEADER) ── */}
      <header className="h-12 bg-[#09090D] border-b border-white/10 flex items-center justify-between px-4 shrink-0 text-xs font-mono z-30 backdrop-blur-xl">
        {/* Left: Brand Identity & Tenant */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-indigo-500/10 px-2.5 py-1 rounded-lg border border-indigo-500/20">
            <Landmark className="w-3.5 h-3.5 text-indigo-400" />
            <span className="font-bold text-indigo-300 tracking-wider">TOKENOMICS</span>
            <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-1.5 py-0.2 rounded font-mono">CONSOLE</span>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-zinc-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] text-zinc-300 font-semibold">{project.title}</span>
          </div>
        </div>

        {/* Center: Cross-Plane Seamless Switcher */}
        <div className="hidden md:flex items-center gap-1.5 bg-black/40 p-1 rounded-xl border border-white/5">
          <Link
            href={`/ecosystem/${project.slug}`}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-zinc-400 hover:text-amber-300 hover:bg-amber-500/10 border border-transparent hover:border-amber-500/20 transition-all text-[11px] font-medium"
            title="Ecosystem Hub Central"
          >
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            <span>Ecosystem Hub</span>
          </Link>
          <div className="h-3 w-px bg-white/10" />
          <Link
            href={hasHermesAccess ? `/portal/${project.slug}` : '#'}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-all text-[11px] font-medium relative ${
              hasHermesAccess
                ? 'text-zinc-400 hover:text-emerald-300 hover:bg-emerald-500/10 border border-transparent hover:border-emerald-500/20'
                : 'text-zinc-600 cursor-not-allowed opacity-70 border border-transparent'
            }`}
            title={!hasHermesAccess ? "Hermes AI OS (Bloqueado) - Adquiere el add-on para habilitar IA conversacional" : "Hermes AI OS"}
            onClick={(e) => { if (!hasHermesAccess) e.preventDefault(); }}
          >
            <Bot className={`w-3.5 h-3.5 ${hasHermesAccess ? 'text-emerald-400' : 'text-zinc-500'}`} />
            <span>Hermes AI</span>
            {!hasHermesAccess && <Lock className="w-2.5 h-2.5 text-zinc-500 ml-0.5" />}
          </Link>
          <div className="h-3 w-px bg-white/10" />
          <Link
            href={hasGrowthAccess ? `/growth-os/organizations/${project.slug}` : '#'}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-all text-[11px] font-medium relative ${
              hasGrowthAccess
                ? 'text-zinc-400 hover:text-violet-300 hover:bg-violet-500/10 border border-transparent hover:border-violet-500/20'
                : 'text-zinc-600 cursor-not-allowed opacity-70 border border-transparent'
            }`}
            title={!hasGrowthAccess ? "Growth OS (Bloqueado) - Activa la vertical de Growth para acceder a CRM y Campañas" : "Growth OS Hub"}
            onClick={(e) => { if (!hasGrowthAccess) e.preventDefault(); }}
          >
            <Rocket className={`w-3.5 h-3.5 ${hasGrowthAccess ? 'text-violet-400' : 'text-zinc-500'}`} />
            <span>Growth OS</span>
            {!hasGrowthAccess && <Lock className="w-2.5 h-2.5 text-zinc-500 ml-0.5" />}
          </Link>
        </div>

        {/* Right: Actions & Settings */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPreviewOpen(true)}
            className="hidden sm:flex items-center gap-1 px-2.5 py-1 bg-purple-600/20 border border-purple-500/30 text-purple-300 rounded-lg hover:bg-purple-600/30 transition-all text-[10px] font-bold"
          >
            <EyeIcon className="w-3.5 h-3.5" />
            PREVIEW
          </button>
          <Link
            href={`/profile/projects/${project.slug}/premium`}
            className="hidden sm:inline-block px-2.5 py-1 bg-amber-600/20 border border-amber-600/30 text-amber-300 rounded-lg hover:bg-amber-600/30 transition-all text-[10px] font-bold"
          >
            PDF PREMIUM
          </Link>
          <Link
            href={`/projects/${project.slug}`}
            target="_blank"
            className="hidden sm:inline-block px-2.5 py-1 bg-white/[0.04] border border-white/10 text-zinc-300 rounded-lg hover:bg-white/[0.08] hover:text-white transition-all text-[10px] font-bold"
          >
            VER PÁGINA ↗
          </Link>
          <button
            onClick={() => setActiveTab('settings')}
            className={`p-1.5 rounded-lg transition-all ${
              activeTab === 'settings'
                ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
            }`}
            title="Configuración de Protocolo"
          >
            <Cog6ToothIcon className="w-4 h-4" />
          </button>
          <button
            onClick={handleLogout}
            className="p-1.5 rounded-lg text-white/30 hover:text-white/80 hover:bg-white/[0.06] transition-all cursor-pointer"
            title="Cerrar Sesión"
          >
            <LogOut size={14} />
          </button>
          <button
            onClick={() => setIsMobileDrawerOpen(true)}
            className="md:hidden p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
          >
            <Bars3Icon className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* ── WORKSPACE CORE (SIDEBAR + MAIN CONTENT) ── */}
      <div className="flex-1 flex flex-row min-w-0 overflow-hidden relative">
        {/* DESKTOP COLLAPSIBLE SIDEBAR */}
        <aside
          className={`hidden md:flex flex-col shrink-0 bg-[#09090C] border-r border-white/10 select-none transition-all duration-300 h-full overflow-hidden ${
            isSidebarCollapsed ? 'w-16 items-center' : 'w-64 items-start px-3'
          }`}
        >
          <nav className="flex-1 py-4 space-y-1 w-full overflow-y-auto">
            {!isSidebarCollapsed && (
              <div className="px-2 pb-2 text-[10px] font-bold text-zinc-500 uppercase tracking-wider font-mono">
                Módulos de Capital
              </div>
            )}
            {menuItems.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  title={isSidebarCollapsed ? tab.label : undefined}
                  className={`flex items-center ${
                    isSidebarCollapsed ? 'justify-center p-3 w-12 h-12 mx-auto' : 'justify-between px-3 py-2.5 w-full'
                  } rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 shadow-sm font-bold'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Icon className={`w-4 h-4 ${active ? 'text-indigo-400' : 'text-zinc-400'} shrink-0`} />
                    {!isSidebarCollapsed && <span className="truncate">{tab.label}</span>}
                  </div>
                  {!isSidebarCollapsed && tab.count && tab.count > 0 ? (
                    <span className="px-1.5 py-0.2 text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 rounded-full border border-amber-500/30">
                      {tab.count}
                    </span>
                  ) : null}
                  {isSidebarCollapsed && (
                    <span className="text-[8px] font-mono text-zinc-500 absolute bottom-1">{tab.short}</span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Standalone bottom button: Gobernanza Pandoras OS */}
          <div className="pt-2 pb-1 border-t border-white/10 w-full px-1">
            <button
              onClick={() => setActiveTab('pandoras_governance')}
              title={isSidebarCollapsed ? 'Gobernanza Pandoras' : undefined}
              className={`flex items-center ${
                isSidebarCollapsed ? 'justify-center p-3 w-12 h-12 mx-auto' : 'justify-start px-3 py-2.5 w-full gap-2.5'
              } rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'pandoras_governance'
                  ? 'bg-purple-600/25 text-purple-300 border border-purple-500/40 shadow-sm shadow-purple-500/20 font-bold'
                  : 'text-zinc-400 hover:text-purple-300 hover:bg-purple-500/10 border border-transparent'
              }`}
            >
              <Sparkles className="w-4 h-4 text-purple-400 shrink-0" />
              {!isSidebarCollapsed && <span className="truncate">Gobernanza Pandoras</span>}
            </button>
          </div>

          {/* Standardized Seamless Collapse Toggle */}
          <div className="mt-auto pt-2 pb-2 px-2 w-full border-t border-white/5">
            <button
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              className={`w-full flex items-center ${
                isSidebarCollapsed ? 'justify-center py-2.5' : 'justify-between px-3 py-2'
              } rounded-xl text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] border border-transparent hover:border-white/5 transition-all text-xs font-mono group cursor-pointer`}
              title={isSidebarCollapsed ? 'Expandir barra lateral' : 'Comprimir barra lateral'}
              aria-label={isSidebarCollapsed ? 'Expandir barra lateral' : 'Comprimir barra lateral'}
            >
              {!isSidebarCollapsed && (
                <span className="text-[11px] text-zinc-500 group-hover:text-zinc-300 transition-colors">
                  Comprimir
                </span>
              )}
              <div className={`p-1 rounded-md bg-white/[0.02] group-hover:bg-white/[0.08] text-zinc-500 group-hover:text-white transition-all ${isSidebarCollapsed ? '' : 'ml-auto'}`}>
                {isSidebarCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
              </div>
            </button>
          </div>
        </aside>

        {/* MOBILE DRAWER */}
        {isMobileDrawerOpen && (
          <div className="md:hidden fixed inset-0 z-50 flex">
            <button
              type="button"
              aria-label="Cerrar menú móvil"
              className="fixed inset-0 bg-black/80 backdrop-blur-sm cursor-default w-full h-full border-0 p-0 m-0"
              onClick={() => setIsMobileDrawerOpen(false)}
            />
            <div className="relative flex flex-col w-72 max-w-[80vw] bg-[#09090D] border-r border-white/10 h-full z-10">
              <div className="p-4 border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-bold text-xs">
                    T
                  </div>
                  <span className="text-white font-bold text-sm tracking-tight truncate">{project.title}</span>
                </div>
                <button
                  onClick={() => setIsMobileDrawerOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>

              <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
                {menuItems.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => {
                        setActiveTab(tab.id);
                        setIsMobileDrawerOpen(false);
                      }}
                      className={`flex items-center justify-between w-full px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                        active
                          ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                          : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 ${active ? 'text-indigo-400' : 'text-zinc-400'}`} />
                        <span>{tab.label}</span>
                      </div>
                      {tab.count && tab.count > 0 ? (
                        <span className="px-1.5 py-0.2 text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 rounded-full">
                          {tab.count}
                        </span>
                      ) : null}
                    </button>
                  );
                })}

                {/* Mobile: Standalone Pandoras Governance */}
                <div className="pt-3 mt-2 border-t border-white/10">
                  <button
                    onClick={() => {
                      setActiveTab('pandoras_governance');
                      setIsMobileDrawerOpen(false);
                    }}
                    className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                      activeTab === 'pandoras_governance'
                        ? 'bg-purple-600/25 text-purple-300 border border-purple-500/40 shadow-sm font-bold'
                        : 'text-zinc-400 hover:text-purple-300 hover:bg-purple-500/10'
                    }`}
                  >
                    <Sparkles className="w-4 h-4 text-purple-400" />
                    <span>Gobernanza Pandoras</span>
                  </button>
                </div>
              </nav>
            </div>
          </div>
        )}

        {/* RIGHT MAIN CONTENT AREA */}
        <main className="flex-1 h-full overflow-y-auto min-w-0 px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* Active Tab Viewport */}
          <div className="min-h-[500px] pb-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.15 }}
              >
                {activeTab === 'overview' && (
                  <OverviewTab
                    project={project}
                    config={config}
                    onTogglePhase={handleTogglePhase}
                    loadingPhase={isLoadingPhase}
                  />
                )}
                {activeTab === 'network' && <NetworkTab project={project} />}
                {activeTab === 'purchases' && (
                  <PurchasesTab project={project} onUpdatePending={fetchPendingCount} />
                )}
                {activeTab === 'treasury_dao' && (
                  <div className="space-y-6">
                    <div className="flex items-center gap-2 p-1 bg-black/40 rounded-2xl border border-white/5 w-fit">
                      <button
                        onClick={() => setTreasurySubTab('treasury')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                          treasurySubTab === 'treasury'
                            ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 shadow-sm'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        Tesorería On-Chain
                      </button>
                      <button
                        onClick={() => setTreasurySubTab('dao')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                          treasurySubTab === 'dao'
                            ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 shadow-sm'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        DAO Treasury & Miembros
                      </button>
                    </div>

                    {treasurySubTab === 'treasury' ? (
                      <TreasuryTab project={project} address={treasuryAddress} />
                    ) : (
                      <DaoTreasuryTab project={project} />
                    )}
                  </div>
                )}
                {activeTab === 'events' && <EventsTab project={project} />}
                {activeTab === 'governance' && <ProjectDaoProtocolSection project={project} />}
                {activeTab === 'tokenomics_bots' && <TokenomicsBotsTab project={project} />}
                {activeTab === 'legal' && <LegalTab project={project} />}
                {activeTab === 'resource_hub' && <UnifiedResourceHubTab project={project} />}
                {activeTab === 'pandoras_governance' && (
                  <div className="space-y-6">
                    <div className="p-5 bg-gradient-to-r from-purple-950/40 via-zinc-900/60 to-black border border-purple-500/20 rounded-3xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 backdrop-blur-xl shadow-xl">
                      <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 font-bold shadow-lg shadow-purple-500/10 shrink-0">
                          <Vote className="w-6 h-6" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h2 className="text-lg font-bold text-white tracking-tight">
                              Gobernanza Global de Pandoras OS
                            </h2>
                            <span className="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-mono font-bold">
                              DAO ON-CHAIN
                            </span>
                          </div>
                          <p className="text-xs text-zinc-400 font-mono mt-1">
                            Consenso On-Chain, propuestas y staking del protocolo general de Pandoras.
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="border border-white/5 rounded-2xl bg-black/40 p-2 sm:p-4">
                      <GovernancePage />
                    </div>
                  </div>
                )}
                {activeTab === 'profile' && (
                  <ProfileTab
                    project={project}
                    account={account}
                    chainName={chainName}
                    onCopyAddress={copyAddress}
                    copiedWallet={copiedWallet}
                    onOpenPreview={() => setIsPreviewOpen(true)}
                  />
                )}
                {activeTab === 'settings' && <SettingsTab project={project} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      {/* ── BOTTOM FOOTBAR (TERMINAL STATUS BAR) ── */}
      <footer className="h-10 bg-[#07070A] border-t border-white/10 flex items-center justify-between px-4 sm:px-6 shrink-0 z-30 text-[11px] font-mono text-zinc-500 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 text-zinc-400">
            <Shield className="w-3.5 h-3.5 text-indigo-400" />
            <span>TOKENOMICS PLANE V9.0</span>
          </div>
          <span className="hidden sm:inline text-zinc-700">•</span>
          <span className="hidden sm:inline text-zinc-500">Red: <strong className="text-emerald-400">{chainName}</strong></span>
          <span className="hidden sm:inline text-zinc-700">•</span>
          <span className="hidden sm:inline text-zinc-500">
            Smart Contract:{' '}
            <strong className="text-zinc-300">
              {project.contractAddress
                ? `${project.contractAddress.slice(0, 6)}...${project.contractAddress.slice(-4)}`
                : 'Sin Desplegar'}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-4">
          {account?.address ? (
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-emerald-400 font-semibold">{account.address.slice(0, 6)}...{account.address.slice(-4)}</span>
              <button
                onClick={copyAddress}
                className="p-1 rounded text-zinc-500 hover:text-white"
                title="Copiar Wallet"
              >
                {copiedWallet ? <CheckCircle2 className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
          ) : (
            <span className="text-zinc-500">Wallet no conectada</span>
          )}
        </div>
      </footer>

      {/* Protocol Sandbox Preview Modal */}
      <ProtocolSandboxPreviewModal
        project={project as unknown as Project}
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
      />
    </div>
  );
}

// ── DEDICATED PROFILE & WALLET TAB ──────────────────────────────────────────

function ProfileTab({
  project,
  account,
  chainName: _chainName,
  onCopyAddress: _onCopyAddress,
  copiedWallet: _copiedWallet,
  onOpenPreview,
}: {
  project: DashboardProjectData;
  account?: { address?: string } | null;
  chainName: string;
  onCopyAddress: () => void;
  copiedWallet: boolean;
  onOpenPreview: () => void;
}) {
  const { profile } = useProfile();
  const [kycModalOpen, setKycModalOpen] = useState(false);
  const [profileSubTab, setProfileSubTab] = useState<'identity' | 'compliance' | 'security' | 'referrals'>('identity');
  const profileRecord = profile as Record<string, unknown> | null | undefined;

  return (
    <div className="space-y-6">
      {/* Profile Header & Top Nav */}
      <div className="flex items-center justify-between flex-wrap gap-4 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2 p-1 bg-black/40 rounded-2xl border border-white/5 flex-wrap">
          <button
            onClick={() => setProfileSubTab('identity')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              profileSubTab === 'identity'
                ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Identidad & Operador
          </button>
          <button
            onClick={() => setProfileSubTab('compliance')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              profileSubTab === 'compliance'
                ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            KYC & Cumplimiento
          </button>
          <button
            onClick={() => setProfileSubTab('security')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              profileSubTab === 'security'
                ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Seguridad & Telegram
          </button>
          <button
            onClick={() => setProfileSubTab('referrals')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              profileSubTab === 'referrals'
                ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Afiliados & Socios
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenPreview}
            className="px-3 py-1.5 bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 rounded-xl transition-all text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <EyeIcon className="w-3.5 h-3.5" />
            <span>Sandbox Simulator</span>
          </button>
          <Link
            href={`/projects/${project.slug}`}
            target="_blank"
            className="px-3 py-1.5 bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white border border-white/10 rounded-xl transition-all text-xs font-bold flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Página Pública</span>
          </Link>
        </div>
      </div>

      {/* Subtab 1: Identity & Operator */}
      {profileSubTab === 'identity' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <WalletInfo
              walletAddress={account?.address}
              profileWalletAddress={profile?.walletAddress ?? undefined}
              kycCompleted={profile?.kycCompleted}
              kycLevel={profile?.kycLevel ?? undefined}
              onKycModalOpen={() => setKycModalOpen(true)}
            />
          </div>
          <div className="space-y-4">
            <AccountStatus
              role={profile?.role ?? 'OPERATOR'}
              connectionCount={profile?.connectionCount ?? (typeof profileRecord?.connection_count === 'number' ? profileRecord.connection_count : 1)}
              kycCompleted={profile?.kycCompleted ?? (typeof profileRecord?.kyc_completed === 'boolean' ? profileRecord.kyc_completed : false)}
              lastConnectionAt={
                profile?.lastConnectionAt
                  ? (typeof profile.lastConnectionAt === 'string' ? profile.lastConnectionAt : new Date(profile.lastConnectionAt).toISOString())
                  : (typeof profileRecord?.last_connection_at === 'string'
                      ? profileRecord.last_connection_at
                      : profileRecord?.last_connection_at instanceof Date
                      ? profileRecord.last_connection_at.toISOString()
                      : undefined)
              }
              projectCount={profile?.totalProjects ?? profile?.projectCount ?? 1}
              hasPandorasKey={profile?.hasPandorasKey ?? (typeof profileRecord?.has_pandoras_key === 'boolean' ? profileRecord.has_pandoras_key : true)}
            />
          </div>
        </div>
      )}

      {/* Subtab 2: KYC & Compliance */}
      {profileSubTab === 'compliance' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <KycInfo
              fullName={profile?.kycData?.fullName}
              phoneNumber={profile?.kycData?.phoneNumber}
              dateOfBirth={profile?.kycData?.dateOfBirth}
              nationality={profile?.kycData?.nationality}
            />
          </div>
          <div className="space-y-4">
            <AddressInfo address={profile?.kycData?.address} />
            <div className="p-5 bg-white/[0.02] border border-white/10 rounded-2xl flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-white">Validación de Identidad Institucional</h4>
                <p className="text-[11px] text-zinc-400 font-mono mt-0.5">
                  Requerido para emisión de contratos de capital y retiros de tesorería
                </p>
              </div>
              <button
                onClick={() => setKycModalOpen(true)}
                className="px-3.5 py-2 bg-indigo-600/30 hover:bg-indigo-600/40 text-indigo-300 border border-indigo-500/40 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                {profile?.kycCompleted ? 'Ver Certificado' : 'Iniciar KYC'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtab 3: Security & Telegram */}
      {profileSubTab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <WalletSecurity />
          </div>
          <div className="space-y-4">
            <TelegramLinkCard />
          </div>
        </div>
      )}

      {/* Subtab 4: Referrals & Partners */}
      {profileSubTab === 'referrals' && (
        <div className="max-w-2xl mx-auto space-y-6">
          <ReferralShareCard />
        </div>
      )}

      {/* Kyc Modal */}
      <KycModal
        isOpen={kycModalOpen}
        onClose={() => setKycModalOpen(false)}
      />
    </div>
  );
}

// ── OVERVIEW TAB & SUB-COMPONENTS ──────────────────────────────────────────

function OverviewTab({
  project,
  config,
  onTogglePhase,
  loadingPhase,
}: {
  project: DashboardProjectData;
  config: ProjectW2EConfig;
  onTogglePhase: (id: string, status: boolean) => void;
  loadingPhase: string | null;
}) {
  const chainName =
    project.chainId === 8453
      ? 'Base Mainnet (8453)'
      : project.chainId === 84532
      ? 'Base Sepolia (84532)'
      : project.chainId === 1
      ? 'Ethereum Mainnet (1)'
      : project.chainId === 11155111
      ? 'Ethereum Sepolia (11155111)'
      : 'Base L2 Network';

  const rawCreatedAt = project.createdAt ?? project.created_at;
  const creationDate = rawCreatedAt
    ? new Date(rawCreatedAt).toISOString().slice(0, 10)
    : 'Activo';

  const raised = parseSafeNumber(project.raised_amount ?? project.raisedAmount);
  const target = parseSafeNumber(project.target_amount ?? project.targetAmount ?? project.totalValuationUsd);
  const progressPercent = target > 0 ? Math.min(100, Math.round((raised / target) * 100)) : 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="col-span-2 space-y-6">
        {/* Protocol Capital State */}
        <div className="bg-white/[0.02] border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-2xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Estado del Protocolo RWA
            </h3>
            <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
              {project.status?.toUpperCase() ?? 'LIVE'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl space-y-1">
              <p className="text-xs font-mono text-zinc-400">Total Recaudado</p>
              <p className="text-2xl sm:text-3xl font-black font-mono text-emerald-400">
                ${raised.toLocaleString('en-US')} <span className="text-xs text-zinc-500">USDC</span>
              </p>
              <div className="w-full bg-white/5 h-1.5 rounded-full overflow-hidden mt-3">
                <div
                  className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <p className="text-[10px] text-zinc-500 font-mono text-right pt-1">{progressPercent}% del objetivo</p>
            </div>
            <div className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl space-y-1">
              <p className="text-xs font-mono text-zinc-400">Valuación Objetivo</p>
              <p className="text-2xl sm:text-3xl font-black font-mono text-white">
                ${target > 0 ? target.toLocaleString('en-US') : '0'}{' '}
                <span className="text-xs text-zinc-500">USD</span>
              </p>
              <p className="text-[11px] text-zinc-500 pt-2 font-mono">
                Tipo: {project.tokenType ?? 'PAS-721 / ERC-20'}
              </p>
            </div>
          </div>
        </div>

        {/* Token Sale Phases */}
        <div className="bg-white/[0.02] border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-2xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">Fases de Venta Activas</h3>
            <span className="text-xs text-zinc-500 font-mono">Fast Lane Protocol</span>
          </div>

          <div className="space-y-3">
            {config.phases && config.phases.length > 0 ? (
              config.phases.map((phase: ProjectPhaseConfig) => (
                <div
                  key={phase.id}
                  className="flex justify-between items-center p-4 bg-white/[0.02] hover:bg-white/[0.04] rounded-2xl border border-white/5 transition-colors"
                >
                  <div>
                    <p className="font-bold text-white text-sm flex items-center gap-2">
                      {phase.name}
                      {phase.isSoftCap && (
                        <span className="text-[10px] font-mono bg-cyan-500/10 text-cyan-400 px-2 py-0.5 rounded-md border border-cyan-500/20">
                          Soft Cap
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-zinc-400 font-mono pt-1">
                      {phase.type === 'time' ? `${phase.limit} días` : `$${phase.limit} USD`} •{' '}
                      {phase.tokenPrice ? `$${phase.tokenPrice} USDC` : 'Precio Fijo'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold ${
                        phase.isActive
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : 'bg-zinc-800 text-zinc-500 border border-zinc-700'
                      }`}
                    >
                      {phase.isActive ? 'ACTIVA' : 'INACTIVA'}
                    </span>
                    <button
                      onClick={() => onTogglePhase(phase.id, phase.isActive)}
                      disabled={loadingPhase === phase.id}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                        phase.isActive
                          ? 'bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/30'
                          : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/30'
                      }`}
                    >
                      {loadingPhase === phase.id ? '...' : phase.isActive ? 'Detener' : 'Iniciar'}
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center bg-white/[0.01] border border-dashed border-white/10 rounded-2xl">
                <p className="text-xs text-zinc-500 font-mono">No hay fases de venta configuradas.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-6">
        {/* On-Chain Deployment Info */}
        <div className="bg-white/[0.02] border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-2xl space-y-4">
          <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest font-mono">Despliegue On-Chain</h3>
          <div className="space-y-3 font-mono text-xs">
            <div className="flex justify-between items-center py-1 border-b border-white/5">
              <span className="text-zinc-500">Red</span>
              <span className="text-emerald-400 font-bold">{chainName}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-white/5">
              <span className="text-zinc-500">Fecha Registro</span>
              <span className="text-zinc-300">{creationDate}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-white/5">
              <span className="text-zinc-500">Smart Contract</span>
              <span className="text-zinc-300 font-mono">
                {project.contractAddress
                  ? `${project.contractAddress.slice(0, 6)}...${project.contractAddress.slice(-4)}`
                  : 'Sin Desplegar'}
              </span>
            </div>
            <div className="pt-3">
              <Link href={`/projects/${project.slug}`} target="_blank">
                <button className="w-full py-2.5 bg-gradient-to-r from-violet-600/20 to-indigo-600/20 hover:from-violet-600/30 hover:to-indigo-600/30 text-violet-300 border border-violet-500/30 rounded-xl transition-all text-xs font-bold shadow-lg">
                  Ver Página Pública ↗
                </button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TreasuryTab({ project, address }: { project: DashboardProjectData; address?: string | null }) {
  const account = useActiveAccount();
  const [isDistributing, setIsDistributing] = useState(false);
  const [distAmount, setDistAmount] = useState('');
  const [distDesc, setDistDesc] = useState('');
  const [treasuryBalance, setTreasuryBalance] = useState<string | null>(null);

  useEffect(() => {
    if (!address) return;
    fetch(`/api/v1/projects/${project.id}/admin/treasury-balance`, {
      headers: { 'x-wallet-address': account?.address ?? '' },
    })
      .then((r) => (r.ok ? (r.json() as Promise<{ balance?: number | string }>) : null))
      .then((data) => {
        if (data?.balance !== undefined) {
          setTreasuryBalance(Number(data.balance).toFixed(2));
        }
      })
      .catch((err) => {
        console.error('Error fetching treasury balance', err);
      });
  }, [project.id, address, account?.address]);

  if (!address)
    return (
      <div className="p-12 text-center bg-white/[0.02] rounded-3xl border border-white/10 text-zinc-500 font-mono">
        No hay dirección de tesorería asignada. Configura la tesorería del protocolo.
      </div>
    );

  const handleDistribute = async () => {
    if (!distAmount || isNaN(Number(distAmount)) || Number(distAmount) <= 0) {
      toast.error('Ingresa un monto válido mayor a 0');
      return;
    }
    if (!account?.address) {
      toast.error('Conecta tu wallet');
      return;
    }

    setIsDistributing(true);
    try {
      const res = await fetch(`/api/v1/projects/${project.id}/admin/distribute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(distAmount),
          description: distDesc || 'Distribución de Rendimientos',
          callerWallet: account.address,
        }),
      });

      const data = (await res.json()) as { error?: string; recipientsCount?: number };
      if (!res.ok) throw new Error(data.error ?? 'Error al procesar distribución');

      toast.success(`Distribuido con éxito a ${data.recipientsCount ?? 0} miembros.`);
      setDistAmount('');
      setDistDesc('');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Error en la distribución';
      toast.error(msg);
    } finally {
      setIsDistributing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white/[0.02] border border-white/10 rounded-3xl p-6 backdrop-blur-xl space-y-6 shadow-2xl">
        <h3 className="text-base font-bold text-white uppercase tracking-wider font-mono">
          Tesorería Soberana del Protocolo
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl space-y-1">
            <span className="text-xs font-mono text-zinc-400">Dirección de Tesorería</span>
            <p className="font-mono text-xs text-white truncate pt-1">{address}</p>
          </div>
          <div className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl space-y-1">
            <span className="text-xs font-mono text-zinc-400">Balance Detectado</span>
            <p className="text-2xl font-bold font-mono text-emerald-400">
              {treasuryBalance !== null ? `$${treasuryBalance} USDC` : 'Consultando...'}
            </p>
          </div>
        </div>

        {/* Distribución de Rendimientos */}
        <div className="pt-6 border-t border-white/10 space-y-4">
          <h4 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
            Distribuir Rendimientos Pro-Rata
          </h4>
          <p className="text-xs text-zinc-400">
            Los fondos se acreditarán en el balance interno de cada miembro del DAO según su porcentaje de participación.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="treasury-dist-amount" className="block text-xs font-mono text-zinc-400 mb-1">Monto Total USDC a Distribuir</label>
              <input
                id="treasury-dist-amount"
                type="number"
                value={distAmount}
                onChange={(e) => setDistAmount(e.target.value)}
                placeholder="Ej. 5000"
                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-white font-mono text-sm outline-none focus:border-indigo-500/60"
              />
            </div>
            <div>
              <label htmlFor="treasury-dist-desc" className="block text-xs font-mono text-zinc-400 mb-1">Concepto / Nota</label>
              <input
                id="treasury-dist-desc"
                type="text"
                value={distDesc}
                onChange={(e) => setDistDesc(e.target.value)}
                placeholder="Ej. Rendimiento Q3 2026"
                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-white font-mono text-sm outline-none focus:border-indigo-500/60"
              />
            </div>
          </div>

          <button
            onClick={handleDistribute}
            disabled={isDistributing}
            className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-bold text-xs transition-all disabled:opacity-50 shadow-lg shadow-emerald-600/20"
          >
            {isDistributing ? 'Procesando Distribución...' : 'Ejecutar Distribución Pro-Rata'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function GovernanceTab({ address, project: _project }: { address?: string; project: DashboardProjectData }) {
  if (!address)
    return (
      <div className="p-12 text-center bg-white/[0.02] rounded-3xl border border-white/10 text-zinc-500 font-mono">
        No hay contrato de gobernanza configurado.
      </div>
    );

  return (
    <div className="bg-white/[0.02] border border-white/10 rounded-3xl p-6 backdrop-blur-xl space-y-4 shadow-2xl">
      <h3 className="text-base font-bold text-white uppercase tracking-wider font-mono">Gobernanza On-Chain</h3>
      <div className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl">
        <p className="text-xs font-mono text-zinc-400">Contrato Governor</p>
        <p className="font-mono text-sm text-emerald-400 pt-1">{address}</p>
      </div>
      <p className="text-xs text-zinc-500 font-mono">
        Las propuestas de votación se gestionan a través del módulo Sovereign Governance.
      </p>
    </div>
  );
}

function SettingsTab({ project }: { project: DashboardProjectData }) {
  return (
    <div className="bg-white/[0.02] border border-white/10 rounded-3xl p-6 backdrop-blur-xl space-y-6 shadow-2xl">
      <h3 className="text-base font-bold text-white uppercase tracking-wider font-mono">
        Configuración del Protocolo
      </h3>
      <div className="space-y-4 text-xs font-mono">
        <div className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl flex justify-between items-center">
          <div>
            <p className="font-bold text-white">Slug Identificador</p>
            <p className="text-zinc-500">{project.slug}</p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
            Inmutable
          </span>
        </div>
        <div className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl flex justify-between items-center">
          <div>
            <p className="font-bold text-white">ID de Proyecto</p>
            <p className="text-zinc-500">#{project.id}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function PurchasesTab({ project, onUpdatePending }: { project: DashboardProjectData; onUpdatePending: () => void }) {
  const account = useActiveAccount();
  const [purchases, setPurchases] = useState<PurchaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const fetchPurchases = useCallback(async () => {
    if (!account?.address) return;
    try {
      const res = await fetch(`/api/v1/projects/${project.id}/admin/purchases`, {
        headers: { 'x-wallet-address': account.address },
      });
      if (res.ok) {
        const data = (await res.json()) as PurchaseItem[];
        setPurchases(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [account?.address, project.id]);

  useEffect(() => {
    void fetchPurchases();
  }, [fetchPurchases]);

  const handleApprove = async (purchaseId: number) => {
    if (!account?.address) return;
    setActionLoading(purchaseId);
    try {
      const res = await fetch(`/api/v1/projects/${project.id}/admin/purchases/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-wallet-address': account.address,
        },
        body: JSON.stringify({ purchaseId }),
      });

      if (!res.ok) {
        const errorData = (await res.json()) as { error?: string };
        throw new Error(errorData.error ?? 'Error al aprobar compra');
      }

      toast.success('Compra aprobada y sincronizada');
      void fetchPurchases();
      onUpdatePending();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Error al aprobar compra';
      toast.error(msg);
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-zinc-500 font-mono animate-pulse">
        Cargando solicitudes de compra...
      </div>
    );
  }

  return (
    <div className="bg-white/[0.02] border border-white/10 rounded-3xl p-6 backdrop-blur-xl space-y-6 shadow-2xl">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-white uppercase tracking-wider font-mono">
          Reconciliación de Compras Fast Lane ({purchases.length})
        </h3>
      </div>

      {purchases.length === 0 ? (
        <div className="p-12 text-center text-zinc-500 font-mono">
          No hay compras pendientes de reconciliación en este momento.
        </div>
      ) : (
        <div className="divide-y divide-white/5">
          {purchases.map((p) => (
            <div key={p.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 font-mono text-xs">
                <p className="font-bold text-white text-sm">
                  {p.buyerAddress ? `${p.buyerAddress.slice(0, 6)}...${p.buyerAddress.slice(-4)}` : 'Comprador'}
                </p>
                <p className="text-zinc-400">
                  Monto: <span className="text-emerald-400 font-bold">${p.amount} USDC</span> · Tokens: {p.tokenCount}
                </p>
                <p className="text-zinc-500 text-[10px]">{new Date(p.createdAt).toISOString().slice(0, 16).replace('T', ' ')} UTC</p>
              </div>
              <div>
                <button
                  onClick={() => {
                    void handleApprove(p.id);
                  }}
                  disabled={actionLoading === p.id}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold font-mono transition-all disabled:opacity-50 shadow-sm"
                >
                  {actionLoading === p.id ? 'Aprobando...' : 'Aprobar & Sincronizar'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { 
  WrenchScrewdriverIcon, 
  ShieldCheckIcon, 
  ChevronRightIcon, 
  ChevronLeftIcon 
} from '@heroicons/react/24/outline';
import { useInspector } from './InspectorContext';
import { DisplayControlsWidget } from '@pandoras/display-engine';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

export function PortalInspector({ 
  children, 
  title = 'Hermes Operating System', 
  type = 'system', 
  attributes = {}, 
  organization, 
  expanded = true, 
  onToggle 
}: any) {
  const { tr } = usePortalI18n();
  const pathname = usePathname() || '';
  const { data: contextData, inspect, toggle: contextToggle } = useInspector();
  
  const handleToggle = onToggle || contextToggle;

  // Reset inspector context when transitioning across different portal sections
  const prevSectionRef = React.useRef<string>('');
  React.useEffect(() => {
    // pathname format: /portal/[slug]/[section] or /portal/[slug]
    const segments = pathname.split('/').filter(Boolean);
    const currentSection = segments[2] || 'overview';
    const prevSection = prevSectionRef.current;

    // If section changed, clear previous section's stale inspection
    if (prevSection && prevSection !== currentSection) {
      if (contextData) {
        inspect(null);
      }
    }
    prevSectionRef.current = currentSection;
  }, [pathname, inspect, contextData]);

  // Fallback dynamic definitions based on route
  let dynamicTitle = title;
  let dynamicType = type;
  let dynamicBadge = '';
  let dynamicBadgeColor: 'emerald' | 'violet' | 'amber' | 'blue' | 'zinc' = 'zinc';
  let dynamicDescription = tr('Context Inspector View', 'Context Inspector View');
  let dynamicAttributes: Record<string, string> = { ...attributes };
  let dynamicCompliance = tr(
    'State & metrics are backed by Postgres persistent storage (`hermes_jobs`).',
    'State & metrics are backed by Postgres persistent storage (`hermes_jobs`).'
  );

  if (pathname.includes('/media')) {
    dynamicTitle = tr('Hermes Media Factory', 'Hermes Media Factory');
    dynamicType = 'A2A.Studio';
    dynamicDescription = tr('Orquestación de Activos Multimedia IPFS', 'IPFS Multimedia Asset Orchestration');
    dynamicBadge = 'A2A PROTOCOL V1.1';
    dynamicBadgeColor = 'violet';
    dynamicAttributes = {
      [tr('Motor de IA', 'AI Engine')]: tr('A2A Agent Orchestration', 'A2A Agent Orchestration'),
      [tr('Agentes Productores', 'Production Agents')]: tr('Sofía (Prompt Director) & Pixel (Diffusion)', 'Sofía (Prompt Director) & Pixel (Diffusion)'),
      [tr('Custodia y Prueba', 'Custody & Proof')]: tr('Bóveda K25 Sovereign IPFS', 'K25 Sovereign IPFS Vault'),
      [tr('Firma Criptográfica', 'Cryptographic Signature')]: tr('EIP-712 Notarized Receipt', 'EIP-712 Notarized Receipt'),
      [tr('Persistencia de Jobs', 'Job Persistence')]: 'Postgres hermes_jobs',
    };
    dynamicCompliance = tr(
      'Generación asistida bajo estándares de trazabilidad K26/K27 y CID descentralizado.',
      'Assisted generation under K26/K27 traceability standards and decentralized CID.'
    );
  } else if (pathname.includes('/channels')) {
    dynamicTitle = tr('Omnichannel Mesh', 'Omnichannel Mesh');
    dynamicType = 'network';
    dynamicDescription = tr('Conectores y Webhooks en Vivo', 'Live Connectors and Webhooks');
    dynamicBadge = 'ONLINE';
    dynamicBadgeColor = 'emerald';
    dynamicAttributes = {
      'Integration Layer': tr('Active', 'Active'),
      'Protocol': 'HTTPS Webhooks',
      [tr('Canales Soportados', 'Supported Channels')]: tr('Telegram, WhatsApp, Portal Web', 'Telegram, WhatsApp, Portal Web'),
      'Privacy': 'E2E Encryption where supported'
    };
  } else if (pathname.includes('/journeys')) {
    dynamicTitle = tr('Journeys Engine', 'Journeys Engine');
    dynamicType = 'cognitive';
    dynamicDescription = tr('Automatización Conversacional y Flujos', 'Conversational Automation and Flows');
    dynamicBadge = 'STATEFUL';
    dynamicBadgeColor = 'blue';
    dynamicAttributes = {
      'Runtime': tr('Hermes Stateful Engine', 'Hermes Stateful Engine'),
      [tr('Motor de Decisión', 'Decision Engine')]: tr('Lattice Policy Engine', 'Lattice Policy Engine'),
      [tr('Persistencia', 'Persistence')]: 'hermes_actor_journeys',
      [tr('Escalación', 'Escalation')]: tr('Automática a Operador Humano', 'Automatic to Human Operator')
    };
  } else if (pathname.includes('/governance')) {
    dynamicTitle = tr('Governance Layer', 'Governance Layer');
    dynamicType = 'security';
    dynamicDescription = tr('Políticas y Reglas del Protocolo', 'Protocol Policies and Rules');
    dynamicBadge = 'ENFORCED';
    dynamicBadgeColor = 'emerald';
    dynamicAttributes = {
      'Control Plane': tr('Active', 'Active'),
      'Access Level': tr('Admin Console & Operators', 'Admin Console & Operators'),
      [tr('Consenso', 'Consensus')]: tr('DAO On-Chain + Multi-Sig', 'DAO On-Chain + Multi-Sig')
    };
  } else if (pathname.includes('/knowledge')) {
    dynamicTitle = tr('Knowledge Vault', 'Knowledge Vault');
    dynamicType = 'data';
    dynamicDescription = tr('Bóveda Soberana de Documentación', 'Sovereign Documentation Vault');
    dynamicBadge = 'INDEXED';
    dynamicBadgeColor = 'violet';
    dynamicAttributes = {
      'Vector DB': tr('Active', 'Active'),
      'Embedding Model': 'text-embedding-3-small',
      'Vault CID': tr('K25 Sovereign IPFS', 'K25 Sovereign IPFS')
    };
  } else if (pathname.includes('/identity')) {
    dynamicTitle = tr('Identity & Access Manager', 'Identity & Access Manager');
    dynamicType = 'Security.IAM';
    dynamicDescription = tr('Control de Operadores y Llaves de API', 'Operator and API Key Control');
    dynamicBadge = 'RBAC';
    dynamicBadgeColor = 'blue';
    dynamicAttributes = {
      'Role Context': tr('Tenant Operator', 'Tenant Operator'),
      'Authorization': tr('RBAC Enforced', 'RBAC Enforced'),
      'Keys Active': tr('True', 'True')
    };
  } else if (pathname.includes('/conversations')) {
    dynamicTitle = tr('Conversational Memory', 'Conversational Memory');
    dynamicType = 'Cognitive.Runtime';
    dynamicDescription = tr('Historial Semántico y Contexto', 'Semantic History and Context');
    dynamicBadge = 'SYNCHRONIZED';
    dynamicBadgeColor = 'emerald';
    dynamicAttributes = {
      'Session Context': tr('Persistent', 'Persistent'),
      'Semantic Index': tr('Live', 'Live'),
      'Trace Logs': tr('Enabled', 'Enabled')
    };
  } else if (pathname.includes('/policies')) {
    dynamicTitle = tr('Cognitive Policies', 'Cognitive Policies');
    dynamicType = 'Governance.Guardrails';
    dynamicDescription = tr('Restricciones y Guardrails Post-LLM', 'Post-LLM Restrictions and Guardrails');
    dynamicBadge = 'STRICT';
    dynamicBadgeColor = 'amber';
    dynamicAttributes = {
      'Safety Level': tr('Strict', 'Strict'),
      'Constraints': tr('Enforced', 'Enforced'),
      'Escalation': tr('Human Hand-off', 'Human Hand-off')
    };
  } else if (pathname.includes('/activity')) {
    dynamicTitle = tr('Activity Feed', 'Activity Feed');
    dynamicType = 'observability';
    dynamicDescription = tr('Registro de Eventos y Trazabilidad', 'Event Log and Traceability');
    dynamicBadge = 'REAL-TIME';
    dynamicBadgeColor = 'emerald';
    dynamicAttributes = {
      'Telemetry': tr('Real-time', 'Real-time'),
      'Audit Log': tr('Immutable Hash-Chain', 'Immutable Hash-Chain')
    };
  } else if (pathname.includes('/settings')) {
    dynamicTitle = tr('Workspace Settings', 'Workspace Settings');
    dynamicType = 'System.Config';
    dynamicDescription = tr('Configuración General del Tenant', 'General Tenant Configuration');
    dynamicBadge = 'PROD';
    dynamicBadgeColor = 'zinc';
    dynamicAttributes = {
      'Environment': tr('Production', 'Production'),
      'API Version': 'v2.1',
      'Sync': tr('Active', 'Active')
    };
  } else if (pathname.includes('/add-ons')) {
    dynamicTitle = tr('Integration Add-ons', 'Integration Add-ons');
    dynamicType = 'Ecosystem.Plugins';
    dynamicDescription = tr('Extensiones y Módulos Externos', 'External Extensions and Modules');
    dynamicBadge = 'MESH';
    dynamicBadgeColor = 'blue';
    dynamicAttributes = {
      'Store Status': tr('Connected', 'Connected'),
      'Webhooks': tr('Enabled', 'Enabled'),
      'Modules': tr('Loaded', 'Loaded')
    };
  }

  // Override with context-supplied active inspection data if present
  if (contextData) {
    if (contextData.title) dynamicTitle = contextData.title;
    if (contextData.type) dynamicType = contextData.type;
    if (contextData.description) dynamicDescription = contextData.description;
    if (contextData.badge) dynamicBadge = contextData.badge;
    if (contextData.badgeColor) dynamicBadgeColor = contextData.badgeColor;
    if (contextData.attributes) dynamicAttributes = { ...contextData.attributes };
    if (contextData.complianceNote) dynamicCompliance = contextData.complianceNote;
  }

  if (!expanded) {
    return (
      <aside 
        className="flex w-12 bg-[#12121A] border border-white/[0.08] rounded-2xl flex-col shrink-0 font-sans h-full overflow-hidden shadow-2xl relative items-center py-4 cursor-pointer hover:bg-white/[0.04] transition-all group" 
        onClick={handleToggle}
        title={tr('Abrir Inspector', 'Open Inspector')}
      >
        <div className="w-8 h-8 rounded-xl bg-white/[0.05] group-hover:bg-purple-500/20 group-hover:text-purple-300 flex items-center justify-center text-white/50 transition-colors mb-4">
          <ChevronLeftIcon className="w-4 h-4" />
        </div>
        <div className="flex-1 flex flex-col items-center justify-start gap-4">
          <WrenchScrewdriverIcon className="w-5 h-5 text-purple-400" />
          <div className="writing-vertical-rl rotate-180 text-[11px] font-bold text-zinc-300 uppercase tracking-widest mt-4">
            Inspector
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside className="flex w-full bg-[#12121A] border border-white/[0.08] rounded-2xl flex-col shrink-0 font-sans h-full min-h-0 overflow-hidden shadow-2xl relative">
      <div className="h-12 px-4 border-b border-white/[0.06] flex items-center justify-between bg-[#0C0C12] shrink-0">
        <div className="flex items-center gap-2">
          {handleToggle && (
            <button 
              onClick={handleToggle} 
              className="p-1 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title={tr('Colapsar Inspector', 'Collapse Inspector')}
            >
              <ChevronRightIcon className="w-4 h-4" />
            </button>
          )}
          <span className="text-xs font-bold text-zinc-300 uppercase tracking-widest flex items-center gap-2">
            <WrenchScrewdriverIcon className="w-3.5 h-3.5 text-purple-400" />
            Inspector
          </span>
        </div>
        <span className="text-[10px] font-mono bg-purple-500/10 text-purple-300 border border-purple-500/20 px-2 py-0.5 rounded-full">
          {dynamicType}
        </span>
      </div>

      <div className="p-4 flex-1 flex flex-col space-y-5 overflow-y-auto min-h-0">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white tracking-tight">{dynamicTitle}</h3>
            {dynamicBadge && (
              <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                dynamicBadgeColor === 'emerald'
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  : dynamicBadgeColor === 'amber'
                  ? 'bg-amber-500/10 text-amber-300 border-amber-500/20'
                  : dynamicBadgeColor === 'violet'
                  ? 'bg-purple-500/10 text-purple-300 border-purple-500/20'
                  : dynamicBadgeColor === 'blue'
                  ? 'bg-blue-500/10 text-blue-300 border-blue-500/20'
                  : 'bg-white/5 text-zinc-400 border-white/10'
              }`}>
                {dynamicBadge}
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-400 leading-relaxed">{dynamicDescription}</p>
        </div>

        {Object.keys(dynamicAttributes).length > 0 && (
          <div className="space-y-2.5">
            <h4 className="text-[10px] font-mono font-bold text-zinc-300 uppercase tracking-wider">
              {tr('Parámetros de Inspección', 'Inspection Parameters')}
            </h4>
            <div className="space-y-2">
              {Object.entries(dynamicAttributes).map(([key, val]) => (
                <div key={key} data-magnifier-target="true" className="bg-black/40 border border-white/[0.06] p-2.5 rounded-xl space-y-0.5 hover:border-white/10 transition-colors">
                  <div className="text-[10px] text-zinc-300 uppercase tracking-wider font-mono">{key}</div>
                  <div className="text-xs text-zinc-200 font-mono break-all">{String(val)}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Sovereign Display Controls Panel */}
        <div className="pt-2 border-t border-white/[0.06]">
          <details className="group">
            <summary className="text-[10px] font-mono font-bold text-zinc-300 uppercase tracking-wider cursor-pointer list-none flex items-center justify-between hover:text-zinc-300 transition-colors py-1">
              <span>{tr('Sovereign Display Controls', 'Sovereign Display Controls')}</span>
              <span className="text-zinc-600 group-open:rotate-90 transition-transform">▸</span>
            </summary>
            <div className="mt-2 space-y-3">
              <p className="text-[10px] text-zinc-400 leading-relaxed">
                {tr(
                  'Ajusta el zoom, activa la lupa focal asistida y cambia los filtros de contraste para facilitar la lectura de evidencia criptográfica y registros.',
                  'Adjust zoom, enable the assisted focus magnifier and switch contrast filters to make cryptographic evidence and logs easier to read.'
                )}
              </p>
              <DisplayControlsWidget />
            </div>
          </details>
        </div>

        {children}

        <div className="p-3 bg-purple-500/5 border border-purple-500/20 rounded-xl space-y-1.5 mt-auto shrink-0">
          <span className="text-xs font-semibold text-purple-300 flex items-center gap-1.5 font-mono">
            <ShieldCheckIcon className="w-4 h-4 text-purple-400 shrink-0" />
            {tr('Certificación Soberana K26/K27', 'K26/K27 Sovereign Certification')}
          </span>
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            {dynamicCompliance}
          </p>
        </div>
      </div>
    </aside>
  );
}

import React from 'react';
import type { KnowledgeOverviewView } from '@saasfly/shared';
import { BUSINESS_ENTITY_DIMENSIONS } from '@saasfly/shared';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

export function KnowledgeMetrics({ overview }: { overview: KnowledgeOverviewView }) {
  const { tr } = usePortalI18n();
  // KnowledgeHealth resolution
  let healthDisplay = tr('SALUDABLE', 'HEALTHY');
  let healthColor = 'text-emerald-400';
  let healthDesc = tr('Todos los sistemas operativos', 'All systems operational');
  
  if (overview.knowledgeHealth === 'EMPTY') {
    healthDisplay = tr('VACÍO', 'EMPTY');
    healthColor = 'text-white/50';
    healthDesc = tr('Hermes necesita conocimiento', 'Hermes needs knowledge');
  } else if (overview.knowledgeHealth === 'ATTENTION_REQUIRED') {
    healthDisplay = tr('REQUIERE ATENCIÓN', 'ATTENTION REQUIRED');
    healthColor = 'text-rose-400';
    healthDesc = tr('Revisa las fuentes fallidas', 'Review failed sources');
  } else if (overview.knowledgeHealth === 'PROCESSING') {
    healthDisplay = tr('PROCESANDO', 'PROCESSING');
    healthColor = 'text-amber-400';
    healthDesc = tr('Hermes está aprendiendo', 'Hermes is learning');
  }

  // Count distribution
  const documents = overview.sources.filter(s => s.type === 'DOCUMENT').length;
  const faqs = overview.sources.filter(s => s.type === 'FAQ').length;
  const urls = overview.sources.filter(s => s.type === 'URL').length;
  
  const sourcesDesc = [
    documents > 0 ? `${documents} ${tr('documentos', 'documents')}` : '',
    faqs > 0 ? `${faqs} FAQs` : '',
    urls > 0 ? `${urls} URLs` : ''
  ].filter(Boolean).join(' · ') || tr('Sin fuentes', 'No sources');

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Health Card */}
      <div className="p-5 rounded-2xl border border-white/5 bg-white/[0.02] flex flex-col gap-2">
        <span className="text-white/60 text-xs font-mono uppercase tracking-wider">{tr('Salud del Conocimiento', 'Knowledge Health')}</span>
        <div className={`text-lg font-medium ${healthColor} flex items-center gap-2`}>
          {healthDisplay !== 'EMPTY' && <div className={`w-1.5 h-1.5 rounded-full ${healthColor.replace('text-', 'bg-')} shadow-[0_0_8px_currentColor]`} />}
          {healthDisplay}
        </div>
        <span className="text-white/40 text-sm">{healthDesc}</span>
      </div>

      {/* Sources Card */}
      <div className="p-5 rounded-2xl border border-white/5 bg-white/[0.02] flex flex-col gap-2">
        <span className="text-white/60 text-xs font-mono uppercase tracking-wider">{tr('Fuentes', 'Sources')}</span>
        <div className="text-2xl font-light text-white">{overview.totalSources}</div>
        <span className="text-white/40 text-sm line-clamp-1">{sourcesDesc}</span>
      </div>

      {/* Business Entities Card */}
      <div className="p-5 rounded-2xl border border-white/5 bg-white/[0.02] flex flex-col gap-2">
        <span className="text-white/60 text-xs font-mono uppercase tracking-wider">{tr('Entidades de Negocio', 'Business Entities')}</span>
        <div className="text-2xl font-light text-white">{overview.facts.filter(f => (BUSINESS_ENTITY_DIMENSIONS as readonly string[]).includes(f.dimension)).length}</div>
        <span className="text-white/40 text-sm">{tr('Mapeos semánticos', 'Semantic mappings')}</span>
      </div>

      {/* Verified Knowledge Card */}
      <div className="p-5 rounded-2xl border border-white/5 bg-white/[0.02] flex flex-col gap-2">
        <span className="text-white/60 text-xs font-mono uppercase tracking-wider">{tr('Conocimiento Verificado', 'Verified Knowledge')}</span>
        <div className="text-2xl font-light text-white">{overview.facts.length}</div>
        <span className="text-white/40 text-sm">{tr('Hechos indexados', 'Indexed facts')}</span>
      </div>
    </div>
  );
}

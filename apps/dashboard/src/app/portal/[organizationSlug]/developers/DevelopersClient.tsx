'use client';

import React, { useState } from 'react';
import { Plus, Key, Eye, Copy, CheckCircle2, Trash2, Webhook, Bot, Server, Link as LinkIcon, Shield } from 'lucide-react';
import { generateKeyAction, revokeKeyAction } from './actions';
import { useRouter } from 'next/navigation';
import { GlassCard } from '@/components/ui/glass-card';
import { EndpointsCard } from './EndpointsCard';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

type Tab = 'API_KEYS' | 'WEBHOOKS' | 'AGENT';

export function DevelopersClient({ initialKeys, organizationSlug }: { initialKeys: any[], organizationSlug: string }) {
  const router = useRouter();
  const { tr } = usePortalI18n();
  const [activeTab, setActiveTab] = useState<Tab>('API_KEYS');
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [newKeyData, setNewKeyData] = useState<{ rawSecret: string, name: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsGenerating(true);
    const formData = new FormData(e.currentTarget);
    const name = formData.get('name') as string;
    const environment = formData.get('environment') as 'production' | 'staging';
    
    try {
      const res: any = await generateKeyAction(organizationSlug, name, environment);
      if (res.success) {
        setNewKeyData({ rawSecret: res.rawSecret, name: res.client.name });
        router.refresh();
      } else {
        alert(res.error || tr("No se pudo generar la llave", "Failed to generate key"));
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRevoke = async (id: string) => {
    if (!confirm(tr("¿Seguro que quieres revocar esta llave de API? Las aplicaciones que la usen perderán acceso de inmediato.", "Are you sure you want to revoke this API key? Applications using it will immediately lose access."))) return;
    
    const res = await revokeKeyAction(organizationSlug, id);
    if (res.success) {
      router.refresh();
    }
  };

  const copyToClipboard = () => {
    if (newKeyData) {
      navigator.clipboard.writeText(newKeyData.rawSecret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-6 min-w-0">
      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/10 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('API_KEYS')}
          className={`flex min-h-[44px] items-center gap-2 px-1 text-sm font-medium transition-colors ${activeTab === 'API_KEYS' ? 'text-white' : 'text-zinc-300 hover:text-white'}`}
        >
          <Key size={16} /> {tr('Llaves de API', 'API Keys')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('WEBHOOKS')}
          className={`flex min-h-[44px] items-center gap-2 px-1 text-sm font-medium transition-colors ${activeTab === 'WEBHOOKS' ? 'text-white' : 'text-zinc-300 hover:text-white'}`}
        >
          <Webhook size={16} /> Webhooks
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('AGENT')}
          className={`flex min-h-[44px] items-center gap-2 px-1 text-sm font-medium transition-colors ${activeTab === 'AGENT' ? 'text-white' : 'text-zinc-300 hover:text-white'}`}
        >
          <Bot size={16} /> {tr('Conecta tu Agente', 'Connect your Agent')}
        </button>
      </div>

      {activeTab === 'API_KEYS' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 min-w-0">
          {/* LEFT COL: Key List */}
          <div className="md:col-span-2 space-y-4 min-w-0">
            {initialKeys.length === 0 ? (
              <div className="p-8 text-center border border-white/5 bg-white/[0.02] rounded-2xl flex flex-col items-center">
                 <Key className="w-10 h-10 text-zinc-600 mb-4" />
                 <p className="text-zinc-400 text-sm">{tr('No hay llaves de API. Genera una para integrar tus aplicaciones.', 'No API keys found. Generate one to integrate your applications.')}</p>
              </div>
            ) : (
              initialKeys.map(k => (
                <GlassCard key={k.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group min-w-0">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center border ${k.isActive ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                      <Key size={18} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-white font-medium text-sm flex flex-wrap items-center gap-2">
                        <span className="break-words">{k.name}</span>
                        <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full ${k.environment === 'production' ? 'bg-purple-500/20 text-purple-400' : 'bg-blue-500/20 text-blue-400'}`}>
                          {k.environment}
                        </span>
                      </h3>
                      <div className="text-xs text-zinc-500 font-mono mt-1 break-all">
                        {k.keyFingerprint} • {tr('Creada', 'Created')} {new Date(k.createdAt).toISOString().slice(0, 10)}
                      </div>
                    </div>
                  </div>
                  
                  {k.isActive && (
                    <button 
                      type="button"
                      onClick={() => handleRevoke(k.id)}
                      className="p-2 min-h-[44px] min-w-[44px] self-end sm:self-center text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors sm:opacity-0 sm:group-hover:opacity-100"
                      title="Revoke Key"
                      aria-label={`Revocar llave ${k.name}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </GlassCard>
              ))
            )}
          </div>

          {/* RIGHT COL: Generate Form */}
          <div className="min-w-0">
            <GlassCard className="p-5">
              <h2 className="text-sm font-semibold text-white mb-4">{tr('Generar Nueva Llave', 'Generate New Key')}</h2>
              
              {newKeyData ? (
                 <div className="space-y-4">
                   <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                     <p className="text-emerald-400 text-xs font-medium flex items-center gap-2 mb-2">
                       <Eye size={14} /> {tr('Llave secreta generada correctamente', 'Secret generated successfully')}
                     </p>
                     <p className="text-zinc-400 text-xs mb-3">{tr('Copia tu llave de API ahora. No podrás volver a verla.', "Copy your API key now. You won't be able to see it again!")}</p>
                     
                     <div className="flex items-center gap-2">
                        <input 
                          readOnly 
                          value={newKeyData.rawSecret} 
                          aria-label="Llave secreta generada"
                          className="bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white flex-1 min-w-0"
                        />
                        <button type="button" onClick={copyToClipboard} aria-label="Copiar llave secreta" className="p-2 min-h-[44px] min-w-[44px] rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors">
                          {copied ? <CheckCircle2 size={16} className="text-emerald-400" /> : <Copy size={16} />}
                        </button>
                     </div>
                   </div>
                   
                   <button 
                     type="button"
                     onClick={() => setNewKeyData(null)}
                     className="w-full min-h-[44px] py-2.5 rounded-xl border border-white/10 text-white text-sm hover:bg-white/5 transition-colors"
                   >
                     {tr('Listo', 'Done')}
                   </button>
                 </div>
              ) : (
                <form onSubmit={handleGenerate} className="space-y-4">
                  <div>
                    <label htmlFor="developer-key-name" className="text-xs text-zinc-400 mb-1.5 block">{tr('Nombre de la Llave', 'Key Name')}</label>
                    <input 
                      id="developer-key-name"
                      name="name" 
                      required 
                      placeholder={tr('ej. Backend de App Móvil', 'e.g. Mobile App Backend')}
                      className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500/50"
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="developer-key-environment" className="text-xs text-zinc-400 mb-1.5 block">{tr('Entorno', 'Environment')}</label>
                    <select 
                      id="developer-key-environment"
                      name="environment" 
                      className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500/50"
                    >
                      <option value="staging">{tr('Staging (Pruebas)', 'Staging (Test)')}</option>
                      <option value="production">{tr('Producción (Live)', 'Production (Live)')}</option>
                    </select>
                  </div>

                  <button 
                    disabled={isGenerating}
                    type="submit" 
                    className="w-full min-h-[44px] flex items-center justify-center gap-2 bg-white text-black font-medium text-sm py-2.5 rounded-xl hover:bg-zinc-200 transition-colors disabled:opacity-50"
                  >
                    {isGenerating ? tr('Generando...', 'Generating...') : (
                      <>
                        <Plus size={16} /> {tr('Crear Llave de API', 'Create API Key')}
                      </>
                    )}
                  </button>
                </form>
              )}
            </GlassCard>
          </div>
        </div>
      )}

      {activeTab === 'WEBHOOKS' && (
        <div className="space-y-4">
          <GlassCard className="p-8 text-center flex flex-col items-center">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center mb-4">
              <Webhook size={24} />
            </div>
            <h3 className="text-white font-medium mb-2">Webhooks Event Subscription</h3>
            <p className="text-sm text-zinc-400 max-w-md mx-auto mb-6">
              Subscribe to Hermes OS events to receive real-time notifications about content approvals, scheduling status, and governance.
            </p>
            <button className="px-4 py-2 bg-white text-black rounded-lg text-sm font-medium hover:bg-zinc-200 transition-colors">
              Add Endpoint
            </button>
            <div className="mt-4 text-xs font-mono text-zinc-600 uppercase tracking-wider">
              WEBHOOKS DISPONIBLES SEGÚN EL ALCANCE ACORDADO
            </div>
          </GlassCard>
        </div>
      )}

      {activeTab === 'AGENT' && (
        <div className="space-y-4">
          <GlassCard className="p-8 flex flex-col items-center text-center overflow-hidden relative">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-500 via-indigo-500 to-emerald-500"></div>
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center mb-6 shadow-xl shadow-indigo-900/20 border border-indigo-500/30">
              <Bot size={32} className="text-white" />
            </div>
            <h3 className="text-xl text-white font-bold mb-3 tracking-tight">Conecta tu Agente o Media Co.</h3>
            <p className="text-sm text-zinc-400 max-w-lg mx-auto mb-8 leading-relaxed">
              Permite que un agente externo (como Forge) interactúe con tu instancia de Hermes OS. 
              El agente externo podrá leer tu calendario de contenido, proponer assets y ejecutar acciones aprobadas mediante el Soveriegn Knowledge Vault.
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full max-w-3xl mb-8">
              <div className="bg-black/40 border border-white/5 rounded-xl p-4 text-left">
                <Server size={18} className="text-blue-400 mb-3" />
                <h4 className="text-white text-sm font-medium mb-1">Aislamiento de Tenant</h4>
                <p className="text-xs text-zinc-500">El agente solo operará dentro del scope criptográfico de esta organización.</p>
              </div>
              <div className="bg-black/40 border border-white/5 rounded-xl p-4 text-left">
                <Shield size={18} className="text-emerald-400 mb-3" />
                <h4 className="text-white text-sm font-medium mb-1">Server-to-Server</h4>
                <p className="text-xs text-zinc-500">Autorización mediante EIP-712 sin exponer tokens de sesión al cliente.</p>
              </div>
              <div className="bg-black/40 border border-white/5 rounded-xl p-4 text-left">
                <LinkIcon size={18} className="text-purple-400 mb-3" />
                <h4 className="text-white text-sm font-medium mb-1">Content Sync</h4>
                <p className="text-xs text-zinc-500">Eventos en tiempo real mediante callbacks directos al agente.</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <button className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-bold shadow-lg shadow-indigo-600/20 transition-all">
                Vincular Agente Externo
              </button>
              <a href="/developers/docs" target="_blank" rel="noopener noreferrer" className="px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl text-sm font-medium transition-all border border-white/5">
                Ver Documentación API
              </a>
            </div>
            <div className="mt-6 text-xs font-mono text-zinc-600 uppercase tracking-wider">
              AGENTES EXTERNOS Y WEBHOOKS SEGÚN EL ALCANCE ACORDADO
            </div>
          </GlassCard>
        </div>
      )}
          <EndpointsCard organizationSlug={organizationSlug} />
    </div>
  );
}


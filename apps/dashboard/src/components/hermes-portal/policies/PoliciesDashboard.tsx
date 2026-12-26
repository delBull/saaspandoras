'use client';

import React, { useState } from 'react';
import { Shield, ShieldAlert, SlidersHorizontal, Lock, CheckCircle2, AlertTriangle, Save, AlertCircle, Maximize2, X } from 'lucide-react';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

export interface PolicyView {
  id: string;
  key: string;
  content: string;
  status: string;
  updatedAt: Date;
}

interface PoliciesDashboardProps {
  policies: PolicyView[];
  organizationSlug: string;
  onSavePolicy?: (key: string, content: string) => Promise<void>;
}

export function PoliciesDashboard({ policies, organizationSlug, onSavePolicy }: PoliciesDashboardProps) {
  const { tr } = usePortalI18n();
  const [isSaving, setIsSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [editingPolicy, setEditingPolicy] = useState<{ key: string, title: string, value: string } | null>(null);

  const getPolicyContent = (key: string, defaultValue: string) => {
    const policy = policies.find(p => p.key === key);
    return policy?.content || defaultValue;
  };

  const isSnarai = organizationSlug === 'snarai';

  const [toneOfVoice, setToneOfVoice] = useState(getPolicyContent('tone_of_voice', isSnarai
    ? tr(
        'Sé extremadamente cortés, formal y profesional. Trata siempre al usuario con respeto. No uses jerga ni lenguaje demasiado informal.',
        'Be extremely polite, formal, and professional. Always refer to the user with respect. Do not use slang or overly casual language.',
      )
    : tr(
        'Sé profesional, conciso y útil. Mantén un tono neutral y objetivo.',
        'Be professional, concise, and helpful. Maintain a neutral and objective tone.',
      )));
  const [bannedTopics, setBannedTopics] = useState(getPolicyContent('banned_topics', isSnarai
    ? tr(
        'No hables de especulación de precio, rendimiento garantizado ni otros proyectos cripto. No des asesoría financiera.',
        'Do not discuss token price speculation, guarantee ROI, or mention other crypto projects. Do not give financial advice.',
      )
    : tr(
        'No hables de política, religión ni contenido explícito. No ofrezcas asesoría financiera ni legal.',
        'Do not discuss politics, religion, or explicit content. Do not offer financial or legal advice.',
      )));
  const [escalationRules, setEscalationRules] = useState(getPolicyContent('escalation_rules', isSnarai
    ? tr(
        'Escala a un humano si el usuario pide asesoría financiera específica, expresa frustración o solicita comprar tokens OTC.',
        'Escalate to human if the user asks for specific financial advice, expresses frustration, or requests to buy tokens via OTC.',
      )
    : tr(
        'Escala a un humano si el usuario pide asesoría financiera específica o se muestra molesto.',
        'Escalate to human if user asks for specific financial advice or gets angry.',
      )));
  const [safetyLevel, setSafetyLevel] = useState(getPolicyContent('safety_level', 'STRICT'));

  const handleSaveAll = async () => {
    if (!onSavePolicy) return;
    setIsSaving(true);
    setSuccessMessage('');
    try {
      await onSavePolicy('tone_of_voice', toneOfVoice);
      await onSavePolicy('banned_topics', bannedTopics);
      await onSavePolicy('escalation_rules', escalationRules);
      await onSavePolicy('safety_level', safetyLevel);
      
      setSuccessMessage(tr('Políticas sincronizadas con el Motor Cognitivo.', 'Policies synchronized with Cognitive Engine.'));
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (error) {
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveModal = () => {
    if (!editingPolicy) return;
    if (editingPolicy.key === 'tone_of_voice') setToneOfVoice(editingPolicy.value);
    if (editingPolicy.key === 'banned_topics') setBannedTopics(editingPolicy.value);
    if (editingPolicy.key === 'escalation_rules') setEscalationRules(editingPolicy.value);
    setEditingPolicy(null);
  };

  const renderPolicyCard = (title: string, desc: string, icon: React.ReactNode, key: string, value: string) => (
    <section className="bg-[#0C0C12] border border-white/[0.06] rounded-2xl p-6 relative group hover:border-white/[0.12] transition-colors flex flex-col">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h2 className="text-lg font-medium text-white flex items-center gap-2 mb-1">
            {icon}
            {title}
          </h2>
          <p className="text-xs text-white/40">{desc}</p>
        </div>
        <button 
          onClick={() => setEditingPolicy({ key, title, value })}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-white/60 hover:text-white bg-white/[0.04] hover:bg-white/[0.1] rounded-xl transition-all border border-white/[0.06]"
        >
          <Maximize2 size={13} />
          <span>{tr('Editar', 'Edit')}</span>
        </button>
      </div>
      <div className="bg-[#12121A] border border-white/5 rounded-xl p-4 text-xs text-white/80 max-h-[180px] overflow-y-auto whitespace-pre-wrap font-mono leading-relaxed">
        {value || <span className="text-white/20 italic">{tr('Sin política definida...', 'No policy defined...')}</span>}
      </div>
    </section>
  );

  return (
    <div className="p-3 sm:p-6 lg:p-10 max-w-6xl mx-auto space-y-6 sm:space-y-10">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight flex items-center gap-3">
            <Shield className="w-7 h-7 sm:w-8 sm:h-8 text-rose-400 shrink-0" />
            {tr('Políticas Cognitivas', 'Cognitive Policies')}
          </h1>
          <p className="text-white/50 mt-2 max-w-2xl text-xs sm:text-sm leading-relaxed">
            {tr(
              'Define límites, barreras de seguridad y reglas de comportamiento para Hermes. Estas políticas se inyectan directamente en el contexto central del agente.',
              "Define boundaries, safety guardrails, and behavioral rules for Hermes. These policies are injected directly into the agent's core memory context.",
            )}
          </p>
        </div>
        <button 
          onClick={handleSaveAll}
          disabled={isSaving}
          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white px-5 py-2.5 rounded-xl font-medium transition-all shrink-0 shadow-lg shadow-rose-900/20 min-h-[44px]"
        >
          {isSaving ? (
            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <Save size={18} />
          )}
          {isSaving ? tr('Sincronizando...', 'Syncing...') : tr('Desplegar Políticas', 'Deploy Policies')}
        </button>
      </div>

      {successMessage && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-4 py-3 rounded-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-5 h-5" />
          <span className="text-sm font-medium">{successMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Rules & Guardrails */}
        <div className="lg:col-span-2 space-y-6">
          
          {renderPolicyCard(
            tr("Tono de Voz", "Tone of Voice"),
            tr("Instrucciones sobre cómo debe expresarse Hermes.", "Instructions on how Hermes should express itself."),
            <SlidersHorizontal className="w-5 h-5 text-indigo-400" />,
            "tone_of_voice",
            toneOfVoice
          )}

          {renderPolicyCard(
            tr("Temas Prohibidos (Restricciones Negativas)", "Banned Topics (Negative Constraints)"),
            tr("Temas que Hermes debe rechazar por completo.", "Subjects Hermes must outright refuse to discuss."),
            <Lock className="w-5 h-5 text-rose-400" />,
            "banned_topics",
            bannedTopics
          )}

          {renderPolicyCard(
            tr("Reglas de Escalación Humana", "Human Escalation Rules"),
            tr("¿Cuándo debe Hermes transferir a un operador humano?", "When should Hermes trigger a hand-off to a human operator?"),
            <AlertTriangle className="w-5 h-5 text-amber-400" />,
            "escalation_rules",
            escalationRules
          )}
        </div>

        {/* Right Column: Settings & Safety */}
        <div className="space-y-6">
          <section className="bg-[#0C0C12] border border-white/[0.06] rounded-2xl p-6">
            <h2 className="text-lg font-medium text-white flex items-center gap-2 mb-1">
              <ShieldAlert className="w-5 h-5 text-emerald-400" />
              {tr('Nivel de Seguridad', 'Safety Level')}
            </h2>
            <p className="text-xs text-white/40 mb-6">{tr('Rigor global de las barreras aplicadas al modelo.', 'Global guardrail strictness applied to the model.')}</p>
            
            <div className="space-y-3">
              <label className={`flex items-start gap-3 p-4 rounded-xl cursor-pointer border transition-colors ${safetyLevel === 'STRICT' ? 'bg-rose-500/10 border-rose-500/30' : 'bg-transparent border-white/[0.06] hover:border-white/20'}`}>
                <input 
                  type="radio" 
                  name="safety" 
                  value="STRICT"
                  checked={safetyLevel === 'STRICT'}
                  onChange={(e) => setSafetyLevel(e.target.value)}
                  className="mt-0.5 w-6 h-6 min-w-[24px] min-h-[24px] accent-rose-500"
                />
                <div>
                  <div className="text-sm font-medium text-white">{tr('Estricto (Recomendado)', 'Strict (Recommended)')}</div>
                  <div className="text-xs text-white/40 mt-1">{tr('Máxima protección contra inyección de prompts y consultas fuera de tema.', 'Maximum protection against prompt injection and off-topic queries.')}</div>
                </div>
              </label>

              <label className={`flex items-start gap-3 p-4 rounded-xl cursor-pointer border transition-colors ${safetyLevel === 'BALANCED' ? 'bg-rose-500/10 border-rose-500/30' : 'bg-transparent border-white/[0.06] hover:border-white/20'}`}>
                <input 
                  type="radio" 
                  name="safety" 
                  value="BALANCED"
                  checked={safetyLevel === 'BALANCED'}
                  onChange={(e) => setSafetyLevel(e.target.value)}
                  className="mt-0.5 w-6 h-6 min-w-[24px] min-h-[24px] accent-rose-500"
                />
                <div>
                  <div className="text-sm font-medium text-white">{tr('Balanceado', 'Balanced')}</div>
                  <div className="text-xs text-white/40 mt-1">{tr('Permite conversación casual pero bloquea violaciones evidentes de políticas.', 'Allows casual chatter but blocks overt policy violations.')}</div>
                </div>
              </label>
            </div>
          </section>

          <div className="bg-rose-500/5 border border-rose-500/20 rounded-2xl p-5 flex gap-3">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-200/70 leading-relaxed">
              <strong>{tr('Aviso:', 'Warning:')}</strong> {tr('Los cambios en las Políticas Cognitivas aplican de inmediato en todas las sesiones activas. Las conversaciones existentes adoptarán el nuevo comportamiento en la siguiente interacción.', 'Changes to Cognitive Policies take effect immediately across all active sessions. Existing conversations will adopt the new behavior on the next interaction.')}
            </div>
          </div>
        </div>
      </div>

      {/* Editing Modal */}
      {editingPolicy && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 lg:p-10">
          <div className="bg-[#12121A] border border-white/10 rounded-2xl w-full max-w-4xl flex flex-col shadow-2xl h-[80vh]">
            <div className="flex items-center justify-between p-6 border-b border-white/[0.06]">
              <h3 className="text-lg font-medium text-white">{editingPolicy.title}</h3>
              <button 
                type="button"
                onClick={() => setEditingPolicy(null)}
                aria-label="Cerrar edición de política"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-white/40 hover:text-white p-2 rounded-xl hover:bg-white/5 transition-all"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 flex-1 flex flex-col min-h-0">
              <textarea 
                aria-label={`Editar ${editingPolicy.title}`}
                value={editingPolicy.value}
                onChange={(e) => setEditingPolicy(prev => prev ? { ...prev, value: e.target.value } : null)}
                className="w-full h-full bg-[#0C0C12] border border-white/10 rounded-xl p-6 text-sm text-white placeholder-white/20 focus:outline-none focus:border-rose-500/50 transition-colors resize-none font-mono"
                placeholder={tr('Escribe los detalles de la política aquí...', 'Enter policy details here...')}
              />
            </div>
            <div className="p-6 border-t border-white/[0.06] flex flex-col sm:flex-row sm:justify-end gap-3 bg-[#0C0C12]/50 rounded-b-2xl">
              <button 
                type="button"
                onClick={() => setEditingPolicy(null)}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl font-medium text-white/60 hover:text-white transition-colors"
              >
                {tr('Cancelar', 'Cancel')}
              </button>
              <button 
                type="button"
                onClick={handleSaveModal}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-medium transition-all shadow-lg shadow-rose-900/20"
              >
                {tr('Listo', 'Done')}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

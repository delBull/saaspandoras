'use client';

import React, { useState, useId } from 'react';
import { 
  GitBranch, 
  Goal, 
  CheckCircle2, 
  PlayCircle, 
  PauseCircle, 
  Plus, 
  LayoutGrid, 
  Settings2, 
  Trash2, 
  X
} from 'lucide-react';
import { toast } from 'sonner';
import { createJourney, updateJourney, deleteJourney, toggleJourneyState } from '@/app/portal/[organizationSlug]/audience/journeys/actions';
import { JourneysGuideModal } from './JourneysGuideModal';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

export interface JourneyView {
  id: string;
  name: string;
  description?: string;
  status: 'ACTIVE' | 'DRAFT' | 'PAUSED';
  milestones: string[];
}

interface JourneysDashboardProps {
  journeys: JourneyView[];
  organizationSlug: string;
  onToggleJourney?: (id: string, activate: boolean) => Promise<void>;
}

export function JourneysDashboard({ journeys, organizationSlug, onToggleJourney }: JourneysDashboardProps) {
  const { tr } = usePortalI18n();
  const [selectedId, setSelectedId] = useState<string | null>(journeys[0]?.id ?? null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Accessible Form Control IDs
  const createNameId = useId();
  const createDescId = useId();
  const createMilestoneId = useId();
  const editNameId = useId();
  const editDescId = useId();
  const editMilestoneId = useId();

  // Modals state
  const [isCreating, setIsCreating] = useState(false);
  const [isEditingSettings, setIsEditingSettings] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formMilestones, setFormMilestones] = useState<string[]>(['']);

  const activeJourney = journeys.find(j => j.id === selectedId) ?? journeys[0];

  // Open Create Modal
  const handleOpenCreate = () => {
    setFormName('');
    setFormDescription('');
    setFormMilestones([tr('Identificar necesidades del prospecto', 'Identify prospect needs'), tr('Presentar propuesta de valor', 'Present value proposition')]);
    setIsCreating(true);
  };

  // Open Settings/Edit Modal
  const handleOpenSettings = () => {
    if (!activeJourney) return;
    setFormName(activeJourney.name);
    setFormDescription(activeJourney.description ?? '');
    setFormMilestones(activeJourney.milestones.length > 0 ? [...activeJourney.milestones] : ['']);
    setIsEditingSettings(true);
  };

  // Add / Remove / Edit Milestone in Form
  const handleAddMilestone = () => {
    setFormMilestones(prev => [...prev, '']);
  };

  const handleRemoveMilestone = (index: number) => {
    setFormMilestones(prev => prev.filter((_, i) => i !== index));
  };

  const handleMilestoneChange = (index: number, val: string) => {
    setFormMilestones(prev => {
      const copy = [...prev];
      copy[index] = val;
      return copy;
    });
  };

  // Submit Create
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      toast.error(tr('El nombre del journey es obligatorio', 'Journey name is required'));
      return;
    }
    const cleanMilestones = formMilestones.filter(m => m.trim().length > 0);
    if (cleanMilestones.length === 0) {
      toast.error(tr('Agrega al menos un hito (milestone)', 'Add at least one milestone'));
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createJourney(organizationSlug, {
        name: formName,
        description: formDescription,
        milestones: cleanMilestones,
      });
      if (res.success) {
        toast.success(tr('Journey creado exitosamente', 'Journey created successfully'));
        setIsCreating(false);
        if (res.journeyId) setSelectedId(res.journeyId);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : tr('Error al crear journey', 'Error creating journey');
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Update
  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJourney || !formName.trim()) {
      toast.error(tr('El nombre del journey es obligatorio', 'Journey name is required'));
      return;
    }
    const cleanMilestones = formMilestones.filter(m => m.trim().length > 0);
    if (cleanMilestones.length === 0) {
      toast.error(tr('Agrega al menos un hito (milestone)', 'Add at least one milestone'));
      return;
    }

    setIsSubmitting(true);
    try {
      await updateJourney(organizationSlug, activeJourney.id, {
        name: formName,
        description: formDescription,
        milestones: cleanMilestones,
      });
      toast.success(tr('Journey actualizado exitosamente', 'Journey updated successfully'));
      setIsEditingSettings(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : tr('Error al actualizar journey', 'Error updating journey');
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Delete
  const handleDeleteSubmit = async () => {
    if (!activeJourney) return;
    const confirmDelete = window.confirm(tr(`¿Estás seguro de eliminar el journey "${activeJourney.name}"?`, `Are you sure you want to delete the journey "${activeJourney.name}"?`));
    if (!confirmDelete) return;

    setIsSubmitting(true);
    try {
      await deleteJourney(organizationSlug, activeJourney.id);
      toast.success(tr('Journey eliminado', 'Journey deleted'));
      setIsEditingSettings(false);
      const remaining = journeys.filter(j => j.id !== activeJourney.id);
      if (remaining.length > 0 && remaining[0]) setSelectedId(remaining[0].id);
      else setSelectedId(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : tr('Error al eliminar journey', 'Error deleting journey');
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Toggle Status
  const handleToggle = async (journeyId: string, activate: boolean) => {
    setTogglingId(journeyId);
    try {
      if (onToggleJourney) {
        await onToggleJourney(journeyId, activate);
      } else {
        await toggleJourneyState(organizationSlug, journeyId, activate);
      }
      toast.success(activate ? tr('Journey activado', 'Journey activated') : tr('Journey pausado', 'Journey paused'));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : tr('Error al cambiar estado', 'Error changing status');
      toast.error(msg);
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="p-3 sm:p-6 lg:p-10 max-w-7xl mx-auto flex flex-col lg:flex-row gap-6 sm:gap-8">
      
      {/* Sidebar: List of Journeys */}
      <div className="lg:w-80 shrink-0 space-y-6">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
              <GitBranch className="w-7 h-7 text-indigo-400" />
              {tr('Agent Journeys', 'Agent Journeys')}
            </h1>
          </div>
          <p className="text-white/50 mt-2 text-xs leading-relaxed">
            {tr('Workflows autónomos. Define las metas estratégicas que Hermes debe perseguir en las conversaciones.', 'Autonomous workflows. Define the strategic goals Hermes should pursue in conversations.')}
          </p>
          <div className="mt-3">
            <JourneysGuideModal organizationSlug={organizationSlug} />
          </div>
        </div>

        <button 
          onClick={handleOpenCreate}
          className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-lg shadow-indigo-900/20 min-h-[44px]"
        >
          <Plus size={16} />
          {tr('Crear Nuevo Journey', 'Create New Journey')}
        </button>

        <div className="space-y-2">
          {journeys.length === 0 ? (
            <div className="text-center p-6 bg-white/5 rounded-xl border border-white/5 text-white/40 text-sm">
              {tr('No hay journeys definidos.', 'No journeys defined.')}
            </div>
          ) : (
            journeys.map(journey => (
              <button
                key={journey.id}
                onClick={() => setSelectedId(journey.id)}
                className={`w-full text-left p-4 rounded-xl border transition-all ${
                  (selectedId === journey.id || (!selectedId && journey.id === activeJourney?.id))
                    ? 'bg-indigo-600/10 border-indigo-500/40 shadow-sm' 
                    : 'bg-[#0C0C12] border-white/[0.06] hover:border-white/20'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium text-white text-sm line-clamp-1">{journey.name}</div>
                  <div className={`text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
                    journey.status === 'ACTIVE' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                    journey.status === 'DRAFT' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                    'bg-white/10 text-white/40'
                  }`}>
                    {journey.status}
                  </div>
                </div>
                <div className="text-xs text-white/40 mt-2 flex items-center gap-1.5">
                  <Goal size={12} />
                  {journey.milestones.length} {tr('Hitos', 'Milestones')}
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Main View: Journey Details */}
      <div className="flex-1 min-h-[500px]">
        {activeJourney ? (
          <div className="bg-[#0C0C12] border border-white/[0.06] rounded-2xl p-6 lg:p-10 h-full flex flex-col justify-between">
            <div>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between border-b border-white/10 pb-6 mb-8 gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-white">{activeJourney.name}</h2>
                  {activeJourney.description && (
                    <p className="text-xs text-white/50 mt-1">{activeJourney.description}</p>
                  )}
                  <div className="flex items-center gap-4 mt-3">
                    <div className={`text-xs font-bold tracking-wider px-2.5 py-1 rounded-full border ${
                      activeJourney.status === 'ACTIVE' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                      'bg-white/5 text-white/50 border-white/10'
                    }`}>
                      {activeJourney.status}
                    </div>
                    <div className="text-sm text-white/40 flex items-center gap-2">
                      <LayoutGrid size={16} />
                      {tr('Goal Engine V2', 'Goal Engine V2')}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button 
                    onClick={handleOpenSettings}
                    title={tr('Configuración del Journey', 'Journey Settings')}
                    className="p-2.5 text-white/60 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-all"
                  >
                    <Settings2 size={18} />
                  </button>

                  {activeJourney.status !== 'ACTIVE' ? (
                    <button 
                      onClick={() => handleToggle(activeJourney.id, true)}
                      disabled={togglingId === activeJourney.id}
                      className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl text-sm font-medium transition-all shadow-lg shadow-emerald-900/20"
                    >
                      <PlayCircle size={16} />
                      {togglingId === activeJourney.id ? tr('Activando...', 'Activating...') : tr('Activar', 'Activate')}
                    </button>
                  ) : (
                    <button 
                      onClick={() => handleToggle(activeJourney.id, false)}
                      disabled={togglingId === activeJourney.id}
                      className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/10 px-4 py-2 rounded-xl text-sm font-medium transition-all"
                    >
                      <PauseCircle size={16} />
                      {togglingId === activeJourney.id ? tr('Pausando...', 'Pausing...') : tr('Pausar Journey', 'Pause Journey')}
                    </button>
                  )}
                </div>
              </div>

              <h3 className="text-lg font-medium text-white mb-6">{tr('Hitos (Goal Funnel)', 'Milestones (Goal Funnel)')}</h3>
              
              <div className="space-y-6 relative before:absolute before:inset-0 before:ml-6 before:-translate-x-px before:h-full before:w-0.5 before:bg-gradient-to-b before:from-white/10 before:to-transparent mt-4">
                {activeJourney.milestones.map((milestone, idx) => (
                  <div key={idx} className="relative flex items-start gap-6 group">
                    
                    {/* Icon */}
                    <div className="flex items-center justify-center w-12 h-12 rounded-full border-4 border-[#0C0C12] bg-[#12121A] group-hover:bg-indigo-500/20 text-white/30 group-hover:text-indigo-400 transition-colors shrink-0 relative z-10">
                      <CheckCircle2 size={20} className={idx === 0 ? "text-indigo-400" : ""} />
                    </div>
                    
                    {/* Card */}
                    <div className="flex-1 p-5 rounded-2xl bg-[#12121A] border border-white/5 group-hover:border-indigo-500/30 transition-all shadow-sm">
                      <div className="flex items-center justify-between mb-2">
                        <div className="text-[10px] font-bold text-indigo-400 tracking-widest uppercase">
                          {tr('Paso', 'Step')} {idx + 1}
                        </div>
                      </div>
                      <div className="text-sm text-white/90 font-medium">
                        {milestone}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {/* Suggested Message / Outreach Template for this Journey */}
              <div className="mt-8 p-5 rounded-2xl bg-gradient-to-br from-indigo-950/20 via-[#10101C] to-emerald-950/15 border border-indigo-500/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-400 font-bold text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      {tr('Plantilla de Prospección Sugerida (WhatsApp + Dash)', 'Suggested Outreach Template (WhatsApp + Dash)')}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      const sampleText = tr(`Hola, te comparto nuestra línea de atención directa con Hermes AI para ${activeJourney.name}: https://wa.me/5213221374392?text=${encodeURIComponent(`Hola Hermes, quiero información sobre ${activeJourney.name}`)} (o entra directo al dashboard: https://dash.pandoras.finance)`, `Hi, here is our direct contact line with Hermes AI for ${activeJourney.name}: https://wa.me/5213221374392?text=${encodeURIComponent(`Hi Hermes, I would like information about ${activeJourney.name}`)} (or go directly to the dashboard: https://dash.pandoras.finance)`);
                      void navigator.clipboard.writeText(sampleText).then(() => {
                        toast.success(tr('Mensaje copiado al portapapeles', 'Message copied to clipboard'));
                      });
                    }}
                    className="text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 px-2.5 py-1 rounded-lg transition-all"
                  >
                    {tr('Copiar Mensaje', 'Copy Message')}
                  </button>
                </div>

                <div className="p-3.5 rounded-xl bg-black/40 border border-white/5 text-xs text-white/80 font-mono leading-relaxed select-all">
                  <span className="text-white/40">{tr('Hola [Nombre], te comparto la línea de atención de Hermes AI para', 'Hi [Name], here is the Hermes AI contact line for')} {activeJourney.name}:</span><br />
                  <span className="text-emerald-300 font-medium">📲 {tr('Chatear con Hermes en WhatsApp:', 'Chat with Hermes on WhatsApp:')} </span>
                  <a 
                    href={`https://wa.me/5213221374392?text=${encodeURIComponent(tr(`Hola Hermes, quiero revisar ${activeJourney.name}`, `Hi Hermes, I would like to review ${activeJourney.name}`))}`}
                    target="_blank" 
                    rel="noreferrer"
                    className="text-indigo-400 hover:underline"
                  >
                    https://wa.me/5213221374392?text=...
                  </a><br />
                  <span className="text-white/50">💻 {tr('O si prefieres entrar directo al hub:', 'Or if you prefer to go directly to the hub:')} </span>
                  <a href="https://dash.pandoras.finance" target="_blank" rel="noreferrer" className="text-white/70 hover:underline">
                    https://dash.pandoras.finance
                  </a>
                </div>
              </div>
            </div>

            {/* Quick Action Footer */}
            <div className="mt-10 pt-6 border-t border-white/5 flex justify-between items-center text-xs text-white/40">
              <span>{tr('Las transiciones de goal se validan en cada turno de mensaje del cliente.', 'Goal transitions are validated on each customer message turn.')}</span>
              <button 
                onClick={handleOpenSettings}
                className="text-indigo-400 hover:text-indigo-300 font-semibold"
              >
                {tr('Configurar Pasos', 'Configure Steps')} ➔
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-[#0C0C12] border border-white/[0.06] rounded-2xl p-12 text-center text-white/40 flex flex-col items-center justify-center h-full">
            <GitBranch size={40} className="mb-4 text-white/20" />
            <h3 className="text-white text-lg font-semibold mb-2">{tr('Ningún Journey Seleccionado', 'No Journey Selected')}</h3>
            <p className="text-xs max-w-sm mb-6">{tr('Selecciona un journey de la barra lateral o crea uno nuevo para tu asistente.', 'Select a journey from the sidebar or create a new one for your assistant.')}</p>
            <button 
              onClick={handleOpenCreate}
              className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-xs font-semibold"
            >
              {tr('Crear Nuevo Journey', 'Create New Journey')}
            </button>
          </div>
        )}
      </div>

      {/* ── MODAL: CREATE JOURNEY ── */}
      {isCreating && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 lg:p-10 animate-in fade-in">
          <div className="bg-[#12121A] border border-white/10 rounded-2xl w-full max-w-2xl flex flex-col shadow-2xl max-h-[90vh]">
            <div className="flex items-center justify-between p-6 border-b border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <GitBranch className="w-5 h-5 text-indigo-400" />
                <h3 className="text-lg font-bold text-white">{tr('Crear Nuevo Journey', 'Create New Journey')}</h3>
              </div>
              <button 
                onClick={() => setIsCreating(false)}
                className="text-white/40 hover:text-white p-2 rounded-xl hover:bg-white/5 transition-all"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
              <div>
                <label htmlFor={createNameId} className="text-xs font-semibold text-neutral-300 block mb-1.5">{tr('Nombre del Journey', 'Journey Name')}</label>
                <input
                  id={createNameId}
                  type="text"
                  placeholder={tr('Ej. Onboarding de Inversionistas VIP', 'e.g. VIP Investor Onboarding')}
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  className="w-full bg-[#0C0C12] border border-white/10 rounded-xl p-3 text-sm text-white placeholder-white/20 focus:outline-none focus:border-indigo-500 transition-colors"
                  required
                />
              </div>

              <div>
                <label htmlFor={createDescId} className="text-xs font-semibold text-neutral-300 block mb-1.5">{tr('Descripción (Opcional)', 'Description (Optional)')}</label>
                <input
                  id={createDescId}
                  type="text"
                  placeholder={tr('Propósito estratégico del workflow...', 'Strategic purpose of the workflow...')}
                  value={formDescription}
                  onChange={e => setFormDescription(e.target.value)}
                  className="w-full bg-[#0C0C12] border border-white/10 rounded-xl p-3 text-sm text-white placeholder-white/20 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor={`${createMilestoneId}-0`} className="text-xs font-semibold text-neutral-300">{tr('Hitos del Funnel (Milestones)', 'Funnel Milestones')}</label>
                  <button
                    type="button"
                    onClick={handleAddMilestone}
                    className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1"
                  >
                    <Plus size={14} /> {tr('Añadir Paso', 'Add Step')}
                  </button>
                </div>

                <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                  {formMilestones.map((m, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-white/30 w-6 text-right">#{idx + 1}</span>
                      <input
                        id={`${createMilestoneId}-${idx}`}
                        type="text"
                        placeholder={tr(`Paso ${idx + 1}...`, `Step ${idx + 1}...`)}
                        value={m}
                        onChange={e => handleMilestoneChange(idx, e.target.value)}
                        className="flex-1 bg-[#0C0C12] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/20 focus:outline-none focus:border-indigo-500 transition-colors"
                      />
                      {formMilestones.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMilestone(idx)}
                          className="p-2 text-white/30 hover:text-rose-400 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-white/[0.06] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="px-4 py-2 text-xs text-white/60 hover:text-white rounded-xl"
                >
                  {tr('Cancelar', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition-all shadow-lg shadow-indigo-900/20"
                >
                  {isSubmitting ? tr('Guardando...', 'Saving...') : tr('Crear Journey', 'Create Journey')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: SETTINGS & EDIT JOURNEY ── */}
      {isEditingSettings && activeJourney && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 lg:p-10 animate-in fade-in">
          <div className="bg-[#12121A] border border-white/10 rounded-2xl w-full max-w-2xl flex flex-col shadow-2xl max-h-[90vh]">
            <div className="flex items-center justify-between p-6 border-b border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <Settings2 className="w-5 h-5 text-indigo-400" />
                <h3 className="text-lg font-bold text-white">{tr('Configuración del Journey', 'Journey Settings')}</h3>
              </div>
              <button 
                onClick={() => setIsEditingSettings(false)}
                className="text-white/40 hover:text-white p-2 rounded-xl hover:bg-white/5 transition-all"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleUpdateSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
              <div>
                <label htmlFor={editNameId} className="text-xs font-semibold text-neutral-300 block mb-1.5">{tr('Nombre del Journey', 'Journey Name')}</label>
                <input
                  id={editNameId}
                  type="text"
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  className="w-full bg-[#0C0C12] border border-white/10 rounded-xl p-3 text-sm text-white placeholder-white/20 focus:outline-none focus:border-indigo-500 transition-colors"
                  required
                />
              </div>

              <div>
                <label htmlFor={editDescId} className="text-xs font-semibold text-neutral-300 block mb-1.5">{tr('Descripción', 'Description')}</label>
                <input
                  id={editDescId}
                  type="text"
                  value={formDescription}
                  onChange={e => setFormDescription(e.target.value)}
                  className="w-full bg-[#0C0C12] border border-white/10 rounded-xl p-3 text-sm text-white placeholder-white/20 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor={`${editMilestoneId}-0`} className="text-xs font-semibold text-neutral-300">{tr('Hitos del Funnel (Milestones)', 'Funnel Milestones')}</label>
                  <button
                    type="button"
                    onClick={handleAddMilestone}
                    className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1"
                  >
                    <Plus size={14} /> {tr('Añadir Paso', 'Add Step')}
                  </button>
                </div>

                <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                  {formMilestones.map((m, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-white/30 w-6 text-right">#{idx + 1}</span>
                      <input
                        id={`${editMilestoneId}-${idx}`}
                        type="text"
                        value={m}
                        onChange={e => handleMilestoneChange(idx, e.target.value)}
                        className="flex-1 bg-[#0C0C12] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/20 focus:outline-none focus:border-indigo-500 transition-colors"
                      />
                      {formMilestones.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMilestone(idx)}
                          className="p-2 text-white/30 hover:text-rose-400 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Danger Zone */}
              <div className="pt-4 border-t border-rose-500/20 bg-rose-500/5 p-4 rounded-xl flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-rose-400">{tr('Eliminar Journey', 'Delete Journey')}</h4>
                  <p className="text-[11px] text-rose-300/70">{tr('Esta acción borrará permanentemente este flujo y sus etapas.', 'This action will permanently delete this flow and its stages.')}</p>
                </div>
                <button
                  type="button"
                  onClick={handleDeleteSubmit}
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 rounded-xl text-xs font-semibold transition-all"
                >
                  {tr('Eliminar', 'Delete')}
                </button>
              </div>

              <div className="pt-4 border-t border-white/[0.06] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsEditingSettings(false)}
                  className="px-4 py-2 text-xs text-white/60 hover:text-white rounded-xl"
                >
                  {tr('Cancelar', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition-all shadow-lg shadow-indigo-900/20"
                >
                  {isSubmitting ? tr('Guardando...', 'Saving...') : tr('Guardar Cambios', 'Save Changes')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

'use client';

import { useState } from 'react';
import { X, Users, Loader2, CheckCircle2, Sparkles } from 'lucide-react';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

interface NewLeadModalProps {
  organizationSlug: string;
  onSuccess?: () => void;
}

export function NewLeadModal({ organizationSlug, onSuccess }: NewLeadModalProps) {
  const { tr } = usePortalI18n();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    hermesNarrative: '',
    source: '',
    notes: '',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name && !form.email) {
      setError(tr('Ingresa al menos el nombre o el email del prospecto.', 'Enter at least the prospect\'s name or email.'));
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/v1/growth/pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationId: `org_${organizationSlug}`,
          name: form.name.trim() || undefined,
          email: form.email.trim() || undefined,
          phone: form.phone.trim() || undefined,
          source: form.source || 'Growth OS — Manual',
          notes: form.notes.trim() || undefined,
          hermesNarrative: form.hermesNarrative.trim() || undefined, // omnichannel — Hermes reads this narrative
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || tr('Error al crear el prospecto.', 'Error creating prospect.'));

      setDone(true);
      setTimeout(() => {
        setOpen(false);
        setDone(false);
        setForm({ name: '', email: '', phone: '', source: '', notes: '', hermesNarrative: '' });
        onSuccess?.();
        // Soft reload to refetch server data
        window.location.reload();
      }, 1200);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-sm transition-all shadow-[0_0_20px_rgba(99,102,241,0.3)] hover:shadow-[0_0_25px_rgba(99,102,241,0.5)]"
      >
        <Users size={18} /> {tr('Nuevo Prospecto', 'New Prospect')}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => !loading && setOpen(false)}
          />

          {/* Modal */}
          <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-white/10 bg-[#09090D]/95 backdrop-blur-2xl shadow-2xl p-8 z-10 animate-in fade-in zoom-in-95 duration-300">
            {/* Ambient glow */}
            <div className="absolute top-0 right-0 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="flex items-center justify-between mb-8 relative z-10">
              <div>
                <h2 className="text-2xl font-black text-white tracking-tight">{tr('Nuevo Prospecto', 'New Prospect')}</h2>
                <p className="text-zinc-400 text-sm mt-1">{tr('Registra un prospecto directo en el CRM soberano.', 'Register a direct prospect in the sovereign CRM.')}</p>
              </div>
              <button
                onClick={() => !loading && setOpen(false)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition-colors border border-white/10"
              >
                <X size={18} />
              </button>
            </div>

            {done ? (
              <div className="flex flex-col items-center justify-center py-12 text-center relative z-10">
                <CheckCircle2 className="w-16 h-16 text-emerald-400 mb-4" />
                <p className="text-xl font-black text-white tracking-tight">{tr('¡Prospecto Registrado!', 'Prospect Registered!')}</p>
                <p className="text-zinc-400 text-sm mt-2">{tr('El prospecto ya está disponible en el pipeline.', 'The prospect is now available in the pipeline.')}</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5 relative z-10">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">{tr('Nombre', 'Name')}</label>
                    <input
                      type="text"
                      name="name"
                      value={form.name}
                      onChange={handleChange}
                      placeholder={tr('Ej. Ana García', 'E.g. Ana García')}
                      className="w-full px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-white text-sm placeholder-zinc-600 focus:outline-none focus:border-indigo-500/50 focus:bg-white/[0.08] transition-all font-medium"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Email</label>
                    <input
                      type="email"
                      name="email"
                      value={form.email}
                      onChange={handleChange}
                      placeholder="ana@empresa.com"
                      className="w-full px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-white text-sm placeholder-zinc-600 focus:outline-none focus:border-indigo-500/50 focus:bg-white/[0.08] transition-all font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">{tr('Teléfono / WhatsApp', 'Phone / WhatsApp')}</label>
                    <input
                      type="tel"
                      name="phone"
                      value={form.phone}
                      onChange={handleChange}
                      placeholder="+52 55 1234 5678"
                      className="w-full px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-white text-sm placeholder-zinc-600 focus:outline-none focus:border-indigo-500/50 focus:bg-white/[0.08] transition-all font-medium"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">{tr('Fuente / Canal', 'Source / Channel')}</label>
                    <select
                      name="source"
                      value={form.source}
                      onChange={handleChange}
                      className="w-full px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-indigo-500/50 transition-all font-medium"
                    >
                      <option value="" className="bg-zinc-900">{tr('Seleccionar origen', 'Select source')}</option>
                      <option value="Referido" className="bg-zinc-900">{tr('Referido', 'Referral')}</option>
                      <option value="Instagram" className="bg-zinc-900">Instagram</option>
                      <option value="WhatsApp" className="bg-zinc-900">WhatsApp</option>
                      <option value="LinkedIn" className="bg-zinc-900">LinkedIn</option>
                      <option value="Evento" className="bg-zinc-900">{tr('Evento', 'Event')}</option>
                      <option value="Hermes AI" className="bg-zinc-900">Hermes AI</option>
                      <option value="Growth OS — Manual" className="bg-zinc-900">{tr('Registro Manual', 'Manual Entry')}</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">{tr('Notas Internas', 'Internal Notes')}</label>
                  <textarea
                    name="notes"
                    value={form.notes}
                    onChange={handleChange}
                    rows={3}
                    placeholder={tr('Información relevante del prospecto, motivaciones, contexto...', 'Relevant prospect information, motivations, context...')}
                    className="w-full px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-white text-sm placeholder-zinc-600 focus:outline-none focus:border-indigo-500/50 focus:bg-white/[0.08] transition-all font-medium resize-none"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-violet-300 uppercase tracking-wider flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5" /> {tr('Hermes Concierge · Contexto multicanal', 'Hermes Concierge · Omnichannel context')}
                  </label>
                  <textarea
                    rows={4}
                    value={form.hermesNarrative}
                    onChange={(e) => setForm({ ...form, hermesNarrative: e.target.value })}
                    placeholder={tr("Dile a Hermes dónde, cómo y por qué quiere este lead (ej. 'vino del portal de S'Narai, interesado en la fase 2').", "Tell Hermes where, how and why it wants this lead (e.g. 'came from S'Narai portal, interested in phase 2').")}
                    className="w-full px-4 py-3 rounded-2xl bg-violet-500/[0.04] border border-violet-500/25 text-white text-sm placeholder-zinc-600 focus:outline-none focus:border-violet-400/60 transition-all font-medium resize-none"
                  />
                  <p className="text-[10px] text-zinc-500 leading-relaxed">
                    {tr('Este contexto lo lee Hermes para hablar con el prospecto. Se guarda con el lead.', 'Hermes reads this context to talk with the prospect. It is saved with the lead.')}
                  </p>
                </div>

                {error && (
                  <div className="px-4 py-3 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-medium">
                    {error}
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    disabled={loading}
                    className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white text-sm font-bold transition-all border border-white/10 disabled:opacity-50"
                  >
                    {tr('Cancelar', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-xl text-sm transition-all shadow-[0_0_20px_rgba(99,102,241,0.3)] disabled:opacity-50"
                  >
                    {loading ? <Loader2 size={16} className="animate-spin" /> : <Users size={16} />}
                    {loading ? tr('Guardando...', 'Saving...') : tr('Crear Prospecto', 'Create Prospect')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}

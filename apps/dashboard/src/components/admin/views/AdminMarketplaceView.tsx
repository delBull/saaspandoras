'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  RefreshCw,
  Plus,
  X,
  CheckCircle2,
  Send,
  Ban,
  Archive,
  Rocket,
  AlertTriangle,
  Store,
  Loader2,
} from 'lucide-react';
import { MARKETPLACE_CATEGORY_LABELS, type MarketplaceCategory } from '@saasfly/shared';
import { allowedActionsFor, type CurationAction } from '@/lib/marketplace/curation';

interface ListingRow {
  id: string;
  slug: string;
  tenantSlug: string;
  title: string;
  tagline: string | null;
  description: string;
  category: string;
  iconUrl: string | null;
  coverUrl: string | null;
  platforms: string[];
  links: Record<string, string | null>;
  cta: { label?: string; mode?: string };
  badges: string[];
  featured: boolean;
  status: string;
  version: number;
  submittedBy: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  updatedAt: string;
}

const STATUS_STYLE: Record<string, string> = {
  DRAFT: 'bg-zinc-800 text-zinc-300 border-zinc-700',
  IN_REVIEW: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  CHANGES_REQUESTED: 'bg-orange-500/10 text-orange-300 border-orange-500/30',
  APPROVED: 'bg-sky-500/10 text-sky-300 border-sky-500/30',
  PUBLISHED: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  REJECTED: 'bg-red-500/10 text-red-300 border-red-500/30',
  SUSPENDED: 'bg-red-500/10 text-red-300 border-red-500/30',
  ARCHIVED: 'bg-zinc-800 text-zinc-500 border-zinc-700',
};

const ACTION_META: Record<CurationAction, { label: string; icon: React.ReactNode; confirm?: boolean; tone: string }> = {
  SUBMIT: { label: 'Enviar a revisión', icon: <Send className="w-3.5 h-3.5" />, tone: 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700' },
  APPROVE: { label: 'Aprobar', icon: <CheckCircle2 className="w-3.5 h-3.5" />, confirm: true, tone: 'bg-sky-600/20 text-sky-300 hover:bg-sky-600/30 border border-sky-500/30' },
  REQUEST_CHANGES: { label: 'Pedir cambios', icon: <AlertTriangle className="w-3.5 h-3.5" />, tone: 'bg-orange-600/20 text-orange-300 hover:bg-orange-600/30 border border-orange-500/30' },
  REJECT: { label: 'Rechazar', icon: <Ban className="w-3.5 h-3.5" />, confirm: true, tone: 'bg-red-600/20 text-red-300 hover:bg-red-600/30 border border-red-500/30' },
  PUBLISH: { label: 'Publicar', icon: <Rocket className="w-3.5 h-3.5" />, confirm: true, tone: 'bg-emerald-600 text-zinc-950 hover:bg-emerald-500 font-bold' },
  SUSPEND: { label: 'Suspender', icon: <Ban className="w-3.5 h-3.5" />, confirm: true, tone: 'bg-red-600/20 text-red-300 hover:bg-red-600/30 border border-red-500/30' },
  ARCHIVE: { label: 'Archivar', icon: <Archive className="w-3.5 h-3.5" />, confirm: true, tone: 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700' },
};

const EMPTY_FORM = {
  tenantSlug: '',
  title: '',
  tagline: '',
  description: '',
  category: 'RWA_REAL_ESTATE' as MarketplaceCategory,
  web: '',
  ctaLabel: 'Abrir app',
  ctaMode: 'OPEN_APP',
};

export function AdminMarketplaceView() {
  const [listings, setListings] = useState<ListingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/nexus/marketplace/listings', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setListings(Array.isArray(data.listings) ? data.listings : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el marketplace');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function runAction(listing: ListingRow, action: CurationAction) {
    const meta = ACTION_META[action];
    if (meta.confirm && !window.confirm(`¿Confirmas "${meta.label}" para ${listing.title}?`)) return;
    setBusyId(listing.id);
    try {
      const res = await fetch('/api/v1/nexus/marketplace/listings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: listing.id, action }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(body.message || body.error || `Error ${res.status}`);
        return;
      }
      toast.success(`${meta.label}: ${body.listing?.status ?? ''}`);
      await load();
    } catch {
      toast.error('Error de red');
    } finally {
      setBusyId(null);
    }
  }

  async function createDraft(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch('/api/v1/nexus/marketplace/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantSlug: form.tenantSlug.trim().toLowerCase(),
          title: form.title.trim(),
          tagline: form.tagline.trim() || null,
          description: form.description.trim(),
          category: form.category,
          platforms: ['web'],
          links: form.web.trim() ? { web: form.web.trim() } : {},
          cta: { label: form.ctaLabel.trim() || 'Abrir app', mode: form.ctaMode },
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(body.message || body.error || `Error ${res.status}`);
        return;
      }
      toast.success('Ficha creada en DRAFT');
      setForm({ ...EMPTY_FORM });
      setShowForm(false);
      await load();
    } catch {
      toast.error('Error de red');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Store className="w-5 h-5 text-emerald-400" />
            Marketplace Agora · Curación
          </h1>
          <p className="text-xs text-zinc-400 mt-1 max-w-2xl">
            Sólo fichas <span className="text-emerald-300 font-semibold">PUBLISHED</span> con aprobación humana
            salen en la API pública. El tenant privado y demos/tests quedan bloqueados por código.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs bg-white/5 border border-white/10 text-zinc-300 hover:bg-white/10"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
          >
            {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showForm ? 'Cancelar' : 'Nueva ficha'}
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={createDraft} className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            required
            placeholder="tenantSlug (ej. forge)"
            value={form.tenantSlug}
            onChange={(e) => setForm({ ...form, tenantSlug: e.target.value })}
            className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100"
          />
          <input
            required
            placeholder="Título"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100"
          />
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value as MarketplaceCategory })}
            className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100"
          >
            {(Object.keys(MARKETPLACE_CATEGORY_LABELS) as MarketplaceCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {MARKETPLACE_CATEGORY_LABELS[cat].es}
              </option>
            ))}
          </select>
          <input
            placeholder="Tagline (opcional)"
            value={form.tagline}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100"
          />
          <textarea
            required
            rows={3}
            placeholder="Descripción (sin promesas financieras)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="md:col-span-2 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100"
          />
          <input
            type="url"
            placeholder="https://portal-del-tenant..."
            value={form.web}
            onChange={(e) => setForm({ ...form, web: e.target.value })}
            className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100"
          />
          <div className="flex gap-2">
            <input
              placeholder="CTA label"
              value={form.ctaLabel}
              onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })}
              className="flex-1 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100"
            />
            <select
              value={form.ctaMode}
              onChange={(e) => setForm({ ...form, ctaMode: e.target.value })}
              className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100"
            >
              {['OPEN_APP', 'INSTALL', 'VIEW_PROJECT', 'REQUEST_ACCESS', 'CONTACT'].map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Crear DRAFT
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="rounded-2xl border border-red-900/50 bg-red-950/20 p-4 text-sm text-red-300">
          No se pudo cargar: {error}
        </div>
      )}

      {loading && listings.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/50 p-8 text-sm text-zinc-500">
          Cargando fichas...
        </div>
      ) : listings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 p-8 text-sm text-zinc-500">
          Aún no hay fichas de marketplace.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {listings.map((listing) => {
            const actions = allowedActionsFor(listing.status);
            const categoryLabel =
              MARKETPLACE_CATEGORY_LABELS[listing.category as MarketplaceCategory]?.es || listing.category;
            return (
              <div key={listing.id} className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-white">{listing.title}</h3>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border font-mono ${STATUS_STYLE[listing.status] || STATUS_STYLE.DRAFT}`}>
                        {listing.status}
                      </span>
                      <span className="text-[10px] text-zinc-500 font-mono">v{listing.version}</span>
                      {listing.featured && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                          Destacado
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400 mt-1 line-clamp-2">{listing.tagline || listing.description}</p>
                    <div className="text-[11px] text-zinc-500 mt-2 flex flex-wrap gap-x-3 gap-y-1">
                      <span>tenant: <span className="font-mono text-zinc-400">{listing.tenantSlug}</span></span>
                      <span>slug: <span className="font-mono text-zinc-400">{listing.slug}</span></span>
                      <span>{categoryLabel}</span>
                      {listing.approvedBy && <span>aprobó: {listing.approvedBy}</span>}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {actions.map((action) => {
                      const meta = ACTION_META[action];
                      return (
                        <button
                          key={action}
                          disabled={busyId === listing.id}
                          onClick={() => void runAction(listing, action)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] transition disabled:opacity-50 ${meta.tone}`}
                        >
                          {busyId === listing.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : meta.icon}
                          {meta.label}
                        </button>
                      );
                    })}
                    {actions.length === 0 && (
                      <span className="text-[11px] text-zinc-600">Sin acciones disponibles</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

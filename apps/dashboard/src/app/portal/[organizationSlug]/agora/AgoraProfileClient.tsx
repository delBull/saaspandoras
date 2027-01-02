'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { CheckCircle2, Circle, ExternalLink, Loader2, Save, Sparkles, Store } from 'lucide-react';
import { toast } from 'sonner';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';
import {
  AGORA_ACCESS_TYPES,
  AGORA_CATEGORIES,
  AGORA_CTA_MODES,
  AGORA_LAYOUT_TYPES,
  AGORA_PLATFORMS,
  type AgoraReadiness,
  type TenantAgoraProfile,
  type TenantAgoraProfileInput,
} from '@/lib/agora/tenant-profile.shared';
import { saveAgoraProfileAction } from './actions';

const CATEGORY_LABELS: Record<string, string> = {
  RWA_REAL_ESTATE: 'Activo real · RWA',
  FITNESS: 'Fitness',
  LIFESTYLE_REWARDS: 'Lifestyle & Rewards',
  ANIMAL_RESCUE_FAUNA: 'Rescate animal y fauna',
  SAAS_SOFTWARE: 'Software / SaaS',
  GROWTH_SERVICES: 'Growth / servicios',
  OTHER: 'Otros',
};

const CTA_LABELS: Record<string, string> = {
  OPEN_APP: 'Abrir app / portal',
  INSTALL: 'Instalar app',
  VIEW_PROJECT: 'Ver proyecto',
  REQUEST_ACCESS: 'Solicitar acceso / próximamente',
  CONTACT: 'Contactar',
};

const LAYOUT_LABELS: Record<string, string> = {
  '': 'Sin definir',
  access: 'Licencia / acceso',
  membership: 'Membresía',
};

const ACCESS_LABELS: Record<string, string> = {
  free: 'Gratuito',
  license: 'Licencia',
  gated: 'Acceso condicionado',
  premium: 'Premium',
};

const inputClass =
  'w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-400/40 focus:outline-none';
const labelClass = 'text-[10px] font-semibold uppercase tracking-wider text-zinc-500';

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className={labelClass}>{label}</span>
      {children}
      {hint ? <span className="block text-[11px] leading-relaxed text-zinc-500">{hint}</span> : null}
    </label>
  );
}

export function AgoraProfileClient({
  organizationSlug,
  initialProfile,
  initialReadiness,
  canEdit,
}: {
  organizationSlug: string;
  initialProfile: TenantAgoraProfile;
  initialReadiness: AgoraReadiness;
  canEdit: boolean;
}) {
  const { tr } = usePortalI18n();
  const [profileMeta, setProfileMeta] = useState<TenantAgoraProfile>(initialProfile);
  const [form, setForm] = useState<TenantAgoraProfileInput>(initialProfile.profile);
  const [screenshotsText, setScreenshotsText] = useState(
    initialProfile.profile.screenshots.join('\n'),
  );
  const [readiness, setReadiness] = useState<AgoraReadiness>(initialReadiness);
  const [isPending, startTransition] = useTransition();
  const publicUrl = `/marketplace/${encodeURIComponent(initialProfile.slug)}`;

  const update = <K extends keyof TenantAgoraProfileInput>(key: K, value: TenantAgoraProfileInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };
  const updateLink = (key: keyof TenantAgoraProfileInput['links'], value: string) => {
    setForm((prev) => ({ ...prev, links: { ...prev.links, [key]: value } }));
  };
  const togglePlatform = (platform: (typeof AGORA_PLATFORMS)[number]) => {
    setForm((prev) => ({
      ...prev,
      platforms: prev.platforms.includes(platform)
        ? prev.platforms.filter((p) => p !== platform)
        : [...prev.platforms, platform],
    }));
  };

  const readinessItems = useMemo(() => readiness.items, [readiness.items]);

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canEdit || isPending) return;
    const payload: TenantAgoraProfileInput = {
      ...form,
      screenshots: screenshotsText
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean),
    };
    startTransition(async () => {
      const result = await saveAgoraProfileAction(organizationSlug, payload);
      if (!result.success) {
        toast.error(result.error || tr('No se pudo guardar el perfil Agora.', 'Could not save Agora profile.'));
        return;
      }
      setProfileMeta(result.profile);
      setForm(result.profile.profile);
      setReadiness(result.readiness);
      toast.success(tr('Perfil Agora guardado y publicado en tu ficha.', 'Agora profile saved and published to your listing.'));
    });
  };

  return (
    <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-5 min-w-0">
        <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">{tr('Identidad pública', 'Public identity')}</h2>
            <span className="rounded-full border border-white/10 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
              {profileMeta.listingStatus} · v{profileMeta.version}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={tr('Título', 'Title')}>
              <input
                className={inputClass}
                value={form.title}
                onChange={(e) => update('title', e.target.value)}
                maxLength={80}
                disabled={!canEdit}
              />
            </Field>
            <Field label={tr('Categoría', 'Category')}>
              <select
                className={inputClass}
                value={form.category}
                onChange={(e) => update('category', e.target.value as TenantAgoraProfileInput['category'])}
                disabled={!canEdit}
              >
                {AGORA_CATEGORIES.map((category) => (
                  <option key={category} value={category} className="bg-zinc-900">
                    {CATEGORY_LABELS[category] || category}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label={tr('Tagline corto', 'Short tagline')}>
            <input
              className={inputClass}
              value={form.tagline}
              onChange={(e) => update('tagline', e.target.value)}
              maxLength={140}
              disabled={!canEdit}
            />
          </Field>

          <Field
            label={tr('Descripción', 'Description')}
            hint={tr(
              'Explica qué es, para quién y qué incluye. Sin promesas de rendimiento ni claims no verificables.',
              'Explain what it is, for whom and what it includes. No return promises or unverifiable claims.',
            )}
          >
            <textarea
              className={`${inputClass} min-h-[140px]`}
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
              maxLength={4000}
              disabled={!canEdit}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={tr('Logo (URL HTTPS)', 'Logo (HTTPS URL)')}>
              <input
                className={inputClass}
                value={form.logoUrl}
                onChange={(e) => update('logoUrl', e.target.value)}
                placeholder="https://..."
                disabled={!canEdit}
              />
            </Field>
            <Field label={tr('Portada (URL HTTPS)', 'Cover (HTTPS URL)')}>
              <input
                className={inputClass}
                value={form.coverUrl}
                onChange={(e) => update('coverUrl', e.target.value)}
                placeholder="https://..."
                disabled={!canEdit}
              />
            </Field>
          </div>

          <Field
            label={tr('Capturas (una URL HTTPS por línea)', 'Screenshots (one HTTPS URL per line)')}
            hint={tr('Opcional, recomendado 2–4 capturas reales del producto.', 'Optional, 2–4 real product screenshots recommended.')}
          >
            <textarea
              className={`${inputClass} min-h-[80px] font-mono text-xs`}
              value={screenshotsText}
              onChange={(e) => setScreenshotsText(e.target.value)}
              placeholder={'https://...\nhttps://...'}
              disabled={!canEdit}
            />
          </Field>

          <div className="space-y-2">
            <span className={labelClass}>{tr('Plataformas', 'Platforms')}</span>
            <div className="flex flex-wrap gap-2">
              {AGORA_PLATFORMS.map((platform) => {
                const active = form.platforms.includes(platform);
                return (
                  <button
                    key={platform}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => togglePlatform(platform)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200'
                        : 'border-white/10 bg-white/[0.02] text-zinc-400'
                    }`}
                  >
                    {platform}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">{tr('Enlaces y comunidad', 'Links & community')}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={tr('Web oficial', 'Official website')} hint={tr('Se añade a dominios permitidos de Agora automáticamente.', 'Automatically added to Agora allowed domains.')}>
              <input className={inputClass} value={form.website} onChange={(e) => update('website', e.target.value)} placeholder="https://..." disabled={!canEdit} />
            </Field>
            <Field label="Discord">
              <input className={inputClass} value={form.links.discord} onChange={(e) => updateLink('discord', e.target.value)} placeholder="https://discord.gg/..." disabled={!canEdit} />
            </Field>
            <Field label="X / Twitter">
              <input className={inputClass} value={form.links.x} onChange={(e) => updateLink('x', e.target.value)} placeholder="https://x.com/..." disabled={!canEdit} />
            </Field>
            <Field label="Telegram">
              <input className={inputClass} value={form.links.telegram} onChange={(e) => updateLink('telegram', e.target.value)} placeholder="https://t.me/..." disabled={!canEdit} />
            </Field>
            <Field label="Instagram">
              <input className={inputClass} value={form.links.instagram} onChange={(e) => updateLink('instagram', e.target.value)} placeholder="https://instagram.com/..." disabled={!canEdit} />
            </Field>
            <Field label="YouTube">
              <input className={inputClass} value={form.links.youtube} onChange={(e) => updateLink('youtube', e.target.value)} placeholder="https://youtube.com/@..." disabled={!canEdit} />
            </Field>
            <Field label="LinkedIn">
              <input className={inputClass} value={form.links.linkedin} onChange={(e) => updateLink('linkedin', e.target.value)} placeholder="https://linkedin.com/company/..." disabled={!canEdit} />
            </Field>
            <Field label="App Store">
              <input className={inputClass} value={form.links.iosAppStore} onChange={(e) => updateLink('iosAppStore', e.target.value)} placeholder="https://apps.apple.com/..." disabled={!canEdit} />
            </Field>
            <Field label="Google Play">
              <input className={inputClass} value={form.links.googlePlay} onChange={(e) => updateLink('googlePlay', e.target.value)} placeholder="https://play.google.com/..." disabled={!canEdit} />
            </Field>
            <Field label="Deep link">
              <input className={inputClass} value={form.links.deepLink} onChange={(e) => updateLink('deepLink', e.target.value)} placeholder="app://..." disabled={!canEdit} />
            </Field>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">{tr('Oferta, acceso y precio', 'Offer, access & price')}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={tr('Texto del CTA', 'CTA label')}>
              <input className={inputClass} value={form.cta.label} onChange={(e) => setForm((p) => ({ ...p, cta: { ...p.cta, label: e.target.value } }))} maxLength={60} disabled={!canEdit} />
            </Field>
            <Field label={tr('Modo del CTA', 'CTA mode')}>
              <select className={inputClass} value={form.cta.mode} onChange={(e) => setForm((p) => ({ ...p, cta: { ...p.cta, mode: e.target.value as TenantAgoraProfileInput['cta']['mode'] } }))} disabled={!canEdit}>
                {AGORA_CTA_MODES.map((mode) => (
                  <option key={mode} value={mode} className="bg-zinc-900">{CTA_LABELS[mode] || mode}</option>
                ))}
              </select>
            </Field>
            <Field label={tr('Tipo de oferta', 'Offer layout')}>
              <select className={inputClass} value={form.pageLayoutType} onChange={(e) => update('pageLayoutType', e.target.value as TenantAgoraProfileInput['pageLayoutType'])} disabled={!canEdit}>
                {AGORA_LAYOUT_TYPES.map((type) => (
                  <option key={type || 'none'} value={type} className="bg-zinc-900">{LAYOUT_LABELS[type] || type}</option>
                ))}
              </select>
            </Field>
            <Field label={tr('Modelo de acceso', 'Access model')}>
              <select className={inputClass} value={form.accessType} onChange={(e) => update('accessType', e.target.value as TenantAgoraProfileInput['accessType'])} disabled={!canEdit}>
                {AGORA_ACCESS_TYPES.map((type) => (
                  <option key={type} value={type} className="bg-zinc-900">{ACCESS_LABELS[type] || type}</option>
                ))}
              </select>
            </Field>
            <Field
              label={tr('Precio público USD (lo aprueba el tenant)', 'Public USD price (approved by tenant)')}
              hint={tr('Déjalo vacío o 0 si es gratuito o cotización.', 'Leave empty or 0 if free or custom quote.')}
            >
              <input
                className={inputClass}
                value={form.price}
                onChange={(e) => update('price', e.target.value.replace(/[^\d.]/g, ''))}
                placeholder="0.00"
                inputMode="decimal"
                disabled={!canEdit || form.accessType === 'free'}
              />
            </Field>
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-500">
            {tr(
              'Los precios de tenants a usuarios finales se aprueban aquí mismo, desde el dash de cada tenant. Los cambios de asignación de productos o canales de Pandora’s se gestionan en admin/Nexus.',
              'Tenant-to-end-user prices are approved here from each tenant dashboard. Pandora’s product/channel assignments are managed in admin/Nexus.',
            )}
          </p>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!canEdit || isPending}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-emerald-300 disabled:opacity-50"
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {tr('Guardar perfil Agora', 'Save Agora profile')}
          </button>
          <Link href={publicUrl} target="_blank" className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-zinc-300">
            Ver ficha pública <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          {!canEdit ? (
            <span className="text-xs text-amber-300">{tr('Tu rol sólo puede leer este perfil.', 'Your role can only read this profile.')}</span>
          ) : null}
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <section className="rounded-2xl border border-white/10 bg-gradient-to-br from-emerald-400/10 via-white/[0.02] to-transparent p-5">
          <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" /> Agora readiness
          </p>
          <div className="mt-3 flex items-end justify-between gap-2">
            <span className="text-4xl font-black tracking-tight text-white">{readiness.combinedPercentage}%</span>
            <span className="pb-1 text-[11px] text-zinc-400">
              {readiness.isReady ? tr('Listo para destacar', 'Ready to stand out') : tr('En progreso', 'In progress')}
            </span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${readiness.combinedPercentage}%` }} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-xl border border-white/10 bg-black/20 p-2.5">
              <div className="text-zinc-500">Perfil Agora</div>
              <div className="font-mono text-base font-bold text-white">{readiness.agoraPercentage}%</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/20 p-2.5">
              <div className="text-zinc-500">Hub global</div>
              <div className="font-mono text-base font-bold text-white">{readiness.globalPercentage}%</div>
            </div>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
            {tr(
              'Readiness opcional e informativo: combina tu ficha Agora (80%) con el avance global de tu hub en dash (20%). No bloquea guardar; incentiva completar tu información.',
              'Optional informational readiness: combines your Agora listing (80%) with your dash hub global progress (20%). It never blocks saving; it rewards completing your info.',
            )}
          </p>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">{tr('Checklist de ficha', 'Listing checklist')}</h2>
          <ul className="space-y-2.5">
            {readinessItems.map((item) => (
              <li key={item.id} className="flex items-start gap-2.5">
                {item.completed ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-600" />
                )}
                <div className="min-w-0">
                  <p className={`text-xs font-semibold ${item.completed ? 'text-zinc-300' : 'text-zinc-400'}`}>
                    {tr(item.labelEs, item.labelEn)}
                  </p>
                  <p className="text-[11px] leading-relaxed text-zinc-500">{tr(item.descriptionEs, item.descriptionEn)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {readiness.globalModules.length > 0 ? (
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">{tr('Módulos del hub', 'Hub modules')}</h2>
            {readiness.globalModules.map((mod) => (
              <div key={mod.productKey} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-zinc-300">{mod.title}</span>
                  <span className="font-mono text-zinc-500">{mod.progressPercentage}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-indigo-400" style={{ width: `${mod.progressPercentage}%` }} />
                </div>
              </div>
            ))}
          </section>
        ) : null}
      </aside>
    </form>
  );
}

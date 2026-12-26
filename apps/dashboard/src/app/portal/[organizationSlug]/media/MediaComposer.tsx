'use client';

import { useState } from 'react';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

/**
 * 🎨 Generador de piezas (ADR-020 §2.3-ter)
 *
 * Llama a `POST /api/v1/hermes/media/render` con el brand kit del tenant y deja
 * el PNG en la biblioteca. La organización la resuelve el servidor desde la
 * sesión; aquí sólo viaja el contenido.
 */

type TemplateId = 'cover' | 'statement' | 'levels' | 'cta';

const TEMPLATES: Array<{ id: TemplateId; labelEs: string; labelEn: string; hintEs: string; hintEn: string }> = [
  { id: 'cover', labelEs: 'Portada', labelEn: 'Cover', hintEs: 'Foto de fondo + titular (necesita imagen)', hintEn: 'Background photo + headline (requires image)' },
  { id: 'statement', labelEs: 'Declaración', labelEn: 'Statement', hintEs: 'Una idea fuerte; fondo opcional', hintEn: 'A strong idea; optional background' },
  { id: 'levels', labelEs: 'Niveles', labelEn: 'Levels', hintEs: 'Los cuatro niveles; fondo opcional', hintEn: 'The four levels; optional background' },
  { id: 'cta', labelEs: 'Cierre / CTA', labelEn: 'Closing / CTA', hintEs: 'WhatsApp + fondo opcional', hintEn: 'WhatsApp + optional background' },
];

interface Asset {
  id: string;
  url: string;
  title: string;
}

export function MediaComposer({
  organizationSlug,
  assets,
}: {
  organizationSlug: string;
  assets: Asset[];
}) {
  const { tr } = usePortalI18n();
  const [template, setTemplate] = useState<TemplateId>('statement');
  const [kicker, setKicker] = useState('');
  const [title, setTitle] = useState('');
  const [goldLine, setGoldLine] = useState(0);
  const [body, setBody] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [phone, setPhone] = useState('+1 833 652-9213');
  const [format, setFormat] = useState<'portrait' | 'feed'>('portrait');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ url: string } | null>(null);

  const lines = title
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const generate = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch(
        `/api/v1/hermes/media/render?organizationSlug=${encodeURIComponent(organizationSlug)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            template,
            kicker: kicker || null,
            lines,
            goldLine: Number.isInteger(goldLine) ? goldLine : null,
            body: body || null,
            imageUrl: imageUrl || null,
            phone: template === 'cta' ? phone : null,
            format,
          }),
        },
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          data?.error ||
            tr(`No se pudo generar (${res.status}).`, `Could not generate (${res.status}).`),
        );
        return;
      }
      setResult({ url: data.url });
    } catch (err: any) {
      setError(err?.message || tr('Error de red.', 'Network error.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
      <p className="text-[10px] font-mono uppercase tracking-[0.25em] text-zinc-500">{tr('Estudio', 'Studio')}</p>
      <h2 className="mt-2 text-lg font-semibold text-white">{tr('Generar pieza', 'Generate piece')}</h2>
      <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-zinc-400">
        {tr(
          'Compón una pieza con la identidad del tenant. Se guarda en la biblioteca y te devuelve su URL pública para publicar.',
          'Compose a piece with the tenant identity. It is saved to the library and returns its public URL for publishing.',
        )}
      </p>

      {error && (
        <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-[12px] text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={generate} className="mt-4 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">{tr('Plantilla', 'Template')}</span>
            <select
              value={template}
              onChange={(e) => setTemplate(e.target.value as TemplateId)}
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] text-white outline-none focus:border-white/25"
            >
              {TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {tr(t.labelEs, t.labelEn)}
                </option>
              ))}
            </select>
            <span className="block text-[10px] text-zinc-600">
              {(() => {
                const found = TEMPLATES.find((t) => t.id === template);
                return found ? tr(found.hintEs, found.hintEn) : '';
              })()}
            </span>
          </label>

          <label className="space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">{tr('Formato', 'Format')}</span>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as 'portrait' | 'feed')}
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] text-white outline-none focus:border-white/25"
            >
              <option value="portrait">{tr('Vertical 1080×1350', 'Vertical 1080×1350')}</option>
              <option value="feed">{tr('Cuadrado 1080×1080', 'Square 1080×1080')}</option>
            </select>
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
          <label className="space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Kicker</span>
            <input
              value={kicker}
              onChange={(e) => setKicker(e.target.value)}
              placeholder="01"
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] text-white outline-none focus:border-white/25"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
              {tr('Título (una línea por renglón)', 'Title (one line per row)')}
            </span>
            <textarea
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              rows={3}
              placeholder={tr('No compras un\ndepartamento', 'You do not buy an\napartment')}
              className="w-full resize-none rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] text-white placeholder-zinc-600 outline-none focus:border-white/25"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
              {tr('Línea en oro', 'Gold line')}
            </span>
            <select
              value={goldLine}
              onChange={(e) => setGoldLine(Number(e.target.value))}
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] text-white outline-none focus:border-white/25"
            >
              <option value={-1}>{tr('Ninguna', 'None')}</option>
              {lines.map((line, index) => (
                <option key={`${line}-${index}`} value={index}>
                  {index + 1}: {line.slice(0, 40)}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">{tr('Cuerpo', 'Body')}</span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={2}
              placeholder={tr('Texto de apoyo (opcional)', 'Supporting text (optional)')}
              className="w-full resize-none rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] text-white placeholder-zinc-600 outline-none focus:border-white/25"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
              {template === 'cover'
                ? tr('Imagen (obligatoria)', 'Image (required)')
                : tr('Fondo (opcional)', 'Background (optional)')}
            </span>
            <select
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] text-white outline-none focus:border-white/25"
            >
              <option value="">{tr('Sin imagen', 'No image')}</option>
              {assets.map((asset) => (
                <option key={asset.id} value={asset.url}>
                  {asset.title}
                </option>
              ))}
            </select>
          </label>

          {template === 'cta' && (
            <label className="space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">WhatsApp</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] text-white outline-none focus:border-white/25"
              />
            </label>
          )}
        </div>

        <button
          type="submit"
          disabled={busy || lines.length === 0 || (template === 'cover' && !imageUrl)}
          className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-5 py-2.5 text-[12px] font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
        >
          {busy ? tr('Generando…', 'Generating…') : tr('Generar pieza', 'Generate piece')}
        </button>
      </form>

      {result && (
        <div className="mt-5 rounded-xl border border-white/10 bg-black/30 p-4">
          <p className="text-[10px] font-mono uppercase tracking-widest text-emerald-300">{tr('Pieza lista', 'Piece ready')}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={result.url} alt={tr('Pieza generada', 'Generated piece')} className="mt-3 w-full max-w-sm rounded-lg" />
          <button
            type="button"
            onClick={() => void navigator.clipboard?.writeText(result.url)}
            className="mt-3 text-[11px] font-mono text-zinc-400 hover:text-zinc-200"
          >
            {tr('Copiar URL', 'Copy URL')}
          </button>
        </div>
      )}
    </section>
  );
}

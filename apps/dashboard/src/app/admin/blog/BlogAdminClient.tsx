'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  createPostAction,
  deletePostAction,
  sendPostNewsletterAction,
  setPostStatusAction,
  skipPostAction,
  translatePostAction,
  updatePostAction,
  type BlogPostFormInput,
} from './actions';
import type { BlogPostLang, BlogPostRow, BlogPostStatus } from '@/lib/blog/posts';

/**
 * Administración del blog, lado cliente.
 *
 * La autoridad (sesión, rol, organización `pandoras`) se resuelve en el
 * servidor dentro de cada server action. El `id` que se manda es una propuesta:
 * cada `where` del servidor filtra además por organización.
 */

type Feedback = { kind: 'ok' | 'error'; message: string } | null;

const STATUS_TONE: Record<BlogPostStatus, string> = {
  published: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200',
  draft: 'border-[#C5A059]/30 bg-[#C5A059]/10 text-[#E4C88A]',
};

const STATUS_LABEL: Record<BlogPostStatus, string> = {
  published: 'Publicado',
  draft: 'Borrador',
};

const LANG_LABEL: Record<BlogPostLang, string> = {
  en: 'Inglés (en)',
  es: 'Español (es)',
};

type StatusFilter = 'all' | 'published' | 'drafts' | 'queued' | 'expired' | 'skipped';
type DateFilter = 'any' | '7d' | '30d' | 'month';

const STATUS_FILTER_LABEL: Record<StatusFilter, string> = {
  all: 'Todos',
  published: 'Publicados',
  drafts: 'Borradores',
  queued: 'Lo que sigue',
  expired: 'Expirados',
  skipped: 'Skipped',
};

function localDayString(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function parseDateMs(value: string | null | undefined): number | null {
  if (!value) return null;
  const dateOnly = /^(\d{4}-\d{2}-\d{2})/.exec(value)?.[1];
  const parsed = new Date(`${dateOnly ?? value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed.getTime();
}

function isExpiredDraft(post: BlogPostRow): boolean {
  if (post.status !== 'draft' || post.skipped_at || !post.scheduled_for) return false;
  const dateOnly = /^(\d{4}-\d{2}-\d{2})/.exec(String(post.scheduled_for))?.[1];
  return Boolean(dateOnly) && dateOnly! < localDayString();
}

function effectiveDate(post: BlogPostRow): string | null {
  if (post.status === 'published') return post.published_at ?? post.updated_at ?? post.created_at;
  return post.scheduled_for ?? post.updated_at ?? post.created_at;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function formatDate(value: string | null): string {
  if (!value) return '—';
  const dateOnly = /^\d{4}-\d{2}-\d{2}/.exec(value)?.[0];
  const parsed = new Date(`${dateOnly ?? value}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('es-MX', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

type EditorState =
  | { mode: 'closed' }
  | { mode: 'new' }
  | { mode: 'edit'; post: BlogPostRow };

const EMPTY_FORM: BlogPostFormInput = {
  title: '',
  slug: '',
  summary: '',
  body_md: '',
  author: 'Marco Del Toro',
  lang: 'en',
  scheduled_for: '',
};

export default function BlogAdminClient({ initialPosts }: { initialPosts: BlogPostRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [editor, setEditor] = useState<EditorState>({ mode: 'closed' });
  const [form, setForm] = useState<BlogPostFormInput>(EMPTY_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('any');
  const [sortOrder, setSortOrder] = useState<'recent' | 'oldest'>('recent');

  const run = (
    key: string,
    work: () => Promise<{ success: boolean; error?: string; message?: string }>,
    onSuccess?: () => void,
  ) => {
    setBusy(key);
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await work();
        if (!result.success) {
          setFeedback({ kind: 'error', message: result.error ?? 'No se pudo completar la acción.' });
          return;
        }
        onSuccess?.();
        setFeedback({ kind: 'ok', message: result.message ?? 'Listo.' });
        router.refresh();
      } catch (error) {
        setFeedback({
          kind: 'error',
          message: error instanceof Error ? error.message : 'Error de red',
        });
      } finally {
        setBusy(null);
      }
    });
  };

  const isBusy = pending && busy !== null;

  const openNew = () => {
    setForm(EMPTY_FORM);
    setSlugTouched(false);
    setEditor({ mode: 'new' });
    setFeedback(null);
  };

  const openEdit = (post: BlogPostRow) => {
    setForm({
      title: post.title,
      slug: post.slug,
      summary: post.summary ?? '',
      body_md: post.body_md,
      author: post.author,
      lang: post.lang,
      scheduled_for: post.scheduled_for ? String(post.scheduled_for).slice(0, 10) : '',
    });
    setSlugTouched(true);
    setEditor({ mode: 'edit', post });
    setFeedback(null);
  };

  const closeEditor = () => {
    setEditor({ mode: 'closed' });
    setFeedback(null);
  };

  const setTitle = (title: string) => {
    setForm((prev) => ({
      ...prev,
      title,
      slug: slugTouched ? prev.slug : slugify(title),
    }));
  };

  const saveNew = (status: BlogPostStatus) =>
    run(
      status === 'published' ? 'create-publish' : 'create-draft',
      () => createPostAction(form, status),
      closeEditor,
    );

  const saveEdit = () => {
    if (editor.mode !== 'edit') return;
    const id = editor.post.id;
    run('update', () => updatePostAction(id, form), closeEditor);
  };

  const toggleStatus = (post: BlogPostRow) => {
    const next: BlogPostStatus = post.status === 'published' ? 'draft' : 'published';
    run(`status-${post.id}`, () => setPostStatusAction(post.id, next));
  };

  const translate = (post: BlogPostRow) => {
    const key = `translate-${post.id}`;
    const target: BlogPostLang = post.lang === 'en' ? 'es' : 'en';
    setBusy(key);
    setFeedback(null);
    startTransition(async () => {
      try {
        let result = await translatePostAction(post.id);
        if (!result.success && result.needsConfirmation) {
          const ok = window.confirm(
            `${result.error}\n\n¿Sobrescribir la traducción existente en ${target.toUpperCase()}? Quedará como borrador para revisión.`,
          );
          if (!ok) {
            setFeedback({ kind: 'ok', message: 'Traducción cancelada.' });
            return;
          }
          result = await translatePostAction(post.id, { overwrite: true });
        }
        if (!result.success) {
          const prefix = result.code ? `[${result.code}] ` : '';
          setFeedback({ kind: 'error', message: `${prefix}${result.error ?? 'No se pudo traducir.'}` });
          return;
        }
        setFeedback({
          kind: 'ok',
          message: `Traducción guardada como borrador en ${(result.lang ?? target).toUpperCase()}. Revísala y publícala.`,
        });
        router.refresh();
      } catch (error) {
        setFeedback({
          kind: 'error',
          message: error instanceof Error ? error.message : 'Error de red',
        });
      } finally {
        setBusy(null);
      }
    });
  };

  const remove = (post: BlogPostRow) => {
    const ok = window.confirm(
      `¿Borrar "${post.title}"? Dejará de existir en el blog y en la tabla. Esta acción no se deshace.`,
    );
    if (!ok) return;
    run(`delete-${post.id}`, () => deletePostAction(post.id), () => {
      if (editor.mode === 'edit' && editor.post.id === post.id) closeEditor();
    });
  };

  const sendNewsletter = (post: BlogPostRow) => {
    const ok = window.confirm(
      `¿Enviar "${post.title}" como newsletter a los suscriptores con consentimiento activo? Se enviará al idioma ${post.lang.toUpperCase()} y no se podrá reenviar automáticamente.`,
    );
    if (!ok) return;
    run(`newsletter-${post.id}`, () => sendPostNewsletterAction(post.id));
  };

  const expiredCount = initialPosts.filter(isExpiredDraft).length;
  const statusCounts: Record<StatusFilter, number> = {
    all: initialPosts.length,
    published: initialPosts.filter((p) => p.status === 'published').length,
    drafts: initialPosts.filter((p) => p.status === 'draft' && !p.skipped_at).length,
    queued: initialPosts.filter((p) => p.status === 'draft' && !p.skipped_at && !isExpiredDraft(p)).length,
    expired: expiredCount,
    skipped: initialPosts.filter((p) => Boolean(p.skipped_at)).length,
  };
  const matchesStatus = (post: BlogPostRow): boolean => {
    switch (statusFilter) {
      case 'published':
        return post.status === 'published';
      case 'drafts':
        return post.status === 'draft' && !post.skipped_at;
      case 'queued':
        return post.status === 'draft' && !post.skipped_at && !isExpiredDraft(post);
      case 'expired':
        return isExpiredDraft(post);
      case 'skipped':
        return Boolean(post.skipped_at);
      default:
        return true;
    }
  };
  const nowMs = Date.now();
  const currentMonth = localDayString().slice(0, 7);
  const matchesDate = (post: BlogPostRow): boolean => {
    if (dateFilter === 'any') return true;
    const raw = effectiveDate(post);
    if (!raw) return false;
    if (dateFilter === 'month') return String(raw).slice(0, 7) === currentMonth;
    const t = parseDateMs(raw);
    if (t === null) return false;
    if (dateFilter === '7d') return t >= nowMs - 7 * 24 * 60 * 60 * 1000;
    return t >= nowMs - 30 * 24 * 60 * 60 * 1000;
  };
  const visiblePosts = initialPosts
    .filter((post) => matchesStatus(post) && matchesDate(post))
    .sort((a, b) => {
      const ta = parseDateMs(effectiveDate(a)) ?? 0;
      const tb = parseDateMs(effectiveDate(b)) ?? 0;
      return sortOrder === 'recent' ? tb - ta : ta - tb;
    });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={openNew}
          disabled={isBusy}
          className="rounded-xl border border-[#C5A059]/40 bg-[#C5A059]/10 px-4 py-2 text-xs font-semibold text-[#E4C88A] transition hover:bg-[#C5A059]/20 disabled:opacity-50"
        >
          Nuevo post
        </button>
        {feedback && (
          <p
            className={`rounded-xl border px-3 py-2 font-mono text-[11px] ${
              feedback.kind === 'error'
                ? 'border-rose-500/25 bg-rose-500/10 text-rose-200'
                : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200'
            }`}
          >
            {feedback.message}
          </p>
        )}
      </div>

      {expiredCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-100">
          <span>
            {expiredCount} borrador{expiredCount === 1 ? '' : 'es'} programado{expiredCount === 1 ? '' : 's'} ya
            expiró sin publicarse. Reprograma la fecha o márcalo{expiredCount === 1 ? '' : 's'} como skipped.
          </span>
          <button
            type="button"
            onClick={() => setStatusFilter('expired')}
            className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-rose-50 hover:bg-rose-500/30"
          >
            Ver expirados
          </button>
        </div>
      )}

      {/* Filtros: estado, fecha y orden */}
      <section className="space-y-3 rounded-2xl border border-white/10 bg-[#09090D] p-4">
        <div className="flex flex-wrap items-center gap-2">
          {(Object.keys(STATUS_FILTER_LABEL) as StatusFilter[]).map((key) => {
            const active = statusFilter === key;
            const danger = key === 'expired' && statusCounts[key] > 0;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                  active
                    ? danger
                      ? 'border-rose-400/50 bg-rose-500/20 text-rose-100'
                      : 'border-[#C5A059]/50 bg-[#C5A059]/15 text-[#E4C88A]'
                    : danger
                      ? 'border-rose-500/30 bg-rose-500/5 text-rose-200 hover:bg-rose-500/10'
                      : 'border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]'
                }`}
              >
                {STATUS_FILTER_LABEL[key]} ({statusCounts[key]})
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
          <label className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">Fecha</span>
            <select
              value={dateFilter}
              onChange={(event) => setDateFilter(event.target.value as DateFilter)}
              className="rounded-lg border border-white/10 bg-[#0F0F16] px-2.5 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-[#C5A059]/50"
            >
              <option value="any">Cualquier fecha</option>
              <option value="7d">Últimos 7 días</option>
              <option value="30d">Últimos 30 días</option>
              <option value="month">Este mes</option>
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">Orden</span>
            <select
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value as 'recent' | 'oldest')}
              className="rounded-lg border border-white/10 bg-[#0F0F16] px-2.5 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-[#C5A059]/50"
            >
              <option value="recent">Más recientes primero</option>
              <option value="oldest">Más antiguos primero</option>
            </select>
          </label>
          <span className="ml-auto font-mono text-[10px] text-zinc-500">
            {visiblePosts.length} de {initialPosts.length}
          </span>
        </div>
      </section>

      {editor.mode !== 'closed' && (
        <section className="space-y-4 rounded-2xl border border-[#C5A059]/30 bg-[#09090D] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">
              {editor.mode === 'new' ? 'Nuevo post' : `Editar: ${editor.post.slug}`}
            </h2>
            <button
              type="button"
              onClick={closeEditor}
              className="text-[11px] text-zinc-400 hover:text-white"
            >
              Cancelar
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 sm:col-span-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                Título
              </span>
              <input
                type="text"
                value={form.title}
                onChange={(event) => setTitle(event.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0F0F16] px-3 py-2 text-sm text-white outline-none focus:border-[#C5A059]/50"
                placeholder="Título del post"
              />
            </label>

            <label className="space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                Slug (URL)
              </span>
              <input
                type="text"
                value={form.slug}
                onChange={(event) => {
                  setSlugTouched(true);
                  setForm((prev) => ({ ...prev, slug: event.target.value.toLowerCase() }));
                }}
                className="w-full rounded-xl border border-white/10 bg-[#0F0F16] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#C5A059]/50"
                placeholder="mi-post"
              />
            </label>

            <label className="space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                Autor
              </span>
              <input
                type="text"
                value={form.author}
                onChange={(event) => setForm((prev) => ({ ...prev, author: event.target.value }))}
                className="w-full rounded-xl border border-white/10 bg-[#0F0F16] px-3 py-2 text-sm text-white outline-none focus:border-[#C5A059]/50"
              />
            </label>

            <label className="space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                Idioma
              </span>
              <select
                value={form.lang ?? 'en'}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, lang: event.target.value as BlogPostLang }))
                }
                className="w-full rounded-xl border border-white/10 bg-[#0F0F16] px-3 py-2 text-sm text-white outline-none focus:border-[#C5A059]/50"
              >
                <option value="en">{LANG_LABEL.en}</option>
                <option value="es">{LANG_LABEL.es}</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                Fecha programada (opcional)
              </span>
              <input
                type="date"
                value={form.scheduled_for ?? ''}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, scheduled_for: event.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-[#0F0F16] px-3 py-2 text-sm text-white outline-none focus:border-[#C5A059]/50"
              />
              <span className="block font-mono text-[9px] text-zinc-500">
                Si pasa sin publicarse, el borrador aparece en «Expirados».
              </span>
            </label>

            <label className="space-y-1 sm:col-span-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                Resumen
              </span>
              <textarea
                value={form.summary ?? ''}
                onChange={(event) => setForm((prev) => ({ ...prev, summary: event.target.value }))}
                rows={2}
                className="w-full rounded-xl border border-white/10 bg-[#0F0F16] px-3 py-2 text-sm text-white outline-none focus:border-[#C5A059]/50"
                placeholder="Una o dos frases para la portada y el meta description"
              />
            </label>

            <label className="space-y-1 sm:col-span-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                Cuerpo (markdown)
              </span>
              <textarea
                value={form.body_md}
                onChange={(event) => setForm((prev) => ({ ...prev, body_md: event.target.value }))}
                rows={16}
                className="w-full rounded-xl border border-white/10 bg-[#0F0F16] px-3 py-2 font-mono text-xs leading-relaxed text-white outline-none focus:border-[#C5A059]/50"
                placeholder="# Título de sección&#10;&#10;Texto en markdown…"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {editor.mode === 'new' ? (
              <>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => saveNew('draft')}
                  className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/[0.08] disabled:opacity-50"
                >
                  {isBusy && busy === 'create-draft' ? 'Guardando…' : 'Guardar como borrador'}
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => saveNew('published')}
                  className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50"
                >
                  {isBusy && busy === 'create-publish' ? 'Publicando…' : 'Publicar'}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={isBusy}
                onClick={saveEdit}
                className="rounded-xl border border-[#C5A059]/40 bg-[#C5A059]/10 px-4 py-2 text-xs font-semibold text-[#E4C88A] hover:bg-[#C5A059]/20 disabled:opacity-50"
              >
                {isBusy && busy === 'update' ? 'Guardando…' : 'Guardar cambios'}
              </button>
            )}
          </div>
        </section>
      )}

      <div className="space-y-3">
        {initialPosts.length === 0 && (
          <p className="rounded-2xl border border-white/10 bg-[#09090D] p-5 text-sm text-zinc-400">
            No hay posts en la tabla. Crea el primero con «Nuevo post».
          </p>
        )}
        {initialPosts.length > 0 && visiblePosts.length === 0 && (
          <p className="rounded-2xl border border-white/10 bg-[#09090D] p-5 text-sm text-zinc-400">
            No hay posts con los filtros seleccionados.
          </p>
        )}

        {visiblePosts.map((post) => {
          const statusBusy = isBusy && busy === `status-${post.id}`;
          const deleteBusy = isBusy && busy === `delete-${post.id}`;
          const translateBusy = isBusy && busy === `translate-${post.id}`;
          const newsletterBusy = isBusy && busy === `newsletter-${post.id}`;
          const skipBusy = isBusy && busy === `skip-${post.id}`;
          const expired = isExpiredDraft(post);
          return (
            <article
              key={post.id}
              className={`space-y-3 rounded-2xl border p-5 ${
                expired ? 'border-rose-500/30 bg-rose-950/10' : 'border-white/10 bg-[#09090D]'
              }`}
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider ${STATUS_TONE[post.status]}`}
                >
                  {STATUS_LABEL[post.status]}
                </span>
                {post.scheduled_for && post.status === 'draft' && (
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider ${
                      post.skipped_at
                        ? 'border-zinc-500/30 bg-zinc-500/10 text-zinc-300'
                        : expired
                          ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                          : 'border-sky-500/25 bg-sky-500/10 text-sky-200'
                    }`}
                  >
                    {post.skipped_at ? 'Skipped' : expired ? 'Expirado' : 'Programado'} {formatDate(post.scheduled_for)}
                  </span>
                )}
                {post.skipped_at && !post.scheduled_for && (
                  <span className="rounded-full border border-zinc-500/30 bg-zinc-500/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-zinc-300">
                    Skipped
                  </span>
                )}
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-zinc-300">
                  {post.lang}
                </span>
                {post.translated_auto && (
                  <span className="rounded-full border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-sky-200">
                    auto
                  </span>
                )}
                <h3 className="text-sm font-semibold text-white">{post.title}</h3>
                <span className="font-mono text-[10px] text-zinc-500">/{post.slug}</span>
              </div>

              {post.summary && <p className="text-xs leading-relaxed text-zinc-400">{post.summary}</p>}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10px] text-zinc-500">
                <span>
                  {post.status === 'published'
                    ? `Publicado ${formatDate(post.published_at)}`
                    : expired
                      ? `Expirado (programado ${formatDate(post.scheduled_for ?? null)}) · actualizado ${formatDate(post.updated_at)}`
                      : post.scheduled_for && !post.skipped_at
                        ? `Programado ${formatDate(post.scheduled_for)} · actualizado ${formatDate(post.updated_at)}`
                        : `Borrador · actualizado ${formatDate(post.updated_at)}`}
                </span>
                <span>Autor: {post.author}</span>
                {post.status === 'published' && (
                  <a
                    href={`https://blog.pandoras.finance/${post.lang}/posts/${post.slug}`}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-[#C5A059] underline decoration-[#C5A059]/40 underline-offset-2 hover:text-[#E4C88A]"
                  >
                    ver en el blog
                  </a>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => openEdit(post)}
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.08] disabled:opacity-50"
                >
                  Editar
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => toggleStatus(post)}
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.08] disabled:opacity-50"
                >
                  {statusBusy
                    ? 'Guardando…'
                    : post.status === 'published'
                      ? 'Despublicar'
                      : 'Publicar'}
                </button>
                {post.status === 'draft' && !post.skipped_at && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      run(`skip-${post.id}`, () => skipPostAction(post.id, true))
                    }
                    className={`rounded-lg border px-3 py-1.5 text-[11px] font-medium disabled:opacity-50 ${
                      expired
                        ? 'border-rose-500/40 bg-rose-500/15 text-rose-100 hover:bg-rose-500/25'
                        : 'border-amber-500/25 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                    }`}
                  >
                    {skipBusy ? 'Guardando…' : 'Marcar skipped'}
                  </button>
                )}
                {post.status === 'draft' && post.skipped_at && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      run(`skip-${post.id}`, () => skipPostAction(post.id, false))
                    }
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.08] disabled:opacity-50"
                  >
                    {skipBusy ? 'Guardando…' : 'Reactivar'}
                  </button>
                )}
                {post.status === 'published' && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => sendNewsletter(post)}
                    className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50"
                  >
                    {newsletterBusy ? 'Enviando…' : 'Enviar como newsletter'}
                  </button>
                )}
                {!post.translated_auto && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => translate(post)}
                    className="rounded-lg border border-sky-500/25 bg-sky-500/10 px-3 py-1.5 text-[11px] font-medium text-sky-200 hover:bg-sky-500/20 disabled:opacity-50"
                  >
                    {translateBusy
                      ? 'Traduciendo…'
                      : post.lang === 'en'
                        ? 'Traducir a ES'
                        : 'Traducir a EN'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => remove(post)}
                  className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
                >
                  {deleteBusy ? 'Borrando…' : 'Borrar'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

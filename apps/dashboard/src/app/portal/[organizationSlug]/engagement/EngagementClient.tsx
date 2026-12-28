'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CopyButton } from '@/components/marketing/CopyButton';
import {
  createTarget,
  createWatchlistAccount,
  draftComment,
  markPosted,
  markWatchlistCheckedAction,
  skipTarget,
  updateDraft,
} from './actions';
import type {
  EngagementPlatform,
  EngagementTargetRow,
  EngagementWatchlistEntry,
} from '@/lib/marketing/engagement';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

/**
 * Cola de engagement, lado cliente.
 *
 * Todo lo que hace esta pantalla es preparar texto y registrarlo: no hay ninguna
 * llamada a una red social. «Marcar publicado» pide la URL donde quedó el
 * comentario porque sin ese dato el registro no sirve para nada.
 *
 * Los botones llaman a las server actions de `./actions` — la autoridad (sesión,
 * permiso, organización) se resuelve en el servidor. El `id` que se manda es una
 * propuesta: cada `where` del servidor filtra además por organización.
 */

type Group = {
  platform: EngagementPlatform;
  label: string;
  rows: EngagementTargetRow[];
};

type Feedback = { kind: 'ok' | 'error'; message: string } | null;

const TONE: Record<string, string> = {
  new: 'border-white/10 bg-white/[0.04] text-zinc-300',
  drafted: 'border-[#C5A059]/30 bg-[#C5A059]/10 text-[#E4C88A]',
  posted: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200',
  skipped: 'border-white/10 bg-white/[0.04] text-zinc-500',
};

function TargetCard({
  target,
  organizationSlug,
  canWrite,
}: {
  target: EngagementTargetRow;
  organizationSlug: string;
  canWrite: boolean;
}) {
  const { tr } = usePortalI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [draftId, setDraftId] = useState<string | null>(target.draft_id);
  const [text, setText] = useState(target.draft_text ?? '');
  const [saved, setSaved] = useState(target.draft_text ?? '');
  const [mode, setMode] = useState<'idle' | 'posted' | 'skip'>('idle');
  const [postedUrl, setPostedUrl] = useState('');
  const [reason, setReason] = useState('');

  const run = (
    key: string,
    work: () => Promise<{
      success: boolean;
      error?: string;
      draft?: { id: string; text: string };
    }>,
    onSuccess?: () => void,
  ) => {
    setBusy(key);
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await work();
        if (!result.success) {
          setFeedback({
            kind: 'error',
            message: result.error ?? tr('No se pudo completar la acción.', 'Could not complete the action.'),
          });
          return;
        }
        if (result.draft) {
          setDraftId(result.draft.id);
          setText(result.draft.text);
          setSaved(result.draft.text);
        }
        onSuccess?.();
        setFeedback({ kind: 'ok', message: tr('Listo.', 'Done.') });
        router.refresh();
      } catch (error) {
        setFeedback({
          kind: 'error',
          message: error instanceof Error ? error.message : tr('Error de red', 'Network error'),
        });
      } finally {
        setBusy(null);
      }
    });
  };

  const isBusy = pending && busy !== null;
  const dirty = draftId !== null && text !== saved;

  return (
    <article className="space-y-4 rounded-2xl border border-white/10 bg-[#09090D] p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span
          className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider ${
            TONE[target.status] ?? TONE.new
          }`}
        >
          {target.status === 'drafted'
            ? tr('con borrador', 'with draft')
            : target.status === 'new'
              ? tr('sin borrador', 'no draft')
              : target.status}
        </span>
        {target.topic && <h3 className="text-sm font-semibold text-white">{target.topic}</h3>}
        {target.author && <span className="text-[11px] text-zinc-500">{tr('por', 'by')} {target.author}</span>}
        {target.url && (
          <a
            href={target.url}
            target="_blank"
            rel="noreferrer noopener"
            className="text-[11px] text-[#C5A059] underline decoration-[#C5A059]/40 underline-offset-2 hover:text-[#E4C88A]"
          >
            {tr('abrir el hilo', 'open thread')}
          </a>
        )}
      </div>

      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
          {tr('Texto del post', 'Post text')}
        </p>
        {target.context ? (
          <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-zinc-300">
            {target.context}
          </p>
        ) : (
          <p className="mt-1 text-xs text-zinc-500">
            {tr(
              'Sin texto pegado: este candidato se creó sólo con URL. El borrador saldrá con las marcas vacías — pégalo aquí la próxima vez.',
              'No pasted text: this candidate was created with a URL only. The draft will come out with empty placeholders — paste it here next time.',
            )}
          </p>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
            {tr('Borrador propuesto', 'Proposed draft')}
            {draftId ? ` · ${text.length} ${tr('caracteres', 'characters')}` : ''}
          </p>
          {draftId && <CopyButton text={text} />}
        </div>

        {draftId ? (
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={5}
            spellCheck
            readOnly={!canWrite}
            className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-black/40 p-3 font-sans text-xs leading-relaxed text-zinc-100 outline-none focus:border-[#C5A059]/40"
          />
        ) : (
          <p className="mt-2 rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-3 text-xs leading-relaxed text-zinc-500">
            {tr(
              'Sin borrador todavía. El sistema lo propone con el criterio de la organización; las marcas entre corchetes las rellena una persona con un dato propio.',
              'No draft yet. The system proposes it using the organization criteria; bracketed placeholders are filled by a person with their own data.',
            )}
          </p>
        )}
      </div>

      {canWrite && draftId && (mode === 'posted' || mode === 'skip') && (
        <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
          {mode === 'posted' ? (
            <>
              <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                {tr('URL donde quedó tu comentario', 'URL where your comment was posted')}
              </label>
              <input
                value={postedUrl}
                onChange={(event) => setPostedUrl(event.target.value)}
                placeholder="https://…"
                className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-mono text-[11px] text-zinc-100 outline-none focus:border-[#C5A059]/40"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isBusy || !/^https?:\/\//i.test(postedUrl.trim())}
                  onClick={() =>
                    run('posted', () => markPosted(organizationSlug, draftId, postedUrl.trim()))
                  }
                  className="rounded-full border border-[#C5A059]/40 bg-[#C5A059]/15 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-[#E4C88A] disabled:opacity-40"
                >
                  {tr('confirmar publicado', 'confirm posted')}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('idle')}
                  className="rounded-full border border-white/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400"
                >
                  {tr('cancelar', 'cancel')}
                </button>
              </div>
            </>
          ) : (
            <>
              <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                {tr('Por qué se salta', 'Why it is skipped')}
              </label>
              <input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder={tr('no hay dato propio que aportar…', 'no own data to contribute…')}
                className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-sans text-[11px] text-zinc-100 outline-none focus:border-[#C5A059]/40"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isBusy || !reason.trim()}
                  onClick={() =>
                    run('skip', () => skipTarget(organizationSlug, target.id, reason.trim()))
                  }
                  className="rounded-full border border-white/15 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-300 disabled:opacity-40"
                >
                  {tr('confirmar salto', 'confirm skip')}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('idle')}
                  className="rounded-full border border-white/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400"
                >
                  {tr('cancelar', 'cancel')}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {canWrite && (
      <div className="flex flex-wrap items-center gap-2">
        {!draftId ? (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => run('draft', () => draftComment(organizationSlug, target.id))}
            className="rounded-full border border-[#C5A059]/40 bg-[#C5A059]/15 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-[#E4C88A] disabled:opacity-40"
          >
            {tr('proponer borrador', 'propose draft')}
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={isBusy || !dirty}
              onClick={() =>
                run(
                  'save',
                  () => updateDraft(organizationSlug, draftId, text),
                  () => setSaved(text),
                )
              }
              className="rounded-full border border-white/15 bg-white/[0.03] px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-200 disabled:opacity-40"
            >
              {tr('guardar', 'save')}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setMode(mode === 'posted' ? 'idle' : 'posted')}
              className="rounded-full border border-[#C5A059]/40 bg-[#C5A059]/15 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-[#E4C88A] disabled:opacity-40"
            >
              {tr('marcar publicado', 'mark posted')}
            </button>
          </>
        )}
        <button
          type="button"
          disabled={isBusy}
          onClick={() => setMode(mode === 'skip' ? 'idle' : 'skip')}
          className="rounded-full border border-white/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400 disabled:opacity-40"
        >
          {tr('saltar', 'skip')}
        </button>
        {isBusy && <span className="font-mono text-[10px] text-zinc-500">{tr('guardando…', 'saving…')}</span>}
      </div>
      )}

      {feedback && (
        <p
          className={`text-[11px] leading-relaxed ${
            feedback.kind === 'error' ? 'text-rose-300' : 'text-zinc-400'
          }`}
        >
          {feedback.message}
        </p>
      )}
    </article>
  );
}

function ComposeForm({
  groups,
  organizationSlug,
}: {
  groups: Group[];
  organizationSlug: string;
}) {
  const { tr } = usePortalI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<EngagementPlatform>('hn');
  const [url, setUrl] = useState('');
  const [author, setAuthor] = useState('');
  const [topic, setTopic] = useState('');
  const [context, setContext] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(null);

  const submit = () => {
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await createTarget(organizationSlug, {
          platform,
          url: url.trim() || null,
          author: author.trim() || null,
          topic: topic.trim() || null,
          context: context.trim() || null,
        });
        if (!result.success) {
          setFeedback({
            kind: 'error',
            message: result.error ?? tr('No se pudo guardar.', 'Could not save.'),
          });
          return;
        }
        setUrl('');
        setAuthor('');
        setTopic('');
        setContext('');
        setOpen(false);
        setFeedback({ kind: 'ok', message: tr('Candidato agregado a la cola.', 'Candidate added to the queue.') });
        router.refresh();
      } catch (error) {
        setFeedback({
          kind: 'error',
          message: error instanceof Error ? error.message : tr('Error de red', 'Network error'),
        });
      }
    });
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-[#09090D]">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm text-zinc-200 hover:text-white"
      >
        <span className="font-medium">{tr('Agregar un post a la cola', 'Add a post to the queue')}</span>
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
          {open ? tr('cerrar', 'close') : tr('abrir', 'open')}
        </span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-white/5 px-5 py-4">
          <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
            <label className="space-y-1">
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                {tr('Plataforma', 'Platform')}
              </span>
              <select
                value={platform}
                onChange={(event) => setPlatform(event.target.value as EngagementPlatform)}
                className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#C5A059]/40"
              >
                {groups.map((group) => (
                  <option key={group.platform} value={group.platform}>
                    {group.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                {tr('URL del hilo', 'Thread URL')}
              </span>
              <input
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://…"
                className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-mono text-[11px] text-zinc-100 outline-none focus:border-[#C5A059]/40"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                {tr('Autor', 'Author')}
              </span>
              <input
                value={author}
                onChange={(event) => setAuthor(event.target.value)}
                placeholder={tr('quién escribió el post', 'who wrote the post')}
                className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#C5A059]/40"
              />
            </label>
            <label className="space-y-1">
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                {tr('Tema', 'Topic')}
              </span>
              <input
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                placeholder={tr('de qué habla el hilo', 'what the thread is about')}
                className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#C5A059]/40"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
              {tr('Texto del post', 'Post text')}
            </span>
            <textarea
              value={context}
              onChange={(event) => setContext(event.target.value)}
              rows={4}
              placeholder={tr('pega el texto del post o la nota de la captura', 'paste the post text or the screenshot note')}
              className="w-full resize-y rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-sans text-xs leading-relaxed text-zinc-100 outline-none focus:border-[#C5A059]/40"
            />
          </label>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={pending || (!url.trim() && !context.trim())}
              onClick={submit}
              className="rounded-full border border-[#C5A059]/40 bg-[#C5A059]/15 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-[#E4C88A] disabled:opacity-40"
            >
              {pending ? tr('guardando…', 'saving…') : tr('agregar', 'add')}
            </button>
            <span className="text-[11px] text-zinc-600">
              {tr(
                'Pega la URL o el texto: sin materia prima no hay comentario.',
                'Paste the URL or the text: no raw material, no comment.',
              )}
            </span>
          </div>

          {feedback && (
            <p
              className={`text-[11px] leading-relaxed ${
                feedback.kind === 'error' ? 'text-rose-300' : 'text-zinc-400'
              }`}
            >
              {feedback.message}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function WatchlistPanel({
  organizationSlug,
  entries,
  canWrite,
}: {
  organizationSlug: string;
  entries: EngagementWatchlistEntry[];
  canWrite: boolean;
}) {
  const { tr } = usePortalI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [segment, setSegment] = useState('');
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [profileUrl, setProfileUrl] = useState('');
  const [topics, setTopics] = useState('');
  const [priority, setPriority] = useState<'alta' | 'media' | 'baja'>('media');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(null);

  const add = () => {
    setFeedback(null);
    startTransition(async () => {
      const result = await createWatchlistAccount(organizationSlug, {
        name,
        segment: segment.trim() || null,
        company: company.trim() || null,
        role: role.trim() || null,
        profileUrl: profileUrl.trim() || null,
        topics: topics.trim() || null,
        priority,
        notes: notes.trim() || null,
      });
      if (!result.success) {
        setFeedback({ kind: 'error', message: result.error ?? tr('No se pudo guardar.', 'Could not save.') });
        return;
      }
      setName(''); setSegment(''); setCompany(''); setRole('');
      setProfileUrl(''); setTopics(''); setNotes(''); setPriority('media');
      setOpen(false);
      setFeedback({ kind: 'ok', message: tr('Cuenta agregada a la watchlist.', 'Account added to the watchlist.') });
      router.refresh();
    });
  };

  const markChecked = (id: string) => {
    setFeedback(null);
    startTransition(async () => {
      const result = await markWatchlistCheckedAction(organizationSlug, id);
      if (!result.success) {
        setFeedback({ kind: 'error', message: result.error ?? tr('No se pudo marcar.', 'Could not mark.') });
        return;
      }
      setFeedback({ kind: 'ok', message: tr('Revisada: saldrá del aviso 7 días.', 'Reviewed: off the reminder for 7 days.') });
      router.refresh();
    });
  };

  const inputClass =
    'w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#C5A059]/40';

  return (
    <section className="space-y-3 rounded-2xl border border-white/10 bg-[#09090D] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-white">
            {tr('Watchlist LinkedIn', 'LinkedIn watchlist')}
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-400">
            {tr(
              'Cuentas y búsquedas guardadas para revisar una vez por semana en desktop. Si una cuenta cumple el criterio, agrega su post a la cola de abajo; si no, márcala revisada.',
              'Saved accounts and searches to review once a week on desktop. If an account posts a fit, add it to the queue below; otherwise mark it reviewed.',
            )}
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="rounded-full border border-[#C5A059]/40 bg-[#C5A059]/15 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-[#E4C88A]"
          >
            {open ? tr('cerrar', 'close') : tr('+ agregar cuenta', '+ add account')}
          </button>
        )}
      </div>

      {open && canWrite && (
        <div className="space-y-3 rounded-xl border border-white/10 bg-black/20 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                {tr('Nombre o cuenta', 'Name or account')} *
              </span>
              <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="Nombre de la persona o firma" />
            </label>
            <label className="space-y-1">
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                {tr('URL del perfil', 'Profile URL')}
              </span>
              <input value={profileUrl} onChange={(e) => setProfileUrl(e.target.value)} className={inputClass} placeholder="https://www.linkedin.com/in/…" />
            </label>
            <label className="space-y-1">
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                {tr('Segmento', 'Segment')}
              </span>
              <input value={segment} onChange={(e) => setSegment(e.target.value)} className={inputClass} placeholder="Family office / RIA / gestor" />
            </label>
            <label className="space-y-1">
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                {tr('Empresa', 'Company')}
              </span>
              <input value={company} onChange={(e) => setCompany(e.target.value)} className={inputClass} />
            </label>
            <label className="space-y-1">
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                {tr('Rol', 'Role')}
              </span>
              <input value={role} onChange={(e) => setRole(e.target.value)} className={inputClass} placeholder="COO, Head of Ops…" />
            </label>
            <label className="space-y-1">
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                {tr('Prioridad', 'Priority')}
              </span>
              <select value={priority} onChange={(e) => setPriority(e.target.value as 'alta' | 'media' | 'baja')} className={inputClass}>
                <option value="alta">Alta</option>
                <option value="media">Media</option>
                <option value="baja">Baja</option>
              </select>
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                {tr('Temas que le interesan', 'Topics')}
              </span>
              <input value={topics} onChange={(e) => setTopics(e.target.value)} className={inputClass} placeholder="reporteo, reconciliación, operaciones" />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                {tr('Notas de verificación', 'Verification notes')}
              </span>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={inputClass} placeholder="Fuente pública, por qué es objetivo" />
            </label>
          </div>
          <button
            type="button"
            disabled={pending || name.trim().length < 2}
            onClick={add}
            className="rounded-full border border-[#C5A059]/40 bg-[#C5A059]/15 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-[#E4C88A] disabled:opacity-40"
          >
            {pending ? tr('guardando…', 'saving…') : tr('agregar a watchlist', 'add to watchlist')}
          </button>
        </div>
      )}

      {feedback && (
        <p className={`text-[11px] leading-relaxed ${feedback.kind === 'error' ? 'text-rose-300' : 'text-zinc-400'}`}>
          {feedback.message}
        </p>
      )}

      {entries.length === 0 ? (
        <p className="text-xs text-zinc-500">
          {tr('Sin cuentas en la watchlist. Agrega la primera arriba.', 'No accounts in the watchlist yet. Add the first one above.')}
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {entries.map((entry) => {
            const href = entry.profile_url || entry.search_url;
            const checkedLabel = entry.last_checked_at
              ? tr(`revisada ${new Date(entry.last_checked_at).toLocaleDateString('es-MX')}`, `checked ${new Date(entry.last_checked_at).toLocaleDateString('en-US')}`)
              : tr('sin revisar', 'not reviewed');
            return (
              <article key={entry.id} className="rounded-xl border border-white/10 bg-black/20 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-white/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                    {entry.kind === 'search' ? tr('búsqueda', 'search') : tr('cuenta', 'account')}
                  </span>
                  {entry.priority === 'alta' && (
                    <span className="rounded-full border border-[#C5A059]/30 bg-[#C5A059]/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#E4C88A]">
                      prioridad alta
                    </span>
                  )}
                  <span className="ml-auto font-mono text-[9px] uppercase tracking-wider text-zinc-600">{checkedLabel}</span>
                </div>
                <h3 className="mt-2 text-sm font-semibold text-white">
                  {href ? (
                    <a href={href} target="_blank" rel="noreferrer noopener" className="hover:text-[#E4C88A] hover:underline">
                      {entry.name} ↗
                    </a>
                  ) : entry.name}
                </h3>
                <p className="mt-1 text-[11px] text-zinc-400">
                  {[entry.role, entry.company, entry.segment].filter(Boolean).join(' · ') || '—'}
                </p>
                {entry.topics && <p className="mt-1 text-[11px] text-zinc-500">{tr('Temas', 'Topics')}: {entry.topics}</p>}
                {entry.notes && <p className="mt-1 text-[11px] leading-relaxed text-zinc-600">{entry.notes}</p>}
                {canWrite && entry.kind === 'account' && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => markChecked(entry.id)}
                    className="mt-3 rounded-full border border-white/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400 hover:border-white/30 disabled:opacity-40"
                  >
                    {tr('marcar revisada', 'mark reviewed')}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function EngagementClient({
  organizationSlug,
  org,
  canWrite,
  groups,
  watchlist,
  criteria,
}: {
  organizationSlug: string;
  org: string;
  canWrite: boolean;
  groups: Group[];
  watchlist: EngagementWatchlistEntry[];
  criteria: { reglas: string[]; prohibido: string[] };
}) {
  const { tr } = usePortalI18n();
  const total = groups.reduce((sum, group) => sum + group.rows.length, 0);

  return (
    <div className="space-y-6">
      {canWrite && <ComposeForm groups={groups} organizationSlug={organizationSlug} />}
      <WatchlistPanel organizationSlug={organizationSlug} entries={watchlist} canWrite={canWrite} />

      <details className="group rounded-2xl border border-white/10 bg-[#09090D]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm text-zinc-200 hover:text-white">
          <span className="font-medium">{tr(`Criterio de ${org}`, `${org} criteria`)}</span>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
            {criteria.reglas.length} {tr('reglas', 'rules')} · {criteria.prohibido.length}{' '}
            {tr('prohibiciones', 'prohibitions')}
          </span>
        </summary>
        <div className="grid gap-4 border-t border-white/5 px-5 py-4 sm:grid-cols-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#C5A059]">{tr('Reglas', 'Rules')}</p>
            <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-zinc-300">
              {criteria.reglas.map((rule, index) => (
                <li key={`regla-${index}`} className="flex gap-2">
                  <span className="text-zinc-600">•</span>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-rose-300/80">
              {tr('Prohibido', 'Prohibited')}
            </p>
            <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-zinc-400">
              {criteria.prohibido.map((rule, index) => (
                <li key={`prohibido-${index}`} className="flex gap-2">
                  <span className="text-zinc-600">×</span>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </details>

      {total === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 text-sm text-zinc-400">
          {tr(
            `Nada pendiente en ${org}. Agrega un post arriba o aplica la semilla de Hacker News`,
            `Nothing pending in ${org}. Add a post above or apply the Hacker News seed`,
          )}{' '}
          (<code className="font-mono text-[11px] text-zinc-300">drizzle/0141_engagement_queue.sql</code>){' '}
          {tr('para arrancar con diez hilos.', 'to start with ten threads.')}
        </div>
      ) : (
        groups
          .filter((group) => group.rows.length > 0)
          .map((group) => (
            <section key={group.platform} className="space-y-3">
              <h2 className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.24em] text-zinc-500">
                {group.label}
                <span className="text-[#C5A059]">{group.rows.length}</span>
                <span className="h-px flex-1 bg-white/5" />
              </h2>
              <div className="space-y-3">
                {group.rows.map((row) => (
                  <TargetCard
                    key={row.id}
                    target={row}
                    organizationSlug={organizationSlug}
                    canWrite={canWrite}
                  />
                ))}
              </div>
            </section>
          ))
      )}
    </div>
  );
}

'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CopyButton } from '@/components/marketing/CopyButton';
import { createTarget, draftComment, markPosted, skipTarget, updateDraft } from './actions';
import type { EngagementPlatform, EngagementTargetRow } from '@/lib/marketing/engagement';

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
          setFeedback({ kind: 'error', message: result.error ?? 'No se pudo completar la acción.' });
          return;
        }
        if (result.draft) {
          setDraftId(result.draft.id);
          setText(result.draft.text);
          setSaved(result.draft.text);
        }
        onSuccess?.();
        setFeedback({ kind: 'ok', message: 'Listo.' });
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
  const dirty = draftId !== null && text !== saved;

  return (
    <article className="space-y-4 rounded-2xl border border-white/10 bg-[#09090D] p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span
          className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider ${
            TONE[target.status] ?? TONE.new
          }`}
        >
          {target.status === 'drafted' ? 'con borrador' : target.status === 'new' ? 'sin borrador' : target.status}
        </span>
        {target.topic && <h3 className="text-sm font-semibold text-white">{target.topic}</h3>}
        {target.author && <span className="text-[11px] text-zinc-500">por {target.author}</span>}
        {target.url && (
          <a
            href={target.url}
            target="_blank"
            rel="noreferrer noopener"
            className="text-[11px] text-[#C5A059] underline decoration-[#C5A059]/40 underline-offset-2 hover:text-[#E4C88A]"
          >
            abrir el hilo
          </a>
        )}
      </div>

      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
          Texto del post
        </p>
        {target.context ? (
          <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-zinc-300">
            {target.context}
          </p>
        ) : (
          <p className="mt-1 text-xs text-zinc-500">
            Sin texto pegado: este candidato se creó sólo con URL. El borrador saldrá con las marcas
            vacías — pégalo aquí la próxima vez.
          </p>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
            Borrador propuesto{draftId ? ` · ${text.length} caracteres` : ''}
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
            Sin borrador todavía. El sistema lo propone con el criterio de la organización; las
            marcas entre corchetes las rellena una persona con un dato propio.
          </p>
        )}
      </div>

      {canWrite && draftId && (mode === 'posted' || mode === 'skip') && (
        <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
          {mode === 'posted' ? (
            <>
              <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                URL donde quedó tu comentario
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
                  confirmar publicado
                </button>
                <button
                  type="button"
                  onClick={() => setMode('idle')}
                  className="rounded-full border border-white/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400"
                >
                  cancelar
                </button>
              </div>
            </>
          ) : (
            <>
              <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                Por qué se salta
              </label>
              <input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="no hay dato propio que aportar…"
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
                  confirmar salto
                </button>
                <button
                  type="button"
                  onClick={() => setMode('idle')}
                  className="rounded-full border border-white/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400"
                >
                  cancelar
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
            proponer borrador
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
              guardar
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setMode(mode === 'posted' ? 'idle' : 'posted')}
              className="rounded-full border border-[#C5A059]/40 bg-[#C5A059]/15 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-[#E4C88A] disabled:opacity-40"
            >
              marcar publicado
            </button>
          </>
        )}
        <button
          type="button"
          disabled={isBusy}
          onClick={() => setMode(mode === 'skip' ? 'idle' : 'skip')}
          className="rounded-full border border-white/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400 disabled:opacity-40"
        >
          saltar
        </button>
        {isBusy && <span className="font-mono text-[10px] text-zinc-500">guardando…</span>}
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
          setFeedback({ kind: 'error', message: result.error ?? 'No se pudo guardar.' });
          return;
        }
        setUrl('');
        setAuthor('');
        setTopic('');
        setContext('');
        setOpen(false);
        setFeedback({ kind: 'ok', message: 'Candidato agregado a la cola.' });
        router.refresh();
      } catch (error) {
        setFeedback({
          kind: 'error',
          message: error instanceof Error ? error.message : 'Error de red',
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
        <span className="font-medium">Agregar un post a la cola</span>
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
          {open ? 'cerrar' : 'abrir'}
        </span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-white/5 px-5 py-4">
          <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
            <label className="space-y-1">
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                Plataforma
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
                URL del hilo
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
                Autor
              </span>
              <input
                value={author}
                onChange={(event) => setAuthor(event.target.value)}
                placeholder="quién escribió el post"
                className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#C5A059]/40"
              />
            </label>
            <label className="space-y-1">
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                Tema
              </span>
              <input
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                placeholder="de qué habla el hilo"
                className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#C5A059]/40"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
              Texto del post
            </span>
            <textarea
              value={context}
              onChange={(event) => setContext(event.target.value)}
              rows={4}
              placeholder="pega el texto del post o la nota de la captura"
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
              {pending ? 'guardando…' : 'agregar'}
            </button>
            <span className="text-[11px] text-zinc-600">
              Pega la URL o el texto: sin materia prima no hay comentario.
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

export default function EngagementClient({
  organizationSlug,
  org,
  canWrite,
  groups,
  criteria,
}: {
  organizationSlug: string;
  org: string;
  canWrite: boolean;
  groups: Group[];
  criteria: { reglas: string[]; prohibido: string[] };
}) {
  const total = groups.reduce((sum, group) => sum + group.rows.length, 0);

  return (
    <div className="space-y-6">
      {canWrite && <ComposeForm groups={groups} organizationSlug={organizationSlug} />}

      <details className="group rounded-2xl border border-white/10 bg-[#09090D]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm text-zinc-200 hover:text-white">
          <span className="font-medium">Criterio de {org}</span>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
            {criteria.reglas.length} reglas · {criteria.prohibido.length} prohibiciones
          </span>
        </summary>
        <div className="grid gap-4 border-t border-white/5 px-5 py-4 sm:grid-cols-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#C5A059]">Reglas</p>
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
              Prohibido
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
          Nada pendiente en {org}. Agrega un post arriba o aplica la semilla de Hacker News
          (<code className="font-mono text-[11px] text-zinc-300">drizzle/0141_engagement_queue.sql</code>)
          para arrancar con diez hilos.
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

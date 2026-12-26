import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import postgres from 'postgres';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';

export const dynamic = 'force-dynamic';

/**
 * Conversaciones de WhatsApp del tenant.
 *
 * Sólo lectura: **responder pasa por el dispatcher**, que revalida tenant, firma
 * y token. Esta pantalla presenta; no concede permiso ni envía nada.
 */

type ConversationRow = {
  conversation_id: string;
  total: number;
  last_at: string;
  last_content: string | null;
  last_role: string | null;
};

type MessageRow = {
  id: string;
  role: string;
  content: string;
  created_at: string;
};

function sqlClient() {
  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) throw new Error('NOT_CONFIGURED: falta DATABASE_URL');
  return postgres(url, { ssl: 'require', max: 1, idle_timeout: 10 });
}

const fmt = (iso: string, locale: 'es' | 'en' = 'es') =>
  new Date(iso).toLocaleString(locale === 'en' ? 'en-US' : 'es-MX', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Mexico_City',
  });

export default async function ConversationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ organizationSlug: string }>;
  searchParams: Promise<{ c?: string }>;
}) {
  const { organizationSlug } = await params;
  const portalCtx = await tryResolvePortalContext(organizationSlug);
  if (!portalCtx) notFound();

  const locale = await resolvePortalLocale(organizationSlug);
  const copy = (es: string, en: string) => pickPortalCopy(locale, es, en);
  const org = normalizeOrgSlug(organizationSlug);
  const { c: selected } = await searchParams;

  const db = sqlClient();
  let conversations: ConversationRow[] = [];
  let thread: MessageRow[] = [];
  let error: string | null = null;

  try {
    conversations = await db<ConversationRow[]>`
      with msgs as (
        select conversation_id, upper(role) as role, content, created_at
        from hermes_conversation_messages
        where organization_id = ${org}
      )
      select conversation_id,
             count(*)::int as total,
             max(created_at) as last_at,
             (array_agg(content order by created_at desc))[1] as last_content,
             (array_agg(role order by created_at desc))[1] as last_role
      from msgs
      group by 1
      order by last_at desc
      limit 50
    `;

    if (selected) {
      thread = await db<MessageRow[]>`
        select id, upper(role) as role, content, created_at
        from hermes_conversation_messages
        where organization_id = ${org} and conversation_id = ${selected}
        order by created_at asc
        limit 200
      `;
    }
  } catch (err) {
    error = err instanceof Error ? err.message : 'error';
  } finally {
    await db.end({ timeout: 5 });
  }

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-black text-white tracking-tight">{copy('Conversaciones', 'Conversations')}</h1>
        <p className="text-sm text-zinc-400 mt-2">
          {copy(
            `WhatsApp de ${portalCtx.organization.name}. Sólo lectura: responder sigue pasando por Hermes, que valida el número y la firma del tenant.`,
            `WhatsApp for ${portalCtx.organization.name}. Read-only: replying still goes through Hermes, which validates the number and tenant signature.`,
          )}
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <Link
            href={`/portal/${organizationSlug}/messages`}
            className="rounded-lg border border-amber-400/25 bg-amber-500/10 px-3 py-1.5 font-medium text-amber-200 hover:bg-amber-500/20"
          >
            {copy('Configurar seguimiento y cierre en Mensajes →', 'Configure follow-up & close messages →')}
          </Link>
          <Link
            href={`/portal/${organizationSlug}/closer`}
            className="rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 font-medium text-emerald-200 hover:bg-emerald-500/20"
          >
            {copy('Cerrador IA y seguimientos →', 'AI Closer & follow-ups →')}
          </Link>
          <Link
            href={`/growth-os/organizations/${organizationSlug}/pipeline`}
            className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 font-medium text-zinc-300 hover:bg-white/10"
          >
            {copy('Ver seguimientos en Pipeline & CRM →', 'See follow-ups in Pipeline & CRM →')}
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-xs font-mono text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4">
        <div className="rounded-3xl border border-white/10 bg-white/[0.02] divide-y divide-white/5 overflow-hidden">
          {conversations.length === 0 && (
            <p className="p-6 text-sm text-zinc-500">
              {copy('Sin conversaciones registradas.', 'No conversations recorded.')}
            </p>
          )}
          {conversations.map((row) => {
            const active = row.conversation_id === selected;
            const waiting = row.last_role === 'USER';
            return (
              <Link
                key={row.conversation_id}
                href={`?c=${encodeURIComponent(row.conversation_id)}`}
                className={`block p-4 transition ${
                  active ? 'bg-amber-500/[0.08]' : 'hover:bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-zinc-500 truncate">
                    {row.conversation_id.slice(0, 28)}
                  </span>
                  {waiting && (
                    <span className="text-[9px] font-bold text-amber-300 uppercase">{copy('espera', 'waiting')}</span>
                  )}
                </div>
                <p className="text-xs text-zinc-300 mt-1 line-clamp-2">
                  {row.last_content ?? '—'}
                </p>
                <p className="text-[10px] text-zinc-600 font-mono mt-1">
                  {fmt(row.last_at, locale)} · {row.total} {copy('mensajes', 'messages')}
                </p>
              </Link>
            );
          })}
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-4 min-h-[300px]">
          {!selected && (
            <p className="text-sm text-zinc-500 p-4">
              {copy('Elige una conversación para ver el hilo.', 'Choose a conversation to view the thread.')}
            </p>
          )}
          {selected && thread.length === 0 && (
            <p className="text-sm text-zinc-500 p-4">
              {copy('Sin mensajes en esta conversación.', 'No messages in this conversation.')}
            </p>
          )}
          <div className="space-y-3">
            {thread.map((message) => {
              const fromUser = message.role === 'USER';
              return (
                <div
                  key={message.id}
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                    fromUser
                      ? 'bg-white/[0.04] text-zinc-200'
                      : 'bg-emerald-500/[0.08] text-emerald-100 ml-auto'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{message.content}</p>
                  <p className="text-[9px] font-mono text-zinc-600 mt-1">
                    {fromUser ? copy('contacto', 'contact') : 'hermes'} · {fmt(message.created_at, locale)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

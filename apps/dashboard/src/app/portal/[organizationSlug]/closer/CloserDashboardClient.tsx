'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  MessageCircle,
  Pause,
  Play,
  RefreshCw,
  Send,
  ShieldOff,
  Sparkles,
} from 'lucide-react';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';
import type {
  CloserDashboard,
  CloserFollowupRow,
  CloserLeadRow,
} from '@/lib/whatsapp/closer-store';
import {
  closerOwnerActionAction,
  type CloserActionResult,
} from './actions';

type CloserOwnerAction = 'pause' | 'resume' | 'opt_out' | 'reactivate';

const ROLE_OWNER = 'owner';

const STATUS_STYLES: Record<string, string> = {
  active: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  paused: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
  opted_out: 'border-rose-500/30 bg-rose-500/10 text-rose-200',
  handoff: 'border-sky-500/30 bg-sky-500/10 text-sky-200',
  closed: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400',
};

const FOLLOWUP_STATUS_STYLES: Record<string, string> = {
  scheduled: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
  sending: 'border-sky-500/30 bg-sky-500/10 text-sky-200',
  sent: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  failed: 'border-rose-500/30 bg-rose-500/10 text-rose-200',
  skipped: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400',
  canceled: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400',
};

const ACTION_OK: Record<CloserOwnerAction, { es: string; en: string }> = {
  pause: { es: 'Secuencia pausada.', en: 'Sequence paused.' },
  resume: { es: 'Secuencia reanudada.', en: 'Sequence resumed.' },
  opt_out: { es: 'Lead marcado con opt-out.', en: 'Lead marked as opted out.' },
  reactivate: { es: 'Lead reactivado.', en: 'Lead reactivated.' },
};

const ERROR_LABELS: Record<string, { es: string; en: string }> = {
  FORBIDDEN: { es: 'No tienes acceso a este tenant.', en: 'You do not have access to this tenant.' },
  FORBIDDEN_ROLE: {
    es: 'Tu rol no permite esta acción (sólo owner puede reactivar un opt-out).',
    en: 'Your role cannot perform this action (only the owner can reactivate an opt-out).',
  },
  VALIDATION_ERROR: { es: 'Datos inválidos.', en: 'Invalid input.' },
  NOT_FOUND: { es: 'El lead ya no existe en este tenant.', en: 'The lead no longer exists in this tenant.' },
  ACTION_FAILED: { es: 'No se pudo aplicar la acción.', en: 'The action could not be applied.' },
};

function formatDate(iso: string | null, locale: 'es' | 'en'): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(locale === 'en' ? 'en-US' : 'es-MX', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Mexico_City',
  });
}

function isHttpsUrl(value: unknown): value is string {
  return typeof value === 'string' && /^https:\/\//i.test(value.trim());
}

export default function CloserDashboardClient({
  organizationSlug,
  role,
  initialData,
  loadError,
}: {
  organizationSlug: string;
  role: string;
  initialData: CloserDashboard | null;
  loadError: string | null;
}) {
  const { tr, locale } = usePortalI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [activeAction, setActiveAction] = useState<{ leadId: string; action: CloserOwnerAction } | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const canManage = role === ROLE_OWNER || role === 'admin';
  const canReactivate = role === ROLE_OWNER;

  const statusLabel = (status: string) => {
    switch (status) {
      case 'active':
        return tr('Activo', 'Active');
      case 'paused':
        return tr('Pausado', 'Paused');
      case 'opted_out':
        return tr('Opt-out', 'Opted out');
      case 'handoff':
        return tr('Handoff humano', 'Human handoff');
      case 'closed':
        return tr('Cerrado', 'Closed');
      default:
        return status;
    }
  };

  const followupStatusLabel = (status: string) => {
    switch (status) {
      case 'scheduled':
        return tr('Programado', 'Scheduled');
      case 'sending':
        return tr('Enviando', 'Sending');
      case 'sent':
        return tr('Enviado', 'Sent');
      case 'failed':
        return tr('Falló', 'Failed');
      case 'skipped':
        return tr('Omitido', 'Skipped');
      case 'canceled':
        return tr('Cancelado', 'Canceled');
      default:
        return status;
    }
  };

  const blockReasonLabel = (reason: string) => {
    switch (reason) {
      case 'OPTED_OUT':
        return tr('Opt-out del lead', 'Lead opted out');
      case 'PAUSED_BY_OWNER':
        return tr('Pausado por el owner/admin', 'Paused by owner/admin');
      case 'HUMAN_HANDOFF':
        return tr('En atención humana', 'Human handoff in progress');
      case 'LEAD_CLOSED':
        return tr('Lead cerrado (ganado/perdido)', 'Lead closed (won/lost)');
      case 'NO_LEAD':
        return tr('Sin ficha de lead en el CRM', 'No CRM lead record');
      case 'NO_CONSENT':
        return tr('Sin consentimiento del lead', 'No lead consent');
      case 'WINDOW_EXPIRED':
        return tr('Ventana de servicio de 24 h vencida', '24h service window expired');
      case 'PROVIDER_NOT_CONFIGURED':
        return tr('WhatsApp del tenant no configurado', 'Tenant WhatsApp not configured');
      case 'SEND_FAILED':
        return tr('Fallo de envío del proveedor', 'Provider send failed');
      case 'STATE_MISSING':
        return tr('Sin estado del cerrador', 'No closer state');
      default:
        return reason;
    }
  };

  const followupErrorLabel = (raw: string) => {
    const code = raw.split(':')[0]?.trim() || raw;
    if (
      code === 'OPTED_OUT' ||
      code === 'PAUSED_BY_OWNER' ||
      code === 'HUMAN_HANDOFF' ||
      code === 'LEAD_CLOSED' ||
      code === 'NO_LEAD' ||
      code === 'NO_CONSENT' ||
      code === 'WINDOW_EXPIRED' ||
      code === 'STATE_MISSING' ||
      code === 'SEND_FAILED'
    ) {
      return blockReasonLabel(code);
    }
    if (code === 'PROVIDER_NOT_CONFIGURED' || code === 'RENDER_REJECTED' || code === 'NEW_INBOUND' || code === 'RESCHEDULED_BY_OWNER') {
      return raw;
    }
    return raw;
  };

  const templateLabel = (key: string) => {
    if (key === 'followUp') return tr('Toque 1 · Seguimiento', 'Touch 1 · Follow-up');
    if (key === 'closeWhatsApp') return tr('Toque 2 · Cierre / puente', 'Touch 2 · Close / bridge');
    return key;
  };

  const runAction = (leadId: string, action: CloserOwnerAction) => {
    if (pending) return;
    setActiveAction({ leadId, action });
    setFeedback(null);
    startTransition(async () => {
      let result: CloserActionResult;
      try {
        result = await closerOwnerActionAction({ organizationSlug, leadRowId: leadId, action });
      } catch {
        result = { ok: false, error: 'ACTION_FAILED' };
      }
      setActiveAction(null);
      if (result.ok) {
        const base = tr(ACTION_OK[action].es, ACTION_OK[action].en);
        const extra =
          result.scheduled > 0
            ? tr(
                ` ${result.scheduled} seguimiento(s) programado(s).`,
                ` ${result.scheduled} follow-up(s) scheduled.`,
              )
            : result.blockReason
              ? tr(
                  ` Sin seguimiento automático: ${blockReasonLabel(result.blockReason)}.`,
                  ` No automatic follow-up: ${blockReasonLabel(result.blockReason)}.`,
                )
              : '';
        setFeedback({ kind: 'ok', text: base + extra });
        router.refresh();
      } else {
        const label = ERROR_LABELS[result.error];
        setFeedback({ kind: 'error', text: label ? tr(label.es, label.en) : result.error });
      }
    });
  };

  const summary = initialData?.summary ?? null;
  const leads = initialData?.leads ?? [];

  const summaryCards: Array<{ key: string; label: string; value: number; tone: string }> = summary
    ? [
        { key: 'total', label: tr('Leads con evento', 'Leads with activity'), value: summary.total, tone: 'text-white' },
        { key: 'active', label: tr('Activos', 'Active'), value: summary.active, tone: 'text-emerald-300' },
        { key: 'scheduled', label: tr('Seguimientos programados', 'Scheduled follow-ups'), value: summary.scheduled, tone: 'text-amber-200' },
        { key: 'sent', label: tr('Seguimientos enviados', 'Follow-ups sent'), value: summary.sent, tone: 'text-emerald-300' },
        { key: 'failed', label: tr('Fallidos', 'Failed'), value: summary.failed, tone: 'text-rose-300' },
        { key: 'paused', label: tr('Pausados', 'Paused'), value: summary.paused, tone: 'text-amber-200' },
        { key: 'handoff', label: tr('Handoff humano', 'Human handoff'), value: summary.handoff, tone: 'text-sky-200' },
        { key: 'optedOut', label: tr('Opt-out', 'Opted out'), value: summary.optedOut, tone: 'text-rose-300' },
      ]
    : [];

  const renderFollowup = (followup: CloserFollowupRow) => (
    <li
      key={followup.id}
      className="rounded-2xl border border-white/5 bg-black/20 px-3 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4"
    >
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-zinc-200">{templateLabel(followup.templateKey)}</span>
          <span
            className={`text-[10px] font-mono uppercase tracking-wide rounded-md border px-1.5 py-0.5 ${
              FOLLOWUP_STATUS_STYLES[followup.status] ?? FOLLOWUP_STATUS_STYLES.skipped
            }`}
          >
            {followupStatusLabel(followup.status)}
          </span>
          {followup.attempts > 0 && (
            <span className="text-[10px] font-mono text-zinc-500">
              {tr('intentos', 'attempts')}: {followup.attempts}
            </span>
          )}
        </div>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-500">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {tr('Programado', 'Scheduled')}: {formatDate(followup.scheduledAt, locale)}
          </span>
          <span>
            {tr('Enviado', 'Sent')}: {formatDate(followup.sentAt, locale)}
          </span>
        </div>
        {followup.error && (
          <p className="mt-1 text-[11px] text-rose-300/90 break-words">{followupErrorLabel(followup.error)}</p>
        )}
      </div>
    </li>
  );

  const renderLead = (lead: CloserLeadRow) => {
    const actionsDisabled = pending || !canManage;
    const isActing = (action: CloserOwnerAction) =>
      activeAction?.leadId === lead.id && activeAction?.action === action;
    const cta = lead.recommendedCta;
    return (
      <article
        key={lead.id}
        className="rounded-3xl border border-white/10 bg-white/[0.02] p-5 space-y-4"
      >
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-white truncate">
                {lead.leadName || tr('Lead sin nombre', 'Unnamed lead')}
              </h2>
              <span
                className={`text-[10px] font-mono uppercase tracking-wide rounded-md border px-1.5 py-0.5 ${
                  STATUS_STYLES[lead.status] ?? STATUS_STYLES.closed
                }`}
              >
                {statusLabel(lead.status)}
              </span>
              <span
                className={`text-[10px] font-mono rounded-md border px-1.5 py-0.5 ${
                  lead.consent
                    ? 'border-emerald-500/25 bg-emerald-500/5 text-emerald-300'
                    : 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400'
                }`}
              >
                {lead.consent ? tr('con consentimiento', 'consented') : tr('sin consentimiento', 'no consent')}
              </span>
            </div>
            <p className="mt-1 text-xs font-mono text-zinc-500">
              {lead.phoneMasked}
              {lead.leadEmail ? ` · ${lead.leadEmail}` : ''}
              {lead.crmStage ? ` · CRM: ${lead.crmStage}` : ''}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              {tr('Etapa del closer', 'Closer stage')}
            </p>
            <p className="text-sm font-semibold text-amber-200">
              {lead.closerStage || '—'}
              {lead.closerScore !== null && (
                <span className="ml-2 text-[11px] font-mono text-zinc-400">
                  {tr('score', 'score')} {lead.closerScore}
                </span>
              )}
            </p>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-white/5 bg-black/20 p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              {tr('Siguiente mejor acción', 'Next best action')}
            </p>
            <p className="mt-1 text-xs font-semibold text-zinc-100 break-words">
              {lead.nextBestAction || '—'}
            </p>
            {lead.nextActionReason && (
              <p className="mt-1 text-[11px] text-zinc-400 break-words">{lead.nextActionReason}</p>
            )}
          </div>
          <div className="rounded-2xl border border-white/5 bg-black/20 p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              {tr('Razón del cerrador', 'Closer rationale')}
            </p>
            <p className="mt-1 text-[11px] text-zinc-300 break-words">
              {lead.closerIntent || '—'}
            </p>
            {cta?.label && (
              <p className="mt-2 text-[11px] text-zinc-400">
                {tr('CTA', 'CTA')}:{' '}
                {isHttpsUrl(cta.url) ? (
                  <a
                    href={cta.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber-300 hover:text-amber-200 underline underline-offset-2"
                  >
                    {cta.label}
                  </a>
                ) : (
                  <span className="text-zinc-300">{cta.label}</span>
                )}
              </p>
            )}
          </div>
          <div className="rounded-2xl border border-white/5 bg-black/20 p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              {tr('Actividad', 'Activity')}
            </p>
            <dl className="mt-1 space-y-1 text-[11px] text-zinc-400">
              <div className="flex justify-between gap-2">
                <dt>{tr('Último inbound', 'Last inbound')}</dt>
                <dd className="font-mono text-zinc-300">{formatDate(lead.lastInboundAt, locale)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>{tr('Último outbound', 'Last outbound')}</dt>
                <dd className="font-mono text-zinc-300">{formatDate(lead.lastOutboundAt, locale)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>{tr('Actualizado', 'Updated')}</dt>
                <dd className="font-mono text-zinc-300">{formatDate(lead.updatedAt, locale)}</dd>
              </div>
            </dl>
          </div>
        </div>

        {lead.lastMessage && (
          <div className="rounded-2xl border border-white/5 bg-black/20 p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mb-1">
              {tr('Último mensaje del lead', 'Last lead message')}
            </p>
            <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap break-words max-h-20 overflow-hidden">
              {lead.lastMessage}
            </p>
          </div>
        )}

        {(lead.followupBlockReason || lead.handoffAt || lead.optedOutAt) && (
          <div className="flex flex-wrap gap-2 text-[11px]">
            {lead.followupBlockReason && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-amber-200">
                <AlertTriangle className="w-3 h-3" />
                {tr('Bloqueo actual', 'Current blocker')}: {blockReasonLabel(lead.followupBlockReason)}
              </span>
            )}
            {lead.handoffAt && (
              <span className="inline-flex items-center rounded-lg border border-sky-500/25 bg-sky-500/10 px-2.5 py-1 text-sky-200">
                {tr('Handoff', 'Handoff')}: {formatDate(lead.handoffAt, locale)}
              </span>
            )}
            {lead.optedOutAt && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/25 bg-rose-500/10 px-2.5 py-1 text-rose-200">
                <ShieldOff className="w-3 h-3" />
                {tr('Opt-out', 'Opt-out')}: {formatDate(lead.optedOutAt, locale)}
              </span>
            )}
          </div>
        )}

        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mb-2">
            {tr('Secuencia de seguimiento', 'Follow-up sequence')}
          </p>
          {lead.followups.length === 0 ? (
            <p className="text-[11px] text-zinc-500">
              {tr(
                'Sin seguimientos programados para este lead.',
                'No follow-ups scheduled for this lead.',
              )}
            </p>
          ) : (
            <ul className="space-y-2">{lead.followups.map(renderFollowup)}</ul>
          )}
        </div>

        <footer className="flex flex-wrap items-center gap-2 pt-1">
          {canManage ? (
            <>
              {lead.status === 'active' && (
                <ActionButton
                  onClick={() => runAction(lead.id, 'pause')}
                  disabled={actionsDisabled}
                  busy={isActing('pause')}
                  icon={<Pause className="w-3.5 h-3.5" />}
                  label={tr('Pausar', 'Pause')}
                />
              )}
              {(lead.status === 'paused' || lead.status === 'handoff') && (
                <ActionButton
                  onClick={() => runAction(lead.id, 'resume')}
                  disabled={actionsDisabled}
                  busy={isActing('resume')}
                  icon={<Play className="w-3.5 h-3.5" />}
                  label={tr('Reanudar', 'Resume')}
                />
              )}
              {lead.status !== 'opted_out' && (
                <ActionButton
                  onClick={() => runAction(lead.id, 'opt_out')}
                  disabled={actionsDisabled}
                  busy={isActing('opt_out')}
                  icon={<ShieldOff className="w-3.5 h-3.5" />}
                  label={tr('Marcar opt-out', 'Mark opted out')}
                  tone="danger"
                />
              )}
              {lead.status === 'opted_out' &&
                (canReactivate ? (
                  <ActionButton
                    onClick={() => runAction(lead.id, 'reactivate')}
                    disabled={actionsDisabled}
                    busy={isActing('reactivate')}
                    icon={<RefreshCw className="w-3.5 h-3.5" />}
                    label={tr('Reactivar', 'Reactivate')}
                  />
                ) : (
                  <span className="text-[11px] text-zinc-500">
                    {tr(
                      'Sólo el owner puede reactivar un opt-out.',
                      'Only the owner can reactivate an opt-out.',
                    )}
                  </span>
                ))}
            </>
          ) : (
            <span className="text-[11px] text-zinc-500">
              {tr(
                'Sólo owner/admin pueden pausar o cambiar el opt-out.',
                'Only owner/admin can pause or change opt-out.',
              )}
            </span>
          )}
          <Link
            href={`/portal/${organizationSlug}/conversations`}
            className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] font-medium text-zinc-300 hover:bg-white/10"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            {tr('Ver conversaciones', 'View conversations')}
          </Link>
        </footer>
      </article>
    );
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-black text-white tracking-tight">
          {tr('Cerrador IA & Seguimientos', 'AI Closer & Follow-ups')}
        </h1>
        <p className="text-sm text-zinc-400 mt-2 max-w-3xl leading-relaxed">
          {tr(
            'Estado del cerrador por lead y secuencia automática de WhatsApp: seguimiento a las 4 h y cierre a las 20 h desde el último mensaje del lead. Sólo se envía con consentimiento, sin opt-out, sin pausa, sin handoff humano y dentro de la ventana de servicio de 24 h.',
            'Closer state per lead and automatic WhatsApp sequence: follow-up at 4h and close at 20h after the lead’s last message. Only sent with consent, no opt-out, not paused, no human handoff, and within the 24h service window.',
          )}
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <Link
            href={`/portal/${organizationSlug}/messages`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/25 bg-amber-500/10 px-3 py-1.5 font-medium text-amber-200 hover:bg-amber-500/20"
          >
            <Send className="w-3.5 h-3.5" />
            {tr('Editar plantillas de seguimiento', 'Edit follow-up templates')}
          </Link>
          <Link
            href={`/portal/${organizationSlug}/conversations`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 font-medium text-zinc-300 hover:bg-white/10"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            {tr('Conversaciones WhatsApp', 'WhatsApp conversations')}
          </Link>
        </div>
      </div>

      {loadError && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-xs font-mono text-rose-200 break-words">
          {tr('No se pudo cargar el tablero:', 'Could not load dashboard:')} {loadError}
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-2xl border p-3 text-xs flex items-start gap-2 ${
            feedback.kind === 'ok'
              ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/25 bg-rose-500/10 text-rose-200'
          }`}
        >
          {feedback.kind === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="break-words">{feedback.text}</span>
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {summaryCards.map((card) => (
            <div key={card.key} className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
              <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                {card.label}
              </p>
              <p className={`mt-1 text-2xl font-black ${card.tone}`}>{card.value}</p>
            </div>
          ))}
        </div>
      )}

      {!initialData || leads.length === 0 ? (
        <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-8 text-center">
          <Sparkles className="w-6 h-6 text-amber-300 mx-auto mb-3" />
          <p className="text-sm text-zinc-300">
            {tr(
              'Todavía no hay leads con actividad del cerrador en este tenant.',
              'No leads with closer activity in this tenant yet.',
            )}
          </p>
          <p className="text-xs text-zinc-500 mt-1 max-w-xl mx-auto">
            {tr(
              'Cuando un lead del CRM escriba por el WhatsApp del tenant, aquí verás su etapa, siguiente acción y los seguimientos programados.',
              'When a CRM lead messages the tenant’s WhatsApp, their stage, next action and scheduled follow-ups will appear here.',
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-4">{leads.map(renderLead)}</div>
      )}
    </div>
  );
}

function ActionButton({
  onClick,
  disabled,
  busy,
  icon,
  label,
  tone = 'default',
}: {
  onClick: () => void;
  disabled: boolean;
  busy: boolean;
  icon: React.ReactNode;
  label: string;
  tone?: 'default' | 'danger';
}) {
  const toneClass =
    tone === 'danger'
      ? 'border-rose-500/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20'
      : 'border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/10';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-medium transition disabled:opacity-40 disabled:cursor-not-allowed ${toneClass}`}
    >
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : icon}
      {label}
    </button>
  );
}

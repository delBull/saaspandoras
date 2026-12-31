/**
 * 📘 Puente Facebook Page → DM (comentario con palabra clave)
 *
 * Mismo contrato que Instagram: un comentario con la palabra clave (`SISTEMA`,
 * `FILTRO`, `GROWTH`, `RWA`) recibe **una** respuesta privada con el enlace de
 * la landing/entregable del tenant. La firma del webhook se valida con el app
 * secret de Meta; la idempotencia vive en `social_dm_log` con red `facebook`.
 *
 * Seguridad:
 *  - el tenant se resuelve por la Página dueña (`entry[0].id`), nunca por un
 *    campo del payload;
 *  - el token de Página se deriva del token de sistema + page id, igual que el
 *    publicador de IG; nunca se hereda el token de otro tenant;
 *  - si falta app secret en producción → fail-closed en la ruta.
 */
import crypto from 'node:crypto';
import { db } from '@saasfly/db-core';
import { and, eq } from '@saasfly/db-core';
import { projects, socialDmLog } from '@saasfly/db-core/schema';
import {
  matchCommunityKeyword,
  renderDmTemplate,
  resolveCommentReply,
  resolveCommunityConfigForTenant,
  resolveDmTemplateFromConfig,
} from './instagram';
import { resolveInstagramPublisherCredentials } from '@/lib/content/instagram-credentials';

const GRAPH = 'https://graph.facebook.com/v21.0';
const PLATFORM_SLUG = 'pandoras';

export interface FacebookEvent {
  kind: 'comment' | 'message';
  externalId: string;
  senderId: string;
  text: string;
  mediaId?: string | null;
}

export interface ParsedFacebookWebhook {
  pageId: string | null;
  events: FacebookEvent[];
}

export interface FacebookIdentity {
  pageId: string;
  tenantSlug: string;
  canonicalOrgId: string | null;
  appSecret: string;
  secretSource: string;
}

interface ProjectRow {
  slug: string;
  organizationId: string | null;
  title: string;
  extraConfig: any;
}

async function loadProjects(): Promise<ProjectRow[]> {
  try {
    const rows = await db
      .select({
        slug: projects.slug,
        organizationId: projects.organizationId,
        title: projects.title,
        extraConfig: projects.extraConfig,
      })
      .from(projects)
      .limit(1000);
    return rows.map((row) => ({
      slug: String(row.slug || '').toLowerCase(),
      organizationId: row.organizationId ? String(row.organizationId) : null,
      title: String(row.title || row.slug || ''),
      extraConfig: row.extraConfig || {},
    }));
  } catch (err: any) {
    console.warn('[FacebookWebhook] No se pudieron leer proyectos:', err?.message || err);
    return [];
  }
}

/** Extrae comentarios/mensajes accionables de un webhook de Página. */
export function parseFacebookWebhook(body: any): ParsedFacebookWebhook {
  const entry = Array.isArray(body?.entry) ? body.entry[0] : null;
  const pageId = entry?.id ? String(entry.id) : null;
  const selfId = pageId ?? '';
  const events: FacebookEvent[] = [];

  for (const change of Array.isArray(entry?.changes) ? entry.changes : []) {
    const field = String(change?.field || '');
    const value = change?.value || {};
    if (field === 'feed' && value?.item === 'comment' && value?.verb === 'add' && value?.comment_id) {
      if (selfId && String(value.from?.id || '') === selfId) continue;
      events.push({
        kind: 'comment',
        externalId: String(value.comment_id),
        senderId: String(value.from?.id || ''),
        text: String(value.message || value.text || ''),
        mediaId: value.post_id ? String(value.post_id) : null,
      });
    }
  }

  for (const item of Array.isArray(entry?.messaging) ? entry.messaging : []) {
    const message = item?.message;
    if (!message?.mid || message.is_echo) continue;
    if (selfId && String(item.sender?.id || '') === selfId) continue;
    events.push({
      kind: 'message',
      externalId: String(message.mid),
      senderId: String(item.sender?.id || ''),
      text: String(message.text || ''),
      mediaId: null,
    });
  }

  return { pageId, events };
}

export async function resolveFacebookIdentity(pageId: string): Promise<FacebookIdentity | null> {
  const id = String(pageId || '').trim();
  if (!id) return null;
  const rows = await loadProjects();
  const row = rows.find((item) => {
    const community = (item.extraConfig as any)?.community || {};
    const configured = String(community.fbPageId || community.pageId || '').trim();
    if (configured && configured === id) return true;
    return item.slug === PLATFORM_SLUG && String(process.env.PANDORAS_META_PAGE_ID || '').trim() === id;
  });
  if (!row) return null;

  const tenantSlug = row.slug;
  const secretCandidates =
    tenantSlug === PLATFORM_SLUG
      ? ['PANDORAS_META_APP_SECRET', 'META_APP_SECRET_PANDORAS', 'META_IG_APP_SECRET_PANDORAS', 'WHATSAPP_APP_SECRET']
      : [`META_FB_APP_SECRET_${tenantSlug.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`, `META_APP_SECRET_${tenantSlug.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`];

  let secretSource = secretCandidates[0] || '';
  let appSecret = '';
  for (const name of secretCandidates) {
    const value = String(process.env[name] || '').trim();
    if (value) {
      appSecret = value;
      secretSource = name;
      break;
    }
  }

  return {
    pageId: id,
    tenantSlug,
    canonicalOrgId: row.organizationId,
    appSecret,
    secretSource,
  };
}

async function claimEvent(input: {
  canonicalOrgId: string;
  externalId: string;
  kind: 'comment' | 'message';
}): Promise<boolean> {
  try {
    const inserted = await db
      .insert(socialDmLog)
      .values({
        id: `dm_${crypto.randomUUID()}`,
        canonicalOrgId: input.canonicalOrgId,
        network: 'facebook',
        externalId: input.externalId,
        kind: input.kind,
        status: 'PENDING',
      })
      .onConflictDoNothing()
      .returning({ id: socialDmLog.id });
    return Array.isArray(inserted) && inserted.length > 0;
  } catch (err: any) {
    console.warn('[FacebookWebhook] No se pudo reclamar el evento:', err?.message || err);
    return false;
  }
}

async function finishEvent(externalId: string, status: string, detail?: string): Promise<void> {
  try {
    await db
      .update(socialDmLog)
      .set({ status: status.slice(0, 24), detail: detail ? detail.slice(0, 500) : null })
      .where(and(eq(socialDmLog.network, 'facebook'), eq(socialDmLog.externalId, externalId)));
  } catch {
    // El registro queda PENDING; no se rompe la respuesta a Meta.
  }
}

async function resolveFacebookPageToken(tenantSlug: string): Promise<string | null> {
  try {
    // Para Pandora's el resolvedor canónico devuelve el page token derivado del
    // token de sistema; el `igUserId` no se usa aquí.
    const resolved = await resolveInstagramPublisherCredentials(tenantSlug);
    return resolved?.token || null;
  } catch (err: any) {
    console.warn('[FacebookWebhook] No se pudo derivar page token:', err?.message || err);
    return null;
  }
}

async function sendFacebookPublicCommentReply(input: {
  commentId: string;
  accessToken: string;
  message: string;
  apiBase?: string;
}): Promise<void> {
  const base = (input.apiBase || GRAPH).replace(/\/$/, '');
  const res = await fetch(`${base}/${encodeURIComponent(input.commentId)}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: input.message, access_token: input.accessToken }),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Facebook public reply ${res.status}: ${detail.slice(0, 180)}`);
  }
}

async function sendFacebookReply(input: {
  pageId: string;
  accessToken: string;
  event: FacebookEvent;
  text: string;
  apiBase?: string;
}): Promise<void> {
  const base = (input.apiBase || GRAPH).replace(/\/$/, '');
  const url =
    input.event.kind === 'comment'
      ? `${base}/${encodeURIComponent(input.event.externalId)}/private_replies`
      : `${base}/${encodeURIComponent(input.pageId)}/messages`;
  const body =
    input.event.kind === 'comment'
      ? { message: input.text, access_token: input.accessToken }
      : {
          recipient: { id: input.event.senderId },
          messaging_type: 'RESPONSE',
          message: { text: input.text },
          access_token: input.accessToken,
        };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Facebook ${res.status}: ${detail.slice(0, 180)}`);
  }
}

export async function handleFacebookEvent(input: {
  identity: FacebookIdentity;
  event: FacebookEvent;
}): Promise<
  | 'SENT'
  | 'SKIPPED_NO_KEYWORD'
  | 'SKIPPED_NO_CREDENTIALS'
  | 'SKIPPED_NO_DELIVERABLE'
  | 'DUPLICATE'
  | 'FAILED'
> {
  const { identity, event } = input;
  if (event.senderId && event.senderId === identity.pageId) return 'SKIPPED_NO_KEYWORD';

  const { config, projectTitle, row } = await resolveCommunityConfigForTenant(identity.tenantSlug);
  const configuredPageId = String((row?.extraConfig as any)?.community?.fbPageId || '').trim();
  if (configuredPageId && configuredPageId !== identity.pageId) return 'SKIPPED_NO_KEYWORD';

  const match = matchCommunityKeyword(event.text, config);
  if (!match.matched) return 'SKIPPED_NO_KEYWORD';

  const ownerKey = identity.canonicalOrgId || identity.tenantSlug;
  const claimed = await claimEvent({
    canonicalOrgId: ownerKey,
    externalId: event.externalId,
    kind: event.kind,
  });
  if (!claimed) return 'DUPLICATE';

  const token = await resolveFacebookPageToken(identity.tenantSlug);
  if (!token) {
    await finishEvent(event.externalId, 'SKIPPED_NO_CREDENTIALS', `sin page token para ${identity.tenantSlug}`);
    return 'SKIPPED_NO_CREDENTIALS';
  }

  const deliverableCode = config.keywords[match.keyword] ?? null;
  const deliverable = deliverableCode ? config.deliverables[deliverableCode] ?? null : null;
  const template = resolveDmTemplateFromConfig(config, event.mediaId, {
    keyword: match.keyword,
    deliverableCode,
  });
  if (!template) {
    const detail = `sin plantilla para ${match.keyword}`;
    await finishEvent(event.externalId, 'SKIPPED_NO_DELIVERABLE', detail);
    try {
      const { reportSkippedDeliverable } = await import('@/lib/content/delivery-alerts');
      await reportSkippedDeliverable({ orgId: ownerKey, network: 'facebook', keyword: match.keyword, code: deliverableCode, detail, externalId: event.externalId });
    } catch (alertErr) {
      console.warn('[facebook] no se pudo alertar entregable faltante:', alertErr);
    }
    return 'SKIPPED_NO_DELIVERABLE';
  }
  if (/\{\{deliverableUrl\}\}/.test(template.text) && !deliverable?.url) {
    const detail = `sin URL para ${deliverableCode ?? match.keyword}`;
    await finishEvent(event.externalId, 'SKIPPED_NO_DELIVERABLE', detail);
    try {
      const { reportSkippedDeliverable } = await import('@/lib/content/delivery-alerts');
      await reportSkippedDeliverable({ orgId: ownerKey, network: 'facebook', keyword: match.keyword, code: deliverableCode, detail, externalId: event.externalId });
    } catch (alertErr) {
      console.warn('[facebook] no se pudo alertar entregable faltante:', alertErr);
    }
    return 'SKIPPED_NO_DELIVERABLE';
  }

  const text = renderDmTemplate(template, {
    projectTitle,
    whatsappNumber: '',
    keyword: match.keyword,
    code: match.code,
    captureUrl: template.captureUrl ?? config.captureUrl,
    deliverableCode,
    deliverableTitle: deliverable?.title ?? null,
    deliverableUrl: deliverable?.url ?? null,
  });

  try {
    await sendFacebookReply({
      pageId: identity.pageId,
      accessToken: token,
      event,
      text,
    });
    let publicReplyNote = '';
    if (event.kind === 'comment') {
      try {
        const publicReply = await resolveCommentReply(identity.tenantSlug);
        if (publicReply) {
          await sendFacebookPublicCommentReply({
            commentId: event.externalId,
            accessToken: token,
            message: publicReply,
          });
        }
      } catch (replyErr) {
        // El DM ya salió; el acuse público es complementario. Se reporta el
        // fallo en el detalle, nunca se convierte en éxito silencioso.
        publicReplyNote = ` · public_reply_failed:${replyErr instanceof Error ? replyErr.message.slice(0, 80) : 'error'}`;
        console.warn('[FacebookWebhook] No se pudo responder en público:', replyErr instanceof Error ? replyErr.message : replyErr);
      }
    }
    await finishEvent(
      event.externalId,
      'SENT',
      `${event.kind} → ${event.externalId} · ${match.keyword}${deliverableCode ? ` · ${deliverableCode}` : ''}${publicReplyNote}`,
    );
    return 'SENT';
  } catch (err: any) {
    await finishEvent(event.externalId, 'FAILED', err?.message);
    return 'FAILED';
  }
}

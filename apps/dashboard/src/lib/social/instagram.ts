/**
 * 📸 Puente Instagram → WhatsApp (ADR-020 §2.4-bis)
 *
 * Un comentario o un DM con la palabra clave (`SNARAI`) recibe **una** respuesta
 * privada con el enlace de WhatsApp del tenant. La conversación no se sostiene en
 * Instagram: ahí no hay alma, ni conocimiento, ni política de claims. El DM sólo
 * entrega el puente y propaga el código de atribución para saber de qué pieza
 * vino la persona.
 *
 * Reglas de Meta que este módulo respeta:
 *  - Respuesta privada a un comentario: **una sola**, con ventana de 7 días.
 *  - DM a DM: ventana de 24 h.
 *  - Un reintento del webhook no puede enviar dos veces: índice único
 *    `(network, external_id)` en `social_dm_log` (migración 0124).
 *
 * Identidad: Hermes (plataforma) y S'Narai son apps de Meta distintas. El app
 * secret y el token se resuelven **por tenant**, nunca con el secreto global
 * como respaldo de un tenant (ver `docs/CHANNEL-IDENTITY-MAP.md`).
 */
import crypto from 'node:crypto';
import { db } from '@saasfly/db-core';
import { and, eq } from '@saasfly/db-core';
import { projects, socialDmLog, tenantSocialIntegrations } from '@saasfly/db-core/schema';
// Import directo (no el barrel de `@saasfly/hermes-core`): esta ruta compila más
// rápido y `dm-keyword` es puro (sin DB ni red).
import { parseDmKeyword } from '@saasfly/hermes-core/src/channels/dm-keyword';
import {
  COMMUNITY_DM_LINE_MARKER,
  extractDiscordInvite,
} from '@/lib/community/discord';

const GRAPH = 'https://graph.instagram.com/v21.0';
const PLATFORM_SLUG = 'pandoras';

export interface InstagramEvent {
  kind: 'comment' | 'message';
  /** `comment_id` o `message_id`: clave de idempotencia. */
  externalId: string;
  /** Autor del comentario o remitente del DM. */
  senderId: string;
  text: string;
  /** Publicación donde se comentó (sólo comentarios). */
  mediaId?: string | null;
}

export interface ParsedWebhook {
  igUserId: string | null;
  events: InstagramEvent[];
}

export interface InstagramIdentity {
  /** Cuenta de Instagram que recibió el evento (`entry[0].id`). */
  igUserId: string;
  /** Slug del tenant dueño de la cuenta. */
  tenantSlug: string;
  /** Organización canónica del tenant (nunca viene del payload). */
  canonicalOrgId: string | null;
  /** Host de la Graph API para esta cuenta (Instagram Login o Facebook Login). */
  apiBase: string;
  /** App secret con el que se debe validar la firma. */
  appSecret: string;
  /** Nombre de la variable usada (nunca el valor). */
  secretSource: string;
  isPlatform: boolean;
}

// ─── Payload ────────────────────────────────────────────────────────────────

/** Extrae los eventos accionables de un payload de webhooks de Instagram. */
export function parseInstagramWebhook(body: any): ParsedWebhook {
  const entry = Array.isArray(body?.entry) ? body.entry[0] : null;
  const igUserId = entry?.id ? String(entry.id) : null;
  const events: InstagramEvent[] = [];

  for (const change of Array.isArray(entry?.changes) ? entry.changes : []) {
    const field = String(change?.field || '');
    const value = change?.value || {};

    if (field === 'comments' && value?.id) {
      events.push({
        kind: 'comment',
        externalId: String(value.id),
        senderId: String(value.from?.id || ''),
        text: String(value.text || ''),
        mediaId: value.media?.id ? String(value.media.id) : null,
      });
      continue;
    }

    if (field === 'messages') {
      const message = value?.message;
      if (!message?.mid) continue;
      // Se ignoran los ecos (mensajes que el propio negocio envió).
      if (message.is_echo) continue;
      events.push({
        kind: 'message',
        externalId: String(message.mid),
        senderId: String(value.sender?.id || ''),
        text: String(message.text || ''),
        mediaId: null,
      });
    }
  }

  return { igUserId, events };
}

/**
 * Plantilla de respuesta por publicación.
 *
 * Cada post puede tener su propio mensaje: uno manda a ver la zona, otro pide
 * seguir la conversación en el DM (sin enlace), otro comparte un documento.
 * Se elige por el id del post que llega en el webhook (`value.media.id`).
 */
export interface DmTemplate {
  /**
   * Texto del mensaje. Admite {{project}}, {{wa}} y {{captureUrl}}.
   *
   * Puede cerrar con un renglón «y si quieres entrar a la comunidad: <invitación>».
   * El renderizador lo reconoce y lo coloca **después** del renglón de correo,
   * sin importar dónde lo haya escrito quien editó la plantilla.
   */
  text: string;
  /** `link` agrega el enlace de WhatsApp; `none` deja la conversación en IG. */
  cta?: 'link' | 'none';
  /** Enlace de captura de correo del tenant (`extra_config.community.captureUrl`). */
  captureUrl?: string | null;
}

/** Renglón de captura de correo dentro de la plantilla. */
const CAPTURE_LINE = 'o si prefieres, deja tu correo aquí y te lo mando:';

/** Sólo se acepta un enlace absoluto http(s); cualquier otra cosa cuenta como ausente. */
function safeCaptureUrl(value: unknown): string | null {
  const text = typeof value === 'string' ? value.trim() : '';
  return /^https?:\/\/\S+$/i.test(text) ? text : null;
}

export async function resolveDmTemplate(
  tenantSlug: string,
  mediaId: string | null | undefined,
): Promise<DmTemplate | null> {
  const rows = await loadProjects();
  const row = rows.find((item) => item.slug === String(tenantSlug || '').toLowerCase());
  const templates = (row?.extraConfig as any)?.community?.dmTemplates || {};
  if (!templates || typeof templates !== 'object') return null;

  const key = String(mediaId || '').trim();
  const chosen = (key && templates[key]) || templates.default;
  if (!chosen || typeof chosen.text !== 'string' || !chosen.text.trim()) return null;

  return {
    text: chosen.text,
    cta: chosen.cta === 'none' ? 'none' : 'link',
    captureUrl: safeCaptureUrl((row?.extraConfig as any)?.community?.captureUrl),
  };
}

/** Texto del DM: enlace de WhatsApp con la palabra clave y el código. */
/** Formato legible del número (sólo NANP; el resto se deja tal cual). */
function prettyNumber(digits: string): string {
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  return `+${digits}`;
}

export function renderDmTemplate(
  template: DmTemplate,
  context: {
    projectTitle: string;
    whatsappNumber: string;
    keyword: string;
    code?: string | null;
    captureUrl?: string | null;
  },
): string {
  const number = String(context.whatsappNumber || '').replace(/[^\d]/g, '');
  const link = `https://api.whatsapp.com/send?phone=${number}&text=${encodeURIComponent(
    [context.keyword, context.code].filter(Boolean).join(' '),
  )}`;

  const captureUrl = safeCaptureUrl(context.captureUrl ?? template.captureUrl);

  /**
   * El correo es la segunda puerta: el renglón de captura se separa del texto y
   * se coloca al final, para que el enlace de WhatsApp siempre vaya primero.
   * Si el tenant no tiene enlace de captura, el renglón se omite en lugar de
   * quedar cojo.
   *
   * La comunidad es la tercera puerta y va **después** del correo. El renglón
   * vive en la plantilla (`extra_config.community.dmTemplates`), pero el orden
   * lo decide este render: si se dejara en el cuerpo, un tenant que edite la
   * plantilla podría adelantar la comunidad y tapar la captura de correo. Si el
   * renglón no trae una invitación válida de Discord, no se publica.
   */
  const rawLines = template.text.split('\n');
  const captureLine = rawLines.find((line) => line.includes(CAPTURE_LINE)) ?? null;
  const communityLine =
    rawLines.find((line) => line.includes(COMMUNITY_DM_LINE_MARKER)) ?? null;
  const communityText =
    communityLine && extractDiscordInvite(communityLine) ? communityLine.trim() : null;
  const bodyText = rawLines
    .filter(
      (line) =>
        !line.includes(CAPTURE_LINE) && !line.includes(COMMUNITY_DM_LINE_MARKER),
    )
    .join('\n')
    .replace(/\n+$/, '');

  let text = bodyText
    .replace(/\{\{project\}\}/g, context.projectTitle)
    .replace(/\{\{wa\}\}/g, link)
    .replace(/\{\{captureUrl\}\}/g, captureUrl ?? '');

  if (template.cta === 'link' && !text.includes(link)) {
    text += `\n\n${link}\n\nSi no abre, guarda el número: ${prettyNumber(number)}`;
  }

  if (captureLine && captureUrl) {
    text += `\n\n${captureLine.replace(/\{\{captureUrl\}\}/g, captureUrl).trim()}`;
  }

  if (communityText) {
    text += `\n\n${communityText}`;
  }

  return text.trimEnd();
}

export function buildDmText(input: {
  projectTitle: string;
  whatsappNumber: string;
  keyword: string;
  code?: string | null;
}): string {
  const number = String(input.whatsappNumber || '').replace(/[^\d]/g, '');
  const text = [input.keyword, input.code].filter(Boolean).join(' ');

  /**
   * Se usa el enlace oficial de click-to-chat (`api.whatsapp.com/send`), que es
   * el mismo destino que `wa.me` pero sin el redirect. Qué aplicación se abre
   * (WhatsApp o WhatsApp Business) lo decide el sistema del destinatario, no el
   * enlace: por eso además se escribe el número en claro, para que nadie quede
   * atorado si su teléfono abre la app equivocada.
   */
  const link = `https://api.whatsapp.com/send?phone=${number}&text=${encodeURIComponent(text)}`;

  return (
    `Gracias por escribirnos. Para darte los detalles de ${input.projectTitle} seguimos por WhatsApp, ` +
    `donde el equipo te responde al momento:\n\n` +
    `${link}\n\n` +
    `Si no abre, guarda el número y escríbenos: ${prettyNumber(number)}`
  );
}

// ─── Verificación del webhook ───────────────────────────────────────────────

function envSuffix(slug: string): string {
  return slug.toUpperCase().replace(/[^A-Z0-9]/g, '_');
}

/**
 * Verifica el `hub.verify_token` del GET de Meta.
 *
 * Una app de Meta = una suscripción de webhook = un verify token. Como pueden
 * coexistir la app de Hermes (plataforma) y la de un tenant, se aceptan:
 *   - `INSTAGRAM_WEBHOOK_VERIFY_TOKEN` (app de Instagram)
 *   - `INSTAGRAM_WEBHOOK_VERIFY_TOKEN_<SLUG>` (app propia del tenant)
 *   - `META_WEBHOOK_VERIFY_TOKEN` (el mismo de la app de Meta, si ya existe)
 *
 * El verify token no autoriza nada: sólo demuestra que el endpoint que responde
 * es el nuestro. La autorización real es la firma HMAC del POST.
 */
export function verifyInstagramChallenge(token: string | null): boolean {
  const candidate = String(token || '').trim();
  if (!candidate) return false;

  const accepted = new Set<string>();
  const global = (process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN || process.env.META_WEBHOOK_VERIFY_TOKEN || '').trim();
  if (global) accepted.add(global);

  for (const [key, value] of Object.entries(process.env)) {
    if (!key.startsWith('INSTAGRAM_WEBHOOK_VERIFY_TOKEN_')) continue;
    if (key === 'INSTAGRAM_WEBHOOK_VERIFY_TOKEN_') continue;
    const secret = String(value || '').trim();
    if (secret) accepted.add(secret);
  }

  return accepted.has(candidate);
}

// ─── Identidad ──────────────────────────────────────────────────────────────

interface ProjectRow {
  slug: string;
  organizationId: string | null;
  title: string;
  extraConfig: any;
  runtimeConfig: any;
}

async function loadProjects(): Promise<ProjectRow[]> {
  try {
    const rows = await db
      .select({
        slug: projects.slug,
        organizationId: projects.organizationId,
        title: projects.title,
        extraConfig: projects.extraConfig,
        runtimeConfig: projects.tenantRuntimeConfig,
      })
      .from(projects)
      .limit(1000);

    return rows.map((row) => ({
      slug: String(row.slug || '').toLowerCase(),
      organizationId: row.organizationId ? String(row.organizationId) : null,
      title: String(row.title || row.slug || ''),
      extraConfig: row.extraConfig || {},
      runtimeConfig: row.runtimeConfig || {},
    }));
  } catch (err: any) {
    console.warn('[InstagramWebhook] No se pudieron leer proyectos:', err?.message || err);
    return [];
  }
}

function projectIgUserId(row: ProjectRow): string {
  const community = (row.extraConfig as any)?.community || {};
  return String(
    process.env[`META_IG_USER_ID_${envSuffix(row.slug)}`] ||
      community.igUserId ||
      (row.runtimeConfig as any)?.secrets?.instagramUserId ||
      '',
  ).trim();
}

/**
 * Meta manda dos identificadores distintos para la misma cuenta:
 *   - `igUserId`     el de la API (graph.instagram.com/…/media)  → se usa para enviar
 *   - `webhookIgUserId` el que llega en `entry[0].id` de los webhooks (178414…)
 *
 * Se aceptan ambos para resolver el dueño; el envío sigue usando el de la API.
 */
function projectIgUserIdCandidates(row: ProjectRow): string[] {
  const community = (row.extraConfig as any)?.community || {};
  const runtime = (row.runtimeConfig as any)?.secrets || {};
  return [
    projectIgUserId(row),
    String(community.webhookIgUserId || '').trim(),
    String(community.instagramBusinessId || '').trim(),
    String(runtime.instagramBusinessId || '').trim(),
  ].filter(Boolean);
}

/**
 * Resuelve el tenant dueño de una cuenta de Instagram.
 *
 * Orden (el mismo espíritu que `resolveTenantByPhoneNumberId`):
 *   1. `tenant_social_integrations` conectada por el portal (metadato `igUserId`)
 *   2. `extraConfig.community.igUserId` del proyecto
 *   3. `META_IG_USER_ID_<SLUG>`
 *   4. cuenta de plataforma → `pandoras`
 *
 * Devuelve `null` si no hay dueño: la ruta responde 200 sin procesar (fail-closed
 * aguas abajo, para no romper la suscripción de Meta).
 */
export async function resolveInstagramIdentity(igUserId: string): Promise<InstagramIdentity | null> {
  const id = String(igUserId || '').trim();
  if (!id) return null;

  const rows = await loadProjects();
  const byOrg = new Map<string, ProjectRow>();
  for (const row of rows) {
    if (row.organizationId) byOrg.set(row.organizationId, row);
  }

  let tenant: ProjectRow | null = null;
  /** Id que usa la API de envío (graph.instagram.com/…/messages). */
  let sendIgUserId = '';

  // 1) Integración conectada desde el portal.
  try {
    const integrations = await db
      .select({
        tenantId: tenantSocialIntegrations.tenantId,
        metadata: tenantSocialIntegrations.metadata,
      })
      .from(tenantSocialIntegrations)
      .where(and(
        eq(tenantSocialIntegrations.channel, 'instagram'),
        eq(tenantSocialIntegrations.status, 'CONNECTED'),
      ))
      .limit(100);

    for (const integration of integrations) {
      const meta = (integration.metadata as Record<string, unknown> | null) ?? {};
      const candidates = [meta.igUserId, meta.instagramBusinessId, meta.webhookIgUserId]
        .map((value) => String(value || '').trim())
        .filter(Boolean);
      if (!candidates.includes(id)) continue;
      tenant = byOrg.get(String(integration.tenantId)) ?? null;
      if (tenant) {
        sendIgUserId = String(meta.igUserId || '').trim();
        break;
      }
    }
  } catch (err: any) {
    console.warn('[InstagramWebhook] Integraciones no disponibles:', err?.message || err);
  }

  // 2-3) Configuración del proyecto o variable de entorno por slug.
  if (!tenant) {
    tenant = rows.find((row) => projectIgUserIdCandidates(row).includes(id)) ?? null;
  }

  // 4) Cuenta de la plataforma.
  const platformIgId = (
    process.env.META_IG_USER_ID ||
    process.env.INSTAGRAM_USER_ID ||
    ''
  ).trim();

  const isPlatform = !tenant && platformIgId === id;
  if (!tenant && !isPlatform) return null;

  const tenantSlug = tenant?.slug || PLATFORM_SLUG;

  /**
   * El host no se adivina: un token de Facebook Login no funciona contra
   * `graph.instagram.com` (y al revés). Se resuelve por entorno o por el dato
   * del tenant, y el default es el camino de Instagram Login.
   */
  const community = (tenant?.extraConfig as any)?.community || {};
  const apiBase = String(
    (isPlatform
      ? process.env.META_IG_API_BASE
      : process.env[`META_IG_API_BASE_${envSuffix(tenantSlug)}`]) ||
      community.igApiBase ||
      GRAPH,
  ).replace(/\/$/, '');
  /**
   * Instagram Login firma los webhooks con el **Instagram app secret**, que en
   * Meta es distinto del app secret de Facebook (el que usa WhatsApp). Si se
   * reutilizara `META_APP_SECRET_<SLUG>` para ambos, conectar Instagram
   * rompería la validación de WhatsApp: por eso se busca primero el secreto
   * propio de Instagram y sólo después el compartido.
   */
  const secretCandidates = isPlatform
    ? ['META_APP_SECRET', 'WHATSAPP_APP_SECRET']
    : [`META_IG_APP_SECRET_${envSuffix(tenantSlug)}`, `META_APP_SECRET_${envSuffix(tenantSlug)}`];

  let secretEnvName: string = secretCandidates[0] ?? '';
  let appSecret = '';
  for (const name of secretCandidates) {
    const value = (process.env[name] || '').trim();
    if (value) {
      appSecret = value;
      secretEnvName = name;
      break;
    }
  }

  return {
    // Para enviar se usa el id de la API; el id del webhook queda en los logs.
    igUserId: sendIgUserId || id,
    tenantSlug,
    canonicalOrgId: tenant?.organizationId ?? null,
    apiBase,
    appSecret,
    secretSource: secretEnvName,
    isPlatform,
  };
}

/**
 * Palabra clave del tenant para entrar por DM/comentario.
 *
 * Orden: `extraConfig.community.keyword` → `COMMUNITY_DM_KEYWORD` → default del
 * parser (`SNARAI`). Otro tenant usa la suya sin tocar código.
 */
export async function resolveCommunityKeyword(tenantSlug: string): Promise<string | undefined> {
  const slug = String(tenantSlug || '').toLowerCase();
  const rows = await loadProjects();
  const row = rows.find((item) => item.slug === slug);
  const configured = String(((row?.extraConfig as any)?.community?.keyword) || '').trim();
  if (configured) return configured;
  const envKeyword = String(process.env.COMMUNITY_DM_KEYWORD || '').trim();
  return envKeyword || undefined;
}

/** Número de WhatsApp al que se manda a la persona (dato del tenant). */
export async function resolveCommunityWhatsAppNumber(tenantSlug: string): Promise<string | null> {
  const slug = String(tenantSlug || '').toLowerCase();
  const envNumber =
    process.env[`COMMUNITY_WHATSAPP_NUMBER_${envSuffix(slug)}`] ||
    process.env.COMMUNITY_WHATSAPP_NUMBER ||
    '';

  const rows = await loadProjects();
  const row = rows.find((item) => item.slug === slug);
  const community = (row?.extraConfig as any)?.community || {};
  const configured = String(community.whatsappNumber || '').trim();

  const number = String(configured || envNumber).replace(/[^\d]/g, '');
  return number || null;
}

/** Credenciales de envío del tenant: integración cifrada o entorno. */
export async function resolveInstagramCredentials(
  identity: Pick<InstagramIdentity, 'tenantSlug' | 'canonicalOrgId' | 'igUserId' | 'isPlatform' | 'apiBase'>,
): Promise<{ igUserId: string; accessToken: string; apiBase: string } | null> {
  const { tenantSlug, canonicalOrgId, igUserId, isPlatform } = identity;

  if (canonicalOrgId) {
    try {
      const [row] = await db
        .select({
          id: tenantSocialIntegrations.id,
          encryptedPayload: tenantSocialIntegrations.encryptedPayload,
        })
        .from(tenantSocialIntegrations)
        .where(and(
          eq(tenantSocialIntegrations.tenantId, canonicalOrgId),
          eq(tenantSocialIntegrations.channel, 'instagram'),
          eq(tenantSocialIntegrations.status, 'CONNECTED'),
        ))
        .limit(1);

      if (row?.encryptedPayload) {
        // Import puntual del vault: evita arrastrar el barrel completo al
        // compilar la ruta cuando no hay credenciales cifradas.
        const { channelVaultAdapter } = await import('@saasfly/hermes-core/src/channels/channel-vault.service');
        const decrypted = await channelVaultAdapter.decryptCredentials(
          canonicalOrgId,
          row.id,
          'instagram',
          row.encryptedPayload as any,
        );
        const creds = (decrypted?.credentials ?? {}) as Record<string, unknown>;
        const token = String(creds.accessToken || creds.pageAccessToken || '').trim();
        if (token) {
          return {
            igUserId: String(creds.igUserId || igUserId),
            accessToken: token,
            apiBase: String(creds.apiBase || identity.apiBase || GRAPH).replace(/\/$/, ''),
          };
        }
      }
    } catch (err: any) {
      console.warn('[InstagramWebhook] Credenciales cifradas no disponibles:', err?.message || err);
    }
  }

  const token = String(
    isPlatform
      ? process.env.META_IG_ACCESS_TOKEN || process.env.INSTAGRAM_ACCESS_TOKEN || ''
      : process.env[`META_IG_ACCESS_TOKEN_${envSuffix(tenantSlug)}`] || '',
  ).trim();

  if (!token) return null;

  return { igUserId, accessToken: token, apiBase: identity.apiBase };
}

// ─── Idempotencia ───────────────────────────────────────────────────────────

async function claimEvent(input: {
  canonicalOrgId: string;
  externalId: string;
  kind: 'comment' | 'message';
}): Promise<boolean> {
  try {
    const inserted = await db.insert(socialDmLog).values({
      id: `dm_${crypto.randomUUID()}`,
      canonicalOrgId: input.canonicalOrgId,
      network: 'instagram',
      externalId: input.externalId,
      kind: input.kind,
      status: 'PENDING',
    }).onConflictDoNothing().returning({ id: socialDmLog.id });

    return Array.isArray(inserted) && inserted.length > 0;
  } catch (err: any) {
    console.warn('[InstagramWebhook] No se pudo reclamar el evento:', err?.message || err);
    return false;
  }
}

async function finishEvent(externalId: string, status: string, detail?: string): Promise<void> {
  try {
    await db.update(socialDmLog)
      .set({ status: status.slice(0, 24), detail: detail ? detail.slice(0, 500) : null })
      .where(and(eq(socialDmLog.network, 'instagram'), eq(socialDmLog.externalId, externalId)));
  } catch {
    // El registro queda en PENDING: no se rompe la respuesta a Meta.
  }
}

// ─── Envío ──────────────────────────────────────────────────────────────────

/** Envía la respuesta privada (comentario) o el DM (mensaje). */
export async function sendInstagramReply(input: {
  apiBase: string;
  accessToken: string;
  igUserId: string;
  event: InstagramEvent;
  text: string;
  timeoutMs?: number;
}): Promise<void> {
  const recipient =
    input.event.kind === 'comment'
      ? { comment_id: input.event.externalId }
      : { id: input.event.senderId };

  if (input.event.kind === 'message' && !input.event.senderId) {
    throw new Error('DM sin remitente (sender.id ausente)');
  }

  const res = await fetch(`${input.apiBase}/${input.igUserId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${input.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ recipient, message: { text: input.text } }),
    cache: 'no-store',
    signal: AbortSignal.timeout(input.timeoutMs ?? 8000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Instagram ${res.status}: ${body.slice(0, 180)}`);
  }
}

/**
 * Responde en público al comentario (visible bajo el post).
 *
 * Es el acuse de recibo: quien comentó ve que la cuenta le contestó, y el DM
 * llega después. Si el tenant lo apaga o no hay credenciales, no se hace nada.
 */
export async function sendPublicCommentReply(input: {
  apiBase: string;
  accessToken: string;
  commentId: string;
  message: string;
  timeoutMs?: number;
}): Promise<void> {
  const res = await fetch(`${input.apiBase}/${input.commentId}/replies`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${input.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ message: input.message }),
    cache: 'no-store',
    signal: AbortSignal.timeout(input.timeoutMs ?? 8000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Instagram reply ${res.status}: ${body.slice(0, 180)}`);
  }
}

/**
 * Texto del acuse público. Configurable por tenant en
 * `extra_config.community.commentReply` (`false` lo apaga). Sin configuración,
 * se usa el mensaje de la marca.
 */
export async function resolveCommentReply(tenantSlug: string): Promise<string | null> {
  const rows = await loadProjects();
  const row = rows.find((item) => item.slug === String(tenantSlug || '').toLowerCase());
  const configured = (row?.extraConfig as any)?.community?.commentReply;

  if (configured === false) return null;
  if (typeof configured === 'string' && configured.trim()) return configured.trim();
  if (configured && typeof configured === 'object' && configured.enabled === false) return null;

  const slug = String(tenantSlug || '').toLowerCase();
  return slug === 'snarai'
    ? '¡Gracias por escribir! Te acabo de enviar un mensaje directo. Si no lo ves, revisa «Solicitudes» en tu bandeja. — Equipo de S\'Narai'
    : '¡Gracias por escribir! Te enviamos un mensaje directo en un momento.';
}
/**
 * Acuse público del comentario: se responde bajo el post con un mensaje corto
 * y se marca el evento para no repetirlo si Meta reentrega el webhook.
 */
async function ackCommentPublicly(
  identity: InstagramIdentity,
  event: InstagramEvent,
): Promise<boolean> {
  const claimKey = `${event.externalId}:reply`;
  const ownerKey = identity.canonicalOrgId || identity.tenantSlug;

  const claimed = await claimEvent({
    canonicalOrgId: ownerKey,
    externalId: claimKey,
    kind: 'comment',
  });
  if (!claimed) return false;

  const text = await resolveCommentReply(identity.tenantSlug);
  if (!text) {
    await finishEvent(claimKey, 'SKIPPED_DISABLED', 'acuse público desactivado');
    return false;
  }

  const credentials = await resolveInstagramCredentials(identity);
  if (!credentials) {
    await finishEvent(claimKey, 'SKIPPED_NO_CREDENTIALS', 'sin token de Instagram');
    return false;
  }

  try {
    await sendPublicCommentReply({ ...credentials, commentId: event.externalId, message: text });
    await finishEvent(claimKey, 'SENT', 'acuse público');
    return true;
  } catch (err: any) {
    await finishEvent(claimKey, 'FAILED', err?.message);
    return false;
  }
}

/**
 * Procesa un evento: keyword → respuesta privada con el enlace de WhatsApp.
 *
 * En comentarios se deja primero un **acuse público** (siempre), aunque el texto
 * no traiga la palabra clave: quien comentó tiene que ver que le contestaron.
 * El DM con el enlace sólo sale cuando la palabra clave está presente.
 */
export async function handleInstagramEvent(input: {
  identity: InstagramIdentity;
  event: InstagramEvent;
}): Promise<'SENT' | 'SKIPPED_NO_KEYWORD' | 'SKIPPED_NO_CREDENTIALS' | 'DUPLICATE' | 'FAILED'> {
  const { identity, event } = input;

  const keyword = await resolveCommunityKeyword(identity.tenantSlug);
  const match = parseDmKeyword(event.text, keyword);

  // Comentarios: acuse público siempre, antes de decidir si hay DM.
  if (event.kind === 'comment') {
    await ackCommentPublicly(identity, event);
  }

  if (!match.matched) return 'SKIPPED_NO_KEYWORD';

  const ownerKey = identity.canonicalOrgId || identity.tenantSlug;
  const claimed = await claimEvent({
    canonicalOrgId: ownerKey,
    externalId: event.externalId,
    kind: event.kind,
  });
  if (!claimed) return 'DUPLICATE';

  const credentials = await resolveInstagramCredentials(identity);
  if (!credentials) {
    await finishEvent(
      event.externalId,
      'SKIPPED_NO_CREDENTIALS',
      `sin token de Instagram para ${identity.tenantSlug} (${identity.isPlatform ? 'META_IG_ACCESS_TOKEN' : `META_IG_ACCESS_TOKEN_${envSuffix(identity.tenantSlug)}`})`,
    );
    return 'SKIPPED_NO_CREDENTIALS';
  }

  const whatsappNumber = await resolveCommunityWhatsAppNumber(identity.tenantSlug);
  if (!whatsappNumber) {
    await finishEvent(
      event.externalId,
      'SKIPPED_NO_CREDENTIALS',
      `sin número de WhatsApp para ${identity.tenantSlug}`,
    );
    return 'SKIPPED_NO_CREDENTIALS';
  }

  const rows = await loadProjects();
  const project = rows.find((row) => row.slug === identity.tenantSlug);


  const projectTitle = project?.title || identity.tenantSlug;
  const template = await resolveDmTemplate(identity.tenantSlug, event.mediaId);
  const text = template
    ? renderDmTemplate(template, {
        projectTitle,
        whatsappNumber,
        keyword: match.keyword,
        code: match.code,
        captureUrl: template.captureUrl,
      })
    : buildDmText({
        projectTitle,
        whatsappNumber,
        keyword: match.keyword,
        code: match.code,
      });

  try {
    await sendInstagramReply({ ...credentials, event, text });
    await finishEvent(event.externalId, 'SENT', `${event.kind} → ${event.externalId}`);
    return 'SENT';
  } catch (err: any) {
    await finishEvent(event.externalId, 'FAILED', err?.message);
    return 'FAILED';
  }
}

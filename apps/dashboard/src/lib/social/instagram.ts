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
import { and, eq, sql } from '@saasfly/db-core';
import { projects, socialDmLog, tenantSocialIntegrations } from '@saasfly/db-core/schema';
// Import directo (no el barrel de `@saasfly/hermes-core`): esta ruta compila más
// rápido y `dm-keyword` es puro (sin DB ni red).
import { parseDmKeyword } from '@saasfly/hermes-core/src/channels/dm-keyword';
import {
  COMMUNITY_DM_LINE_MARKER,
  extractDiscordInvite,
} from '@/lib/community/discord';
import { buildTrackedUrl, recordFunnelEvent } from '@/lib/marketing/funnel';

const GRAPH = 'https://graph.instagram.com/v21.0';
const PLATFORM_SLUG = 'pandoras';
const APP_BASE = (process.env.NEXT_PUBLIC_APP_URL || 'https://dash.pandoras.finance').replace(/\/+$/, '');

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
  /** Integración del portal que respalda la cuenta (si existe). */
  integrationId?: string | null;
  /** True si la credencial cifrada fue rechazada y requiere rotación. */
  needsReauth?: boolean;
}

// ─── Payload ────────────────────────────────────────────────────────────────

/** Extrae los eventos accionables de un payload de webhooks de Instagram. */
export function parseInstagramWebhook(body: any): ParsedWebhook {
  const entry = Array.isArray(body?.entry) ? body.entry[0] : null;
  const igUserId = entry?.id ? String(entry.id) : null;
  const selfId = igUserId ?? '';
  const events: InstagramEvent[] = [];

  for (const change of Array.isArray(entry?.changes) ? entry.changes : []) {
    const field = String(change?.field || '');
    const value = change?.value || {};

    if (field === 'comments' && value?.id) {
      // Meta también entrega los comentarios/respuestas que publica la propia
      // cuenta. Si no se filtran, el bot se responde a sí mismo en bucle.
      if (selfId && String(value.from?.id || '') === selfId) continue;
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
      if (selfId && String(value.sender?.id || '') === selfId) continue;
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
 * Se elige por el id del post que llega en el webhook (`value.media.id`), por
 * keyword (`HOJA`, `EXPEDIENTE`…) o por entregable (`D1`…`D8`).
 */
export interface DmTemplate {
  /**
   * Texto del mensaje. Admite {{project}}, {{wa}}, {{captureUrl}},
   * {{deliverableTitle}}, {{deliverableUrl}}, {{deliverableCode}} y {{keyword}}.
   *
   * Puede cerrar con un renglón «y si quieres entrar a la comunidad: <invitación>».
   * El renderizador lo reconoce y lo coloca **después** del relleno de correo,
   * sin importar dónde lo haya escrito quien editó la plantilla.
   */
  text: string;
  /** `link` agrega el enlace de WhatsApp; `none` deja la conversación en IG. */
  cta?: 'link' | 'none';
  /** Enlace de captura de correo del tenant (`extra_config.community.captureUrl`). */
  captureUrl?: string | null;
}

export interface CommunityDeliverable {
  code: string;
  title: string;
  slug: string | null;
  url: string | null;
  summary?: string | null;
}

export interface CommunityDmConfig {
  keyword: string;
  /** keyword normalizada (MAYÚSCULAS sin acento) → code de entregable */
  keywords: Record<string, string>;
  deliverables: Record<string, CommunityDeliverable>;
  mediaTemplates: Record<string, { text?: unknown; cta?: unknown }>;
  keywordTemplates: Record<string, { text?: unknown; cta?: unknown }>;
  deliverableTemplates: Record<string, { text?: unknown; cta?: unknown }>;
  captureUrl: string | null;
}

/** `AÑO` → `ANO`, `hoja` → `HOJA`. */
export function normalizeDmKeyword(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase();
}

/** Renglón de captura de correo dentro de la plantilla. */
const CAPTURE_LINE = 'o si prefieres, deja tu correo aquí y te lo mando:';

/** Sólo se acepta un enlace absoluto http(s); cualquier otra cosa cuenta como ausente. */
function safeCaptureUrl(value: unknown): string | null {
  const text = typeof value === 'string' ? value.trim() : '';
  return /^https?:\/\/\S+$/i.test(text) ? text : null;
}

function asTemplateRecord(value: unknown): Record<string, { text?: unknown; cta?: unknown }> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, { text?: unknown; cta?: unknown }>)
    : {};
}

/** Lee la configuración comunitaria desde `projects.extra_config.community`. */
function readCommunityConfig(row: ProjectRow | undefined): CommunityDmConfig {
  const community = ((row?.extraConfig as any)?.community ?? {}) as Record<string, unknown>;
  const rawKeywords = (community.keywords ?? {}) as Record<string, unknown>;
  const keywords: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawKeywords)) {
    const normalized = normalizeDmKeyword(key);
    if (typeof value === 'string' && value.trim()) keywords[normalized] = value.trim();
  }

  const rawDeliverables = (community.deliverables ?? {}) as Record<string, unknown>;
  const deliverables: Record<string, CommunityDeliverable> = {};
  for (const [code, entry] of Object.entries(rawDeliverables)) {
    const item = (entry ?? {}) as {
      title?: unknown;
      slug?: unknown;
      url?: unknown;
      pdfUrl?: unknown;
      summary?: unknown;
    };
    const normalizedCode = String(code || '').trim().toUpperCase();
    if (!normalizedCode) continue;
    deliverables[normalizedCode] = {
      code: normalizedCode,
      title: typeof item.title === 'string' && item.title.trim() ? item.title.trim() : normalizedCode,
      slug: typeof item.slug === 'string' && item.slug.trim() ? item.slug.trim() : null,
      url: safeCaptureUrl(item.url) ?? safeCaptureUrl(item.pdfUrl),
      summary: typeof item.summary === 'string' && item.summary.trim() ? item.summary.trim() : null,
    };
  }

  const rawKeywordTemplates = asTemplateRecord(community.dmTemplatesByKeyword);
  const keywordTemplates: Record<string, { text?: unknown; cta?: unknown }> = {};
  for (const [key, value] of Object.entries(rawKeywordTemplates)) {
    const normalized = normalizeDmKeyword(key);
    if (normalized) keywordTemplates[normalized] = value;
  }

  return {
    // `SNARAI` es el fallback histórico de ese tenant; otro tenant sin keyword
    // configurada no debe heredar la palabra de S'Narai.
    keyword: String(
      community.keyword ||
        process.env.COMMUNITY_DM_KEYWORD ||
        (row?.slug === 'snarai' ? 'SNARAI' : ''),
    ).trim(),
    keywords,
    deliverables,
    mediaTemplates: asTemplateRecord(community.dmTemplates),
    keywordTemplates,
    deliverableTemplates: asTemplateRecord(community.dmTemplatesByDeliverable),
    captureUrl: safeCaptureUrl(community.captureUrl),
  };
}

function templateFromEntry(
  entry: { text?: unknown; cta?: unknown } | undefined,
  fallbackCta: 'link' | 'none',
  captureUrl: string | null,
): DmTemplate | null {
  if (!entry || typeof entry.text !== 'string' || !entry.text.trim()) return null;
  return {
    text: entry.text,
    cta: entry.cta === 'none' ? 'none' : entry.cta === 'link' ? 'link' : fallbackCta,
    captureUrl,
  };
}

/**
 * Busca una plantilla por prioridad:
 *   1. plantilla por keyword (`dmTemplatesByKeyword`): `HOJA`, `EXPEDIENTE`…
 *   2. override por media id (posts viejos que ya tenían plantilla propia)
 *   3. plantilla por entregable (`dmTemplatesByDeliverable`): `SNARAI` legacy
 *      resuelto por la publicación (`media_id` → `deliverable_code`)
 *   4. `default`
 */
export function resolveDmTemplateFromConfig(
  config: CommunityDmConfig,
  mediaId: string | null | undefined,
  options: { keyword?: string | null; deliverableCode?: string | null } = {},
): DmTemplate | null {
  const keywordKey = normalizeDmKeyword(options.keyword);
  if (keywordKey) {
    const byKeyword = templateFromEntry(
      config.keywordTemplates[keywordKey] ?? config.keywordTemplates[options.keyword ?? ''],
      'none',
      config.captureUrl,
    );
    if (byKeyword) return byKeyword;
  }

  const mediaKey = String(mediaId || '').trim();
  if (mediaKey) {
    const media = templateFromEntry(config.mediaTemplates[mediaKey], 'link', config.captureUrl);
    if (media) return media;
  }

  const code = String(options.deliverableCode || '').trim().toUpperCase();
  if (code) {
    const byDeliverable = templateFromEntry(
      config.deliverableTemplates[code],
      'none',
      config.captureUrl,
    );
    if (byDeliverable) return byDeliverable;
  }

  return templateFromEntry(config.mediaTemplates.default, 'link', config.captureUrl);
}

export async function resolveDmTemplate(
  tenantSlug: string,
  mediaId: string | null | undefined,
  options: { keyword?: string | null; deliverableCode?: string | null } = {},
): Promise<DmTemplate | null> {
  const rows = await loadProjects();
  const row = rows.find((item) => item.slug === String(tenantSlug || '').toLowerCase());
  const config = readCommunityConfig(row);
  return resolveDmTemplateFromConfig(config, mediaId, options);
}

/** Configuración comunitaria resuelta de un tenant para los canales sociales (IG/FB). */
export async function resolveCommunityConfigForTenant(tenantSlug: string): Promise<{
  config: CommunityDmConfig;
  projectTitle: string;
  row: ProjectRow | undefined;
}> {
  const rows = await loadProjects();
  const row = rows.find((item) => item.slug === String(tenantSlug || '').toLowerCase());
  return {
    config: readCommunityConfig(row),
    projectTitle: String(row?.title || tenantSlug || 'Pandora\'s'),
    row,
  };
}

/**
 * Resuelve el entregable de un post de Camino A (keyword `SNARAI`) usando
 * `content_publications.media_id` como puente. Si la tabla/columnas aún no
 * existen o el post no está registrado, devuelve null y se usa el fallback.
 */
async function resolvePublicationPromise(mediaId: string | null | undefined): Promise<{
  series: string;
  promiseKeyword: string | null;
  deliverableCode: string | null;
} | null> {
  const key = String(mediaId || '').trim();
  if (!key) return null;
  try {
    const execute = (db as any).execute;
    if (typeof execute !== 'function') return null;
    const result = await execute(
      sql`select series, promise_keyword, deliverable_code
            from content_publications
           where media_id = ${key}
           limit 1`,
    );
    const row = Array.isArray(result) ? result[0] : result?.rows?.[0];
    if (!row) return null;
    return {
      series: String(row.series || ''),
      promiseKeyword: row.promise_keyword ? String(row.promise_keyword) : null,
      deliverableCode: row.deliverable_code ? String(row.deliverable_code) : null,
    };
  } catch {
    return null;
  }
}

export function matchCommunityKeyword(text: string, config: CommunityDmConfig): {
  matched: boolean;
  keyword: string;
  code: string | null;
  legacy: boolean;
} {
  const candidates: string[] = [];
  const legacy = normalizeDmKeyword(config.keyword);
  if (legacy) candidates.push(legacy);
  for (const key of Object.keys(config.keywords)) {
    if (key && !candidates.includes(key)) candidates.push(key);
  }
  for (const candidate of candidates) {
    const parsed = parseDmKeyword(text, candidate);
    if (!parsed.matched) continue;
    return {
      matched: true,
      keyword: normalizeDmKeyword(candidate),
      code: parsed.code,
      legacy: Boolean(legacy && normalizeDmKeyword(candidate) === legacy),
    };
  }
  return { matched: false, keyword: '', code: null, legacy: false };
}

function withCaptureContext(
  baseUrl: string | null,
  input: { deliverableCode?: string | null; keyword?: string | null },
): string | null {
  const safe = safeCaptureUrl(baseUrl);
  if (!safe) return null;
  try {
    const url = new URL(safe);
    if (input.deliverableCode) url.searchParams.set('d', input.deliverableCode);
    if (input.keyword) url.searchParams.set('src', `ig_${normalizeDmKeyword(input.keyword).toLowerCase()}`);
    return url.toString();
  } catch {
    return safe;
  }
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
    deliverableCode?: string | null;
    deliverableTitle?: string | null;
    deliverableUrl?: string | null;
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
    .replace(/\{\{captureUrl\}\}/g, captureUrl ?? '')
    .replace(/\{\{deliverableCode\}\}/g, context.deliverableCode ?? '')
    .replace(/\{\{deliverableTitle\}\}/g, context.deliverableTitle ?? '')
    .replace(/\{\{deliverableUrl\}\}/g, context.deliverableUrl ?? '')
    .replace(/\{\{keyword\}\}/g, context.keyword ?? '');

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
  const global = (
    process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN ||
    process.env.META_WEBHOOK_VERIFY_TOKEN ||
    process.env.FACEBOOK_WEBHOOK_VERIFY_TOKEN ||
    ''
  ).trim();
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
  let integrationId: string | null = null;
  let needsReauth = false;

  // 1) Integración conectada o que requiere reconexión desde el portal.
  try {
    const integrations = await db
      .select({
        id: tenantSocialIntegrations.id,
        tenantId: tenantSocialIntegrations.tenantId,
        status: tenantSocialIntegrations.status,
        metadata: tenantSocialIntegrations.metadata,
      })
      .from(tenantSocialIntegrations)
      .where(eq(tenantSocialIntegrations.channel, 'instagram'))
      .limit(100);

    for (const integration of integrations) {
      const status = String(integration.status ?? 'CONNECTED');
      if (status !== 'CONNECTED' && status !== 'NEEDS_REAUTH') continue;
      const meta = (integration.metadata as Record<string, unknown> | null) ?? {};
      const candidates = [meta.igUserId, meta.instagramBusinessId, meta.webhookIgUserId]
        .map((value) => String(value || '').trim())
        .filter(Boolean);
      if (!candidates.includes(id)) continue;
      tenant = byOrg.get(String(integration.tenantId)) ?? null;
      if (tenant) {
        integrationId = String(integration.id ?? '') || null;
        needsReauth = status === 'NEEDS_REAUTH';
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
    : tenantSlug === 'pandoras'
      ? ['META_IG_APP_SECRET_PANDORAS', 'PANDORAS_META_APP_SECRET', 'META_APP_SECRET_PANDORAS']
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
    integrationId,
    needsReauth,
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
  identity: Pick<
    InstagramIdentity,
    'tenantSlug' | 'canonicalOrgId' | 'igUserId' | 'isPlatform' | 'apiBase' | 'needsReauth'
  >,
): Promise<{ igUserId: string; accessToken: string; apiBase: string; integrationId?: string | null } | null> {
  const { tenantSlug, canonicalOrgId, igUserId, isPlatform } = identity;

  if (canonicalOrgId) {
    if (identity.needsReauth) {
      return null;
    }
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
            integrationId: row.id,
          };
        }
      }
    } catch (err: any) {
      console.warn('[InstagramWebhook] Credenciales cifradas no disponibles:', err?.message || err);
    }

    // Si el canal fue revocado o requiere reconexión, no se cae en silencio al
    // token de entorno: la capacidad queda apagada con error explícito.
    try {
      for (const status of ['NEEDS_REAUTH', 'REVOKED']) {
        const rows = await db
          .select({ id: tenantSocialIntegrations.id, status: tenantSocialIntegrations.status })
          .from(tenantSocialIntegrations)
          .where(and(
            eq(tenantSocialIntegrations.tenantId, canonicalOrgId),
            eq(tenantSocialIntegrations.channel, 'instagram'),
            eq(tenantSocialIntegrations.status, status),
          ))
          .limit(1);
        if (rows.some((row) => row.status === status)) return null;
      }
    } catch (err: any) {
      console.warn('[InstagramWebhook] Estado de integración no disponible:', err?.message || err);
    }
  }

  const token = String(
    isPlatform
      ? process.env.META_IG_ACCESS_TOKEN || process.env.INSTAGRAM_ACCESS_TOKEN || ''
      : process.env[`META_IG_ACCESS_TOKEN_${envSuffix(tenantSlug)}`] || '',
  ).trim();

  if (token) return { igUserId, accessToken: token, apiBase: identity.apiBase, integrationId: null };

  // Pandora's usa la Página de Facebook y el token de sistema; el mismo
  // resolvedor canónico del publicador deriva el page token y la cuenta IG.
  try {
    const { resolveInstagramPublisherCredentials } = await import('@/lib/content/instagram-credentials');
    const derived = await resolveInstagramPublisherCredentials(tenantSlug);
    if (derived) {
      return {
        igUserId: derived.igUserId || igUserId,
        accessToken: derived.token,
        apiBase: (derived.apiBase || identity.apiBase || GRAPH).replace(/\/$/, ''),
      };
    }
  } catch (err: any) {
    console.warn('[InstagramWebhook] No se pudieron derivar credenciales:', err?.message || err);
  }

  return null;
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

function isInstagramAuthError(message: string): boolean {
  return (
    /Instagram( reply)? (401|403)\b/i.test(message) ||
    /"code"\s*:\s*190\b/.test(message) ||
    /OAuthException|Error validating access token/i.test(message)
  );
}

async function markInstagramNeedsReauth(
  identity: InstagramIdentity,
  integrationId: string | null | undefined,
  message: string,
): Promise<void> {
  if (!identity.canonicalOrgId || !integrationId) return;
  try {
    const { tenantChannelService } = await import(
      '@saasfly/hermes-core/src/channels/tenant-channel.service'
    );
    await tenantChannelService.markChannelNeedsReauth(
      identity.canonicalOrgId,
      integrationId,
      message.slice(0, 120),
    );
  } catch (err: any) {
    console.warn('[InstagramWebhook] No se pudo marcar NEEDS_REAUTH:', err?.message || err);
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
    const message = err?.message || 'error';
    if (isInstagramAuthError(message)) {
      await markInstagramNeedsReauth(identity, credentials.integrationId, message);
      await finishEvent(claimKey, 'FAILED', `NEEDS_REAUTH: ${message}`);
      return false;
    }
    await finishEvent(claimKey, 'FAILED', message);
    return false;
  }
}

/**
 * Procesa un evento: keyword → entrega del entregable por DM → acuse público.
 *
 * Reglas:
 *  - Sin keyword no se manda DM ni acuse público (evita spam y el texto falso
 *    “te acabo de enviar un mensaje directo”).
 *  - Primero se reclama el evento (idempotencia); luego se valida credenciales,
 *    entregable y plantilla.
 *  - El acuse público solo se publica cuando el DM privado salió `SENT`.
 *  - `SNARAI` (Camino A) resuelve el entregable por `media_id` del post;
 *    `HOJA`, `EXPEDIENTE`, `AÑO`, `NIVEL`, `PLANO`, `OPERA`, `SALIDA`,
 *    `PREGUNTA` resuelven directo desde `community.keywords`.
 */
export async function handleInstagramEvent(input: {
  identity: InstagramIdentity;
  event: InstagramEvent;
}): Promise<
  | 'SENT'
  | 'SKIPPED_NO_KEYWORD'
  | 'SKIPPED_NO_CREDENTIALS'
  | 'SKIPPED_NO_DELIVERABLE'
  | 'SKIPPED_NEEDS_REAUTH'
  | 'DUPLICATE'
  | 'FAILED'
> {
  const { identity, event } = input;

  if (identity.needsReauth) {
    return 'SKIPPED_NEEDS_REAUTH';
  }

  const rows = await loadProjects();
  const project = rows.find((row) => row.slug === identity.tenantSlug);
  const config = readCommunityConfig(project);

  // Defensa extra contra auto-respuesta: el payload de Meta puede traer el id
  // de la API o el del webhook para la misma cuenta. Si el autor es la propia
  // cuenta, no se procesa (ni DM ni acuse), aunque el parser no lo haya visto.
  const community = ((project?.extraConfig as any)?.community ?? {}) as Record<string, unknown>;
  const selfIds = new Set(
    [
      identity.igUserId,
      community.igUserId,
      community.webhookIgUserId,
      community.instagramBusinessId,
    ]
      .map((value) => String(value || '').trim())
      .filter(Boolean),
  );
  if (event.senderId && selfIds.has(event.senderId)) return 'SKIPPED_NO_KEYWORD';

  const match = matchCommunityKeyword(event.text, config);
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

  const publication = match.legacy ? await resolvePublicationPromise(event.mediaId) : null;
  const fromPublication =
    publication?.deliverableCode ??
    (publication?.promiseKeyword
      ? config.keywords[normalizeDmKeyword(publication.promiseKeyword)] ?? null
      : null);
  const deliverableCode = match.legacy
    ? fromPublication ?? 'D2'
    : config.keywords[match.keyword] ?? publication?.deliverableCode ?? null;
  const deliverable = deliverableCode ? config.deliverables[deliverableCode] ?? null : null;

  const template = resolveDmTemplateFromConfig(config, event.mediaId, {
    keyword: match.keyword,
    deliverableCode,
  });

  const needsWhatsApp =
    !template || template.cta === 'link' || /\{\{wa\}\}/.test(template.text);
  const whatsappNumber = await resolveCommunityWhatsAppNumber(identity.tenantSlug);
  if (needsWhatsApp && !whatsappNumber) {
    await finishEvent(
      event.externalId,
      'SKIPPED_NO_CREDENTIALS',
      `sin número de WhatsApp para ${identity.tenantSlug}`,
    );
    return 'SKIPPED_NO_CREDENTIALS';
  }

  const usesDeliverableUrl = Boolean(template && /\{\{deliverableUrl\}\}/.test(template.text));
  if (usesDeliverableUrl && !deliverable?.url) {
    const detail = `sin URL pública para entregable ${deliverableCode ?? 'desconocido'} (keyword ${match.keyword})`;
    await finishEvent(event.externalId, 'SKIPPED_NO_DELIVERABLE', detail);
    try {
      const { reportSkippedDeliverable } = await import('@/lib/content/delivery-alerts');
      await reportSkippedDeliverable({
        orgId: ownerKey,
        network: 'instagram',
        keyword: match.keyword,
        code: deliverableCode,
        detail,
        externalId: event.externalId,
      });
    } catch (alertErr) {
      console.warn('[instagram] no se pudo alertar entregable faltante:', alertErr);
    }
    return 'SKIPPED_NO_DELIVERABLE';
  }

  const projectTitle = project?.title || identity.tenantSlug;
  const keywordSlug = String(match.keyword || '').trim().toLowerCase();
  const trackingParams = {
    utm_source: 'instagram_dm',
    utm_medium: 'dm',
    utm_campaign: `keyword_${keywordSlug}`,
    utm_content: event.externalId,
    src: `ig_${keywordSlug}`,
    ...(deliverableCode ? { d: deliverableCode } : {}),
  };
  const rawCaptureUrl = withCaptureContext(template?.captureUrl ?? config.captureUrl, {
    deliverableCode,
    keyword: match.keyword,
  });
  const captureUrl = rawCaptureUrl
    ? buildTrackedUrl(rawCaptureUrl, trackingParams) ?? rawCaptureUrl
    : null;

  // El DM siempre enlaza a una landing medible: si el entregable apunta a un
  // PDF directo (p. ej. keywords de Pandora's), se usa la landing `/r/<org>/<code>`
  // que muestra el PDF, el resumen y el formulario de captura.
  let trackedDeliverableUrl: string | null = deliverable?.url ?? null;
  if (trackedDeliverableUrl && deliverable && deliverableCode) {
    const isPdf =
      /\.pdf(\?|$)/i.test(trackedDeliverableUrl) ||
      /blob\.vercel-storage\.com/i.test(trackedDeliverableUrl);
    const isDashboardLanding = trackedDeliverableUrl.includes(`/r/${identity.tenantSlug}/`);
    const base = !isDashboardLanding && isPdf
      ? `${APP_BASE}/r/${encodeURIComponent(identity.tenantSlug)}/${encodeURIComponent(deliverableCode.toLowerCase())}`
      : trackedDeliverableUrl;
    trackedDeliverableUrl = buildTrackedUrl(base, trackingParams) ?? base;
  }

  const text = template
    ? renderDmTemplate(template, {
        projectTitle,
        whatsappNumber: whatsappNumber ?? '',
        keyword: match.keyword,
        code: match.code,
        captureUrl,
        deliverableCode,
        deliverableTitle: deliverable?.title ?? null,
        deliverableUrl: trackedDeliverableUrl,
      })
    : buildDmText({
        projectTitle,
        whatsappNumber: whatsappNumber ?? '',
        keyword: match.keyword,
        code: match.code,
      });

  try {
    await sendInstagramReply({ ...credentials, event, text });
    await finishEvent(
      event.externalId,
      'SENT',
      `${event.kind} → ${event.externalId} · ${match.keyword}${deliverableCode ? ` · ${deliverableCode}` : ''}`,
    );
    try {
      let landingPath: string | null = null;
      if (trackedDeliverableUrl) {
        try {
          landingPath = new URL(trackedDeliverableUrl).pathname;
        } catch {
          landingPath = null;
        }
      }
      await recordFunnelEvent({
        org: identity.tenantSlug,
        sessionId: `ig:${event.externalId}`,
        channel: 'instagram_dm',
        event: 'dm_sent',
        path: landingPath,
        deliverableCode,
        keyword: match.keyword,
        externalId: event.externalId,
        utmSource: 'instagram_dm',
        utmMedium: 'dm',
        utmCampaign: `keyword_${keywordSlug}`,
        utmContent: event.externalId,
        metadata: { kind: event.kind },
      });
    } catch (funnelErr) {
      console.error(
        '[InstagramWebhook] No se pudo registrar dm_sent en el embudo:',
        funnelErr instanceof Error ? funnelErr.message : funnelErr,
      );
    }
    // El acuse público va después del DM: nunca prometer un DM que no salió.
    if (event.kind === 'comment') {
      await ackCommentPublicly(identity, event);
    }
    return 'SENT';
  } catch (err: any) {
    const message = err?.message || 'error';
    if (isInstagramAuthError(message)) {
      await markInstagramNeedsReauth(identity, credentials.integrationId, message);
      await finishEvent(event.externalId, 'FAILED', `NEEDS_REAUTH: ${message}`);
      return 'FAILED';
    }
    await finishEvent(event.externalId, 'FAILED', message);
    return 'FAILED';
  }
}

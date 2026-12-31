import { directChannelPublisher } from '@saasfly/hermes-core';
import { getAdminPost, type BlogPostRow } from '@/lib/blog/posts';
import {
  claimNewsletterCampaign,
  countActiveEmailConsents,
  finishNewsletterCampaign,
  resolveActiveNewsletterIntegration,
  resolveNewsletterProject,
} from './store';

/**
 * 📰 Puente Blog → Newsletter
 *
 * Un post publicado se convierte en una edición de newsletter y se envía por el
 * canal Newsletter del tenant (Resend o SMTP, credencial cifrada en el vault).
 *
 * Invariantes:
 *  - Sólo posts `published` del org dueño (`resolveBlogScope` en la action).
 *  - Sólo a `email_consents` activos; la baja firmada la añade el publisher.
 *  - Si el tenant no tiene canal Newsletter conectado o no hay audiencia, falla
 *    explícito (`PROVIDER_NOT_CONFIGURED` / `NO_AUDIENCE`); no usa la llave de
 *    otro tenant ni inventa destinatarios.
 *  - Idempotente por (org, group_id, lang) vía `newsletter_campaigns`; un fallo
 *    previo se puede reintentar.
 */

const BLOG_SITE = (process.env.NEXT_PUBLIC_BLOG_SITE_URL || 'https://blog.pandoras.finance').replace(
  /\/+$/,
  '',
);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface BlogNewsletterEdition {
  subject: string;
  text: string;
  ctaUrl: string;
  ctaLabel: string;
  idempotencyKey: string;
  sourceKey: string;
}

export function stripMarkdownForEmail(markdown: string, maxChars = 1400): string {
  const text = String(markdown || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^[-*+]\s+/gm, '• ')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/[*_~`]+/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (text.length <= maxChars) return text;
  const cut = text.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 600 ? lastSpace : maxChars).trimEnd()}…`;
}

export function buildBlogNewsletter(post: BlogPostRow): BlogNewsletterEdition {
  const lang = post.lang === 'es' ? 'es' : 'en';
  const slug = encodeURIComponent(post.slug);
  const ctaUrl = `${BLOG_SITE}/${lang}/posts/${slug}?utm_source=newsletter&utm_medium=email&utm_campaign=blog-${slug}`;
  const summary = (post.summary || '').trim();
  const body = stripMarkdownForEmail(post.body_md);
  const text = summary && body ? `${summary}\n\n${body}` : summary || body || post.title;
  const groupId = post.group_id || post.id;
  return {
    subject: post.title,
    text,
    ctaUrl,
    ctaLabel: lang === 'es' ? 'Leer el artículo completo' : 'Read the full article',
    idempotencyKey: `blog-newsletter:${groupId}:${lang}:${post.id}`,
    sourceKey: `blog:${groupId}:${lang}`,
  };
}

export interface SendBlogNewsletterResult {
  success: boolean;
  message?: string;
  error?: string;
  campaignId?: string;
  recipientCount?: number;
  provider?: string;
}

export async function sendBlogPostAsNewsletter(input: {
  orgSlug: string;
  postId: string;
  actor: string;
  /** `true` cuando la acción la dispara una persona (botón admin); el cron requiere aprobación previa. */
  humanApproved?: boolean;
}): Promise<SendBlogNewsletterResult> {
  const orgSlug = String(input.orgSlug || '').trim().toLowerCase().replace(/^org_/, '');
  if (!orgSlug) return { success: false, error: 'VALIDATION_ERROR: organización inválida.' };
  if (!UUID_RE.test(input.postId)) {
    return { success: false, error: 'VALIDATION_ERROR: identificador de post inválido.' };
  }

  const post = await getAdminPost(orgSlug, input.postId);
  if (!post) return { success: false, error: 'NOT_FOUND: el post no existe en esta organización.' };
  if (post.status !== 'published') {
    return { success: false, error: 'VALIDATION_ERROR: publica el post antes de enviarlo como newsletter.' };
  }

  const project = await resolveNewsletterProject(orgSlug);
  if (!project) return { success: false, error: 'NOT_CONFIGURED: proyecto de la organización no encontrado.' };

  const recipientCount = await countActiveEmailConsents(orgSlug, project.organizationId);
  if (recipientCount === 0) {
    return {
      success: false,
      error:
        'NO_AUDIENCE: no hay suscriptores con consentimiento activo. Los lectores que se suscriban desde el blog aparecerán aquí.',
    };
  }

  // Gate de envío masivo: por encima del umbral, sólo se envía con aprobación
  // humana explícita (botón admin) o con una aprobación previa registrada
  // (p. ej. fecha programada por una persona). El cron no aprueba por sí solo.
  const { MASS_SEND_THRESHOLD, hasApprovedAction, recordActionEvent } = await import(
    "@/lib/governance/action-ledger"
  );
  if (recipientCount >= MASS_SEND_THRESHOLD && !input.humanApproved) {
    const scope = `blog:${post.id}`;
    const approved =
      (await hasApprovedAction({ orgId: orgSlug, actionType: "messaging.newsletter.send", resourceScope: scope })) ||
      (await hasApprovedAction({ orgId: orgSlug, actionType: "messaging.mass_send", resourceScope: orgSlug }));
    if (!approved) {
      await recordActionEvent({
        orgId: orgSlug,
        actionType: "messaging.newsletter.send",
        status: "PROPOSED",
        resourceScope: scope,
        proposedBy: input.actor,
        proposal: { postId: post.id, title: post.title, recipientCount, threshold: MASS_SEND_THRESHOLD },
      });
      return {
        success: false,
        error: `APPROVAL_REQUIRED: el envío a ${recipientCount} suscriptores supera el umbral (${MASS_SEND_THRESHOLD}) y requiere aprobación humana.`,
      };
    }
  } else if (input.humanApproved) {
    await recordActionEvent({
      orgId: orgSlug,
      actionType: "messaging.newsletter.send",
      status: "APPROVED",
      resourceScope: `blog:${post.id}`,
      proposedBy: input.actor,
      approvedBy: input.actor,
      proposal: { postId: post.id, title: post.title, recipientCount },
    });
  }

  const integration = await resolveActiveNewsletterIntegration(project.organizationId);
  if (!integration) {
    return {
      success: false,
      error: `PROVIDER_NOT_CONFIGURED: conecta un canal Newsletter (Resend o SMTP) en el Developer Hub de ${orgSlug}.`,
    };
  }

  const edition = buildBlogNewsletter(post);
  const claim = await claimNewsletterCampaign({
    orgSlug,
    source: 'blog_post',
    sourceKey: edition.sourceKey,
    subject: edition.subject,
    recipientCount,
    provider: integration.provider,
    integrationId: integration.id,
    actor: input.actor,
  });
  if (!claim.ok) {
    return {
      success: false,
      error: `${claim.reason}: ${claim.detail}`,
      recipientCount,
      provider: integration.provider,
    };
  }

  try {
    const receipt = await directChannelPublisher.publishToChannel(
      project.organizationId,
      integration.id,
      {
        text: edition.text,
        contentType: 'markdown',
        subject: edition.subject,
        ctaUrl: edition.ctaUrl,
        ctaLabel: edition.ctaLabel,
        idempotencyKey: edition.idempotencyKey,
      },
    );

    await finishNewsletterCampaign({
      campaignId: claim.campaignId,
      success: receipt.success,
      recipientCount,
      externalId: receipt.externalPostId ?? null,
      error: receipt.success ? null : receipt.errorMessage ?? 'Publish failed',
    });

    if (!receipt.success) {
      await recordActionEvent({
        orgId: orgSlug,
        actionType: "messaging.newsletter.send",
        status: "FAILED",
        resourceScope: `blog:${post.id}`,
        proposedBy: input.actor,
        approvedBy: input.humanApproved ? input.actor : undefined,
        result: { campaignId: claim.campaignId, error: receipt.errorMessage ?? 'Publish failed' },
      });
      return {
        success: false,
        error: `${receipt.errorCode ?? 'PROVIDER_ERROR'}: ${receipt.errorMessage ?? 'No se pudo enviar la newsletter.'}`,
        campaignId: claim.campaignId,
        recipientCount,
        provider: integration.provider,
      };
    }

    await recordActionEvent({
      orgId: orgSlug,
      actionType: "messaging.newsletter.send",
      status: "EXECUTED",
      resourceScope: `blog:${post.id}`,
      proposedBy: input.actor,
      approvedBy: input.humanApproved ? input.actor : undefined,
      result: { campaignId: claim.campaignId, recipientCount, provider: integration.provider },
    });

    return {
      success: true,
      message: `Newsletter enviada a ${recipientCount} suscriptor${recipientCount === 1 ? '' : 'es'} vía ${integration.provider}.`,
      campaignId: claim.campaignId,
      recipientCount,
      provider: integration.provider,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    await finishNewsletterCampaign({
      campaignId: claim.campaignId,
      success: false,
      recipientCount,
      error: message,
    });
    return {
      success: false,
      error: `INTERNAL_ERROR: ${message}`,
      campaignId: claim.campaignId,
      recipientCount,
      provider: integration.provider,
    };
  }
}

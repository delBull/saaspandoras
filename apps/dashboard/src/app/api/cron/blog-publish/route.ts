import { NextResponse, type NextRequest } from 'next/server';
import { publishDueScheduledPosts } from '@/lib/blog/posts';
import { sendBlogPostAsNewsletter } from '@/lib/newsletter/blog-bridge';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/**
 * `GET|POST /api/cron/blog-publish` — publica los borradores del blog con fecha
 * programada vencida y los envía como newsletter (idempotente por post/idioma).
 *
 * - Un borrador con `scheduled_for <= now()` y `skipped_at is null` pasa a
 *   `published` (fija `published_at` la primera vez).
 * - Si no hay audiencia o proveedor de newsletter, el post queda publicado y el
 *   envío se reporta como no realizado; no se revierte ni se inventa envío.
 * - `sendBlogPostAsNewsletter` es idempotente vía `newsletter_campaigns`: un
 *   reintento no duplica correos.
 */
async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? '';
  const bootstrap = process.env.X_BOOTSTRAP_KEY ?? '';
  const header = req.headers.get('authorization') ?? '';
  const key = req.nextUrl.searchParams.get('key') ?? '';
  const authorized =
    (secret && (header === `Bearer ${secret}` || key === secret)) || (bootstrap && key === bootstrap);
  if (!authorized) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const published = await publishDueScheduledPosts();
    const results: Array<{
      postId: string;
      org: string;
      title: string;
      newsletterSent: boolean;
      newsletterMessage: string | null;
    }> = [];

    for (const post of published) {
      let newsletterSent = false;
      let newsletterMessage: string | null = null;
      try {
        const nl = await sendBlogPostAsNewsletter({
          orgSlug: post.orgId,
          postId: post.id,
          actor: 'cron:blog-publish',
        });
        newsletterSent = nl.success;
        newsletterMessage = nl.success ? nl.message ?? null : nl.error ?? null;
        if (!nl.success) {
          const nonFatal = /^(NO_AUDIENCE|PROVIDER_NOT_CONFIGURED|ALREADY_SENT|IN_PROGRESS)/.test(
            nl.error ?? '',
          );
          if (!nonFatal) {
            console.error('[cron/blog-publish] newsletter error:', post.id, nl.error);
          }
        }
      } catch (error) {
        newsletterMessage = error instanceof Error ? error.message : 'error';
        console.error('[cron/blog-publish] newsletter exception:', post.id, newsletterMessage);
      }
      results.push({
        postId: post.id,
        org: post.orgId,
        title: post.title,
        newsletterSent,
        newsletterMessage,
      });
    }

    return NextResponse.json({ ok: true, published: published.length, results });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[cron/blog-publish]', message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;

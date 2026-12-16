import { NextResponse, type NextRequest } from 'next/server';
import { BLOG_DEFAULT_LANG, getPublishedPost, isBlogLanguage } from '@/lib/blog/posts';
import { blogCorsHeaders } from '@/lib/blog/cors';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * `GET /api/blog/posts/[slug]?org=pandoras&lang=es` — un post publicado
 * completo en ese idioma (default `en`).
 *
 * Sin auth. Sólo `status = 'published'`: un borrador responde 404 igual que un
 * slug inexistente. Si el post existe en el otro idioma pero no en el pedido,
 * la API responde 404 y el blog hace el fallback con aviso (nunca 404 visible).
 * Errores de DB responden 500 explícito.
 */
export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: blogCorsHeaders(req) });
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const cors = blogCorsHeaders(req);
  const org = normalizeOrgSlug(req.nextUrl.searchParams.get('org') || 'pandoras');
  const rawLang = req.nextUrl.searchParams.get('lang');
  const lang = rawLang === null || rawLang === '' ? BLOG_DEFAULT_LANG : rawLang;
  const { slug } = await params;

  if (!slug || slug.length > 200 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404, headers: cors });
  }
  if (!isBlogLanguage(lang)) {
    return NextResponse.json(
      { error: 'INVALID_LANG', detail: 'lang debe ser "en" o "es".' },
      { status: 400, headers: cors },
    );
  }

  try {
    const post = await getPublishedPost(org, slug, lang);
    if (!post) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404, headers: cors });
    }
    return NextResponse.json(post, {
      headers: { ...cors, 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'error';
    console.error('[api/blog/posts/[slug]]', message);
    return NextResponse.json(
      { error: 'UNAVAILABLE', detail: message },
      { status: 500, headers: cors },
    );
  }
}

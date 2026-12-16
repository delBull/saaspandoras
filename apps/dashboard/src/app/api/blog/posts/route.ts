import { NextResponse, type NextRequest } from 'next/server';
import { BLOG_DEFAULT_LANG, isBlogLanguage, listPublishedPosts } from '@/lib/blog/posts';
import { blogCorsHeaders } from '@/lib/blog/cors';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * `GET /api/blog/posts?org=pandoras&lang=es` — lista pública de posts
 * publicados en ese idioma (default `en`).
 *
 * Sin auth: es lectura pública del blog. Sólo salen filas `status = 'published'`.
 * CORS abierto a blog.pandoras.finance y localhost:4321 (ver lib/blog/cors).
 * Un idioma inválido responde 400 explícito; un fallo de DB, 500 explícito.
 */
function orgOf(req: NextRequest): string {
  return normalizeOrgSlug(req.nextUrl.searchParams.get('org') || 'pandoras');
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: blogCorsHeaders(req) });
}

export async function GET(req: NextRequest) {
  const cors = blogCorsHeaders(req);
  const org = orgOf(req);
  const rawLang = req.nextUrl.searchParams.get('lang');
  const lang = rawLang === null || rawLang === '' ? BLOG_DEFAULT_LANG : rawLang;
  if (!isBlogLanguage(lang)) {
    return NextResponse.json(
      { error: 'INVALID_LANG', detail: 'lang debe ser "en" o "es".' },
      { status: 400, headers: cors },
    );
  }
  try {
    const posts = await listPublishedPosts(org, lang);
    return NextResponse.json(posts, {
      headers: { ...cors, 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'error';
    console.error('[api/blog/posts]', message);
    return NextResponse.json(
      { error: 'UNAVAILABLE', detail: message },
      { status: 500, headers: cors },
    );
  }
}

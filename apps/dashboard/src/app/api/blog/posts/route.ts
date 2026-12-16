import { NextResponse, type NextRequest } from 'next/server';
import { listPublishedPosts } from '@/lib/blog/posts';
import { blogCorsHeaders } from '@/lib/blog/cors';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * `GET /api/blog/posts?org=pandoras` — lista pública de posts publicados.
 *
 * Sin auth: es lectura pública del blog. Sólo salen filas `status = 'published'`.
 * CORS abierto a blog.pandoras.finance y localhost:4321 (ver lib/blog/cors).
 * Un fallo de DB devuelve 500 explícito; nunca una lista vacía disfrazada.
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
  try {
    const posts = await listPublishedPosts(org);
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

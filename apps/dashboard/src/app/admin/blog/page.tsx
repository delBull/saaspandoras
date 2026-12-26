import React from 'react';
import { AdminAccessGate } from '../AdminAccessGate';
import { resolveBlogScope } from '@/lib/blog/scope';
import { listAdminPosts, type BlogPostRow } from '@/lib/blog/posts';
import { ContentRunwayPanel } from '@/components/content/ContentRunwayPanel';
import BlogAdminClient from './BlogAdminClient';

export const dynamic = 'force-dynamic';

/**
 * `/admin/blog` — administración del blog de blog.pandoras.finance.
 *
 * Esta pantalla escribe en `blog_posts` (la fuente de verdad del blog). El blog
 * lee la API pública `/api/blog/posts` en runtime. Es de Pandora's general, no
 * de un tenant: la organización la fija `resolveBlogScope()`, nunca la URL.
 */
export default async function AdminBlogPage() {
  const scope = await resolveBlogScope();
  if (!scope.ok) return <AdminAccessGate reason={scope.reason} />;

  let posts: BlogPostRow[] = [];
  let error: string | null = null;
  try {
    posts = await listAdminPosts(scope.orgId);
  } catch (err) {
    // Un fallo de lectura no es «no hay posts»: se dice qué pasó.
    error = err instanceof Error ? err.message : 'UNAVAILABLE';
    console.error('[admin/blog]', error);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 font-sans sm:p-6 md:p-8">
      <header className="space-y-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C5A059]">
          Blog · {scope.orgId}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Posts de blog.pandoras.finance
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
          {posts.length === 0
            ? 'Todavía no hay posts.'
            : `${posts.length} post${posts.length === 1 ? '' : 's'} en la tabla: ${
                posts.filter((p) => p.status === 'published').length
              } publicado${posts.filter((p) => p.status === 'published').length === 1 ? '' : 's'}.`}
        </p>
      </header>

      {/* Bloque plegable: qué es y cómo funciona. */}
      <details className="group rounded-2xl border border-white/10 bg-[#09090D] open:border-[#C5A059]/30">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm text-zinc-200 hover:text-white">
          <span className="font-medium">¿Qué es esto?</span>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500 group-open:text-[#C5A059]">
            abrir / cerrar
          </span>
        </summary>
        <div className="space-y-2 border-t border-white/5 px-5 py-5 text-sm leading-relaxed text-zinc-300">
          <p>Publica en blog.pandoras.finance sin tocar archivos.</p>
          <p>Escribes aquí, guardas como borrador o publicas. El blog lee de esta tabla.</p>
          <p>Borrar un post lo saca del blog; los borradores no son visibles al público.</p>
        </div>
      </details>

      <ContentRunwayPanel org={scope.orgId} variant="admin" />

      {error && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 font-mono text-xs text-rose-200">
          UNAVAILABLE · no se pudo leer la tabla de posts: {error}
        </div>
      )}

      {!error && <BlogAdminClient initialPosts={posts} />}
    </div>
  );
}

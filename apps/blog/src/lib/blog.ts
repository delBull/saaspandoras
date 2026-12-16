/**
 * Fuente de datos del blog.
 *
 * La fuente de verdad es la tabla `blog_posts` del dashboard, expuesta en
 * `GET /api/blog/posts`. Los tres markdown de `src/archive/posts` quedan como
 * respaldo/archivo: si la API no responde (red caída, 5xx, timeout, JSON
 * inválido), la portada y el post muestran esos locales y lo dicen de forma
 * explícita. Un 404 de la API no es una caída: significa que el post no está
 * publicado (o se borró) y se respeta.
 */

const rawArchive = import.meta.glob('../archive/posts/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export type BlogPostSummary = {
  slug: string;
  title: string;
  summary: string | null;
  published_at: string | null;
  author: string;
};

export type BlogPost = BlogPostSummary & {
  body_md: string;
};

export type PostsResult = {
  posts: BlogPostSummary[];
  source: 'api' | 'fallback';
  error?: string;
};

export type PostResult = {
  post: BlogPost | null;
  source: 'api' | 'fallback' | 'none';
  error?: string;
};

const API_BASE = (
  import.meta.env.PUBLIC_BLOG_API || 'https://dash.pandoras.finance'
).replace(/\/+$/, '');
const BLOG_ORG = 'pandoras';

function parseLocalMarkdown(raw: string): {
  frontmatter: Record<string, string>;
  body: string;
} {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { frontmatter: {}, body: raw.trim() };
  const frontmatter: Record<string, string> = {};
  for (const line of match[1]!.split(/\r?\n/)) {
    const index = line.indexOf(':');
    if (index < 0) continue;
    const key = line.slice(0, index).trim();
    let value = line.slice(index + 1).trim();
    if (value.startsWith('"') && value.endsWith('"')) {
      try {
        value = JSON.parse(value);
      } catch {
        // Se queda con el valor sin comillas.
      }
    }
    frontmatter[key] = value;
  }
  return { frontmatter, body: match[2]!.trim() };
}

function localPosts(): BlogPost[] {
  return Object.entries(rawArchive)
    .map(([path, raw]) => {
      const slug = path.split('/').pop()!.replace(/\.md$/, '');
      const { frontmatter, body } = parseLocalMarkdown(raw);
      return {
        slug,
        title: frontmatter.title ?? slug,
        summary: frontmatter.summary ?? null,
        published_at: frontmatter.date ?? null,
        author: frontmatter.author ?? 'Marco Del Toro',
        body_md: body,
      };
    })
    .sort((a, b) => {
      const dateA = a.published_at ?? '';
      const dateB = b.published_at ?? '';
      if (dateA !== dateB) return dateB.localeCompare(dateA);
      return a.slug.localeCompare(b.slug);
    });
}

function localSummaries(): BlogPostSummary[] {
  return localPosts().map(({ slug, title, summary, published_at, author }) => ({
    slug,
    title,
    summary,
    published_at,
    author,
  }));
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'error desconocido';
}

export async function fetchPosts(): Promise<PostsResult> {
  try {
    const res = await fetch(`${API_BASE}/api/blog/posts?org=${BLOG_ORG}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    const list = Array.isArray(data)
      ? data
      : data && typeof data === 'object' && Array.isArray((data as { posts?: unknown }).posts)
        ? (data as { posts: unknown[] }).posts
        : null;
    if (!list) throw new Error('respuesta inválida de la API');
    return { posts: list as BlogPostSummary[], source: 'api' };
  } catch (error) {
    const message = errorMessage(error);
    console.error('[blog] API no disponible, usando posts locales:', message);
    return { posts: localSummaries(), source: 'fallback', error: message };
  }
}

export async function fetchPost(slug: string): Promise<PostResult> {
  try {
    const res = await fetch(
      `${API_BASE}/api/blog/posts/${encodeURIComponent(slug)}?org=${BLOG_ORG}`,
      {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
      },
    );
    if (res.status === 404) return { post: null, source: 'none' };
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as BlogPost;
    if (!data || typeof data.slug !== 'string' || typeof data.body_md !== 'string') {
      throw new Error('respuesta inválida de la API');
    }
    return { post: data, source: 'api' };
  } catch (error) {
    const message = errorMessage(error);
    console.error('[blog] API no disponible, buscando post local:', message);
    const local = localPosts().find((post) => post.slug === slug) ?? null;
    if (!local) return { post: null, source: 'none', error: message };
    return { post: local, source: 'fallback', error: message };
  }
}

let rendererPromise: Promise<{
  render: (content: string) => Promise<{ code: string }>;
}> | null = null;

/** Renderiza markdown con el mismo procesador que usa Astro (Sätteri). */
export async function renderMarkdown(markdown: string): Promise<string> {
  if (!rendererPromise) {
    rendererPromise = import('@astrojs/markdown-satteri').then(({ createSatteriMarkdownProcessor }) =>
      createSatteriMarkdownProcessor(),
    );
  }
  const renderer = await rendererPromise;
  const result = await renderer.render(markdown);
  return result.code;
}

export function fallbackNotice(error?: string): string {
  const detail = error ? ` (${error})` : '';
  return `The blog API is unavailable${detail}. Showing the local fallback posts.`;
}

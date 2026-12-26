/**
 * Fuente de datos del blog.
 *
 * La fuente de verdad es la tabla `blog_posts` del dashboard, expuesta en
 * `GET /api/blog/posts?lang=`. Los tres markdown de `src/archive/posts` quedan
 * como respaldo/archivo (en inglés): si la API no responde (red caída, 5xx,
 * timeout, JSON inválido), la portada y el post muestran esos locales y lo
 * dicen de forma explícita. Un 404 de la API no es una caída: significa que el
 * post no está publicado en ese idioma (o se borró). En ese caso se busca el
 * otro idioma y la página lo avisa; nunca se muestra un 404 si existe en el
 * otro idioma.
 */

const rawArchive = import.meta.glob('../archive/posts/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export type BlogLang = 'en' | 'es';
export const BLOG_LANGS: readonly BlogLang[] = ['en', 'es'] as const;

export function isBlogLang(value: unknown): value is BlogLang {
  return value === 'en' || value === 'es';
}

export function otherLang(lang: BlogLang): BlogLang {
  return lang === 'en' ? 'es' : 'en';
}

export type BlogPostSummary = {
  slug: string;
  title: string;
  summary: string | null;
  published_at: string | null;
  author: string;
  lang: BlogLang;
};

export type BlogPost = BlogPostSummary & {
  body_md: string;
};

export type PostsResult = {
  posts: BlogPostSummary[];
  source: 'api' | 'fallback';
  error?: string;
};

export type LocalizedPostsResult = PostsResult & {
  requestedLang: BlogLang;
  languageFallback: boolean;
};

export type PostResult = {
  post: BlogPost | null;
  source: 'api' | 'fallback' | 'none';
  error?: string;
};

export type LocalizedPostResult = PostResult & {
  requestedLang: BlogLang;
  postLang: BlogLang | null;
  languageFallback: boolean;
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
        lang: 'en' as const,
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
  return localPosts().map(({ slug, title, summary, published_at, author, lang }) => ({
    slug,
    title,
    summary,
    published_at,
    author,
    lang,
  }));
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'error desconocido';
}

function normalizeSummary(raw: unknown): BlogPostSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.slug !== 'string' || typeof item.title !== 'string') return null;
  return {
    slug: item.slug,
    title: item.title,
    summary: typeof item.summary === 'string' ? item.summary : null,
    published_at: typeof item.published_at === 'string' ? item.published_at : null,
    author: typeof item.author === 'string' ? item.author : 'Marco Del Toro',
    // Si la API no manda idioma es la API antigua: todo era inglés.
    lang: isBlogLang(item.lang) ? item.lang : 'en',
  };
}

export async function fetchPosts(lang: BlogLang = 'en'): Promise<PostsResult> {
  try {
    const res = await fetch(`${API_BASE}/api/blog/posts?org=${BLOG_ORG}&lang=${lang}`, {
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
    const posts = list
      .map((item) => normalizeSummary(item))
      .filter((item): item is BlogPostSummary => item !== null);
    return { posts, source: 'api' };
  } catch (error) {
    const message = errorMessage(error);
    console.error('[blog] API no disponible, usando posts locales:', message);
    return { posts: localSummaries(), source: 'fallback', error: message };
  }
}

export async function fetchPost(slug: string, lang: BlogLang = 'en'): Promise<PostResult> {
  try {
    const res = await fetch(
      `${API_BASE}/api/blog/posts/${encodeURIComponent(slug)}?org=${BLOG_ORG}&lang=${lang}`,
      {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
      },
    );
    if (res.status === 404) return { post: null, source: 'none' };
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Partial<BlogPost>;
    if (!data || typeof data.slug !== 'string' || typeof data.body_md !== 'string') {
      throw new Error('respuesta inválida de la API');
    }
    const post: BlogPost = {
      slug: data.slug,
      title: typeof data.title === 'string' ? data.title : data.slug,
      summary: typeof data.summary === 'string' ? data.summary : null,
      published_at: typeof data.published_at === 'string' ? data.published_at : null,
      author: typeof data.author === 'string' ? data.author : 'Marco Del Toro',
      // Si la API no manda idioma es la API antigua: todo era inglés.
      lang: isBlogLang(data.lang) ? data.lang : 'en',
      body_md: data.body_md,
    };
    return { post, source: 'api' };
  } catch (error) {
    const message = errorMessage(error);
    console.error('[blog] API no disponible, buscando post local:', message);
    const local = localPosts().find((post) => post.slug === slug) ?? null;
    if (!local) return { post: null, source: 'none', error: message };
    return { post: local, source: 'fallback', error: message };
  }
}

/** Lista del idioma pedido; si no hay piezas en ese idioma, muestra el otro con aviso. */
export async function fetchLocalizedPosts(lang: BlogLang): Promise<LocalizedPostsResult> {
  const primary = await fetchPosts(lang);
  if (primary.source === 'fallback') {
    return { ...primary, requestedLang: lang, languageFallback: lang !== 'en' };
  }
  if (primary.posts.length === 0) {
    const secondary = await fetchPosts(otherLang(lang));
    if (secondary.source === 'api' && secondary.posts.length > 0) {
      return { ...secondary, requestedLang: lang, languageFallback: true };
    }
  }
  return { ...primary, requestedLang: lang, languageFallback: false };
}

/** Post en el idioma pedido; si sólo existe en el otro, lo devuelve con aviso. */
export async function fetchLocalizedPost(
  slug: string,
  lang: BlogLang,
): Promise<LocalizedPostResult> {
  const primary = await fetchPost(slug, lang);
  if (primary.post) {
    const postLang = primary.post.lang;
    return {
      ...primary,
      requestedLang: lang,
      postLang,
      languageFallback: postLang !== lang,
    };
  }
  // 404 real de la API (no caída): probar el otro idioma antes de dar 404.
  if (primary.source === 'none' && !primary.error) {
    const other = otherLang(lang);
    const secondary = await fetchPost(slug, other);
    if (secondary.post) {
      const postLang = secondary.post.lang;
      return {
        ...secondary,
        requestedLang: lang,
        postLang,
        languageFallback: postLang !== lang,
      };
    }
  }
  return { ...primary, requestedLang: lang, postLang: null, languageFallback: false };
}

/** Renderiza markdown con `marked` (JS puro, sin binding nativo). */
export async function renderMarkdown(markdown: string): Promise<string> {
  const { marked } = await import('marked');
  const html = await marked.parse(markdown ?? '', { gfm: true, breaks: false });
  return html as string;
}

export function fallbackNotice(error?: string): string {
  const detail = error ? ` (${error})` : '';
  return `The blog API is unavailable${detail}. Showing the local fallback posts.`;
}

export function languageFallbackNotice(args: {
  requestedLang: BlogLang;
  actualLang: BlogLang;
  scope: 'post' | 'list';
}): string {
  const { requestedLang, actualLang, scope } = args;
  if (requestedLang === 'es' && actualLang === 'en') {
    return scope === 'post'
      ? 'Este post solo está en inglés.'
      : 'Se muestran los posts en inglés.';
  }
  if (requestedLang === 'en' && actualLang === 'es') {
    return scope === 'post'
      ? 'This post is only available in Spanish.'
      : 'Showing the Spanish posts.';
  }
  return '';
}

export const SITE_URL = 'https://blog.pandoras.finance';

export function uiCopy(lang: BlogLang) {
  return lang === 'es'
    ? {
        description: 'Notas sobre coste de infraestructura, límites de datos y medición.',
        heading: 'Notas sobre coste de infraestructura, límites de datos y medición.',
        subheading: 'Lo que tuve que medir yo mismo para creerlo.',
        empty: 'Todavía no hay posts publicados.',
        footer: 'Sin rastreadores, sin cookies. Newsletter sólo si tú lo pides.',
        contact: 'Contacto',
        notFoundTitle: 'Post no encontrado',
        notFoundBody: 'Este post no está publicado o no existe o no está disponible en este idioma.',
        back: 'Volver a todos los posts',
        locale: 'es-MX',
      }
    : {
        description: 'Notes on infrastructure cost, data boundaries and measurement.',
        heading: 'Notes on infrastructure cost, data boundaries and measurement.',
        subheading: 'What I had to measure myself to believe.',
        empty: 'No posts published yet.',
        footer: 'No trackers, no cookies. Newsletter only if you ask for it.',
        contact: 'Contact',
        notFoundTitle: 'Post not found',
        notFoundBody: 'This post is not published or does not exist.',
        back: 'Back to all posts',
        locale: 'en-US',
      };
}

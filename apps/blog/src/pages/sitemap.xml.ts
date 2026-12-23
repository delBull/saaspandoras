import type { APIRoute } from 'astro';
import { BLOG_LANGS, SITE_URL, fetchPosts } from '../lib/blog';

/** Sitemap dinámico del blog: portada por idioma + posts publicados. */
export const GET: APIRoute = async () => {
  const urls: string[] = [];
  for (const lang of BLOG_LANGS) {
    urls.push(`${SITE_URL}/${lang}/`);
    try {
      const result = await fetchPosts(lang);
      if (result.source === 'api') {
        for (const post of result.posts) {
          if (post.lang !== lang) continue;
          urls.push(`${SITE_URL}/${lang}/posts/${encodeURIComponent(post.slug)}`);
        }
      }
    } catch {
      // Sin API no se inventan URLs de posts; el sitemap conserva la portada.
    }
  }
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((url) => `  <url><loc>${url}</loc></url>`)
    .join('\n')}\n</urlset>\n`;
  return new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};

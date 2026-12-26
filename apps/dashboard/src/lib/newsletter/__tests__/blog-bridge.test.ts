import { describe, expect, it } from 'vitest';
import { buildBlogNewsletter, stripMarkdownForEmail } from '../blog-bridge';
import type { BlogPostRow } from '@/lib/blog/posts';

function post(overrides: Partial<BlogPostRow> = {}): BlogPostRow {
  return {
    id: '11111111-2222-4333-8444-555555555555',
    canonical_org_id: 'pandoras',
    slug: 'consentimiento-no-es-una-casilla',
    title: 'Consentimiento no es una casilla',
    summary: 'Resumen del post',
    body_md: '# Título\n\nPrimer párrafo con **negritas** y [enlace](https://example.com).\n\n- uno\n- dos',
    author: 'Marco Del Toro',
    status: 'published',
    lang: 'es',
    group_id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
    translation_of: null,
    translated_auto: false,
    published_at: '2026-12-26',
    created_by: null,
    created_at: null,
    updated_at: null,
    ...overrides,
  };
}

describe('Newsletter · puente blog', () => {
  it('limpia markdown y arma la edición con URL del blog + UTM y CTA en español', () => {
    const edition = buildBlogNewsletter(post());
    expect(edition.subject).toBe('Consentimiento no es una casilla');
    expect(edition.ctaUrl).toContain('https://blog.pandoras.finance/es/posts/consentimiento-no-es-una-casilla');
    expect(edition.ctaUrl).toContain('utm_source=newsletter');
    expect(edition.ctaLabel).toBe('Leer el artículo completo');
    expect(edition.text).toContain('Resumen del post');
    expect(edition.text).toContain('Primer párrafo con negritas y enlace (https://example.com).');
    expect(edition.text).not.toContain('# Título');
    expect(edition.idempotencyKey).toBe(
      'blog-newsletter:aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee:es:11111111-2222-4333-8444-555555555555',
    );
    expect(edition.sourceKey).toBe('blog:aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee:es');
  });

  it('usa CTA en inglés y respeta el límite de caracteres', () => {
    const edition = buildBlogNewsletter(
      post({
        lang: 'en',
        body_md: 'word '.repeat(1000),
        summary: null,
      }),
    );
    expect(edition.ctaLabel).toBe('Read the full article');
    expect(edition.ctaUrl).toContain('/en/posts/');
    expect(edition.text.length).toBeLessThanOrEqual(1401);
    expect(edition.text.endsWith('…')).toBe(true);
  });

  it('stripMarkdownForEmail elimina HTML y fences de código', () => {
    const clean = stripMarkdownForEmail('<script>alert(1)</script>\n\n```js\nconst a = 1;\n```\n\nHola *mundo*');
    expect(clean).not.toContain('<script>');
    expect(clean).not.toContain('const a');
    expect(clean).toContain('Hola mundo');
  });
});

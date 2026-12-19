import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { siteConfig } from "~/config/site";
import { AEO_SLUGS, getAeoArticle } from "~/lib/content/aeo-articles";

type PageProps = {
  params: Promise<{ lang: string; slug: string }>;
};

export function generateStaticParams() {
  return ["es", "en"].flatMap((lang) =>
    AEO_SLUGS.map((slug) => ({ lang, slug })),
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang, slug } = await params;
  const locale = lang === "en" ? "en" : "es";
  const article = getAeoArticle(locale, slug);
  if (!article) return {};
  const url = `${siteConfig.url}/${locale}/aprendizaje/${slug}`;
  return {
    title: `${article.title} | Pandora's Finance`,
    description: article.description,
    alternates: {
      canonical: url,
      languages: {
        "es-MX": `${siteConfig.url}/es/aprendizaje/${slug}`,
        "en-US": `${siteConfig.url}/en/aprendizaje/${slug}`,
        "x-default": `${siteConfig.url}/es/aprendizaje/${slug}`,
      },
    },
    openGraph: {
      type: "article",
      locale: locale === "en" ? "en_US" : "es_MX",
      url,
      siteName: siteConfig.name,
      title: article.title,
      description: article.description,
      images: [{ url: siteConfig.ogImage, width: 1200, height: 630, alt: article.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.description,
      images: [siteConfig.ogImage],
    },
  };
}

export default async function AeoArticlePage({ params }: PageProps) {
  const { lang, slug } = await params;
  const locale = lang === "en" ? "en" : "es";
  const article = getAeoArticle(locale, slug);
  if (!article) notFound();

  const url = `${siteConfig.url}/${locale}/aprendizaje/${slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: article.title,
        description: article.description,
        datePublished: article.updatedAt,
        dateModified: article.updatedAt,
        inLanguage: locale === "en" ? "en-US" : "es-MX",
        mainEntityOfPage: url,
        image: siteConfig.ogImage,
        author: { "@type": "Organization", name: "Pandora's Finance", url: siteConfig.url },
        publisher: {
          "@type": "Organization",
          name: "Pandora's Finance",
          url: siteConfig.url,
          logo: { "@type": "ImageObject", url: `${siteConfig.url}/logop.svg` },
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: article.faq.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  };

  const updatedLabel =
    locale === "en" ? "Updated: December 2026" : "Actualizado: diciembre 2026";

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <article className="min-h-screen bg-[#07070a] text-zinc-100">
        <div className="mx-auto max-w-3xl px-5 py-16 md:px-8 md:py-24">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-violet-300">
            {article.eyebrow}
          </p>
          <h1 className="mt-5 text-3xl font-semibold leading-tight tracking-tight text-white md:text-5xl">
            {article.title}
          </h1>
          <p className="mt-4 text-sm text-zinc-500">
            {updatedLabel} · {article.readingMinutes} min
          </p>
          <p className="mt-8 text-lg leading-relaxed text-zinc-300">
            {article.intro}
          </p>

          <div className="mt-12 space-y-12">
            {article.sections.map((section) => (
              <section key={section.heading}>
                <h2 className="text-2xl font-semibold tracking-tight text-white">
                  {section.heading}
                </h2>
                {section.paragraphs.map((paragraph) => (
                  <p
                    key={paragraph}
                    className="mt-4 text-base leading-relaxed text-zinc-400"
                  >
                    {paragraph}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="mt-5 space-y-2.5">
                    {section.bullets.map((bullet) => (
                      <li
                        key={bullet}
                        className="flex gap-3 text-sm leading-relaxed text-zinc-300"
                      >
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <section className="mt-14 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <h2 className="text-xl font-semibold text-white">
              {locale === "en" ? "Frequent questions" : "Preguntas frecuentes"}
            </h2>
            <div className="mt-5 space-y-5">
              {article.faq.map((item) => (
                <div key={item.q}>
                  <h3 className="text-base font-semibold text-zinc-100">
                    {item.q}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                    {item.a}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              href={article.cta.href}
              className="inline-flex rounded-full bg-violet-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-400"
            >
              {article.cta.label} →
            </Link>
            <Link
              href={`/${locale}/pricing`}
              className="text-sm text-zinc-400 underline underline-offset-4 transition hover:text-white"
            >
              {locale === "en" ? "See plans and pricing" : "Ver planes y precios"}
            </Link>
          </div>

          <p className="mt-10 border-t border-white/10 pt-6 text-xs leading-relaxed text-zinc-500">
            {article.disclaimer}
          </p>
        </div>
      </article>
    </>
  );
}

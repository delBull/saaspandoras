import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SocialLanding } from "~/components/marketing/social/SocialLanding";
import { siteConfig } from "~/config/site";
import {
  defaultSocialVertical,
  normalizeSocialLocale,
  resolveSocialMotivo,
  SOCIAL_LANDINGS,
} from "~/lib/social/landings";

export function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; motivo: string }>;
}): Promise<Metadata> {
  return params.then(({ lang, motivo: rawMotivo }) => {
    const motivo = resolveSocialMotivo(rawMotivo);
    if (!motivo) {
      return { title: "Pandora's" };
    }
    const locale = normalizeSocialLocale(lang);
    const copy = SOCIAL_LANDINGS[motivo][locale];
    const path = `${locale}/redes/${motivo}`;
    const url = `${siteConfig.url}/${path}`;
    const isEn = locale === "en";
    const title = isEn
      ? `${copy.title} ${copy.accent} | Pandora's`
      : `${copy.title} ${copy.accent} | Pandora's`;

    return {
      title,
      description: copy.subtitle,
      alternates: {
        canonical: url,
        languages: {
          "es-MX": `${siteConfig.url}/es/redes/${motivo}`,
          "en-US": `${siteConfig.url}/en/redes/${motivo}`,
          "x-default": `${siteConfig.url}/es/redes/${motivo}`,
        },
      },
      openGraph: {
        type: "website",
        locale: isEn ? "en_US" : "es_MX",
        url,
        siteName: siteConfig.name,
        title,
        description: copy.subtitle,
        images: [{ url: siteConfig.ogImage, width: 1200, height: 630, alt: "Pandora's" }],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description: copy.subtitle,
        images: [siteConfig.ogImage],
      },
    };
  });
}

export default async function RedesMotivoPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string; motivo: string }>;
  searchParams: Promise<{ vertical?: string }>;
}) {
  const [{ lang, motivo: rawMotivo }, query] = await Promise.all([params, searchParams]);
  const motivo = resolveSocialMotivo(rawMotivo);
  if (!motivo) notFound();

  const locale = normalizeSocialLocale(lang);
  const copy = SOCIAL_LANDINGS[motivo][locale];
  const defaultVertical = defaultSocialVertical(query?.vertical);

  const faqJsonLd =
    copy.faq && copy.faq.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: copy.faq.map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: { "@type": "Answer", text: item.a },
          })),
        }
      : null;

  return (
    <>
      {faqJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      ) : null}
      <SocialLanding
        motivo={motivo}
        locale={locale}
        copy={copy}
        defaultVertical={defaultVertical}
      />
    </>
  );
}

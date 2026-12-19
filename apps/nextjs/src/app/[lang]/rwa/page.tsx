import type { Metadata } from "next";

import { VerticalLanding } from "~/components/marketing/verticals/VerticalLanding";
import { siteConfig } from "~/config/site";
import { getVerticalContent, normalizeVerticalLocale } from "~/lib/verticals/content";

const path = "/rwa";

export function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  return params.then(({ lang }) => {
    const locale = normalizeVerticalLocale(lang);
    const url = `${siteConfig.url}/${locale}${path}`;
    const isEn = locale === "en";
    const title = isEn
      ? "RWA · Digital structure for real assets"
      : "RWA · Estructura digital para activos reales";
    const description = isEn
      ? "We structure real estate, projects and funds with a private Deal Room, document file, electronic signature with verifiable evidence, registry and holder portal. Every project is evaluated through due diligence; no public packages."
      : "Estructuramos inmuebles, proyectos y fondos con Deal Room privado, expediente documental, firma electrónica con evidencia verificable, registro y portal para titulares. Cada proyecto se evalúa por due diligence; sin paquetes públicos.";
    return {
      title,
      description,
      keywords: isEn
        ? [
            "real asset tokenization",
            "real estate RWA",
            "Deal Room",
            "electronic signature",
            "asset structuring",
            "Pandora's RWA",
          ]
        : [
            "tokenización de activos reales",
            "RWA inmobiliario",
            "Deal Room",
            "estructuración de activos",
            "firma electrónica",
            "Pandora's RWA",
          ],
      alternates: {
        canonical: url,
        languages: {
          "es-MX": `${siteConfig.url}/es${path}`,
          "en-US": `${siteConfig.url}/en${path}`,
          "x-default": `${siteConfig.url}/es${path}`,
        },
      },
      openGraph: {
        type: "website",
        locale: isEn ? "en_US" : "es_MX",
        url,
        siteName: siteConfig.name,
        title,
        description,
        images: [{ url: siteConfig.ogImage, width: 1200, height: 630, alt: "Pandora's RWA" }],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [siteConfig.ogImage],
      },
    };
  });
}

export default async function RwaLandingPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const locale = normalizeVerticalLocale(lang);
  const content = getVerticalContent("rwa", locale);
  const url = `${siteConfig.url}/${locale}${path}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        name: "Pandora's RWA",
        serviceType:
          locale === "en"
            ? "Infrastructure for digital structuring of real assets"
            : "Infraestructura para estructuración digital de activos reales",
        inLanguage: locale === "en" ? "en-US" : "es-MX",
        url,
        description: content.subtitle,
        areaServed: "MX",
        provider: {
          "@type": "Organization",
          name: "Pandora's Finance",
          url: siteConfig.url,
        },
        ...(content.plans.length > 0
          ? {
              offers: content.plans.map((plan) => ({
                "@type": "Offer",
                name: plan.name,
                description: plan.description,
                price: plan.price.replace(/[^0-9.]/g, "") || undefined,
                priceCurrency: "USD",
              })),
            }
          : {}),
      },
      {
        "@type": "FAQPage",
        mainEntity: content.faq.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <VerticalLanding content={content} lang={locale} />
    </>
  );
}

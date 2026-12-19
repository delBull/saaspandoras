import type { Metadata } from "next";

import { VerticalLanding } from "~/components/marketing/verticals/VerticalLanding";
import { siteConfig } from "~/config/site";
import { getVerticalContent, normalizeVerticalLocale } from "~/lib/verticals/content";

const path = "/hermes";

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
      ? "Hermes · AI agents that answer and qualify with human authorization"
      : "Hermes · Agentes de IA que atienden y califican con autorización humana";
    const description = isEn
      ? "Hermes installs agents on your approved business knowledge. They answer on web, Telegram, email and API, organize follow-up and wait for authorization on sensitive actions. 72-hour trial, no card required."
      : "Hermes instala agentes sobre el conocimiento aprobado de tu negocio. Responden en web, Telegram, correo y API, ordenan el seguimiento y piden autorización en lo sensible. Prueba de 72 horas sin tarjeta.";
    return {
      title,
      description,
      keywords: isEn
        ? [
            "AI agents for business",
            "customer attention automation",
            "prospect qualification",
            "Hermes Pandora's",
            "AI with human approval",
            "multi-tenant AI",
          ]
        : [
            "agentes de IA para empresas",
            "automatización de atención",
            "calificación de prospectos",
            "Hermes Pandora's",
            "IA con aprobación humana",
            "multi-tenant IA",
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
        images: [{ url: siteConfig.ogImage, width: 1200, height: 630, alt: "Pandora's Hermes" }],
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

export default async function HermesLandingPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const locale = normalizeVerticalLocale(lang);
  const content = getVerticalContent("hermes", locale);
  const url = `${siteConfig.url}/${locale}${path}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: locale === "en" ? "Pandora's Hermes" : "Pandora's Hermes",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        inLanguage: locale === "en" ? "en-US" : "es-MX",
        url,
        description: content.subtitle,
        offers: content.plans.map((plan) => ({
          "@type": "Offer",
          name: plan.name,
          description: plan.description,
          price: plan.price.replace(/[^0-9.]/g, "") || undefined,
          priceCurrency: "USD",
        })),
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

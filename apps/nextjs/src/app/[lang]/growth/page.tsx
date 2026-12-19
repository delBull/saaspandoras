import type { Metadata } from "next";

import { VerticalLanding } from "~/components/marketing/verticals/VerticalLanding";
import { siteConfig } from "~/config/site";
import { getVerticalContent, normalizeVerticalLocale } from "~/lib/verticals/content";

const path = "/growth";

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
      ? "Growth · CRM, capture, content and email in one operation"
      : "Growth · CRM, captación, contenido y correo en una sola operación";
    const description = isEn
      ? "Growth brings source-tracked capture, CRM and pipeline, an editorial calendar with approvals, consent-based email and reports with visible source together. 72-hour trial, no card required."
      : "Growth reúne captura con origen, CRM y pipeline, calendario editorial con aprobación, correo con consentimiento y reportes con fuente visible. Prueba de 72 horas sin tarjeta.";
    return {
      title,
      description,
      keywords: isEn
        ? [
            "CRM with attribution",
            "sales pipeline",
            "lead management",
            "editorial calendar",
            "consent-based email marketing",
            "Growth OS Pandora's",
          ]
        : [
            "CRM con atribución",
            "pipeline de ventas",
            "gestión de leads",
            "calendario editorial",
            "email marketing con consentimiento",
            "Growth OS Pandora's",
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
        images: [{ url: siteConfig.ogImage, width: 1200, height: 630, alt: "Pandora's Growth" }],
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

export default async function GrowthLandingPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const locale = normalizeVerticalLocale(lang);
  const content = getVerticalContent("growth", locale);
  const url = `${siteConfig.url}/${locale}${path}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "Pandora's Growth",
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

import type { Metadata } from "next";

import { VerticalLanding } from "~/components/marketing/verticals/VerticalLanding";
import { siteConfig } from "~/config/site";
import { VERTICALS } from "~/lib/verticals/content";

const content = VERTICALS.hermes;
const path = "/hermes";

export function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  return params.then(({ lang }) => {
    const locale = lang === "en" ? "en" : "es";
    const url = `${siteConfig.url}/${locale}${path}`;
    const title = "Hermes · Agentes de IA que atienden y califican con autorización humana";
    const description =
      "Hermes instala agentes sobre el conocimiento aprobado de tu negocio. Responden en web, Telegram, correo y API, ordenan el seguimiento y piden autorización en lo sensible. Prueba de 72 horas sin tarjeta.";
    return {
      title,
      description,
      keywords: [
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
        },
      },
      openGraph: {
        type: "website",
        locale: "es_MX",
        url,
        siteName: siteConfig.name,
        title,
        description,
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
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
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "Pandora's Hermes",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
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
      <VerticalLanding content={content} lang={lang} />
    </>
  );
}

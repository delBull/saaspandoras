import type { Metadata } from "next";

import { VerticalLanding } from "~/components/marketing/verticals/VerticalLanding";
import { siteConfig } from "~/config/site";
import { VERTICALS } from "~/lib/verticals/content";

const content = VERTICALS.growth;
const path = "/growth";

export function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  return params.then(({ lang }) => {
    const locale = lang === "en" ? "en" : "es";
    const url = `${siteConfig.url}/${locale}${path}`;
    const title = "Growth · CRM, captación, contenido y correo en una sola operación";
    const description =
      "Growth reúne captura con origen, CRM y pipeline, calendario editorial con aprobación, correo con consentimiento y reportes con fuente visible. Prueba de 72 horas sin tarjeta.";
    return {
      title,
      description,
      keywords: [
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

export default async function GrowthLandingPage({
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
        name: "Pandora's Growth",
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

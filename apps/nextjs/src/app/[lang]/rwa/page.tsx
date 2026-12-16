import type { Metadata } from "next";

import { VerticalLanding } from "~/components/marketing/verticals/VerticalLanding";
import { siteConfig } from "~/config/site";
import { VERTICALS } from "~/lib/verticals/content";

const content = VERTICALS.rwa;
const path = "/rwa";

export function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  return params.then(({ lang }) => {
    const locale = lang === "en" ? "en" : "es";
    const url = `${siteConfig.url}/${locale}${path}`;
    const title = "RWA · Estructura digital para activos reales";
    const description =
      "Estructuramos inmuebles, proyectos y fondos con Deal Room privado, expediente documental, firma electrónica EIP-712, registro en EVM y portal para titulares. Solicita un diagnóstico.";
    return {
      title,
      description,
      keywords: [
        "tokenización de activos reales",
        "RWA inmobiliario",
        "Deal Room",
        "firma electrónica EIP-712",
        "estructuración de activos",
        "Pandora's RWA",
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

export default async function RwaLandingPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        name: "Pandora's RWA",
        serviceType: "Infraestructura para estructuración digital de activos reales",
        description: content.subtitle,
        areaServed: "MX",
        provider: {
          "@type": "Organization",
          name: "Pandora's Finance",
          url: siteConfig.url,
        },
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

import type { Metadata } from "next";

import { LegalPage } from "~/components/marketing/verticals/LegalPage";
import { siteConfig } from "~/config/site";
import { getDictionary } from "~/lib/get-dictionary";

export function generateStaticParams() {
  return [
    { lang: "en" },
    { lang: "es" },
    { lang: "ja" },
    { lang: "ko" },
    { lang: "zh" },
  ];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  const title = `${dict.terms.title} | Pandora's Finance`;
  const description =
    lang === "en"
      ? "Terms of service and privacy notice for Pandora's Finance: Hermes, Growth and RWA."
      : "Términos de servicio y aviso de privacidad de Pandora's Finance: Hermes, Growth y RWA.";
  return {
    title,
    description,
    alternates: {
      canonical: `${siteConfig.url}/${lang}/terms`,
      languages: {
        "es-MX": `${siteConfig.url}/es/terms`,
        "en-US": `${siteConfig.url}/en/terms`,
      },
    },
    openGraph: {
      type: "website",
      locale: lang === "en" ? "en_US" : "es_MX",
      url: `${siteConfig.url}/${lang}/terms`,
      siteName: siteConfig.name,
      title,
      description,
    },
  };
}

export default async function TermsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  return <LegalPage lang={lang} dict={dict} />;
}

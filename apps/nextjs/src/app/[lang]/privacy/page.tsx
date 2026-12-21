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
  const title = dict.privacy.title;
  const description =
    lang === "en"
      ? "Privacy notice for Pandora's Finance: Hermes, Growth and RWA."
      : "Aviso de privacidad de Pandora's Finance: Hermes, Growth y RWA.";
  return {
    title,
    description,
    alternates: {
      canonical: `${siteConfig.url}/${lang}/privacy`,
      languages: {
        "es-MX": `${siteConfig.url}/es/privacy`,
        "en-US": `${siteConfig.url}/en/privacy`,
      },
    },
    openGraph: {
      type: "website",
      locale: lang === "en" ? "en_US" : "es_MX",
      url: `${siteConfig.url}/${lang}/privacy`,
      siteName: siteConfig.name,
      title,
      description,
    },
  };
}

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  return <LegalPage lang={lang} dict={dict} defaultTab="privacy" />;
}

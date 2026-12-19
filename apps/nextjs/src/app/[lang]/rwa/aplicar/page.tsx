import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { RwaApplicationPage } from "~/components/marketing/verticals/RwaApplicationPage";
import { siteConfig } from "~/config/site";
import { normalizeVerticalLocale } from "~/lib/verticals/content";
import { RWA_APPLICATION_COPY, rwaApplicationJsonLd } from "~/lib/verticals/rwa-application";

export function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  return params.then(({ lang }) => {
    const locale = normalizeVerticalLocale(lang);
    const copy = RWA_APPLICATION_COPY[locale];
    const canonicalPath = locale === "en" ? "/en/rwa/apply" : "/es/rwa/aplicar";
    const url = `${siteConfig.url}${canonicalPath}`;
    return {
      title: copy.metaTitle,
      description: copy.metaDescription,
      robots: { index: true, follow: true },
      alternates: {
        canonical: `${siteConfig.url}${canonicalPath}`,
        languages: {
          "es-MX": `${siteConfig.url}/es/rwa/aplicar`,
          "en-US": `${siteConfig.url}/en/rwa/apply`,
          "x-default": `${siteConfig.url}/es/rwa/aplicar`,
        },
      },
      openGraph: {
        type: "website",
        locale: locale === "en" ? "en_US" : "es_MX",
        url,
        siteName: siteConfig.name,
        title: copy.metaTitle,
        description: copy.metaDescription,
        images: [{ url: siteConfig.ogImage, width: 1200, height: 630, alt: "Pandora's RWA" }],
      },
      twitter: {
        card: "summary_large_image",
        title: copy.metaTitle,
        description: copy.metaDescription,
        images: [siteConfig.ogImage],
      },
    };
  });
}

export default async function RwaApplyEsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const locale = normalizeVerticalLocale(lang);
  if (locale === "en") {
    redirect("/en/rwa/apply");
  }
  const url = `${siteConfig.url}/es/rwa/aplicar`;
  const jsonLd = rwaApplicationJsonLd("es", url);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <RwaApplicationPage locale="es" />
    </>
  );
}

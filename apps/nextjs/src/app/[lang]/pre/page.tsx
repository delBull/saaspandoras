import type { Metadata } from "next";
import { PreAccessLanding } from "~/components/marketing/pre/PreAccessLanding";
import { siteConfig } from "~/config/site";
import { normalizeSocialLocale } from "~/lib/social/landings";

const PATH = "/pre";

export function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  return params.then(({ lang }) => {
    const locale = normalizeSocialLocale(lang);
    const url = `${siteConfig.url}/${locale}${PATH}`;
    const isEn = locale === "en";
    return {
      title: isEn ? "Early access · Pandora's" : "Acceso anticipado · Pandora's",
      description: isEn
        ? "The Pandora's app opens in phases. Request early access as an investor, participant, project or company."
        : "La app de Pandora's abre por fases. Solicita acceso anticipado como inversionista, participante, proyecto o empresa.",
      alternates: {
        canonical: url,
        languages: {
          "es-MX": `${siteConfig.url}/es${PATH}`,
          "en-US": `${siteConfig.url}/en${PATH}`,
          "x-default": `${siteConfig.url}/es${PATH}`,
        },
      },
      // Pre-acceso: no competir con /v3 en buscadores hasta la activación.
      robots: { index: false, follow: true },
      openGraph: {
        type: "website",
        locale: isEn ? "en_US" : "es_MX",
        url,
        siteName: siteConfig.name,
        title: isEn ? "Early access · Pandora's" : "Acceso anticipado · Pandora's",
        description: isEn
          ? "The Pandora's app opens in phases. Request early access."
          : "La app de Pandora's abre por fases. Solicita acceso anticipado.",
        images: [{ url: siteConfig.ogImage, width: 1200, height: 630, alt: "Pandora's" }],
      },
      twitter: {
        card: "summary_large_image",
        title: isEn ? "Early access · Pandora's" : "Acceso anticipado · Pandora's",
        description: isEn
          ? "The Pandora's app opens in phases. Request early access."
          : "La app de Pandora's abre por fases. Solicita acceso anticipado.",
        images: [siteConfig.ogImage],
      },
    };
  });
}

export default async function PreAccessPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const locale = normalizeSocialLocale(lang);
  return <PreAccessLanding locale={locale} />;
}

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, LineChart } from "lucide-react";

import { siteConfig } from "~/config/site";
import { normalizeSocialLocale, SOCIAL_HUB_COPY } from "~/lib/social/landings";

const PATH = "/redes";

export function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  return params.then(({ lang }) => {
    const locale = normalizeSocialLocale(lang);
    const copy = SOCIAL_HUB_COPY[locale];
    const url = `${siteConfig.url}/${locale}${PATH}`;
    const isEn = locale === "en";
    return {
      title: isEn ? "Pandora's · Where do you want to start?" : "Pandora's · ¿Por dónde quieres empezar?",
      description: copy.subtitle,
      alternates: {
        canonical: url,
        languages: {
          "es-MX": `${siteConfig.url}/es${PATH}`,
          "en-US": `${siteConfig.url}/en${PATH}`,
          "x-default": `${siteConfig.url}/es${PATH}`,
        },
      },
      openGraph: {
        type: "website",
        locale: isEn ? "en_US" : "es_MX",
        url,
        siteName: siteConfig.name,
        title: isEn ? "Pandora's · Where do you want to start?" : "Pandora's · ¿Por dónde quieres empezar?",
        description: copy.subtitle,
        images: [{ url: siteConfig.ogImage, width: 1200, height: 630, alt: "Pandora's" }],
      },
      twitter: {
        card: "summary_large_image",
        title: isEn ? "Pandora's · Where do you want to start?" : "Pandora's · ¿Por dónde quieres empezar?",
        description: copy.subtitle,
        images: [siteConfig.ogImage],
      },
    };
  });
}

export default async function RedesHubPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const locale = normalizeSocialLocale(lang);
  const copy = SOCIAL_HUB_COPY[locale];

  return (
    <main className="min-h-screen bg-[#080808] px-5 py-14 text-white md:px-8 md:py-20">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/v3"
          className="font-mono text-xs font-semibold uppercase tracking-[0.22em] text-white"
        >
          Pandora&apos;s <span className="text-zinc-600">Finance</span>
        </Link>
        <p className="mt-14 font-mono text-[10px] uppercase tracking-[0.3em] text-zinc-500">
          {copy.eyebrow}
        </p>
        <h1 className="mt-5 text-[clamp(2.2rem,6vw,4rem)] font-semibold leading-[1.05] tracking-tight">
          {copy.title}
        </h1>
        <p className="mt-5 max-w-2xl text-base font-light leading-relaxed text-zinc-400">
          {copy.subtitle}
        </p>

        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {copy.cards.map((card) => {
            const Icon = card.motivo === "proyectos" ? BriefcaseBusiness : LineChart;
            return (
              <Link
                key={card.motivo}
                href={`/${locale}/redes/${card.motivo}`}
                className="group flex h-full flex-col justify-between rounded-3xl border border-zinc-800 bg-zinc-950/60 p-7 transition hover:border-zinc-600"
              >
                <div>
                  <Icon className="h-5 w-5 text-zinc-400" aria-hidden="true" />
                  <h2 className="mt-6 text-xl font-semibold tracking-tight text-white">
                    {card.title}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-zinc-500">{card.body}</p>
                </div>
                <span className="mt-8 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-white">
                  {card.cta}
                  <ArrowRight
                    className="h-3.5 w-3.5 transition group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            );
          })}
        </div>

        <div className="mt-8 rounded-2xl border border-zinc-800 bg-zinc-950/60 p-5">
          <p className="text-sm font-semibold text-white">
            {locale === "es"
              ? "¿Buscas apps o proyectos publicados?"
              : "Looking for published apps or projects?"}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">
            {locale === "es"
              ? "Explora el marketplace Agora: fichas curadas de apps, activos reales y servicios del ecosistema."
              : "Explore the Agora marketplace: curated listings of apps, real-world assets and ecosystem services."}
          </p>
          <a
            href="https://app.pandoras.finance?utm_source=pandoras_redes&utm_medium=referral&utm_campaign=agora_marketplace"
            className="mt-3 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-400 hover:text-emerald-300"
          >
            {locale === "es" ? "Explorar Agora" : "Explore Agora"} →
          </a>
        </div>

        <p className="mt-10 text-xs text-zinc-500">
          {locale === "es" ? (
            <>
              ¿Buscas acceso anticipado a la app?{" "}
              <Link href={`/${locale}/pre`} className="underline decoration-zinc-700 underline-offset-4 transition hover:text-white">
                Solicítalo aquí
              </Link>
              .
            </>
          ) : (
            <>
              Looking for early access to the app?{" "}
              <Link href={`/${locale}/pre`} className="underline decoration-zinc-700 underline-offset-4 transition hover:text-white">
                Request it here
              </Link>
              .
            </>
          )}
        </p>

        <p className="mt-8 text-[11px] leading-relaxed text-zinc-600">
          {locale === "es"
            ? "Pandora's Finance · Contenido informativo. No constituye asesoramiento financiero, legal o de inversión."
            : "Pandora's Finance · Informational content. Not financial, legal or investment advice."}
        </p>
      </div>
    </main>
  );
}

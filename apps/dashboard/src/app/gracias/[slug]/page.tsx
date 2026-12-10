import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  INDEXABLE_TENANT_STATUSES,
  SITE_NAME,
  SITE_SOCIAL_IMAGE,
  absoluteUrl,
} from '@/lib/seo/site';
import { getTenantSeoProfile } from '@/lib/seo/tenant';
import { breadcrumbSchema, webPageSchema } from '@/lib/seo/structured-data';

export const dynamic = 'force-dynamic';

/**
 * `/gracias/[slug]` — confirmación pública después de dejar el correo.
 *
 * No vende ni promete: dice que la solicitud llegó y qué pasa después. Es el
 * destino real del flujo de captura (`/c/[slug]`) y la URL que se puede marcar
 * como conversión en anuncios.
 *
 * SEO: se indexa sólo si el tenant está publicado, con canonical propio para no
 * competir con la página de captura. Si en el futuro esta página empieza a
 * canibalizar `/c/[slug]`, la palanca es `robots.index` aquí, no borrarla.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const profile = await getTenantSeoProfile(slug);

  if (!profile) {
    return {
      title: 'Solicitud no disponible',
      robots: { index: false, follow: false },
    };
  }

  const title = profile.seoOverride.title ?? `Solicitud recibida — ${profile.title}`;
  const description =
    profile.seoOverride.description ??
    profile.summary ??
    `Confirmación de la solicitud enviada a ${profile.title}.`;
  const path = `/gracias/${profile.slug}`;
  const indexable = (INDEXABLE_TENANT_STATUSES as readonly string[]).includes(
    profile.status,
  );

  return {
    title,
    description,
    alternates: { canonical: path },
    robots: { index: indexable, follow: true },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      locale: 'es_MX',
      url: path,
      title,
      description,
      images: [
        {
          url: absoluteUrl(SITE_SOCIAL_IMAGE.path),
          width: SITE_SOCIAL_IMAGE.width,
          height: SITE_SOCIAL_IMAGE.height,
          alt: SITE_SOCIAL_IMAGE.alt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [absoluteUrl(SITE_SOCIAL_IMAGE.path)],
    },
  };
}

export default async function GraciasPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const profile = await getTenantSeoProfile(slug);

  if (!profile) notFound();

  const path = `/gracias/${profile.slug}`;
  const pageTitle =
    profile.seoOverride.title ?? `Solicitud recibida — ${profile.title}`;

  return (
    <main className="min-h-screen bg-[#0A151F] text-[#F5F2EA] flex items-center justify-center p-6">
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: 'Inicio', path: '/' },
            { name: profile.title, path: `/projects/${profile.slug}` },
            { name: 'Solicitud recibida', path },
          ]),
          webPageSchema({
            name: pageTitle,
            path,
            description: profile.summary,
          }),
        ]}
      />
      <div className="w-full max-w-lg">
        <p className="text-[11px] tracking-[0.18em] uppercase text-[#C99960] mb-3">
          {profile.title}
        </p>
        <h1 className="text-2xl font-semibold leading-snug mb-3">
          Recibimos tu solicitud.
        </h1>
        <p className="text-sm text-[#b9b3a6] leading-relaxed mb-6">
          Quedó registrada. No hay nada más que hacer de tu lado.
        </p>

        <ol className="space-y-4 text-sm text-[#b9b3a6] leading-relaxed">
          <li className="flex gap-3">
            <span className="text-[#C99960] font-semibold">1.</span>
            <span>Revisamos la solicitud junto con el contexto del proyecto.</span>
          </li>
          <li className="flex gap-3">
            <span className="text-[#C99960] font-semibold">2.</span>
            <span>Te escribimos al correo que dejaste, desde una dirección del equipo.</span>
          </li>
          <li className="flex gap-3">
            <span className="text-[#C99960] font-semibold">3.</span>
            <span>Si quieres adelantar algo, responde a ese correo: llega a una persona.</span>
          </li>
        </ol>

        <p className="text-[11px] text-[#6f6a60] mt-8 leading-relaxed">
          Si en unos minutos no ves el correo, revisa la carpeta de spam o promociones. Sólo te
          escribimos sobre esto y puedes darte de baja en un clic.
        </p>

        {/*
          Comunidad: bloque discreto y opcional. Se arma con la invitación validada
          de `extra_config.community.discordInvite`; si no está configurada, no se
          renderiza nada (ni un enlace cojo ni una invitación vieja hardcodeada).
        */}
        {profile.discordInvite && (
          <p className="text-[11px] text-[#6f6a60] mt-4 leading-relaxed">
            Si además quieres seguir la conversación con otras personas:{' '}
            <a
              href={profile.discordInvite}
              rel="noopener noreferrer nofollow"
              target="_blank"
              className="text-[#C99960] underline underline-offset-2 hover:text-[#d8a86e]"
            >
              entrar a la comunidad
            </a>
            .
          </p>
        )}
      </div>
    </main>
  );
}

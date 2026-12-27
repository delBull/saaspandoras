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
import {
  breadcrumbSchema,
  tenantOrganizationSchema,
  webPageSchema,
} from '@/lib/seo/structured-data';
import CaptureForm from './CaptureForm';
import { FunnelTracker } from '@/components/marketing/FunnelTracker';
import { findDeliverable, getTenantDeliverables } from '@/lib/content/deliverables';

export const dynamic = 'force-dynamic';

/** Imagen social del tenant: portada, logo o la de marca. Nunca una inexistente. */
function tenantSocialImage(profile: {
  coverPhotoUrl: string | null;
  logoUrl: string | null;
}) {
  const candidate = profile.coverPhotoUrl ?? profile.logoUrl;
  if (!candidate) {
    return [
      {
        url: absoluteUrl(SITE_SOCIAL_IMAGE.path),
        width: SITE_SOCIAL_IMAGE.width,
        height: SITE_SOCIAL_IMAGE.height,
        alt: SITE_SOCIAL_IMAGE.alt,
      },
    ];
  }
  return [{ url: absoluteUrl(candidate) }];
}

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

  const description =
    profile.seoOverride.description ??
    profile.summary ??
    `Deja tu correo y el equipo de ${profile.title} te contacta por escrito.`;
  const title =
    profile.seoOverride.title ?? `Solicitar información — ${profile.title}`;
  const path = `/c/${profile.slug}`;
  const indexable = (INDEXABLE_TENANT_STATUSES as readonly string[]).includes(
    profile.status,
  );
  const images = tenantSocialImage(profile);

  return {
    title,
    description,
    alternates: { canonical: path },
    // Un tenant que todavía no está publicado no se indexa, aunque la URL
    // siga funcionando para compartirla por correo o WhatsApp.
    robots: { index: indexable, follow: true },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      locale: 'es_MX',
      url: path,
      title,
      description,
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: images.map((image) => image.url),
    },
  };
}

/**
 * `/c/[slug]` — captura pública de correo con consentimiento.
 *
 * Es la puerta del embudo: la persona pide información, se registra el
 * consentimiento y el runner de email toma el relevo. No vende nada ni pide
 * datos que no use.
 */
export default async function CapturePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ d?: string; src?: string }>;
}) {
  const { slug } = await params;
  const { d, src } = await searchParams;
  const profile = await getTenantSeoProfile(slug);

  if (!profile) notFound();

  const deliverables = await getTenantDeliverables(profile.slug);
  const requested = findDeliverable(deliverables, d);

  const path = `/c/${profile.slug}`;
  const pageTitle =
    profile.seoOverride.title ?? `Solicitar información — ${profile.title}`;

  return (
    <main className="min-h-screen bg-[#0A151F] text-[#F5F2EA] flex items-center justify-center p-6">
      <FunnelTracker
        org={profile.slug}
        path={path}
        deliverableCode={requested?.code ?? null}
        keyword={requested?.keyword ?? null}
        channel={src?.startsWith('ig_') ? 'instagram_dm' : null}
      />
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: 'Inicio', path: '/' },
            { name: profile.title, path: `/projects/${profile.slug}` },
            { name: 'Solicitar información', path },
          ]),
          webPageSchema({
            name: pageTitle,
            path,
            description: profile.summary,
          }),
          tenantOrganizationSchema({
            name: profile.title,
            path,
            description: profile.summary,
            logoUrl: profile.logoUrl,
            website: profile.website,
          }),
        ]}
      />
      <div className="w-full max-w-lg">
        <p className="text-[11px] tracking-[0.18em] uppercase text-[#C99960] mb-3">
          {profile.title}
        </p>
        <h1 className="text-2xl font-semibold leading-snug mb-3">
          {requested ? `Te enviamos ${requested.title}, sin prisa.` : 'Te enviamos el documento, sin prisa.'}
        </h1>
        <p className="text-sm text-[#b9b3a6] leading-relaxed mb-6">
          {requested?.summary ||
            'Déjanos tu correo y te llega el documento que pediste. Se lee con calma y se responde por correo.'}
        </p>

        {requested && (
          <p className="text-xs text-[#b9b3a6] leading-relaxed mb-5">
            También puedes abrirlo ahora:{' '}
            <a
              href={requested.pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#C99960] underline underline-offset-2 hover:text-[#d8a86e]"
            >
              {requested.title} (PDF)
            </a>
          </p>
        )}

        <CaptureForm
          org={profile.slug}
          source={src?.trim().slice(0, 64) || 'web'}
          keyword={requested?.keyword ?? null}
          deliverableCode={requested?.code ?? null}
        />

        <p className="text-[11px] text-[#6f6a60] mt-6 leading-relaxed">
          Sólo te escribimos sobre esto. Puedes darte de baja en un clic desde cualquier correo.
          No compartimos tus datos.
        </p>
      </div>
    </main>
  );
}

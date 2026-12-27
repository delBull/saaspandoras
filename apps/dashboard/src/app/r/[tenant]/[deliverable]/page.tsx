import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, FileText } from "lucide-react";
import CaptureForm from "@/app/c/[slug]/CaptureForm";
import { FunnelTracker } from "@/components/marketing/FunnelTracker";
import {
  findDeliverable,
  getTenantDeliverables,
} from "@/lib/content/deliverables";
import { getTenantSeoProfile } from "@/lib/seo/tenant";
import { absoluteUrl, SITE_SOCIAL_IMAGE } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

/**
 * `/r/[tenant]/[deliverable]` — landing pública de un entregable (D1–D8).
 *
 * Es el destino que el DM entrega cuando alguien comenta HOJA / EXPEDIENTE /
 * AÑO / NIVEL / PLANO / OPERA / SALIDA / PREGUNTA. Muestra el PDF público,
 * un resumen corto y la captura de correo (con el entregable y la keyword para
 * atribución y seguimiento).
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ tenant: string; deliverable: string }>;
}): Promise<Metadata> {
  const { tenant, deliverable } = await params;
  const profile = await getTenantSeoProfile(tenant);
  if (!profile) return { title: "Entregable no disponible", robots: { index: false, follow: false } };
  const deliverables = await getTenantDeliverables(profile.slug);
  const item = findDeliverable(deliverables, deliverable);
  if (!item) return { title: "Entregable no disponible", robots: { index: false, follow: false } };

  const path = `/r/${profile.slug}/${item.slug}`;
  return {
    title: `${item.title} — ${profile.title}`,
    description: item.summary || profile.summary || `Entregable de ${profile.title}.`,
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      siteName: profile.title,
      locale: "es_MX",
      url: absoluteUrl(path),
      title: `${item.title} — ${profile.title}`,
      description: item.summary || profile.summary || `Entregable de ${profile.title}.`,
      images: [
        {
          url: absoluteUrl(profile.coverPhotoUrl ?? SITE_SOCIAL_IMAGE.path),
          width: SITE_SOCIAL_IMAGE.width,
          height: SITE_SOCIAL_IMAGE.height,
          alt: item.title,
        },
      ],
    },
    robots: { index: true, follow: true },
  };
}

export default async function DeliverableLandingPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; deliverable: string }>;
  searchParams: Promise<{ src?: string }>;
}) {
  const { tenant, deliverable } = await params;
  const { src } = await searchParams;
  const profile = await getTenantSeoProfile(tenant);
  if (!profile) notFound();

  const deliverables = await getTenantDeliverables(profile.slug);
  const item = findDeliverable(deliverables, deliverable);
  if (!item) notFound();

  const keywordSource = src?.trim().slice(0, 64) || `landing_${item.keyword.toLowerCase()}`;

  return (
    <main className="min-h-screen bg-[#0A151F] text-[#F5F2EA]">
      <FunnelTracker
        org={profile.slug}
        path={`/r/${profile.slug}/${item.slug}`}
        deliverableCode={item.code}
        keyword={item.keyword}
      />
      <div className="mx-auto max-w-4xl px-6 py-10 sm:py-14">
        <Link
          href={`/resources/${profile.slug}`}
          className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-[#C99960] hover:text-[#e0b27b]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {profile.title}
        </Link>

        <header className="mt-8 border-b border-white/10 pb-8">
          <p className="text-[11px] font-mono uppercase tracking-[0.25em] text-[#C99960]">
            Entregable · {item.keyword}
          </p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">{item.title}</h1>
          {item.summary && (
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#b9b3a6] sm:text-base">
              {item.summary}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href={item.pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#C99960] px-4 py-2.5 text-xs font-semibold text-[#0A151F] transition-colors hover:bg-[#d8a86e]"
            >
              <Download className="h-4 w-4" />
              Abrir PDF
            </a>
            {item.landingUrl && (
              <a
                href={item.landingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-xs font-semibold text-[#F5F2EA] transition-colors hover:bg-white/5"
              >
                Conocer más
              </a>
            )}
            <span className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-zinc-500">
              <FileText className="h-4 w-4" />
              Documento para leer con calma
            </span>
          </div>
        </header>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1.25fr_0.75fr]">
          <section className="space-y-5">
            {item.bullets.length > 0 && (
              <ul className="space-y-3">
                {item.bullets.map((bullet, index) => (
                  <li key={index} className="flex gap-3 text-sm leading-relaxed text-[#d8d2c4]">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C99960]" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/30">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                  Vista previa del PDF
                </p>
                <a
                  href={item.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] font-mono uppercase tracking-wider text-[#C99960] hover:text-[#e0b27b]"
                >
                  Abrir en nueva pestaña
                </a>
              </div>
              <iframe
                src={item.pdfUrl}
                title={item.title}
                className="h-[560px] w-full bg-white/5"
              />
            </div>
          </section>

          <aside className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <p className="text-[10px] font-mono uppercase tracking-[0.25em] text-[#C99960]">
              Seguimiento
            </p>
            <h2 className="mt-2 text-lg font-semibold">¿Quieres recibirlo por correo?</h2>
            <p className="mt-2 text-xs leading-relaxed text-[#b9b3a6]">
              Déjanos tu correo y te llega este documento. También te escribimos una vez para
              responder dudas; puedes darte de baja en un clic.
            </p>
            <div className="mt-4">
              <CaptureForm
                org={profile.slug}
                source={keywordSource}
                keyword={item.keyword}
                deliverableCode={item.code}
              />
            </div>
            <p className="mt-4 text-[10px] leading-relaxed text-zinc-600">
              No compartimos tus datos. No vendemos nada en este formulario.
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}

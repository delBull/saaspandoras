import React from 'react';
import { notFound } from 'next/navigation';
import { db } from '@saasfly/db';
import { projects } from '@saasfly/db/schema';
import { eq } from '@saasfly/db-core';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';
import CaptureForm from './CaptureForm';

export const dynamic = 'force-dynamic';

/**
 * `/c/[slug]` — captura pública de correo con consentimiento.
 *
 * Es la puerta del embudo: la persona pide información, se registra el
 * consentimiento y el runner de email toma el relevo. No vende nada ni pide
 * datos que no use.
 */
export default async function CapturePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const org = normalizeOrgSlug(slug);

  const [project] = await db
    .select({ title: projects.title })
    .from(projects)
    .where(eq(projects.slug, org))
    .limit(1)
    .catch(() => [] as Array<{ title: string }>);

  if (!project) notFound();

  return (
    <main className="min-h-screen bg-[#0A151F] text-[#F5F2EA] flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <p className="text-[11px] tracking-[0.18em] uppercase text-[#C99960] mb-3">
          {project.title}
        </p>
        <h1 className="text-2xl font-semibold leading-snug mb-3">
          Te enviamos el documento, sin prisa.
        </h1>
        <p className="text-sm text-[#b9b3a6] leading-relaxed mb-6">
          Déjanos tu correo y te llega el expediente completo: contrato tipo, calendario y
          operación del inmueble. Se lee con calma y se responde por correo.
        </p>

        <CaptureForm org={org} />

        <p className="text-[11px] text-[#6f6a60] mt-6 leading-relaxed">
          Sólo te escribimos sobre esto. Puedes darte de baja en un clic desde cualquier correo.
          No compartimos tus datos.
        </p>
      </div>
    </main>
  );
}

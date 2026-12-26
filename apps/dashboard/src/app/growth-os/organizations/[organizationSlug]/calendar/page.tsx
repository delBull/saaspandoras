import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

/**
 * El calendario es compartido entre Hermes y Growth OS y tiene una sola
 * implementación canónica en `/portal/<slug>/calendar`. Esta ruta histórica de
 * Growth conserva enlaces y deep links mediante redirección.
 */
export default async function GrowthCalendarPage({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}) {
  const { organizationSlug } = await params;
  redirect(`/portal/${encodeURIComponent(organizationSlug)}/calendar`);
}

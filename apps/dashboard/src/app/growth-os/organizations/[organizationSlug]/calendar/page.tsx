import type {Metadata} from 'next';
import {CalendarBoard} from '@/components/content/CalendarBoard';

export const metadata: Metadata = {
  title: 'Calendario de contenido',
};

export const dynamic = 'force-dynamic';

/**
 * Calendario editorial también en Growth OS.
 *
 * Es la misma pieza que `/portal/<org>/calendar`: una sola fuente
 * (`content_calendar_items`), dos puertas, para que el equipo de crecimiento no
 * tenga que cambiar de consola.
 */
export default async function GrowthCalendarPage({
  params,
}: {
  params: Promise<{organizationSlug: string}>;
}) {
  const {organizationSlug} = await params;
  return <CalendarBoard organizationSlug={organizationSlug} />;
}

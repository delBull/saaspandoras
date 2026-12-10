import type {Metadata} from 'next';
import {CalendarBoard} from '@/components/content/CalendarBoard';
import {LaunchAgenda} from '@/components/marketing/LaunchAgenda';

export const metadata: Metadata = {
  title: 'Calendario de contenido',
};

export const dynamic = 'force-dynamic';

/**
 * Dos calendarios distintos, una sola pantalla:
 *
 *  - arriba, el **editorial** (`content_calendar_items`): lo que se publica por
 *    API desde la cuenta de marca;
 *  - abajo, la **agenda externa** (`launch_events`): lo que publica una persona
 *    a mano en un canal de terceros, con el copy listo para copiar.
 *
 * No se mezclan en una tabla ni comparten cron. La agenda externa tiene su
 * propia guardia (`tryResolvePortalContext`) dentro del componente.
 */
export default async function CalendarPage({params}: {params: Promise<{organizationSlug: string}>}) {
  const {organizationSlug} = await params;
  return (
    <>
      <CalendarBoard organizationSlug={organizationSlug} />
      <LaunchAgenda organizationSlug={organizationSlug} />
    </>
  );
}

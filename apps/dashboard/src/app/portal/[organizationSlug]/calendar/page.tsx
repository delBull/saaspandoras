import type {Metadata} from 'next';
import {CalendarBoard} from '@/components/content/CalendarBoard';

export const metadata: Metadata = {
  title: 'Calendario de contenido',
};

export const dynamic = 'force-dynamic';

export default async function CalendarPage({params}: {params: Promise<{organizationSlug: string}>}) {
  const {organizationSlug} = await params;
  return <CalendarBoard organizationSlug={organizationSlug} />;
}

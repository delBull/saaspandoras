import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

/**
 * `/agora` legacy apuntaba a una landing "Próximamente". Ahora Agora es el
 * marketplace real en `/marketplace` (y `/` en app.pandoras.finance).
 */
export default function AgoraLegacyPage() {
  redirect('/marketplace');
}

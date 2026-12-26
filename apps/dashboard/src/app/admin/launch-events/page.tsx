import React from 'react';
import { headers } from 'next/headers';
import { getNexusAuthContext, resolveEffectivePermissions } from '@saasfly/shared';
import { AdminAccessGate } from '../AdminAccessGate';
import {
  getLaunchEvent,
  isLaunchEventId,
  listUpcoming,
  type LaunchEvent,
} from '@/lib/marketing/launches';
import { LaunchEventsAdminClient } from './LaunchEventsAdminClient';

export const dynamic = 'force-dynamic';

/**
 * /admin/launch-events — consola de lanzamientos manuales (LinkedIn, HN,
 * Product Hunt, directorios, prensa…).
 *
 * Los avisos de Discord/Telegram enlazan aquí (`?event=<uuid>`). La consola
 * exige sesión de wallet con permiso `marketing.manage`; confirmar publicado o
 * saltar un evento ejecuta una Server Action que re-verifica la autoridad.
 */
export default async function LaunchEventsAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string | string[] }>;
}) {
  const hdrs = await headers();
  const auth = await getNexusAuthContext(hdrs);
  const perms = resolveEffectivePermissions(
    (auth.role ?? 'VIEWER') as any,
    (auth.permissions ?? {}) as unknown as Record<string, boolean>,
    'ADMIN',
  );

  if (!auth.isAuthenticated || perms['marketing.manage'] !== true) {
    return (
      <AdminAccessGate
        reason={
          auth.isAuthenticated
            ? `Tu cuenta con rol '${auth.role}' no tiene permiso de marketing para gestionar lanzamientos manuales.`
            : 'Se requiere una sesión autenticada con wallet para gestionar lanzamientos manuales.'
        }
      />
    );
  }

  const params = await searchParams;
  const rawFocus = Array.isArray(params.event) ? params.event[0] : params.event;
  const focusEventId = isLaunchEventId(rawFocus) ? rawFocus : null;

  let events: LaunchEvent[] = [];
  let loadError: string | null = null;
  try {
    events = await listUpcoming('pandoras', 60);
    if (focusEventId && !events.some((event) => event.id === focusEventId)) {
      const focused = await getLaunchEvent('pandoras', focusEventId);
      if (focused) events = [focused, ...events];
    }
  } catch (err) {
    // Un fallo de lectura no es «no hay eventos»: se muestra el error real.
    loadError = err instanceof Error ? err.message : 'UNAVAILABLE';
  }

  const serialized = events.map((event) => ({
    ...event,
    scheduled_at: new Date(event.scheduled_at).toISOString(),
  }));

  return (
    <LaunchEventsAdminClient
      initialEvents={serialized}
      focusEventId={focusEventId}
      loadError={loadError}
    />
  );
}

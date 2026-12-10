import React from 'react';
import { getNexusAuthContext } from '@saasfly/shared';
import { headers } from 'next/headers';
import { AdminAccessGate } from '../AdminAccessGate';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';
import { ensureOutreachSchema, listProposals, type ProposalWithProspect } from '@/lib/outreach/repo';
import OutreachClient from './OutreachClient';

export const dynamic = 'force-dynamic';

/**
 * `/admin/outreach` — bandeja de propuestas de primer contacto.
 *
 * Esta pantalla **no genera** propuestas (eso es el cron
 * `/api/cron/outreach-proposals`) y **no decide** nada por sí sola: muestra el
 * cuerpo editable y un botón por propuesta. Aprobar envía de inmediato, con la
 * identidad de correo del tenant; rechazar cierra el intento y no vuelve.
 *
 * La autoridad no está aquí: el endpoint revalida identidad, rol y estado.
 */

const MARKETING_ROLES = ['SUPER_ADMIN', 'ADMIN', 'ADMIN_OPERATIONS', 'ADMIN_MARKETING', 'MARKETING'];

async function loadProposals(org: string): Promise<{ rows: ProposalWithProspect[]; error: string | null }> {
  try {
    await ensureOutreachSchema();
    const rows = await listProposals(org);
    // `timestamptz` llega como `Date`: se serializa a ISO para el componente de
    // cliente y para que el tipo diga la verdad.
    return { rows: JSON.parse(JSON.stringify(rows)) as ProposalWithProspect[], error: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[admin/outreach]', message);
    return { rows: [], error: message };
  }
}

export default async function AdminOutreachPage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string }>;
}) {
  const reqHeaders = await headers();
  const auth = await getNexusAuthContext(reqHeaders);

  const allowed =
    auth.isAuthenticated &&
    (MARKETING_ROLES.includes(String(auth.role)) || Boolean(auth.permissions?.['marketing.manage']));

  if (!allowed) {
    return (
      <AdminAccessGate
        reason={
          auth.isAuthenticated
            ? `Tu rol '${auth.role}' no tiene marketing.manage: no puedes aprobar contacto.`
            : 'Se requiere sesión de administrador con marketing.manage.'
        }
      />
    );
  }

  const params = await searchParams;
  /*
   * Scope de lectura: un rol de plataforma elige organización; un actor con
   * `marketing.manage` pero sin rol de plataforma sólo ve la suya. La
   * organización del query param es una propuesta, no autoridad.
   */
  const isPlatformRole = MARKETING_ROLES.includes(String(auth.role));
  const scopedOrg = isPlatformRole
    ? normalizeOrgSlug(params.org ?? 'pandoras')
    : normalizeOrgSlug(auth.canonicalOrgId ?? '');

  if (!scopedOrg) {
    return (
      <AdminAccessGate reason="Tu sesión no declara una organización: no se puede acotar la bandeja de contacto." />
    );
  }

  const org = scopedOrg;
  const { rows, error } = await loadProposals(org);

  const pending = rows.filter((row) => row.status === 'draft').length;
  const sent = rows.filter((row) => row.status === 'sent').length;

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
          Contacto · un clic
        </h1>
        <p className="text-zinc-400 text-sm mt-1">
          {org.toUpperCase()} · {pending} por aprobar · {sent} enviadas ·{' '}
          <span className="text-zinc-500">
            aprobar envía de inmediato con el remitente de la organización
          </span>
        </p>
        <p className="text-[11px] font-mono text-zinc-600 mt-1">
          El cron prepara propuestas; nada sale sin este botón. Un mensaje por prospecto: no hay
          seguimiento automático.
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-xs font-mono text-rose-200 whitespace-pre-wrap">
          {error}
        </div>
      )}

      {!error && <OutreachClient org={org} proposals={rows} />}
    </div>
  );
}

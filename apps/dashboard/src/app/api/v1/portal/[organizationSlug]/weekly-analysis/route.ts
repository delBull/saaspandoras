import { NextRequest, NextResponse } from 'next/server';
import { resolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { hasPortalPermission } from '@/lib/portal/permissions';
import { buildTenantWeeklyAnalysis } from '@/lib/reporting/tenant-weekly-analysis';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET `/api/v1/portal/[organizationSlug]/weekly-analysis`
 *
 * Snapshot semanal tenant-scoped. La organización sale de `resolvePortalContext`
 * (sesión verificada), nunca de un parámetro libre. Pensado para el portal y,
 * en una fase posterior, para el Developer Hub con autorización equivalente.
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ organizationSlug: string }> },
) {
  const { organizationSlug } = await context.params;
  let portal;
  try {
    portal = await resolvePortalContext(organizationSlug);
  } catch {
    return NextResponse.json(
      { ok: false, code: 'PORTAL_SESSION_REQUIRED', error: 'Sesión de portal requerida.' },
      { status: 401 },
    );
  }
  const authorizedSlug = portal.tenant.organizationSlug || portal.organization.slug;
  if (authorizedSlug.toLowerCase() !== organizationSlug.toLowerCase()) {
    return NextResponse.json(
      { ok: false, code: 'ORG_MISMATCH', error: 'La sesión no corresponde a esa organización.' },
      { status: 403 },
    );
  }
  if (!hasPortalPermission(portal.tenant.permissions, 'organization.read')) {
    return NextResponse.json(
      { ok: false, code: 'FORBIDDEN_PERMISSION', error: "Falta permiso 'organization.read'." },
      { status: 403 },
    );
  }
  try {
    const analysis = await buildTenantWeeklyAnalysis(authorizedSlug);
    return NextResponse.json({ ok: true, analysis });
  } catch (error) {
    console.error(
      '[portal/weekly-analysis]',
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json({ ok: false, error: 'UNAVAILABLE' }, { status: 500 });
  }
}

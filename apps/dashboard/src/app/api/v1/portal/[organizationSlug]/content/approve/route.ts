import { NextRequest, NextResponse } from 'next/server';
import { resolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { hasPortalPermission } from '@/lib/portal/permissions';
import { setApproval } from '@/lib/content/publications';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST `/api/v1/portal/[organizationSlug]/content/approve`
 *
 * Aprobación de una pieza de Instagram del tenant. La organización autoritativa
 * sale de `resolvePortalContext` (sesión verificada), nunca del cuerpo; el slug
 * de la ruta sólo se usa para comprobar pertenencia.
 *
 * Exige el permiso `growth.content` del rol del portal. El actor queda en
 * `approved_by` para que la decisión tenga evidencia.
 */
export async function POST(
  req: NextRequest,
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

  const authorizedSlug = portal.tenant.organizationSlug;
  const requestedSlug = portal.organization.slug;
  if (authorizedSlug.toLowerCase() !== organizationSlug.toLowerCase() && requestedSlug.toLowerCase() !== organizationSlug.toLowerCase()) {
    return NextResponse.json(
      { ok: false, code: 'ORG_MISMATCH', error: 'La sesión no corresponde a esa organización.' },
      { status: 403 },
    );
  }

  if (!hasPortalPermission(portal.tenant.permissions, 'growth.content')) {
    return NextResponse.json(
      {
        ok: false,
        code: 'FORBIDDEN_PERMISSION',
        error: "La sesión no tiene el permiso 'growth.content'.",
      },
      { status: 403 },
    );
  }

  let body: { series?: unknown; approved?: unknown };
  try {
    body = (await req.json()) as { series?: unknown; approved?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: 'JSON inválido' }, { status: 400 });
  }

  const series = typeof body.series === 'string' ? body.series.trim() : '';
  if (!series || typeof body.approved !== 'boolean') {
    return NextResponse.json(
      { ok: false, error: 'faltan series o approved' },
      { status: 400 },
    );
  }

  try {
    const org = portal.tenant.organizationSlug || portal.organization.slug;
    const row = await setApproval(org, series, body.approved, `portal:${portal.tenant.actorId}`);
    if (!row) {
      // No se crea una pieza nueva ni se actualiza la de otra organización.
      return NextResponse.json({ ok: false, error: 'NOT_FOUND' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, row });
  } catch (error) {
    console.error(
      '[portal/content/approve]',
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json({ ok: false, error: 'STORAGE_ERROR' }, { status: 500 });
  }
}

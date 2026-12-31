import { NextResponse } from 'next/server';
import { getNexusAuthContext } from '@saasfly/shared';
import { getLeadTimeline } from '@/lib/growth/lead-timeline';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/growth/leads/[id]/timeline — historial unificado del lead
 * (eventos, calificación, mensajes de WhatsApp y próximo paso).
 * Autoridad: sesión Nexus verificada; ADMIN/SUPER_ADMIN o misma organización.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getNexusAuthContext(request.headers);
    if (!auth.isAuthenticated) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      return NextResponse.json({ error: 'Lead inválido' }, { status: 400 });
    }
    const data = await getLeadTimeline(id);
    if (!data) return NextResponse.json({ error: 'Lead no encontrado' }, { status: 404 });

    const isAdminRole = auth.role === 'SUPER_ADMIN' || auth.role === 'ADMIN';
    const sameOrg = data.lead.org && data.lead.org === String(auth.canonicalOrgId ?? '');
    if (!isAdminRole && !sameOrg) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    return NextResponse.json({ ok: true, ...data });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[growth/leads/timeline]', message);
    return NextResponse.json({ error: 'No se pudo leer el historial del lead.' }, { status: 500 });
  }
}

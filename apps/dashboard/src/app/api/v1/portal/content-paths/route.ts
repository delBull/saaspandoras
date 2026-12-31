import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { z } from 'zod';
import { db } from '@saasfly/db-core';
import { contentCalendarItems } from '@/lib/content/calendar-schema';
import { resolvePortalContext } from '@/lib/portal/resolve-portal-context';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  organizationSlug: z.string().trim().min(1).max(120),
  name: z.string().trim().min(3).max(160),
  vertical: z.string().trim().max(60).optional().default('general'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

function localDatePlusDays(base: Date, days: number): string {
  const d = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * POST /api/v1/portal/content-paths — crea un camino de contenido como
 * borradores del calendario del tenant (4 reels + 4 historias semanales).
 * Nada se publica: entra `DRAFT`, `is_produced=false` y requiere copy,
 * keyword/entregable y aprobación humana antes de pasar a la cola real.
 *
 * La organización se resuelve desde la sesión del portal, nunca del body.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' },
        { status: 400 },
      );
    }
    const { organizationSlug, name, vertical, startDate } = parsed.data;

    let ctx: Awaited<ReturnType<typeof resolvePortalContext>>;
    try {
      ctx = await resolvePortalContext(organizationSlug);
    } catch {
      return NextResponse.json({ ok: false, error: 'Sesión de portal requerida' }, { status: 401 });
    }
    const role = String(ctx.tenant.role ?? '').toLowerCase();
    if (role !== 'owner' && role !== 'admin') {
      return NextResponse.json(
        { ok: false, error: 'Sólo owner/admin del tenant puede crear caminos.' },
        { status: 403 },
      );
    }
    const org = ctx.tenant.organizationSlug;
    const pathId = crypto.randomUUID().slice(0, 8);
    const calendarKey = `path-${org}-${pathId}`.slice(0, 120);
    const start = startDate ? new Date(`${startDate}T12:00:00`) : new Date();

    const rows = [];
    for (let i = 1; i <= 4; i += 1) {
      const weekDate = localDatePlusDays(start, (i - 1) * 7);
      rows.push({
        organizationId: org,
        calendarKey,
        dayIndex: i,
        scheduledFor: weekDate,
        channel: 'instagram',
        format: 'reel',
        seriesNo: `CP${i}`,
        title: `${name.slice(0, 140)} · reel ${i}`,
        hook: null,
        mechanic: 'none',
        status: 'DRAFT',
        isProduced: false,
        account: 'tenant',
        lane: 'path',
        pillar: vertical || 'general',
        season: name.slice(0, 200),
        copy: null,
        url: null,
        notes:
          'Camino creado desde plantilla (borrador). Define copy, keyword/entregable (PDF + landing) y aprueba antes de publicar.',
        source: 'path-template',
        externalId: `${calendarKey}-r${i}`,
      });
      rows.push({
        organizationId: org,
        calendarKey,
        dayIndex: i,
        scheduledFor: localDatePlusDays(start, (i - 1) * 7 + 2),
        channel: 'instagram',
        format: 'story',
        seriesNo: `CPS${i}`,
        title: `${name.slice(0, 140)} · historia ${i}`,
        hook: null,
        mechanic: 'none',
        status: 'DRAFT',
        isProduced: false,
        account: 'tenant',
        lane: 'path',
        pillar: vertical || 'general',
        season: name.slice(0, 200),
        copy: null,
        url: null,
        notes:
          'Historia interactiva del camino (borrador). Agrega encuesta/quiz y landing verificada antes de aprobar.',
        source: 'path-template',
        externalId: `${calendarKey}-s${i}`,
      });
    }

    await db.insert(contentCalendarItems).values(rows);

    return NextResponse.json({ ok: true, pathId, calendarKey, created: rows.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[portal/content-paths] error:', message);
    return NextResponse.json({ ok: false, error: 'No se pudo crear el camino.' }, { status: 500 });
  }
}

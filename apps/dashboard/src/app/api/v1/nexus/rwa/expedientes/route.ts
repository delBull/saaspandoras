import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db, rwaExpedientes } from '@saasfly/db-core';
import { and, desc, eq } from '@saasfly/db-core';
import { getNexusAuthContext } from '@saasfly/shared';
import { computeExpedienteChecklist, type ExpedienteSections } from '@/lib/rwa/expedientes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const sectionsSchema = z.record(z.string(), z.record(z.string(), z.unknown()));
const createSchema = z.object({
  title: z.string().trim().min(2).max(200),
  projectSlug: z.string().trim().max(120).optional().nullable(),
  sections: sectionsSchema.optional().default({}),
});
const patchSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(2).max(200).optional(),
  projectSlug: z.string().trim().max(120).optional().nullable(),
  sections: sectionsSchema.optional(),
  status: z.enum(['DRAFT', 'IN_REVIEW', 'APPROVED', 'REJECTED']).optional(),
});

async function requireActor(request: Request) {
  const auth = await getNexusAuthContext(request.headers);
  if (!auth.isAuthenticated) return null;
  const canManage = auth.permissions?.['nexus.manage'] || auth.permissions?.['growth.manage'] || auth.role === 'SUPER_ADMIN' || auth.role === 'ADMIN';
  if (!canManage) return null;
  return { orgId: String(auth.canonicalOrgId || 'pandoras'), actor: auth.collaboratorId ? `collaborator:${auth.collaboratorId}` : (auth.wallet || auth.email || 'nexus') };
}

export async function GET(request: Request) {
  const actor = await requireActor(request);
  if (!actor) {
    const auth = await getNexusAuthContext(request.headers);
    return NextResponse.json({ error: auth.isAuthenticated ? 'Forbidden' : 'Unauthorized' }, { status: auth.isAuthenticated ? 403 : 401 });
  }
  try {
    const id = new URL(request.url).searchParams.get('id');
    if (id) {
      const rows = await db.select().from(rwaExpedientes).where(eq(rwaExpedientes.id, id)).limit(1);
      const row = rows[0];
      if (!row) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });
      if (row.canonicalOrgId !== actor.orgId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      return NextResponse.json({ ok: true, expediente: { ...row, checklist: computeExpedienteChecklist(row.sections as ExpedienteSections) } });
    }
    const rows = await db.select().from(rwaExpedientes).where(eq(rwaExpedientes.canonicalOrgId, actor.orgId)).orderBy(desc(rwaExpedientes.updatedAt)).limit(100);
    return NextResponse.json({
      ok: true,
      expedientes: rows.map((row) => ({ ...row, checklist: computeExpedienteChecklist(row.sections as ExpedienteSections) })),
    });
  } catch (error) {
    console.error('[rwa/expedientes] GET:', error);
    return NextResponse.json({ error: 'No se pudieron leer los expedientes' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const actor = await requireActor(request);
  if (!actor) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const parsed = createSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }, { status: 400 });
  try {
    const checklist = computeExpedienteChecklist(parsed.data.sections as ExpedienteSections);
    const [row] = await db
      .insert(rwaExpedientes)
      .values({
        canonicalOrgId: actor.orgId,
        projectSlug: parsed.data.projectSlug ?? null,
        title: parsed.data.title,
        status: 'DRAFT',
        sections: parsed.data.sections,
        missing: checklist.missing,
        createdBy: actor.actor,
        updatedBy: actor.actor,
      })
      .returning();
    return NextResponse.json({ ok: true, expediente: { ...row, checklist } }, { status: 201 });
  } catch (error) {
    console.error('[rwa/expedientes] POST:', error);
    return NextResponse.json({ error: 'No se pudo crear el expediente' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const actor = await requireActor(request);
  if (!actor) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const parsed = patchSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }, { status: 400 });
  try {
    const existing = await db
      .select()
      .from(rwaExpedientes)
      .where(and(eq(rwaExpedientes.id, parsed.data.id), eq(rwaExpedientes.canonicalOrgId, actor.orgId)))
      .limit(1);
    if (!existing[0]) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });
    const sections = (parsed.data.sections ?? existing[0].sections ?? {}) as ExpedienteSections;
    const checklist = computeExpedienteChecklist(sections);
    const [row] = await db
      .update(rwaExpedientes)
      .set({
        ...(parsed.data.title ? { title: parsed.data.title } : {}),
        ...(parsed.data.projectSlug !== undefined ? { projectSlug: parsed.data.projectSlug } : {}),
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        sections: sections as Record<string, unknown>,
        missing: checklist.missing,
        updatedBy: actor.actor,
        updatedAt: new Date(),
      })
      .where(and(eq(rwaExpedientes.id, parsed.data.id), eq(rwaExpedientes.canonicalOrgId, actor.orgId)))
      .returning();
    return NextResponse.json({ ok: true, expediente: { ...row, checklist } });
  } catch (error) {
    console.error('[rwa/expedientes] PATCH:', error);
    return NextResponse.json({ error: 'No se pudo actualizar el expediente' }, { status: 500 });
  }
}

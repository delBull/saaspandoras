import { NextResponse } from 'next/server';
import { and, db, desc, eq, gte, isNotNull } from '@saasfly/db-core';
import { agentA2aRequests, nexusCollaborators } from '@saasfly/db/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 📬 Resumen diario de altas A2A auto-aprobadas
 *
 * La política aprueba sola el primer agente. Eso **no** se notifica uno por uno
 * (sería ruido): se manda un resumen al canal de alertas una vez al día, para que
 * el owner vea qué entró sin intervención suya. Las aprobaciones humanas y las
 * ampliaciones sí avisan al momento.
 *
 * Protegido por CRON_SECRET (igual que el resto de crons).
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const provided =
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ??
    new URL(req.url).searchParams.get('secret') ??
    '';
  if (!secret || provided !== secret) {
    return NextResponse.json({ ok: false, error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const rows = await db
    .select({
      agentId: agentA2aRequests.agentId,
      requestedBy: agentA2aRequests.requestedBy,
      capabilities: agentA2aRequests.capabilities,
      policyVersion: agentA2aRequests.policyVersion,
      decidedAt: agentA2aRequests.decidedAt,
      email: nexusCollaborators.email,
    })
    .from(agentA2aRequests)
    .leftJoin(nexusCollaborators, eq(nexusCollaborators.id, agentA2aRequests.collaboratorId))
    .where(
      and(
        eq(agentA2aRequests.status, 'APPROVED'),
        isNotNull(agentA2aRequests.policyVersion),
        gte(agentA2aRequests.decidedAt, since),
      ),
    )
    .orderBy(desc(agentA2aRequests.decidedAt))
    .limit(50);

  if (rows.length === 0) {
    return NextResponse.json({ ok: true, notified: false, count: 0 });
  }

  const webhook = process.env.DISCORD_WEBHOOK_PANDORAS_ALERTS;
  if (!webhook) {
    return NextResponse.json({ ok: true, notified: false, count: rows.length, reason: 'WEBHOOK_NOT_CONFIGURED' });
  }

  const lines = rows
    .map(
      (row) =>
        `• **${row.agentId}** — ${row.email ?? row.requestedBy} · ${(row.capabilities as string[] | null)?.length ?? 0} capacidades · ${row.policyVersion}`,
    )
    .join('\n');

  const payload = {
    username: 'Pandoras Alerts',
    embeds: [
      {
        title: `🤖 ${rows.length} agente(s) A2A aprobados automáticamente (24 h)`,
        description: lines.slice(0, 3800),
        color: 0x6366f1,
        footer: { text: 'Política a2a-v1 · revisa y revoca desde el Developer Hub' },
        timestamp: new Date().toISOString(),
      },
    ],
  };

  try {
    const res = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
    return NextResponse.json({ ok: res.ok, notified: res.ok, count: rows.length });
  } catch (err: any) {
    console.error('[a2a-digest] Discord falló:', err?.message || err);
    return NextResponse.json({ ok: false, error: 'DISCORD_FAILED', count: rows.length }, { status: 502 });
  }
}

import { NextResponse } from 'next/server';
import {
  buildRunwayTelegramMessage,
  buildWeeklyDigestHtml,
  buildWeeklyDigestText,
  collectContentRunway,
  type OrgRunway,
} from '@/lib/content/runway';
import {
  cdmxNowParts,
  ensureRunwayAlertsSchema,
  findDueRunwayAlerts,
  hasWeeklyDigestBeenSent,
  recordRunwayAlerts,
  recordWeeklyDigest,
  shouldSendWeeklyDigest,
} from '@/lib/content/runway-alerts';
import { notifyTeamTelegram } from '@/lib/nexus/telegram-notify';
import { notifyTenant } from '@/lib/marketing/launches';
import { sendEmail } from '@/lib/email/client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/**
 * GET /api/cron/content-runway
 *
 * Radar de agotamiento de contenido. Dos corridas diarias (08:00 y 14:00 CDMX):
 * - Agrega la cola real de Instagram/X, borradores de blog, material de
 *   newsletter y aprobaciones pendientes por organización.
 * - Si un canal entra en ámbar/rojo, manda UNA alerta por organización a
 *   Telegram del equipo (con fallback automático a Discord del helper).
 * - Lunes 08:00 CDMX manda además el resumen semanal por correo a administración.
 *
 * Costo: consultas agregadas fijas (sin loops por org en DB), sin LLM, sin
 * llamadas externas si no hay alertas que enviar. `?dry=1` no escribe ni envía.
 */
export async function GET(req: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return NextResponse.json({ ok: false, error: 'CRON_SECRET_NOT_CONFIGURED' }, { status: 503 });
  }
  if (req.headers.get('authorization') !== `Bearer ${expected}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const url = new URL(req.url);
    const dryRun = url.searchParams.get('dry') === '1';
    const orgParam = url.searchParams.get('org') || undefined;
    const forceWeekly = url.searchParams.get('weekly') === '1';
    const now = new Date();

    const runways = await collectContentRunway({ org: orgParam, now });

    if (!dryRun) {
      await ensureRunwayAlertsSchema();
    }

    const due = await findDueRunwayAlerts(runways, now, { dryRun });
    const dueByOrg = new Map(due.map((item) => [item.org, item] as const));

    let alertsSent = 0;
    const results: Array<{
      org: string;
      level: string;
      channels: string[];
      sent: boolean;
      error?: string;
    }> = [];

    for (const runway of runways) {
      const dueItem = dueByOrg.get(runway.org);
      if (!dueItem) continue;

      const messageRunway: OrgRunway = {
        org: runway.org,
        channels: dueItem.dueChannels,
        alerts: dueItem.dueChannels,
        highestLevel: dueItem.highestLevel,
        recommendations: runway.recommendations ?? [],
      };

      if (dryRun) {
        results.push({
          org: runway.org,
          level: dueItem.highestLevel,
          channels: dueItem.dueChannels.map((channel) => channel.channel),
          sent: false,
        });
        continue;
      }

      const text = buildRunwayTelegramMessage(messageRunway);
      // Pandora's (interna) avisa al equipo; cada tenant recibe su aviso por
      // su propio canal (misma lógica que launches/engagement, aislado por org).
      const isPandoras = runway.org === 'pandoras';
      const delivered = isPandoras
        ? await notifyTeamTelegram(text, {
            roles: ['SUPER_ADMIN', 'ADMIN', 'ADMIN_OPERATIONS', 'ADMIN_MARKETING'],
          })
        : await notifyTenant(runway.org, text);
      if (delivered > 0) {
        await recordRunwayAlerts({
          org: runway.org,
          channels: dueItem.dueChannels,
          sentAt: now,
        });
        // Herencia a tenants: la alerta también deja tarea operativa con
        // seguimiento y camino nuevo recomendado (dedupe por org+canal+día).
        try {
          const { ensureRunwayTasks } = await import('@/lib/content/runway-tasks');
          await ensureRunwayTasks(messageRunway, now);
        } catch (taskErr) {
          console.warn('[cron/content-runway] no se pudo crear tarea:', taskErr);
        }
        alertsSent += 1;
        results.push({
          org: runway.org,
          level: dueItem.highestLevel,
          channels: dueItem.dueChannels.map((channel) => channel.channel),
          sent: true,
        });
      } else {
        results.push({
          org: runway.org,
          level: dueItem.highestLevel,
          channels: dueItem.dueChannels.map((channel) => channel.channel),
          sent: false,
          error: isPandoras ? 'TELEGRAM_NOT_DELIVERED' : 'TENANT_CHANNEL_NOT_DELIVERED',
        });
      }
    }

    // Resumen semanal por correo (lunes 08:00 CDMX), idempotente por fecha.
    const weekly: { attempted: boolean; sent: boolean; reason: string | null } = {
      attempted: false,
      sent: false,
      reason: null,
    };
    const parts = cdmxNowParts(now);
    if (forceWeekly || shouldSendWeeklyDigest(now)) {
      if (dryRun) {
        weekly.reason = 'DRY_RUN';
      } else if (await hasWeeklyDigestBeenSent(parts.dateKey)) {
        weekly.reason = 'ALREADY_SENT';
      } else {
        const recipients = weeklyRecipients();
        if (!recipients.length) {
          weekly.reason = 'ADMIN_EMAILS_NOT_CONFIGURED';
        } else {
          weekly.attempted = true;
          try {
            const result = await sendEmail({
              to: recipients,
              subject: `Radar de contenido — ${parts.label}`,
              html: buildWeeklyDigestHtml(runways, parts.label),
              text: buildWeeklyDigestText(runways, parts.label),
            });
            if (result?.success === false) {
              weekly.reason = 'EMAIL_FAILED';
            } else {
              await recordWeeklyDigest({ dateKey: parts.dateKey, orgCount: runways.length, sentAt: now });
              weekly.sent = true;
            }
          } catch (error) {
            weekly.reason = `EMAIL_ERROR: ${error instanceof Error ? error.message : 'error'}`.slice(0, 200);
          }
        }
      }
    }

    return NextResponse.json({
      ok: true,
      dryRun,
      checkedOrgs: runways.length,
      alertsDue: due.length,
      alertsSent,
      weekly,
      results,
    });
  } catch (error) {
    console.error('[cron/content-runway] error:', error instanceof Error ? error.message : error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : 'error' },
      { status: 500 },
    );
  }
}

function weeklyRecipients(): string[] {
  const raw = [process.env.ADMIN_EMAILS, process.env.ADMIN_EMAIL]
    .filter(Boolean)
    .join(',');
  const emails = raw
    .split(/[,\s;]+/)
    .map((value) => value.trim())
    .filter((value) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(value));
  return Array.from(new Set(emails));
}

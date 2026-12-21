import { NextResponse, type NextRequest } from "next/server";
import postgres from "postgres";
import { notifyTenant } from "@/lib/marketing/launches";
import {
  DEFAULT_SERVICE_PROBES,
  buildServiceFailureText,
  buildServiceRecoveryText,
  checkServiceProbe,
  shouldSendFailureAlert,
  shouldSendRecoveryAlert,
  type ServiceAlertState,
  type ServiceCheckResult,
} from "@/lib/ops/service-health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * `GET /api/cron/service-health` — alerta de caída de servicios críticos.
 *
 * Corre cada 15 min. Si una sonda falla, avisa por el canal de operación
 * (Discord de Pandora's con fallback a Telegram) y no repite el mismo aviso
 * durante 60 min. Cuando el servicio vuelve, manda una sola recuperación.
 *
 * `?dry=1` evalúa y devuelve el texto sin enviar ni escribir estado.
 */

function sql() {
  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
  return postgres(url, {
    ssl: "require",
    max: 1,
    idle_timeout: 15,
    // `create table if not exists` emite NOTICE 42P07 en cada arranque; no es un error.
    onnotice: () => undefined,
  });
}

async function ensureStateTable(db: ReturnType<typeof sql>) {
  await db`
    create table if not exists ops_alert_state (
      alert_key text primary key,
      status text not null check (status in ('up','down')),
      last_alert_at timestamptz,
      updated_at timestamptz not null default now()
    )
  `;
}

async function readState(db: ReturnType<typeof sql>, name: string): Promise<ServiceAlertState | undefined> {
  const rows = await db<Array<{ status: string; last_alert_at: Date | null }>>`
    select status, last_alert_at from ops_alert_state where alert_key = ${name} limit 1
  `;
  const row = rows[0];
  if (!row) return undefined;
  return {
    name,
    status: row.status === 'down' ? 'down' : 'up',
    lastAlertAt: row.last_alert_at ? new Date(row.last_alert_at) : null,
  };
}

async function writeState(
  db: ReturnType<typeof sql>,
  name: string,
  status: 'up' | 'down',
  alertedAt: Date | null,
) {
  await db`
    insert into ops_alert_state (alert_key, status, last_alert_at, updated_at)
    values (${name}, ${status}, ${alertedAt}, now())
    on conflict (alert_key) do update
      set status = excluded.status,
          last_alert_at = coalesce(excluded.last_alert_at, ops_alert_state.last_alert_at),
          updated_at = now()
  `;
}

async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const bootstrap = process.env.X_BOOTSTRAP_KEY ?? "";
  const header = req.headers.get("authorization") ?? "";
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const authorized =
    (secret && (header === `Bearer ${secret}` || key === secret)) || (bootstrap && key === bootstrap);
  if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const dry = req.nextUrl.searchParams.get("dry") === "1";
  const db = sql();
  const checkedAt = new Date();

  try {
    const checks: ServiceCheckResult[] = await Promise.all(
      DEFAULT_SERVICE_PROBES.map((probe) => checkServiceProbe(probe)),
    );

    if (dry) {
      const failures = checks.filter((check) => !check.ok);
      return NextResponse.json({
        ok: true,
        dryRun: true,
        checkedAt: checkedAt.toISOString(),
        checks,
        wouldAlert: failures.length > 0,
        text: failures.length > 0 ? buildServiceFailureText(failures, checkedAt) : null,
      });
    }

    await ensureStateTable(db);
    const failures = checks.filter((check) => !check.ok);
    const recovered = checks.filter((check) => check.ok);
    let alertsSent = 0;
    let skipped = 0;

    if (failures.length > 0) {
      const toAlert: ServiceCheckResult[] = [];
      for (const failure of failures) {
        const previous = await readState(db, failure.name);
        if (shouldSendFailureAlert(previous, checkedAt)) toAlert.push(failure);
        else skipped += 1;
      }
      if (toAlert.length > 0) {
        const delivered = await notifyTenant("pandoras", buildServiceFailureText(toAlert, checkedAt));
        if (delivered > 0) {
          for (const failure of toAlert) {
            await writeState(db, failure.name, 'down', checkedAt);
          }
          alertsSent += 1;
        }
      }
      // Un servicio que sigue caído mantiene `down` aunque no se repita el aviso.
      for (const failure of failures) {
        const previous = await readState(db, failure.name);
        if (previous?.status !== 'down') {
          await writeState(db, failure.name, 'down', previous?.lastAlertAt ?? null);
        }
      }
    }

    if (failures.length === 0) {
      const toRecover: ServiceCheckResult[] = [];
      for (const check of recovered) {
        const previous = await readState(db, check.name);
        if (shouldSendRecoveryAlert(previous)) toRecover.push(check);
      }
      if (toRecover.length > 0) {
        const delivered = await notifyTenant("pandoras", buildServiceRecoveryText(toRecover, checkedAt));
        if (delivered > 0) alertsSent += 1;
      }
      for (const check of recovered) {
        const previous = await readState(db, check.name);
        if (previous?.status === 'down' || !previous) {
          await writeState(db, check.name, 'up', null);
        }
      }
    }

    return NextResponse.json({
      ok: true,
      checkedAt: checkedAt.toISOString(),
      checks,
      failed: failures.map((item) => item.name),
      alertsSent,
      skipped,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    console.error("[cron/service-health]", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;

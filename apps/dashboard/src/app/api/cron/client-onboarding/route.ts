import { NextRequest, NextResponse } from "next/server";
import {
  processClientOnboardingEmails,
  sendQuestionnaireReminders,
} from "@/lib/nexus/client-onboarding-emails";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * `GET /api/cron/client-onboarding` — drena los correos de onboarding de cliente
 * (bienvenida inmediata y cuestionario programado a +24 h).
 *
 * Idempotente: cada fila se reclama con `status='pending' -> 'sending'`; un
 * reintento del cron no reenvía una fila ya `sent`.
 *
 * Auth: `Authorization: Bearer $CRON_SECRET` (Vercel Cron lo envía solo) o
 * `?key=$CRON_SECRET`. Fail-closed en producción.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const header = req.headers.get("authorization") ?? "";
  const key = new URL(req.url).searchParams.get("key") ?? "";
  const authorized = Boolean(secret) && (header === `Bearer ${secret}` || key === secret);
  if (process.env.NODE_ENV === "production" && !authorized) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await processClientOnboardingEmails({ limit: 20 });
    let reminders = { checked: 0, sent: 0, failed: 0 };
    try {
      reminders = await sendQuestionnaireReminders({ limit: 20 });
    } catch (reminderError) {
      console.error("[cron/client-onboarding] reminders error:", reminderError);
    }
    return NextResponse.json({ ok: true, ...summary, reminders });
  } catch (error) {
    if (error instanceof Error && error.message.includes('relation "client_onboarding_emails" does not exist')) {
      return NextResponse.json(
        { ok: false, error: "NOT_CONFIGURED: falta migración 0146_client_onboarding_emails.sql" },
        { status: 503 },
      );
    }
    console.error("[cron/client-onboarding] error:", error);
    return NextResponse.json({ ok: false, error: "Internal error" }, { status: 500 });
  }
}

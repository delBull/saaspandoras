import { NextRequest, NextResponse } from "next/server";
import { OutboxProcessor } from "@/lib/outbox/processor";

// Wire the Execution Bridge handlers (operational_intent::OPERATIONAL_INTENT_APPROVED)
// into the global outbox registry before the processor drains events.
import "@/lib/hermes/composition";
// Handler background de claims PBOX (pbox_claim::pbox.mint) — sin simulación.
import "@/lib/pbox/register";

// Configured for Vercel Cron. This route should only be accessible via cron.
export const maxDuration = 60;
export const dynamic = "force-dynamic";

async function handle(request: NextRequest) {
  // En Vercel Cron el header es `Authorization: Bearer <CRON_SECRET>` (GET).
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!cronSecret && process.env.NODE_ENV === "production") {
    // Fail-closed: sin CRON_SECRET no se expone el worker en producción.
    return NextResponse.json({ error: "CRON_SECRET_NOT_CONFIGURED" }, { status: 503 });
  }

  const searchParams = request.nextUrl.searchParams;
  const batchSizeParam = searchParams.get("batchSize");
  const batchSize = batchSizeParam ? parseInt(batchSizeParam, 10) : 50;

  console.log(`[Cron] Starting Outbox Processor (Batch Size: ${batchSize})...`);

  const processor = new OutboxProcessor({
    batchSize: Number.isFinite(batchSize) && batchSize > 0 ? batchSize : 50,
    workerId: `cron-${Date.now()}`,
  });

  const result = await processor.processBatch();

  console.log(`[Cron] Outbox Processor finished. Result:`, result);

  return NextResponse.json(result);
}

export async function GET(request: NextRequest) {
  return handle(request);
}

export async function POST(request: NextRequest) {
  return handle(request);
}

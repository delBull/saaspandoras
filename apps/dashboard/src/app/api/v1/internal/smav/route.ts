import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getNexusAuthContext } from "@saasfly/shared";
import {
  approveSmavIntake,
  createSmavInternal,
  listSmavAdminEngagements,
  markSmavAnalyzing,
  notifySmavTeam,
  publishSmavResults,
  requestSmavData,
  sendSmavTeamMessage,
  updateSmavInternal,
} from "@/lib/smav/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `/api/v1/internal/smav` — operación interna de SMAV.
 *
 * Autoridad: sesión de Nexus de equipo Pandora's (o secreto interno de máquina,
 * fail-closed). Nunca se expone al portal del tenant: aquí sí se ve el trabajo
 * manual y las notas internas.
 */

const HOUSE_ROLES = new Set([
  "SUPER_ADMIN",
  "ADMIN",
  "ADMIN_OPERATIONS",
  "ADMIN_MARKETING",
  "MARKETING",
  "OPERATOR",
  "OWNER",
]);

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

async function authorizeInternal(req: NextRequest): Promise<{ ok: true; actor: string } | { ok: false; status: number; error: string }> {
  const suppliedSecret =
    req.headers.get("x-internal-secret") ||
    (req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "");
  const machineSecrets = [
    process.env.INTERNAL_SECRET,
    process.env.CRON_SECRET,
    process.env.X_BOOTSTRAP_KEY,
  ].filter((value): value is string => Boolean(value && value.trim()));

  if (suppliedSecret && machineSecrets.some((secret) => safeEqual(suppliedSecret, secret))) {
    return { ok: true, actor: "internal-service" };
  }

  try {
    const auth = await getNexusAuthContext(req.headers);
    const role = String(auth.role ?? "").toUpperCase();
    const permissions = (auth.permissions ?? {}) as unknown as Record<string, boolean | undefined>;
    const allowed =
      auth.isAuthenticated &&
      (HOUSE_ROLES.has(role) || permissions["growth.manage"] === true || permissions["nexus.manage"] === true);
    if (!allowed) {
      return { ok: false, status: 403, error: "FORBIDDEN" };
    }
    return {
      ok: true,
      actor: auth.email || auth.name || `nexus:${role || "operator"}`,
    };
  } catch {
    return { ok: false, status: 401, error: "UNAUTHORIZED" };
  }
}

export async function GET(req: NextRequest) {
  const auth = await authorizeInternal(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  try {
    const engagements = await listSmavAdminEngagements();
    return NextResponse.json({ ok: true, engagements });
  } catch (error) {
    console.error("[internal/smav GET]", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, error: "UNAVAILABLE" }, { status: 500 });
  }
}

const slugSchema = z.string().trim().min(1).max(128);

const requestDataSchema = z.object({
  action: z.literal("request_data"),
  organizationSlug: slugSchema,
  title: z.string().trim().min(1).max(200),
  description: z.string().max(1000).optional().default(""),
  items: z.array(z.string().trim().min(1).max(300)).max(30).optional().default([]),
});

const publishResultsSchema = z.object({
  action: z.literal("publish_results"),
  organizationSlug: slugSchema,
  summary: z.string().max(3000).optional().default(""),
  sections: z
    .array(
      z.object({
        id: z.string().max(80).optional(),
        title: z.string().trim().max(200).optional().default(""),
        summary: z.string().max(1500).optional().default(""),
        bullets: z.array(z.string().max(800)).max(30).optional().default([]),
      }),
    )
    .max(12)
    .optional()
    .default([]),
  nextSteps: z.array(z.string().max(600)).max(20).optional().default([]),
});

const markAnalyzingSchema = z.object({
  action: z.literal("mark_analyzing"),
  organizationSlug: slugSchema,
});

const approveIntakeSchema = z.object({
  action: z.literal("approve_intake"),
  organizationSlug: slugSchema,
  note: z.string().max(2000).optional().default(""),
});

const sendMessageSchema = z.object({
  action: z.literal("send_message"),
  organizationSlug: slugSchema,
  message: z.string().trim().min(1).max(4000),
});

const updateInternalSchema = z.object({
  action: z.literal("update_internal"),
  organizationSlug: slugSchema,
  notes: z.string().max(4000).optional(),
  parserNotes: z.string().max(4000).optional(),
  audienceNotes: z.string().max(4000).optional(),
  manualTasks: z.array(z.string().max(300)).max(30).optional(),
});

const createInternalSchema = z.object({
  action: z.literal("create_internal"),
  organizationSlug: slugSchema,
  vertical: z.enum(["hermes", "growth", "rwa", "nonprofit", "rescue", "unsure"]).optional().default("unsure"),
  note: z.string().max(2000).optional().default(""),
});

const notifyTeamSchema = z.object({
  action: z.literal("notify_team"),
  organizationSlug: z.string().trim().max(128).optional().default(""),
  message: z.string().max(1500).optional().default(""),
});

export async function POST(req: NextRequest) {
  const auth = await authorizeInternal(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "INVALID_JSON" }, { status: 400 });
  }
  const action =
    raw && typeof raw === "object" && "action" in raw ? (raw as { action?: unknown }).action : undefined;

  try {
    if (action === "request_data") {
      const parsed = requestDataSchema.safeParse(raw);
      if (!parsed.success) return NextResponse.json({ ok: false, error: "INVALID_INPUT" }, { status: 400 });
      const result = await requestSmavData({
        slug: parsed.data.organizationSlug,
        title: parsed.data.title,
        description: parsed.data.description,
        items: parsed.data.items,
        actorId: auth.actor,
      });
      if (!result.ok) return NextResponse.json({ ok: false, error: result.code, message: result.message }, { status: result.status });
      return NextResponse.json({ ok: true, engagement: result.data, notify: result.notify });
    }

    if (action === "publish_results") {
      const parsed = publishResultsSchema.safeParse(raw);
      if (!parsed.success) return NextResponse.json({ ok: false, error: "INVALID_INPUT" }, { status: 400 });
      const result = await publishSmavResults({
        slug: parsed.data.organizationSlug,
        results: {
          summary: parsed.data.summary,
          sections: parsed.data.sections,
          nextSteps: parsed.data.nextSteps,
        },
        actorId: auth.actor,
      });
      if (!result.ok) return NextResponse.json({ ok: false, error: result.code, message: result.message }, { status: result.status });
      return NextResponse.json({ ok: true, engagement: result.data, notify: result.notify });
    }

    if (action === "approve_intake") {
      const parsed = approveIntakeSchema.safeParse(raw);
      if (!parsed.success) return NextResponse.json({ ok: false, error: "INVALID_INPUT" }, { status: 400 });
      const result = await approveSmavIntake({
        slug: parsed.data.organizationSlug,
        note: parsed.data.note,
        actorId: auth.actor,
      });
      if (!result.ok) return NextResponse.json({ ok: false, error: result.code, message: result.message }, { status: result.status });
      return NextResponse.json({ ok: true, engagement: result.data });
    }

    if (action === "send_message") {
      const parsed = sendMessageSchema.safeParse(raw);
      if (!parsed.success) return NextResponse.json({ ok: false, error: "INVALID_INPUT" }, { status: 400 });
      const result = await sendSmavTeamMessage({
        slug: parsed.data.organizationSlug,
        body: parsed.data.message,
        actorId: auth.actor,
      });
      if (!result.ok) return NextResponse.json({ ok: false, error: result.code, message: result.message }, { status: result.status });
      return NextResponse.json({ ok: true, engagement: result.data });
    }

    if (action === "mark_analyzing") {
      const parsed = markAnalyzingSchema.safeParse(raw);
      if (!parsed.success) return NextResponse.json({ ok: false, error: "INVALID_INPUT" }, { status: 400 });
      const result = await markSmavAnalyzing({ slug: parsed.data.organizationSlug, actorId: auth.actor });
      if (!result.ok) return NextResponse.json({ ok: false, error: result.code, message: result.message }, { status: result.status });
      return NextResponse.json({ ok: true, engagement: result.data });
    }

    if (action === "update_internal") {
      const parsed = updateInternalSchema.safeParse(raw);
      if (!parsed.success) return NextResponse.json({ ok: false, error: "INVALID_INPUT" }, { status: 400 });
      const result = await updateSmavInternal({
        slug: parsed.data.organizationSlug,
        notes: parsed.data.notes,
        parserNotes: parsed.data.parserNotes,
        audienceNotes: parsed.data.audienceNotes,
        manualTasks: parsed.data.manualTasks,
        actorId: auth.actor,
      });
      if (!result.ok) return NextResponse.json({ ok: false, error: result.code, message: result.message }, { status: result.status });
      return NextResponse.json({ ok: true, engagement: result.data });
    }

    if (action === "create_internal") {
      const parsed = createInternalSchema.safeParse(raw);
      if (!parsed.success) return NextResponse.json({ ok: false, error: "INVALID_INPUT" }, { status: 400 });
      const result = await createSmavInternal({
        slug: parsed.data.organizationSlug,
        vertical: parsed.data.vertical,
        note: parsed.data.note,
        actorId: auth.actor,
      });
      if (!result.ok) return NextResponse.json({ ok: false, error: result.code, message: result.message }, { status: result.status });
      return NextResponse.json({ ok: true, engagement: result.data, notify: result.notify });
    }

    if (action === "notify_team") {
      const parsed = notifyTeamSchema.safeParse(raw);
      if (!parsed.success) return NextResponse.json({ ok: false, error: "INVALID_INPUT" }, { status: 400 });
      const result = await notifySmavTeam({
        slug: parsed.data.organizationSlug || undefined,
        message: parsed.data.message || undefined,
        actorId: auth.actor,
      });
      if (!result.ok) return NextResponse.json({ ok: false, error: result.code, message: result.message }, { status: result.status });
      return NextResponse.json({ ok: true, notify: result.data.notify });
    }

    return NextResponse.json({ ok: false, error: "UNKNOWN_ACTION" }, { status: 400 });
  } catch (error) {
    console.error("[internal/smav POST]", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, error: "UNAVAILABLE" }, { status: 500 });
  }
}

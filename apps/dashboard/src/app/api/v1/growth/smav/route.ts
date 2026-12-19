import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { portalSessionFromCookieHeader, resolveGrowthActor } from "@/lib/growth/tenant-actor";
import {
  getSmavTenantState,
  submitSmavIntake,
  submitSmavTenantData,
  submitSmavTenantMessage,
} from "@/lib/smav/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `/api/v1/growth/smav` — flujo SMAV del tenant en Growth OS.
 *
 * Autoridad: `resolveGrowthActor` — staff de Pandora's o persona del tenant.
 * El tenant sólo lee su propio estado y escribe su intake / respuestas /
 * mensajes. Los resultados y solicitudes los publica el equipo.
 */

async function authorize(
  req: NextRequest,
  slug: string,
  mode: "read" | "write",
): Promise<
  | { ok: true; slug: string; actorId: string; kind: "staff" | "tenant_user" | "tenant_installation" }
  | { ok: false; response: NextResponse }
> {
  const clean = slug.trim().toLowerCase();
  if (!clean) {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: "INVALID_ORG" }, { status: 400 }),
    };
  }

  const portalToken =
    req.cookies.get("pandoras_portal_session")?.value ??
    portalSessionFromCookieHeader(req.headers.get("cookie"));

  let actor;
  try {
    actor = await resolveGrowthActor({
      requestHeaders: req.headers,
      portalSessionToken: portalToken,
      requestedSlug: clean,
    });
  } catch (error) {
    console.error("[growth/smav authorize]", error instanceof Error ? error.message : error);
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: "UNAUTHENTICATED" }, { status: 401 }),
    };
  }

  if (!actor) {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: "UNAUTHENTICATED" }, { status: 401 }),
    };
  }

  const canAccess =
    actor.kind === "staff"
      ? actor.canWrite || actor.orgSlug === clean
      : actor.orgSlug === clean;

  if (!canAccess) {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: "ORG_MISMATCH" }, { status: 403 }),
    };
  }

  if (mode === "write" && !actor.canWrite) {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: "FORBIDDEN_PERMISSION" }, { status: 403 }),
    };
  }

  return { ok: true, slug: clean, actorId: actor.actorId, kind: actor.kind };
}

const socialHandlesSchema = z.object({
  instagram: z.string().max(300).optional().default(""),
  tiktok: z.string().max(300).optional().default(""),
  youtube: z.string().max(300).optional().default(""),
  linkedin: z.string().max(300).optional().default(""),
});

const intakeSchema = z.object({
  vertical: z.enum(["hermes", "growth", "rwa", "nonprofit", "rescue", "unsure"]),
  brand: z.string().trim().min(1).max(200),
  website: z.string().max(300).optional().default(""),
  country: z.string().max(120).optional().default(""),
  city: z.string().max(120).optional().default(""),
  industry: z.string().max(160).optional().default(""),
  offer: z.string().max(1500).optional().default(""),
  idealCustomer: z.string().max(1500).optional().default(""),
  channels: z.array(z.string().max(60)).max(15).optional().default([]),
  socialHandles: socialHandlesSchema.optional().default({}),
  bestContentLinks: z.string().max(800).optional().default(""),
  goals: z.array(z.string().max(100)).max(15).optional().default([]),
  monthlyLeads: z.string().max(100).optional().default(""),
  adBudget: z.string().max(100).optional().default(""),
  timeline: z.string().max(100).optional().default(""),
  notes: z.string().max(2000).optional().default(""),
  contactName: z.string().max(160).optional().default(""),
  contactEmail: z.string().max(200).optional().default(""),
  consent: z.literal(true),
});

const submitDataSchema = z.object({
  organizationSlug: z.string().min(1).max(128),
  action: z.literal("submit_data"),
  responses: z
    .array(
      z.object({
        requestId: z.string().min(1).max(80),
        response: z.string().trim().min(1).max(4000),
      }),
    )
    .min(1)
    .max(20),
  note: z.string().max(1000).optional(),
});

const sendMessageSchema = z.object({
  organizationSlug: z.string().min(1).max(128),
  action: z.literal("send_message"),
  message: z.string().trim().min(1).max(4000),
});

export async function GET(req: NextRequest) {
  const slug = new URL(req.url).searchParams.get("organizationSlug") ?? "";
  const auth = await authorize(req, slug, "read");
  if (!auth.ok) return auth.response;
  try {
    const state = await getSmavTenantState(auth.slug);
    return NextResponse.json({
      ok: true,
      organizationSlug: auth.slug,
      state,
    });
  } catch (error) {
    console.error("[growth/smav GET]", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, error: "UNAVAILABLE" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "INVALID_JSON" }, { status: 400 });
  }

  const action =
    raw && typeof raw === "object" && "action" in raw ? (raw as { action?: unknown }).action : undefined;
  const slug =
    raw && typeof raw === "object" && "organizationSlug" in raw
      ? String((raw as { organizationSlug?: unknown }).organizationSlug ?? "")
      : "";

  const auth = await authorize(req, slug, "write");
  if (!auth.ok) return auth.response;

  if (action === "submit_intake") {
    const parsed = intakeSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "INVALID_INPUT", details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    try {
      const { consent: _consent, ...payload } = parsed.data;
      const result = await submitSmavIntake({
        slug: auth.slug,
        payload,
        actorId: auth.actorId,
      });
      if (!result.ok) {
        return NextResponse.json({ ok: false, error: result.code, message: result.message }, { status: result.status });
      }
      return NextResponse.json({ ok: true, state: result.data });
    } catch (error) {
      console.error("[growth/smav submit_intake]", error instanceof Error ? error.message : error);
      return NextResponse.json({ ok: false, error: "UNAVAILABLE" }, { status: 500 });
    }
  }

  if (action === "submit_data") {
    const parsed = submitDataSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "INVALID_INPUT", details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    try {
      const result = await submitSmavTenantData({
        slug: auth.slug,
        responses: parsed.data.responses,
        note: parsed.data.note,
        actorId: auth.actorId,
      });
      if (!result.ok) {
        return NextResponse.json({ ok: false, error: result.code, message: result.message }, { status: result.status });
      }
      return NextResponse.json({ ok: true, state: result.data });
    } catch (error) {
      console.error("[growth/smav submit_data]", error instanceof Error ? error.message : error);
      return NextResponse.json({ ok: false, error: "UNAVAILABLE" }, { status: 500 });
    }
  }

  if (action === "send_message") {
    const parsed = sendMessageSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "INVALID_INPUT", details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    try {
      const result = await submitSmavTenantMessage({
        slug: auth.slug,
        body: parsed.data.message,
        actorId: auth.actorId,
      });
      if (!result.ok) {
        return NextResponse.json({ ok: false, error: result.code, message: result.message }, { status: result.status });
      }
      return NextResponse.json({ ok: true, state: result.data });
    } catch (error) {
      console.error("[growth/smav send_message]", error instanceof Error ? error.message : error);
      return NextResponse.json({ ok: false, error: "UNAVAILABLE" }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: false, error: "UNKNOWN_ACTION" }, { status: 400 });
}

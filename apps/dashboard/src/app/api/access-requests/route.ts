import { NextResponse } from "next/server";
import { db } from "@saasfly/db-core";
import {
  accessRequests,
  marketingLeads,
  marketingIdentities,
  normalizeLeadSource,
  recordMissingLeadSource,
} from "@saasfly/db-core";
import { eq, and } from "@saasfly/db-core";
import { processGrowthEvent } from "@/lib/marketing/growth-engine/engine-service";
import { resolvePlatformProject, type ProjectRef } from "@/lib/marketing/platform-project";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public endpoint — no auth required.
// Called from: nextjs /api/waitlist, dashboard /access page, any future surface.
// El lead pertenece al proyecto de PLATAFORMA (formulario de Pandora's), resuelto
// por slug. Antes era `project_id = 1`, un id inexistente: la FK rechazaba la fila
// y el error se descartaba, así que la API respondía éxito sin haber guardado nada.
function calculateSelectionScore(email: string, hasWallet: boolean, metadata?: any) {
  let score = 50;
  const normalizedEmail = email.toLowerCase();
  
  // 1. Keyword Boost (Anti-gaming: limit total boost)
  const keywords = ["fund", "capital", "invest", "yield", "alpha", "vc", "family"];
  const hasKeyword = keywords.some(k => normalizedEmail.includes(k));
  if (hasKeyword) score += 15;

  // 2. Technical Signal
  if (hasWallet) score += 10;

  // 3. Behavioral signals (from metadata)
  if (metadata?.timeOnPage > 60) score += 5;
  if (metadata?.returningUser) score += 5;

  // 4. Spam Penalty (Disposable domains)
  const disposable = ["tempmail.com", "10minutemail.com", "guerrillamail.com", "mailinator.com"];
  if (disposable.some(d => normalizedEmail.endsWith(d))) score -= 30;

  return Math.max(0, Math.min(score, 100));
}

function getApprovalDelay(score: number): number {
  const ms = 60 * 1000;
  if (score >= 85) return (Math.random() * 3 + 2) * ms;           // 2-5 min
  if (score >= 70) return (Math.random() * 20 + 10) * ms;        // 10-30 min
  if (score >= 50) return (Math.random() * 5 + 1) * 60 * ms;     // 1-6 hrs
  return (Math.random() * 10 + 2) * 60 * ms;                    // 2-12 hrs (optimized from 48h)
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as {
      email?: string;
      walletAddress?: string;
      intent?: string;
      source?: string;
      name?: string;
      phoneNumber?: string;
      phone?: string;
      metadata?: Record<string, unknown>;
    };

    const { email, walletAddress, intent, source, metadata } = body;

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Email inválido." }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();
    const metaRecord = (metadata && typeof metadata === "object" ? metadata : {}) as Record<string, unknown>;
    const cleanName = [body.name, metaRecord.name]
      .find((v): v is string => typeof v === "string" && v.trim().length > 0)
      ?.trim()
      .slice(0, 180) || null;
    const cleanPhone = [body.phoneNumber, body.phone, metaRecord.phone, metaRecord.phoneNumber]
      .find((v): v is string => typeof v === "string" && v.trim().length > 0)
      ?.trim()
      .slice(0, 40) || null;

    // ── Proyecto de plataforma (por slug, nunca por id fijo) ────────────────
    // Se resuelve ANTES de escribir: si la plataforma no tiene proyecto, la
    // petición falla de forma explícita y no queda media escritura.
    let platformProject: ProjectRef | null;
    try {
      platformProject = await resolvePlatformProject();
    } catch (resolveErr) {
      console.error("[/api/access-requests] PLATFORM_PROJECT_UNAVAILABLE:", resolveErr);
      return NextResponse.json(
        { success: false, error: "PLATFORM_PROJECT_UNAVAILABLE" },
        { status: 500 },
      );
    }
    if (!platformProject) {
      console.error(
        "[/api/access-requests] PLATFORM_PROJECT_NOT_RESOLVED: no existe projects.slug del proyecto de plataforma",
      );
      return NextResponse.json(
        { success: false, error: "PLATFORM_PROJECT_NOT_RESOLVED" },
        { status: 500 },
      );
    }
    const platformProjectId = platformProject.id;

    // ── Legacy Sync (Backward Compatibility) ────────────────────────────────
    const existingLegacy = await db.query.accessRequests.findFirst({
      where: eq(accessRequests.email, cleanEmail),
    });

    if (existingLegacy) {
      if (walletAddress && !existingLegacy.walletAddress) {
        await db
          .update(accessRequests)
          .set({ walletAddress, metadata: { ...(existingLegacy.metadata as object || {}), ...(metadata || {}) } })
          .where(eq(accessRequests.id, existingLegacy.id));
      }
      // return NextResponse.json({ success: true, existing: true });
    } else {
        const score = calculateSelectionScore(cleanEmail, !!walletAddress, metadata);
        const delayMs = getApprovalDelay(score);
        const eligibleAt = new Date(Date.now() + delayMs);

        await db.insert(accessRequests).values({
            email: cleanEmail,
            walletAddress: walletAddress || null,
            intent: intent || null,
            source: source || "unknown",
            status: "pending",
            score: score,
            eligibleAt: eligibleAt,
            metadata: metadata || null,
        });
    }

    // ── NEW GROWTH OS INTEGRATION ───────────────────────────────────────────
    // Sin `catch` silencioso: si el lead no se puede guardar, la petición falla
    // con un código explícito en vez de responder `success: true`.
    // El evento de Growth es un efecto posterior: si falla, el lead y la
    // solicitud ya persistieron, se reporta `growthSync: FAILED` y se alerta;
    // no se invalida el intake (evita 502 con escritura ya hecha y reintentos).
    let growthSync: "OK" | "FAILED" = "OK";
    try {
        console.log(`🚀 [access-requests] Syncing to Growth OS for ${cleanEmail} (project=${platformProject.slug})`);

        // 1. Resolve Identity
        let identity = await db.query.marketingIdentities.findFirst({
            where: eq(marketingIdentities.email, cleanEmail)
        });

        if (!identity) {
            const [newIdentity] = await db.insert(marketingIdentities).values({
                email: cleanEmail,
                walletAddress: walletAddress || null,
                metadata: { source: source || 'waitlist' }
            }).returning();
            identity = newIdentity;
        }

        if (!identity) {
            throw new Error("IDENTITY_NOT_RESOLVED");
        }

        // 2. Resolve Lead for the platform project
        let lead = await db.query.marketingLeads.findFirst({
            where: and(
                eq(marketingLeads.projectId, platformProjectId),
                eq(marketingLeads.identityId, identity.id)
            )
        });

        if (!lead) {
            const [newLead] = await db.insert(marketingLeads).values({
                projectId: platformProjectId,
                identityId: identity.id,
                email: cleanEmail,
                name: cleanName,
                phoneNumber: cleanPhone,
                walletAddress: walletAddress || null,
                intent: (intent || 'explore') as any,
                origin: source || 'waitlist',
                // Sin origen declarado el lead no se rechaza: se guarda como desconocido.
                source: normalizeLeadSource(source),
                metadata: {
                    source_api: '/api/access-requests',
                    ...(metadata || {})
                }
            }).returning();
            if (!newLead) {
                throw new Error("LEAD_NOT_PERSISTED");
            }
            lead = newLead;
            await recordMissingLeadSource(db, {
                leadId: newLead.id,
                source,
                projectId: platformProjectId,
                origin: source || 'waitlist',
            });
        } else if ((cleanName && !lead.name) || (cleanPhone && !lead.phoneNumber)) {
            await db
                .update(marketingLeads)
                .set({
                    ...(cleanName && !lead.name ? { name: cleanName } : {}),
                    ...(cleanPhone && !lead.phoneNumber ? { phoneNumber: cleanPhone } : {}),
                    updatedAt: new Date(),
                })
                .where(eq(marketingLeads.id, lead.id));
            lead = {
                ...lead,
                name: lead.name || cleanName,
                phoneNumber: lead.phoneNumber || cleanPhone,
            };
        }

        // 3. Fire WAITLIST_JOIN Event (This triggers the New Email Sequence)
        try {
            await processGrowthEvent('WAITLIST_JOIN', {
                id: lead.id,
                email: cleanEmail,
                projectId: platformProjectId,
                intent: intent || lead.intent,
                metadata: {
                    ...metadata,
                    timestamp: Date.now()
                }
            });
            console.log(`✅ [access-requests] Growth OS Event Processed for ${cleanEmail}`);
        } catch (growthEventErr) {
            growthSync = "FAILED";
            console.error(
                `❌ [/api/access-requests] GROWTH_EVENT_FAILED (lead persistido) para ${cleanEmail} (project=${platformProject.slug}):`,
                growthEventErr,
            );
            void import("@/lib/nexus/telegram-notify")
                .then(({ notifyTeamTelegram }) =>
                    notifyTeamTelegram(
                        `<b>Growth event fallido en access-requests</b>\nLead persistido: ${cleanEmail}\nProyecto: ${platformProject.slug}\nEl intake continúa; revisar ejecución de Growth.`,
                    ),
                )
                .catch(() => undefined);
        }
    } catch (growthErr) {
        console.error(
            `❌ [/api/access-requests] GROWTH_SYNC_FAILED para ${cleanEmail} (project=${platformProject.slug}):`,
            growthErr,
        );
        return NextResponse.json(
            { success: false, error: "GROWTH_SYNC_FAILED" },
            { status: 500 },
        );
    }

    return NextResponse.json({ success: true, score: 50, growthSync });
  } catch (err) {
    console.error("[/api/access-requests]", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

// Admin GET — list all pending requests (add auth guard in future)
export async function GET() {
  try {
    const all = await db.query.accessRequests.findMany({
      orderBy: (t, { desc }) => [desc(t.createdAt)],
    });
    return NextResponse.json(all);
  } catch (err) {
    console.error("[/api/access-requests GET]", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

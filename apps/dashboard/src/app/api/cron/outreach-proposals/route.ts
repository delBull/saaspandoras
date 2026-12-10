import { NextResponse, type NextRequest } from "next/server";
import { composeOutreach } from "@/lib/outreach/composer";
import { createVariantTracker } from "@/lib/outreach/variants";
import { resolveHumanizerPolicy } from "@/lib/content/humanizer-gate";
import { logHumanizerScore } from "@/lib/content/humanizer-log";
import { resolveEmailIdentity } from "@/lib/email/identity";
import {
  ensureOutreachSchema,
  insertDraft,
  orgsWithProspects,
  prospectsWithoutProposal,
  type CandidateRow,
} from "@/lib/outreach/repo";
import {
  resolveOutreachWeekendPolicy,
  WEEKEND_SKIP,
  weekendDecision,
  weekendHoldMessage,
  type WeekendDecision,
} from "@/lib/outreach/weekend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * `POST /api/cron/outreach-proposals` — prepara propuestas de primer contacto.
 *
 * **Nunca envía.** Sólo convierte prospectos `NEW`/`APPROVED` sin propuesta en
 * filas `draft` de `outreach_proposals`, listas para que un humano apruebe en
 * `/admin/outreach`.
 *
 * Sin `org`, recorre las organizaciones con bandeja: así un tenant nuevo hereda
 * el ciclo sin tocar el cron. Los prospectos sin correo **no** generan fila y
 * se cuentan aparte (`skipped.missingEmail`): no se escribe a un buzón supuesto.
 *
 * El copy sale de la matriz de `lib/outreach/variants.ts`: la celda se elige por
 * puerta, idioma y la región que el job declare, y la apertura rota dentro del
 * lote por organización. La celda usada se guarda en `payload.variant` y el
 * resumen de la corrida dice cuántas propuestas usó cada variante.
 *
 * `GET` también responde, porque los crons de Vercel llaman por GET; el
 * parámetro `key` acepta `CRON_SECRET` o `X_BOOTSTRAP_KEY`.
 *
 * **Candado de fin de semana.** Sábado y domingo no se prepara primer contacto:
 * un correo a una oficina de familia en domingo delata automatización. La
 * corrida responde `{ ok: true, skipped: 'WEEKEND' }` sin crear propuestas. Se
 * puede abrir por tenant en `tenantRuntimeConfig.outreach.allowWeekend` (default
 * `false`; ver `lib/outreach/weekend.ts`). El envío real tiene su propia guarda
 * en `/api/v1/admin/outreach/[id]`.
 */

interface OrgSummary {
  org: string;
  created: number;
  skipped: {
    missingEmail: number;
    invalidEmail: number;
    channelNotImplemented: number;
    forbiddenTerms: number;
  };
  errors: string[];
  /** Celdas de la matriz usadas en este lote, con su conteo. */
  variants: Record<string, number>;
  /** Medida del humanizador por propuesta creada. */
  humanizer: { pass: number; review: number };
}

function authorized(req: NextRequest): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const header = req.headers.get("authorization") ?? "";
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const secret = process.env.CRON_SECRET ?? "";
  const bootstrap = process.env.X_BOOTSTRAP_KEY ?? "";
  if (secret && (header === `Bearer ${secret}` || key === secret)) return true;
  if (bootstrap && key === bootstrap) return true;
  return false;
}

/**
 * Instante de la corrida.
 *
 * `?at=<ISO>` permite la corrida en seco de un sábado concreto y **sólo existe
 * fuera de producción**: en producción el reloj es el del servidor. Devuelve
 * `null` si el valor no se puede leer, para responder 400 en lugar de asumir
 * una fecha.
 */
function resolveNow(req: NextRequest): Date | null {
  const at = req.nextUrl.searchParams.get("at");
  if (!at) return new Date();
  if (process.env.NODE_ENV === "production") return new Date();
  const parsed = new Date(at);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function prospectInput(row: CandidateRow) {
  return {
    id: row.id,
    canonicalOrgId: row.canonical_org_id,
    company: row.company,
    personName: row.person_name,
    role: row.role,
    email: row.email,
    emailStatus: row.email_status,
    door: row.door,
    country: row.country,
    state: row.state,
    sourceType: row.source_type,
    sourceUrl: row.source_url,
    sourceTitle: row.source_title,
    publisher: row.publisher,
    publishedAt: row.published_at,
    confidence: Number(row.confidence) || 0,
    extraction: row.extraction,
  };
}

async function run(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = resolveNow(req);
  if (!now) {
    return NextResponse.json(
      { ok: false, error: "parámetro 'at' inválido (ISO-8601)" },
      { status: 400 },
    );
  }

  const orgParam = req.nextUrl.searchParams.get("org");
  const limit = Number.parseInt(req.nextUrl.searchParams.get("limit") ?? "25", 10) || 25;

  try {
    await ensureOutreachSchema();
    const orgs = orgParam ? [orgParam] : await orgsWithProspects();

    /*
     * Candado de fin de semana. Se evalúa **antes** de leer candidatos: el
     * prospecto no se toca, no se compone copy y no se escribe ninguna fila.
     * La política es por tenant, así que un tenant que la abrió sigue corriendo
     * mientras los demás quedan en hold; si nadie la abrió, la corrida se
     * declara `skipped: 'WEEKEND'` sin recorrer la bandeja.
     */
    const held: { org: string; source: WeekendDecision["policy"]["source"] }[] = [];
    const decisions = new Map<string, WeekendDecision>();
    const targetOrgs: string[] = [];
    for (const org of orgs) {
      const policy = await resolveOutreachWeekendPolicy(org);
      const decision = weekendDecision({ policy, now });
      decisions.set(org, decision);
      if (decision.held) held.push({ org, source: decision.policy.source });
      else targetOrgs.push(org);
    }

    if (!targetOrgs.length && held.length) {
      // Una sola decisión para toda la respuesta: todas las organizaciones en
      // hold comparten zona, día y reapertura (la fecha es la misma corrida).
      const firstHeld = decisions.get(held[0]!.org)!;
      return NextResponse.json({
        ok: true,
        skipped: WEEKEND_SKIP,
        sent: 0,
        timeZone: firstHeld.timeZone,
        date: firstHeld.date,
        resumeAt: firstHeld.resumeAt,
        message: weekendHoldMessage(firstHeld.resumeAt),
        // Sin bandeja recorrida: no se leyó un prospecto ni se creó una propuesta.
        orgs: 0,
        heldOrgs: held.map((item) => item.org),
        results: [],
      });
    }

    const results: OrgSummary[] = [];

    for (const org of targetOrgs) {
      const summary: OrgSummary = {
        org,
        created: 0,
        skipped: {
          missingEmail: 0,
          invalidEmail: 0,
          channelNotImplemented: 0,
          forbiddenTerms: 0,
        },
        errors: [],
        variants: {},
        humanizer: { pass: 0, review: 0 },
      };

      const candidates = await prospectsWithoutProposal(org, limit);
      if (!candidates.length) {
        results.push(summary);
        continue;
      }

      /**
       * Firma del tenant: si tiene `emailIdentity.fromName`, el cuerpo cierra
       * con ese nombre. Sin configuración se usa la firma del documento — nunca
       * el nombre de otra organización.
       */
      const identity = await resolveEmailIdentity(org);
      const signature = identity.fromName ?? undefined;

      /**
       * Umbral del humanizador del tenant (`tenantRuntimeConfig.humanizer`).
       * Se lee una vez por organización; sin configuración, 60.
       */
      const humanizerPolicy = await resolveHumanizerPolicy(org);

      /**
       * Anti-repetición: una memoria por organización y por lote. Si dos
       * propuestas del mismo tenant caen en la misma apertura, la segunda toma la
       * siguiente variante de la lista y así queda registrado en `payload.variant`.
       */
      const tracker = createVariantTracker();

      for (const candidate of candidates) {
        const composed = composeOutreach(prospectInput(candidate), {
          signature,
          // Región del activo declarada en el job; `null` ⇒ gancho neutro.
          region: candidate.job_region,
          // El cron sólo compone primer contacto: seguimiento y respuesta los
          // pide el operador, no un job programado.
          moment: "first_contact",
          tracker,
          humanizerMinScore: humanizerPolicy.minScore,
        });
        if (!composed.ok) {
          if (composed.reason === "MISSING_EMAIL") summary.skipped.missingEmail++;
          else if (composed.reason === "INVALID_EMAIL") summary.skipped.invalidEmail++;
          else if (composed.reason === "FORBIDDEN_TERMS") {
            summary.skipped.forbiddenTerms++;
            summary.errors.push(composed.detail);
          } else summary.skipped.channelNotImplemented++;
          continue;
        }

        try {
          const inserted = await insertDraft({
            canonicalOrgId: candidate.canonical_org_id,
            prospectId: candidate.id,
            channel: composed.proposal.channel,
            toEmail: composed.proposal.toEmail,
            subject: composed.proposal.subject,
            body: composed.proposal.body,
            qualityScore: composed.proposal.qualityScore,
            payload: {
              variant: composed.proposal.variant,
              humanizer: composed.proposal.humanizer,
            },
          });
          if (inserted) {
            summary.created++;
            summary.variants[composed.proposal.variant.id] =
              (summary.variants[composed.proposal.variant.id] ?? 0) + 1;
            if (composed.proposal.humanizer.verdict === "PASS") summary.humanizer.pass++;
            else summary.humanizer.review++;

            // Evidencia del score: evento en el lead del correo, si existe.
            const humanizerLog = await logHumanizerScore({
              org,
              surface: "outreach_email",
              score: composed.proposal.humanizer.score,
              verdict: composed.proposal.humanizer.verdict,
              minScore: composed.proposal.humanizer.minScore,
              email: composed.proposal.toEmail,
              reference: inserted.id,
            });
            if (!humanizerLog.ok) {
              summary.errors.push(`humanizer: ${humanizerLog.error}`);
            }
          }
        } catch (error) {
          // No se oculta: la organización se reporta con el error y sigue.
          summary.errors.push(error instanceof Error ? error.message : "error al insertar");
        }
      }

      results.push(summary);
    }

    return NextResponse.json({
      ok: true,
      // Explícito para que nadie confunda este cron con un emisor.
      sent: 0,
      orgs: results.length,
      // Organizaciones que quedaron en hold por fin de semana (si hubo alguna
      // con `allowWeekend` abierto, la corrida siguió sólo con las demás).
      ...(held.length ? { heldOrgs: held.map((item) => item.org) } : {}),
      totals: results.reduce(
        (acc, item) => ({
          created: acc.created + item.created,
          missingEmail: acc.missingEmail + item.skipped.missingEmail,
          invalidEmail: acc.invalidEmail + item.skipped.invalidEmail,
          forbiddenTerms: acc.forbiddenTerms + item.skipped.forbiddenTerms,
          review: acc.review + item.humanizer.review,
        }),
        { created: 0, missingEmail: 0, invalidEmail: 0, forbiddenTerms: 0, review: 0 },
      ),
      results,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    console.error("[cron/outreach-proposals]", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  return run(req);
}

export async function GET(req: NextRequest) {
  return run(req);
}

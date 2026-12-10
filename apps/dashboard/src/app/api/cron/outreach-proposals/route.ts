import { NextResponse, type NextRequest } from "next/server";
import { composeOutreach } from "@/lib/outreach/composer";
import { resolveEmailIdentity } from "@/lib/email/identity";
import {
  ensureOutreachSchema,
  insertDraft,
  orgsWithProspects,
  prospectsWithoutProposal,
  type CandidateRow,
} from "@/lib/outreach/repo";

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
 * `GET` también responde, porque los crons de Vercel llaman por GET; el
 * parámetro `key` acepta `CRON_SECRET` o `X_BOOTSTRAP_KEY`.
 */

interface OrgSummary {
  org: string;
  created: number;
  skipped: { missingEmail: number; invalidEmail: number; channelNotImplemented: number };
  errors: string[];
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

  const orgParam = req.nextUrl.searchParams.get("org");
  const limit = Number.parseInt(req.nextUrl.searchParams.get("limit") ?? "25", 10) || 25;

  try {
    await ensureOutreachSchema();
    const orgs = orgParam ? [orgParam] : await orgsWithProspects();
    const results: OrgSummary[] = [];

    for (const org of orgs) {
      const summary: OrgSummary = {
        org,
        created: 0,
        skipped: { missingEmail: 0, invalidEmail: 0, channelNotImplemented: 0 },
        errors: [],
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

      for (const candidate of candidates) {
        const composed = composeOutreach(prospectInput(candidate), { signature });
        if (!composed.ok) {
          if (composed.reason === "MISSING_EMAIL") summary.skipped.missingEmail++;
          else if (composed.reason === "INVALID_EMAIL") summary.skipped.invalidEmail++;
          else summary.skipped.channelNotImplemented++;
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
          });
          if (inserted) summary.created++;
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
      totals: results.reduce(
        (acc, item) => ({
          created: acc.created + item.created,
          missingEmail: acc.missingEmail + item.skipped.missingEmail,
          invalidEmail: acc.invalidEmail + item.skipped.invalidEmail,
        }),
        { created: 0, missingEmail: 0, invalidEmail: 0 },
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

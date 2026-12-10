/**
 * Verificación en seco del ciclo de contacto (`outreach`).
 *
 *   bun run scripts/verify-outreach-dry-run.ts
 *
 * Qué hace: toma un prospecto real, compone la propuesta con el mismo código
 * que usa el cron, la inserta en `draft`, la reclama (`approved`) y la lee de
 * vuelta. **No llama a `sendEmail`** y **no deja nada escrito**: todo ocurre
 * dentro de una transacción que se revierte al final.
 *
 * Sirve para dos cosas: comprobar el cableado completo contra la base real y
 * dejar evidencia reproducible sin mandar correo a nadie.
 */

import { composeOutreach } from "../src/lib/outreach/composer";
import {
  claimProposal,
  ensureOutreachSchema,
  insertDraft,
  prospectsWithoutProposal,
  sql,
} from "../src/lib/outreach/repo";

class Rollback extends Error {}

/** No se imprime el buzón completo: basta para verificar que es el correcto. */
function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "—";
  return `${local.slice(0, 1)}***@${domain}`;
}

async function main() {
  const org = process.argv[2] ?? "pandoras";
  await ensureOutreachSchema();

  const db = sql();
  const candidates = await prospectsWithoutProposal(org, 5);
  if (!candidates.length) {
    console.log(`[dry-run] no hay prospectos candidatos para "${org}"`);
    await db.end({ timeout: 5 });
    return;
  }

  const withEmail = candidates.filter((row) => (row.email ?? "").trim().length > 0);
  console.log(
    `[dry-run] candidatos: ${candidates.length} · con correo en la fila: ${withEmail.length}`,
  );
  for (const row of candidates) {
    if (!(row.email ?? "").trim()) {
      console.log(`[dry-run] sin propuesta por falta de correo · ${row.company ?? row.id}`);
    }
  }

  const target = withEmail[0];
  if (!target) {
    console.log("[dry-run] ningún candidato trae correo: no se compone nada (regla dura)");
    await db.end({ timeout: 5 });
    return;
  }

  const composed = composeOutreach({
    id: target.id,
    canonicalOrgId: target.canonical_org_id,
    company: target.company,
    personName: target.person_name,
    role: target.role,
    email: target.email,
    emailStatus: target.email_status,
    door: target.door,
    sourceType: target.source_type,
    sourceUrl: target.source_url,
    sourceTitle: target.source_title,
    publisher: target.publisher,
    publishedAt: target.published_at,
    confidence: Number(target.confidence) || 0,
    extraction: target.extraction,
  });

  if (!composed.ok) {
    console.log(`[dry-run] no se compone (${composed.reason}): ${composed.detail}`);
    await db.end({ timeout: 5 });
    return;
  }

  console.log(`[dry-run] calidad ${composed.proposal.qualityScore}/100 · puerta ${composed.proposal.door ?? "— (plantilla neutra)"}`);
  console.log(`[dry-run] asunto: ${composed.proposal.subject}`);
  console.log(`[dry-run] cuerpo (primeras 3 líneas):`);
  for (const line of composed.proposal.body.split("\n\n").slice(0, 3)) {
    console.log(`  ${line}`);
  }

  const result: { id?: string; status?: string; approvedBy?: string | null; quality?: number | null } =
    {};

  try {
    await db.begin(async (tx) => {
      const inserted = await insertDraft(
        {
          canonicalOrgId: target.canonical_org_id,
          prospectId: target.id,
          channel: composed.proposal.channel,
          toEmail: composed.proposal.toEmail,
          subject: composed.proposal.subject,
          body: composed.proposal.body,
          qualityScore: composed.proposal.qualityScore,
        },
        tx,
      );
      if (!inserted) throw new Error("el insert no devolvió id");

      // Aprobación en seco: mismo `claim` que usa el endpoint, sin `sendEmail`.
      const claimed = await claimProposal(tx, {
        id: inserted.id,
        actor: "dry-run@local.test",
      });
      if (!claimed) throw new Error("el reclamo no devolvió la fila");

      result.id = claimed.id;
      result.status = claimed.status;
      result.approvedBy = claimed.approved_by;
      result.quality = claimed.quality_score;

      const [readBack] = await tx<Array<{ status: string; to_email: string | null }>>`
        select status, to_email from outreach_proposals where id = ${inserted.id}::uuid
      `;
      console.log(
        `[dry-run] insertada y aprobada: id=${inserted.id} estado=${readBack?.status} destino=${maskEmail(
          readBack?.to_email ?? "",
        )}`,
      );

      throw new Rollback("fin de la verificación: se revierte todo");
    });
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
  }

  if (!result.id) {
    console.log("[dry-run] el reclamo no devolvió id: nada que leer");
    await db.end({ timeout: 5 });
    return;
  }
  const claimedId = result.id;

  const rows = await db<Array<{ count: number }>>`
    select count(*)::int as count from outreach_proposals where id = ${claimedId}::uuid
  `;
  const count = rows[0]?.count ?? 0;
  console.log(
    `[dry-run] sin envío (no se llamó a sendEmail) · fila persistida después del rollback: ${count}`,
  );
  await db.end({ timeout: 5 });
}

main().catch((error) => {
  console.error("[dry-run] error:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

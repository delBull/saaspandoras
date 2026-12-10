import { describe, expect, it } from "vitest";
import {
  claimProposal,
  ensureOutreachSchema,
  insertDraft,
  sql,
  type OutreachProposalRow,
} from "../repo";

/**
 * Idempotencia del approve y del cron, contra la base real.
 *
 * Se salta si no hay `DATABASE_URL` en el entorno: la suite del dashboard no
 * exige base para correr. Cuando la hay, todo ocurre dentro de una transacción
 * que se revierte al final: no queda ni una fila.
 *
 * La prueba falla si alguien quita el `where status = 'draft'` del reclamo (los
 * dos llamadores ganarían y habría dos envíos) o si quita el `unique` / el
 * `on conflict do nothing` del insert (el cron duplicaría propuestas).
 */

const hasDb = Boolean(
  [process.env.DATABASE_URL, process.env.POSTGRES_URL, process.env.CONTENT_DATABASE_URL].find(
    (value) => value && value.trim().length > 0,
  ),
);

/** Se lanza dentro de `begin` para revertir todo lo escrito por la prueba. */
class Rollback extends Error {}

const draft = {
  canonicalOrgId: "test_outreach_idempotencia",
  prospectId: "00000000-0000-4000-8000-000000000001",
  channel: "email",
  toEmail: "nadie@example.test",
  subject: "asunto de prueba",
  body: "cuerpo de prueba",
  qualityScore: 42,
};

describe.skipIf(!hasDb)("outreach · idempotencia en base real", () => {
  it("el cron no duplica la propuesta del mismo prospecto y canal", async () => {
    await ensureOutreachSchema();
    const db = sql();
    const out: { first: { id: string } | null; second: { id: string } | null } = {
      first: null,
      second: null,
    };

    try {
      await db.begin(async (tx) => {
        out.first = await insertDraft(draft, tx);
        out.second = await insertDraft(draft, tx);
        throw new Rollback("fin de la prueba");
      });
    } catch (error) {
      if (!(error instanceof Rollback)) throw error;
    }

    expect(out.first).not.toBeNull();
    expect(out.second).toBeNull();
  });

  it("sólo un llamador puede reclamar la propuesta: el segundo no reenvía", async () => {
    await ensureOutreachSchema();
    const db = sql();
    const out: { winner: OutreachProposalRow | null; loser: OutreachProposalRow | null } = {
      winner: null,
      loser: null,
    };

    try {
      await db.begin(async (tx) => {
        const inserted = await insertDraft(draft, tx);
        if (!inserted) throw new Error("no se insertó la propuesta de prueba");

        out.winner = await claimProposal(tx, { id: inserted.id, actor: "operador-a@example.test" });
        out.loser = await claimProposal(tx, { id: inserted.id, actor: "operador-b@example.test" });

        throw new Rollback("fin de la prueba");
      });
    } catch (error) {
      if (!(error instanceof Rollback)) throw error;
    }

    expect(out.winner?.status).toBe("approved");
    expect(out.winner?.approved_by).toBe("operador-a@example.test");
    expect(out.loser).toBeNull();
  });

  it("una propuesta ya enviada no se puede volver a reclamar", async () => {
    await ensureOutreachSchema();
    const db = sql();
    const out: {
      afterSend: OutreachProposalRow | null;
      statusAfter: string | null;
    } = { afterSend: null, statusAfter: null };

    try {
      await db.begin(async (tx) => {
        const inserted = await insertDraft(draft, tx);
        if (!inserted) throw new Error("no se insertó la propuesta de prueba");

        await claimProposal(tx, { id: inserted.id, actor: "operador-a@example.test" });
        // `markSent` no se llama aquí: se simula el estado terminal directamente
        // para no depender de un proveedor de correo en la prueba.
        await tx`
          update outreach_proposals set status = 'sent', sent_at = now()
          where id = ${inserted.id}::uuid
        `;

        out.afterSend = await claimProposal(tx, {
          id: inserted.id,
          actor: "operador-b@example.test",
        });
        const rows = await tx<{ status: string }[]>`
          select status from outreach_proposals where id = ${inserted.id}::uuid
        `;
        out.statusAfter = rows[0]?.status ?? null;

        throw new Rollback("fin de la prueba");
      });
    } catch (error) {
      if (!(error instanceof Rollback)) throw error;
    }

    expect(out.afterSend).toBeNull();
    expect(out.statusAfter).toBe("sent");
  });

  it("el reclamo permite editar asunto y cuerpo antes de enviar", async () => {
    await ensureOutreachSchema();
    const db = sql();
    const out: { claimed: OutreachProposalRow | null } = { claimed: null };

    try {
      await db.begin(async (tx) => {
        const inserted = await insertDraft(draft, tx);
        if (!inserted) throw new Error("no se insertó la propuesta de prueba");

        out.claimed = await claimProposal(tx, {
          id: inserted.id,
          actor: "operador-a@example.test",
          subject: "  asunto editado  ",
          body: "",
        });

        throw new Rollback("fin de la prueba");
      });
    } catch (error) {
      if (!(error instanceof Rollback)) throw error;
    }

    expect(out.claimed?.subject).toBe("asunto editado");
    // Un cuerpo vacío no borra el que había: `coalesce` conserva el original.
    expect(out.claimed?.body).toBe("cuerpo de prueba");
  });
});

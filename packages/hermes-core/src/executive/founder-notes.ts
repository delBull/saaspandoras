import { randomBytes } from 'crypto';
import { db } from '@saasfly/db-core';
import { hermesKnowledge } from '@saasfly/db-core/schema';
import { and, desc, eq } from '@saasfly/db-core';

export interface FounderNote {
  id: string;
  key: string;
  content: string;
  source: string | null;
  createdAt: string;
}

/**
 * Notas/directivas persistentes del Fundador.
 *
 * Se guardan en `hermes_knowledge` del proyecto `pandoras` con
 * dimension `founder_notes` y clasificación `TENANT_RESTRICTED`:
 * - el runtime las carga como conocimiento activo;
 * - Channel Mesh las excluye de canales públicos (WhatsApp/Telegram de leads)
 *   y las permite para el jefe en canal ejecutivo y para el portal autenticado.
 *
 * No es autoridad por sí sola: es memoria de trabajo auditable para retomar
 * ideas/decisiones entre sesiones y canales.
 */
export class FounderNotesService {
  private static readonly ORG = 'pandoras';
  private static readonly DIMENSION = 'founder_notes';
  private static readonly CLASSIFICATION = 'TENANT_RESTRICTED';

  static async addNote(params: {
    text: string;
    source?: string;
    actorId?: string;
    channel?: string;
  }): Promise<FounderNote> {
    const clean = String(params.text ?? '').trim().slice(0, 4000);
    if (!clean) throw new Error('FOUNDER_NOTE_EMPTY');

    const stamp = Date.now();
    const suffix = randomBytes(4).toString('hex');
    const id = `know_founder_note_${stamp}_${suffix}`;
    const key = `founder_note_${stamp}_${suffix}`;
    const source = String(params.source || params.channel || 'WHATSAPP').toUpperCase().slice(0, 50);

    await db.insert(hermesKnowledge).values({
      id,
      organizationId: this.ORG,
      dimension: this.DIMENSION,
      key,
      content: clean,
      status: 'ACTIVE',
      visibility: 'INTERNAL',
      classification: this.CLASSIFICATION,
      authority: 'PLATFORM',
      version: 1,
      source,
      sourceReference: params.channel ? `channel:${params.channel}` : null,
      createdBy: params.actorId || 'marco_founder',
    });

    return {
      id,
      key,
      content: clean,
      source,
      createdAt: new Date(stamp).toISOString(),
    };
  }

  static async listNotes(limit = 20): Promise<FounderNote[]> {
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
    const rows = await db
      .select({
        id: hermesKnowledge.id,
        key: hermesKnowledge.key,
        content: hermesKnowledge.content,
        source: hermesKnowledge.source,
        createdAt: hermesKnowledge.createdAt,
      })
      .from(hermesKnowledge)
      .where(
        and(
          eq(hermesKnowledge.organizationId, this.ORG),
          eq(hermesKnowledge.dimension, this.DIMENSION),
          eq(hermesKnowledge.status, 'ACTIVE'),
        ),
      )
      .orderBy(desc(hermesKnowledge.createdAt))
      .limit(safeLimit);

    return rows
      .filter((row) => typeof row.content === 'string' && row.content.trim().length > 0)
      .map((row) => ({
        id: row.id,
        key: row.key,
        content: String(row.content),
        source: row.source ?? null,
        createdAt:
          row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt ?? ''),
      }));
  }

  static formatNotesForWhatsApp(notes: FounderNote[]): string {
    if (notes.length === 0) {
      return 'No tengo notas del Fundador guardadas todavía. Para guardar una, escríbeme: "Hermes, anota: ...".';
    }
    const lines = notes.map((note, index) => {
      const shortDate = note.createdAt ? note.createdAt.slice(0, 10) : '';
      return `${index + 1}. ${shortDate ? `[${shortDate}] ` : ''}${note.content}`;
    });
    return `Estas son tus últimas notas guardadas, Jefe:\n\n${lines.join('\n')}`;
  }
}

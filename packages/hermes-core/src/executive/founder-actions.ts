import { db } from '@saasfly/db-core';
import { meetings, nexusDealPods, nexusPodContacts } from '@saasfly/db-core/schema';
import { and, desc, eq, gte, isNull, or, sql } from '@saasfly/db-core';
import { AgendaCore } from '@saasfly/agenda-sdk';
import { InterlocutorResolver } from '../identity/interlocutor-resolver';

/**
 * Acciones ejecutivas reales del Fundador desde el WhatsApp del número maestro.
 *
 * No dependen de que el LLM decida invocar una tool: el dispatcher detecta
 * comandos explícitos y llama a estos servicios con autoridad ya resuelta
 * (boss verificado en el canal). Cada operación escribe en DB y devuelve el
 * resultado real; si falla, se reporta el fallo y no se confirma éxito.
 */

const PLATFORM_ORG = 'pandoras';
const ALLOWED_ROLES = new Set([
  'SUPER_ADMIN',
  'ADMIN',
  'ADMIN_OPERATIONS',
  'ADMIN_MARKETING',
  'ADMIN_COMPLIANCE',
  'OPERATOR',
  'MARKETING',
  'VIEWER',
  'TENANT_ADMIN',
  'INVESTOR',
]);

function parseList(raw: string): string[] {
  return raw
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean);
}

function extractEmail(value: string): string | null {
  const match = value.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return match ? match[0].toLowerCase() : null;
}

function extractPhone(value: string): string | null {
  const match = value.match(/\+?\d[\d\s\-()]{7,}\d/);
  return match ? match[0].replace(/[^\d+]/g, '') : null;
}

export interface ParsedContactSpec {
  name: string;
  phone?: string;
  email?: string;
  notes?: string;
}

export function parseContactSpec(raw: string): ParsedContactSpec | null {
  const parts = parseList(raw);
  if (parts.length === 0) return null;
  const name = parts[0]?.replace(/[|,]/g, '').trim();
  if (!name) return null;
  let phone = extractPhone(parts[0] ?? '') ?? undefined;
  let email = extractEmail(parts[0] ?? '') ?? undefined;
  const extras: string[] = [];
  for (const part of parts.slice(1)) {
    const foundEmail = extractEmail(part);
    const foundPhone = extractPhone(part);
    if (foundEmail && !email) {
      email = foundEmail;
      continue;
    }
    if (foundPhone && !phone) {
      phone = foundPhone;
      continue;
    }
    extras.push(part);
  }
  return {
    name,
    phone,
    email,
    notes: extras.length ? extras.join(' · ') : undefined,
  };
}

export function parseMexicoDateTime(raw: string): Date | null {
  const value = raw.trim();
  if (!value) return null;
  // Fecha local CDMX sin zona explícita: YYYY-MM-DD HH:mm[:ss]
  const local = value.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(?::(\d{2}))?$/);
  if (local) {
    const iso = `${local[1]}T${local[2]}:${local[3] ?? '00'}-06:00`;
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export class FounderActionsService {
  static async registerContact(params: ParsedContactSpec): Promise<{
    contactId: string;
    message: string;
  }> {
    const result = await InterlocutorResolver.registerContactFromBoss({
      name: params.name,
      phone: params.phone,
      email: params.email,
      notes: params.notes,
      tenantSlug: PLATFORM_ORG,
    });
    return { contactId: result.contactId, message: result.message };
  }

  static async promoteContact(params: {
    targetIdentifier: string;
    targetRole: string;
    notes?: string;
  }): Promise<{ contactName: string; assignedRole: string; message: string }> {
    const role = params.targetRole.trim().toUpperCase().replace(/\s+/g, '_');
    if (!ALLOWED_ROLES.has(role)) {
      throw new Error(
        `Rol no permitido: ${params.targetRole}. Roles válidos: ${Array.from(ALLOWED_ROLES).join(', ')}.`,
      );
    }
    if (!params.targetIdentifier.trim()) throw new Error('Falta el contacto a promover.');
    const result = await InterlocutorResolver.promoteContactFromBoss({
      targetIdentifier: params.targetIdentifier.trim(),
      targetRole: role,
      notes: params.notes,
      tenantSlug: PLATFORM_ORG,
    });
    return {
      contactName: result.contactName,
      assignedRole: result.assignedRole,
      message: result.message,
    };
  }

  static async scheduleMeeting(params: {
    title: string;
    scheduledFor: Date;
    durationMinutes?: number;
    participantEmails?: string[];
    notes?: string;
  }): Promise<{
    id: string;
    title: string;
    startsAt: string;
    endsAt: string | null;
    joinRoomId: string;
  }> {
    if (!params.title.trim()) throw new Error('Falta el título de la reunión.');
    if (Number.isNaN(params.scheduledFor.getTime())) throw new Error('Fecha/hora inválida.');
    const duration = Math.min(480, Math.max(15, Number(params.durationMinutes) || 30));
    const participants = (params.participantEmails ?? [])
      .filter((email) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email))
      .map((email) => ({ email }));
    const created = await AgendaCore.createMeeting({
      canonicalOrgId: PLATFORM_ORG,
      title: params.title.trim(),
      scheduledFor: params.scheduledFor,
      durationMinutes: duration,
      participants,
    });
    const startsAt = created.scheduledFor;
    const endsAt = created.endsAt ?? null;
    return {
      id: created.id,
      title: params.title.trim(),
      startsAt,
      endsAt,
      joinRoomId: created.jitsiRoomId,
    };
  }

  static async listUpcomingMeetings(limit = 10): Promise<
    Array<{ id: string; title: string; startsAt: string; endsAt: string | null; jitsiRoomId: string | null; status: string }>
  > {
    const rows = await db
      .select({
        id: meetings.id,
        title: meetings.title,
        startsAt: meetings.startsAt,
        endsAt: meetings.endsAt,
        jitsiRoomId: meetings.jitsiRoomId,
        status: meetings.status,
      })
      .from(meetings)
      .where(
        and(
          eq(meetings.canonicalOrgId, PLATFORM_ORG),
          isNull(meetings.archivedAt),
          gte(meetings.startsAt, new Date(Date.now() - 60 * 60 * 1000)),
        ),
      )
      .orderBy(meetings.startsAt)
      .limit(Math.min(30, Math.max(1, limit)));
    return rows.map((row) => ({
      id: row.id,
      title: row.title ?? '(sin título)',
      startsAt: row.startsAt ? new Date(row.startsAt).toISOString() : '',
      endsAt: row.endsAt ? new Date(row.endsAt).toISOString() : null,
      jitsiRoomId: row.jitsiRoomId ?? null,
      status: String(row.status),
    }));
  }

  static async listPods(limit = 15): Promise<
    Array<{ code: string; displayName: string; status: string; confidentiality: string; contacts: number; lastNote: string | null }>
  > {
    const pods = await db
      .select({
        id: nexusDealPods.id,
        code: nexusDealPods.code,
        displayName: nexusDealPods.displayName,
        status: nexusDealPods.status,
        confidentiality: nexusDealPods.confidentiality,
        config: nexusDealPods.config,
      })
      .from(nexusDealPods)
      .where(and(eq(nexusDealPods.canonicalOrgId, PLATFORM_ORG), isNull(nexusDealPods.archivedAt)))
      .orderBy(desc(nexusDealPods.updatedAt))
      .limit(Math.min(30, Math.max(1, limit)));

    const counts = await db
      .select({ podId: nexusPodContacts.podId, count: sql<number>`count(*)::int` })
      .from(nexusPodContacts)
      .where(eq(nexusPodContacts.canonicalOrgId, PLATFORM_ORG))
      .groupBy(nexusPodContacts.podId);
    const countByPod = new Map(counts.map((row) => [row.podId, Number(row.count)]));
    return pods.map((pod) => {
      const config = (pod.config as Record<string, unknown>) || {};
      return {
        code: pod.code,
        displayName: pod.displayName,
        status: pod.status,
        confidentiality: pod.confidentiality,
        contacts: countByPod.get(pod.id) ?? 0,
        lastNote: typeof config.lastNote === 'string' ? config.lastNote : null,
      };
    });
  }

  static async getPodByCode(podCode: string) {
    const code = podCode.trim().toLowerCase();
    const [pod] = await db
      .select()
      .from(nexusDealPods)
      .where(and(eq(nexusDealPods.code, code), eq(nexusDealPods.canonicalOrgId, PLATFORM_ORG), isNull(nexusDealPods.archivedAt)))
      .limit(1);
    return pod ?? null;
  }

  static async addPodContact(params: {
    podCode: string;
    contact: ParsedContactSpec;
  }): Promise<{ podCode: string; contactId: string; created: boolean }> {
    const pod = await this.getPodByCode(params.podCode);
    if (!pod) throw new Error(`Pod '${params.podCode}' no encontrado en pandoras.`);
    const contact = params.contact;
    if (!contact.name) throw new Error('Falta el nombre del contacto.');
    if (!contact.phone && !contact.email) throw new Error('Necesito al menos teléfono o correo del contacto.');

    const existing = await db
      .select()
      .from(nexusPodContacts)
      .where(
        and(
          eq(nexusPodContacts.podId, pod.id),
          or(
            ...(contact.phone ? [eq(nexusPodContacts.phone, contact.phone)] : []),
            ...(contact.email ? [eq(nexusPodContacts.email, contact.email)] : []),
          ),
        ),
      )
      .limit(1);

    if (existing[0]) {
      const prev = (existing[0].context as Record<string, unknown>) || {};
      await db
        .update(nexusPodContacts)
        .set({
          name: contact.name,
          phone: contact.phone ?? existing[0].phone,
          email: contact.email ?? existing[0].email,
          context: {
            ...prev,
            source: prev.source ?? 'whatsapp_boss',
            notes: contact.notes ?? prev.notes ?? null,
            updatedByBossAt: new Date().toISOString(),
          },
          updatedAt: new Date(),
        })
        .where(eq(nexusPodContacts.id, existing[0].id));
      return { podCode: pod.code, contactId: existing[0].id, created: false };
    }

    const [inserted] = await db
      .insert(nexusPodContacts)
      .values({
        podId: pod.id,
        canonicalOrgId: pod.canonicalOrgId,
        name: contact.name,
        phone: contact.phone ?? null,
        email: contact.email ?? null,
        role: 'CLIENT',
        relationship: 'prospecto',
        context: {
          source: 'whatsapp_boss',
          notes: contact.notes ?? null,
          registeredByBossAt: new Date().toISOString(),
        },
      })
      .returning({ id: nexusPodContacts.id });
    if (!inserted) throw new Error('No se pudo insertar el contacto del pod.');
    return { podCode: pod.code, contactId: inserted.id, created: true };
  }

  static async setPodStatus(params: { podCode: string; status: 'ACTIVE' | 'PAUSED' }): Promise<{ podCode: string; status: string }> {
    const pod = await this.getPodByCode(params.podCode);
    if (!pod) throw new Error(`Pod '${params.podCode}' no encontrado en pandoras.`);
    await db
      .update(nexusDealPods)
      .set({ status: params.status, updatedAt: new Date() })
      .where(eq(nexusDealPods.id, pod.id));
    return { podCode: pod.code, status: params.status };
  }

  static async updatePodNote(params: { podCode: string; note: string }): Promise<{ podCode: string; note: string }> {
    const pod = await this.getPodByCode(params.podCode);
    if (!pod) throw new Error(`Pod '${params.podCode}' no encontrado en pandoras.`);
    const note = params.note.trim();
    if (!note) throw new Error('La nota está vacía.');
    const prev = (pod.config as Record<string, unknown>) || {};
    await db
      .update(nexusDealPods)
      .set({
        config: { ...prev, lastNote: note, lastNoteAt: new Date().toISOString(), lastNoteBy: 'marco_founder' },
        updatedAt: new Date(),
      })
      .where(eq(nexusDealPods.id, pod.id));
    return { podCode: pod.code, note };
  }
}

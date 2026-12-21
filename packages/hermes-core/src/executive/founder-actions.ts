import { db } from '@saasfly/db-core';
import { meetings, nexusDealPods, nexusPodContacts } from '@saasfly/db-core/schema';
import { and, desc, eq, gte, isNull, or, sql } from '@saasfly/db-core';
import { AgendaCore } from '@saasfly/agenda-sdk';
import { InterlocutorResolver, phonesShareIdentity } from '../identity/interlocutor-resolver';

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

export interface PodContactCardInput {
  podCode: string;
  name: string;
  phone: string;
  email?: string;
  role?: string;
  relationship?: string;
  company?: string;
  summary?: string;
  customWelcome?: string;
  nextStep?: string;
  escalation?: string;
}

type PodCardParseResult =
  | { ok: true; value: PodContactCardInput }
  | { ok: false; error: string };

const POD_CARD_KEYS: Record<string, keyof PodContactCardInput> = {
  pod: 'podCode',
  podcode: 'podCode',
  nombre: 'name',
  name: 'name',
  telefono: 'phone',
  phone: 'phone',
  email: 'email',
  correo: 'email',
  rol: 'role',
  role: 'role',
  relacion: 'relationship',
  relationship: 'relationship',
  empresa: 'company',
  company: 'company',
  contexto: 'summary',
  resumen: 'summary',
  summary: 'summary',
  bienvenida: 'customWelcome',
  welcome: 'customWelcome',
  customwelcome: 'customWelcome',
  siguiente: 'nextStep',
  nextstep: 'nextStep',
  escalar: 'escalation',
  escalation: 'escalation',
};

function cleanCardValue(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
}

function canonicalPhoneDigits(raw: string): string | null {
  const compact = raw.trim();
  if (!/^\+?[\d\s\-().]{10,24}$/.test(compact)) return null;
  let digits = compact.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return null;
  // México: +52 1 XX XXXX XXXX → 52 + 10 dígitos (misma forma que el resto de fichas).
  if (digits.length === 13 && digits.startsWith('521')) digits = `52${digits.slice(3)}`;
  else if (digits.length === 10 && !digits.startsWith('52')) digits = `52${digits}`;
  return digits;
}

/**
 * Parser estricto de la ficha de contacto de pod dictada por el Fundador.
 *
 * Sólo se aceptan campos de la lista blanca, en líneas `clave: valor`.
 * Cualquier campo desconocido, teléfono inválido o texto excesivo se rechaza
 * completo: no se escribe nada a medias ni se evalúa texto libre.
 */
export function parsePodContactCardSpec(raw: string): PodCardParseResult {
  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return { ok: false, error: 'La ficha está vacía.' };

  const values: Partial<Record<keyof PodContactCardInput, string>> = {};
  for (const line of lines) {
    const match = line.match(/^([A-Za-zÁÉÍÓÚáéíóúÑñ_ ]{2,24})\s*:\s*(.+)$/);
    if (!match?.[1] || !match[2]) {
      return { ok: false, error: `Línea inválida: "${line.slice(0, 60)}". Usa "campo: valor".` };
    }
    const normalizedKey = match[1]
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[\s_]/g, '');
    const field = POD_CARD_KEYS[normalizedKey];
    if (!field) return { ok: false, error: `Campo no permitido: "${match[1].trim()}".` };
    if (field === 'podCode') {
      const pod = cleanCardValue(match[2]).toLowerCase();
      if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(pod)) {
        return { ok: false, error: 'Código de pod inválido (usa minúsculas, números y guiones).' };
      }
      values.podCode = pod;
      continue;
    }
    const value = cleanCardValue(match[2]);
    if (!value) continue;
    const limits: Partial<Record<keyof PodContactCardInput, number>> = {
      name: 120,
      email: 200,
      role: 30,
      relationship: 240,
      company: 120,
      summary: 1500,
      customWelcome: 1500,
      nextStep: 400,
      escalation: 400,
    };
    const max = limits[field] ?? 400;
    if (value.length > max) return { ok: false, error: `El campo "${match[1].trim()}" excede ${max} caracteres.` };
    values[field] = value;
  }

  if (!values.podCode) return { ok: false, error: 'Falta "pod: <código>".' };
  if (!values.name) return { ok: false, error: 'Falta "nombre: <nombre>".' };
  if (!values.phone) return { ok: false, error: 'Falta "telefono: <número>".' };
  const phone = canonicalPhoneDigits(values.phone);
  if (!phone) return { ok: false, error: 'Teléfono inválido (10 a 15 dígitos).' };
  if (values.email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(values.email)) {
    return { ok: false, error: 'Correo inválido.' };
  }
  let role: string | undefined;
  if (values.role) {
    role = values.role.toUpperCase().replace(/\s+/g, '_');
    if (!/^[A-Z][A-Z_]{1,29}$/.test(role)) return { ok: false, error: 'Rol inválido (usa letras mayúsculas y guion bajo).' };
  }

  return {
    ok: true,
    value: {
      podCode: values.podCode,
      name: values.name,
      phone,
      email: values.email?.toLowerCase(),
      role,
      relationship: values.relationship,
      company: values.company,
      summary: values.summary,
      customWelcome: values.customWelcome,
      nextStep: values.nextStep,
      escalation: values.escalation,
    },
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

  /**
   * Alta/actualización segura de una ficha de contacto de pod desde el canal
   * del Fundador. El llamador (WhatsAppDispatcher) sólo lo invoca dentro del
   * bloque `isBoss`; aquí se repiten validaciones mínimas y se mezcla el
   * contexto existente sin borrar FAQs/puntos ya aprobados.
   */
  static async upsertPodContactCard(spec: PodContactCardInput): Promise<{
    contactId: string;
    podCode: string;
    name: string;
    created: boolean;
    welcomeEnabled: boolean;
  }> {
    if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(spec.podCode)) throw new Error('Código de pod inválido.');
    if (!spec.name?.trim()) throw new Error('Falta el nombre del contacto.');
    const phone = canonicalPhoneDigits(spec.phone);
    if (!phone) throw new Error('Teléfono inválido.');

    let [pod] = await db
      .select()
      .from(nexusDealPods)
      .where(and(
        eq(nexusDealPods.code, spec.podCode),
        eq(nexusDealPods.canonicalOrgId, PLATFORM_ORG),
        isNull(nexusDealPods.archivedAt),
      ))
      .limit(1);

    if (!pod) {
      const [createdPod] = await db
        .insert(nexusDealPods)
        .values({
          code: spec.podCode,
          displayName: spec.company ? `${spec.company} · ${spec.podCode}` : spec.podCode,
          status: 'ACTIVE',
          confidentiality: 'CONFIDENTIAL',
          currency: 'USD',
          canonicalOrgId: PLATFORM_ORG,
          createdBy: 'marco_founder',
          config: { kind: 'PARTNER', source: 'whatsapp_boss' },
        })
        .returning();
      pod = createdPod;
    }
    if (!pod) throw new Error('No se pudo crear/leer el pod.');

    const candidates = await db
      .select()
      .from(nexusPodContacts)
      .where(and(eq(nexusPodContacts.podId, pod.id), eq(nexusPodContacts.canonicalOrgId, PLATFORM_ORG)))
      .limit(100);
    const existing = candidates.find((row) => row.phone && phonesShareIdentity(row.phone, phone));

    const prev = existing?.context && typeof existing.context === 'object' && !Array.isArray(existing.context)
      ? (existing.context as Record<string, unknown>)
      : {};
    const context: Record<string, unknown> = {
      ...prev,
      ...(spec.company ? { company: spec.company } : {}),
      ...(spec.summary ? { projectSummary: spec.summary } : {}),
      ...(spec.relationship || spec.company
        ? { roleBrief: spec.relationship || prev.roleBrief }
        : {}),
      ...(spec.customWelcome ? { customWelcome: spec.customWelcome } : {}),
      ...(spec.nextStep ? { nextStep: spec.nextStep } : {}),
      ...(spec.escalation ? { escalation: spec.escalation } : {}),
      source: prev.source ?? 'whatsapp_boss',
      updatedByBossAt: new Date().toISOString(),
    };
    const welcomeEnabled = Boolean(spec.customWelcome) || (existing?.welcomeEnabled ?? false);
    const role = spec.role || existing?.role || 'CLIENT';

    if (existing) {
      await db
        .update(nexusPodContacts)
        .set({
          name: spec.name.trim(),
          phone: existing.phone ?? phone,
          email: spec.email ?? existing.email ?? null,
          role,
          relationship: spec.relationship ?? existing.relationship ?? null,
          context,
          welcomeEnabled,
          updatedAt: new Date(),
        })
        .where(eq(nexusPodContacts.id, existing.id));
      return { contactId: existing.id, podCode: pod.code, name: spec.name.trim(), created: false, welcomeEnabled };
    }

    const [inserted] = await db
      .insert(nexusPodContacts)
      .values({
        podId: pod.id,
        canonicalOrgId: PLATFORM_ORG,
        name: spec.name.trim(),
        phone,
        email: spec.email ?? null,
        role,
        relationship: spec.relationship ?? null,
        context,
        welcomeEnabled,
        welcomeCooldownHours: 168,
      })
      .returning({ id: nexusPodContacts.id });
    if (!inserted) throw new Error('No se pudo insertar la ficha del contacto.');
    return { contactId: inserted.id, podCode: pod.code, name: spec.name.trim(), created: true, welcomeEnabled };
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

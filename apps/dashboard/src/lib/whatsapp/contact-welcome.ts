import { db } from "@saasfly/db-core";
import { nexusDealPods, nexusPodContacts } from "@saasfly/db-core/schema";
import { and, eq, sql } from "@saasfly/db-core";
import { phonesShareIdentity } from "@saasfly/hermes-core";

/**
 * Contacto de un **Deal Pod** en el canal WhatsApp.
 *
 * Deliberadamente separado de `marketing_identities`, `marketing_leads` y del
 * knowledge de cada tenant: esta ficha vive en su pod y sólo sirve para que
 * Hermes reconozca a la persona en el número maestro de Pandora's.
 *
 * La bienvenida es determinista: no depende del LLM ni del knowledge cargado, así
 * que el primer contacto siempre sale bien. Cooldown configurable por contacto.
 */

export interface PodContactFaq {
  q: string;
  a: string;
}

export interface PodContactObjection {
  objection: string;
  response: string;
}

export interface PodContactContext {
  company?: string;
  projectSummary?: string;
  dealId?: string;
  dealUrl?: string;
  pdfUrl?: string;
  proposalUrl?: string;
  pending?: string[];
  /** Bienvenida determinista propia del contacto (reemplaza la genérica). */
  customWelcome?: string;
  /** Resumen del rol y relación de la persona con el proyecto. */
  roleBrief?: string;
  /** Puntos que Hermes puede usar para orientar la conversación. */
  talkingPoints?: string[];
  /** Preguntas frecuentes con respuesta aprobada. */
  faqs?: PodContactFaq[];
  /** Manejo de objeciones aprobado (objeción → respuesta). */
  objections?: PodContactObjection[];
  /** Cosas que Hermes NO debe decir ni prometer a este contacto. */
  doNotSay?: string[];
  /** Siguiente paso concreto que Hermes puede proponer. */
  nextStep?: string;
  /** A quién escalar y cuándo. */
  escalation?: string;
  [key: string]: unknown;
}

export interface PodContact {
  id: string;
  name: string;
  role: string;
  relationship: string | null;
  phone: string | null;
  email: string | null;
  context: PodContactContext;
  welcomeEnabled: boolean;
  welcomeCooldownHours: number;
  lastWelcomedAt: Date | null;
}

export function normalizePhone(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}

/** Busca la ficha del contacto por teléfono, dentro de una organización y sus pods. */
export async function findPodContactByPhone(
  phone: string,
  orgId = "pandoras",
): Promise<PodContact | null> {
  const digits = normalizePhone(phone);
  if (digits.length < 10) return null;

  // SQL prefilter on the last 10 digits; the authoritative check is canonical
  // (country-aware) so a foreign number sharing those digits cannot read a
  // pod contact's context.
  /**
   * La ficha del pod es un **enriquecimiento**, no autoridad: si la base no
   * responde se sigue sin ella (y se registra). Antes, un fallo aquí abortaba la
   * respuesta de Hermes por completo.
   */
  let candidates: Array<typeof nexusPodContacts.$inferSelect> = [];
  try {
    candidates = await db
      .select()
      .from(nexusPodContacts)
      .where(
        and(
          eq(nexusPodContacts.canonicalOrgId, orgId),
          sql`right(regexp_replace(${nexusPodContacts.phone}, '[^0-9]', '', 'g'), 10) = right(${digits}, 10)`,
        ),
      )
      .limit(5);
  } catch (err: any) {
    console.warn('[ContactWelcome] No se pudo leer la ficha del pod:', err?.message || err);
    return null;
  }

  const row = candidates.find((c) => c.phone && phonesShareIdentity(c.phone, digits));

  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    role: row.role,
    relationship: row.relationship,
    phone: row.phone,
    email: row.email,
    context: (row.context as PodContactContext) ?? {},
    welcomeEnabled: row.welcomeEnabled,
    welcomeCooldownHours: row.welcomeCooldownHours,
    lastWelcomedAt: row.lastWelcomedAt,
  };
}

export function shouldWelcome(contact: PodContact | null, now = Date.now()): boolean {
  if (!contact?.welcomeEnabled) return false;
  if (!contact.lastWelcomedAt) return true;
  const last = new Date(contact.lastWelcomedAt).getTime();
  if (!Number.isFinite(last)) return true;
  const hours = contact.welcomeCooldownHours > 0 ? contact.welcomeCooldownHours : 168;
  return now - last >= hours * 60 * 60 * 1000;
}

/**
 * Bienvenida. Hermes habla con su propia identidad (Pandora's / el ecosistema),
 * no como "asistente de" nadie. Tono cercano, contexto en prosa y una pregunta.
 */
export function buildPodWelcome(contact: PodContact): string {
  const firstName = contact.name.trim().split(/\s+/)[0] || contact.name;
  const ctx = contact.context ?? {};

  // La bienvenida propia del contacto manda: permite un tono y contexto
  // correctos para roles que no son el cliente final (p. ej. una encargada
  // comercial del lado del cliente) sin tocar la bienvenida de los demás.
  if (typeof ctx.customWelcome === 'string' && ctx.customWelcome.trim()) {
    return ctx.customWelcome
      .trim()
      .replace(/\{\{\s*(firstName|nombre)\s*\}\}/g, firstName)
      .replace(/\{\{\s*name\s*\}\}/g, contact.name);
  }

  const lines: string[] = [];

  lines.push(`Hola ${firstName}, soy Hermes, de Pandora's. Qué gusto tenerte por aquí.`);

  if (ctx.projectSummary) {
    lines.push("");
    lines.push(ctx.projectSummary);
  }

  if (ctx.dealUrl) {
    lines.push("");
    lines.push("Cuando quieras, la sala con el contrato está aquí:");
    lines.push(ctx.dealUrl);
  }
  if (ctx.pdfUrl) {
    lines.push(`Y si prefieres revisarlo en PDF: ${ctx.pdfUrl}`);
  }

  const pending = (ctx.pending ?? []).filter(Boolean);
  if (pending.length > 0) {
    lines.push("");
    lines.push(
      pending.length === 1
        ? `Por ahora seguimos con un pendiente: ${pending[0]}.`
        : `Por ahora seguimos con dos cosas: ${pending.slice(0, -1).join(" y ")}; y ${pending[pending.length - 1]}.`,
    );
  }

  lines.push("");
  lines.push(
    "¿Te gustaría que empecemos por la firma o prefieres que te explique primero qué incluye la Fase 0?",
  );

  return lines.join("\n");
}

/**
 * Contexto compacto para el turno del runtime.
 *
 * Va en el mensaje (no en el knowledge de la plataforma ni en el del tenant), así
 * que sólo ve esta ficha el contacto de ese pod. El *Channel Mesh* puede descartar
 * artefactos internos en WhatsApp; esto no depende de él.
 */
export function buildContactContextBlock(contact: PodContact): string {
  const ctx = contact.context ?? {};
  const lines: string[] = [
    "[CONTEXTO DEL CONTACTO · ficha del Deal Pod, no es un mensaje del usuario]",
    `Nombre: ${contact.name}`,
    contact.role ? `Rol: ${contact.role}` : "",
    ctx.company ? `Empresa: ${ctx.company}` : "",
    ctx.roleBrief ? `Relación: ${ctx.roleBrief}` : "",
    ctx.projectSummary ? `Proyecto: ${ctx.projectSummary}` : "",
    (ctx.pending ?? []).length ? `Pendientes: ${(ctx.pending ?? []).join("; ")}` : "",
    ctx.proposalUrl ? `Propuesta visual: ${ctx.proposalUrl}` : "",
    ctx.dealUrl ? `Sala del contrato: ${ctx.dealUrl}` : "",
    ctx.pdfUrl ? `Contrato en PDF: ${ctx.pdfUrl}` : "",
  ];

  const talkingPoints = (ctx.talkingPoints ?? []).filter((p): p is string => typeof p === "string" && p.trim().length > 0);
  if (talkingPoints.length) {
    lines.push("Puntos clave para orientar la conversación:");
    for (const point of talkingPoints) lines.push(`- ${point}`);
  }

  const faqs = (ctx.faqs ?? []).filter((f): f is PodContactFaq => Boolean(f && typeof f.q === "string" && typeof f.a === "string"));
  if (faqs.length) {
    lines.push("Preguntas frecuentes y respuestas aprobadas:");
    for (const faq of faqs) lines.push(`P: ${faq.q}\nR: ${faq.a}`);
  }

  const objections = (ctx.objections ?? []).filter(
    (o): o is PodContactObjection => Boolean(o && typeof o.objection === "string" && typeof o.response === "string"),
  );
  if (objections.length) {
    lines.push("Objeciones frecuentes y cómo responderlas con honestidad:");
    for (const item of objections) lines.push(`Objeción: ${item.objection}\nRespuesta: ${item.response}`);
  }

  const doNotSay = (ctx.doNotSay ?? []).filter((p): p is string => typeof p === "string" && p.trim().length > 0);
  if (doNotSay.length) {
    lines.push("NO decir ni prometer bajo ninguna circunstancia:");
    for (const rule of doNotSay) lines.push(`- ${rule}`);
  }

  if (typeof ctx.nextStep === "string" && ctx.nextStep.trim()) lines.push(`Siguiente paso sugerido: ${ctx.nextStep.trim()}`);
  if (typeof ctx.escalation === "string" && ctx.escalation.trim()) lines.push(`Escalamiento: ${ctx.escalation.trim()}`);

  lines.push(
    "Usa esta información para responder con precisión y calidez. No la cites como bloque ni la transcribas literalmente.",
    "[FIN DEL CONTEXTO]",
  );
  return lines.filter(Boolean).join("\n");
}

/** Marca la bienvenida enviada. */
export async function markPodWelcomed(contactId: string, at = new Date()): Promise<void> {
  await db
    .update(nexusPodContacts)
    .set({ lastWelcomedAt: at, updatedAt: new Date() })
    .where(eq(nexusPodContacts.id, contactId));
}

/**
 * Directorio compacto de contactos de pods para el jefe.
 *
 * Sólo se inyecta cuando quien escribe es el propietario (Boss). No se expone a
 * otros contactos ni a tenants: son fichas de Deal Pod, no knowledge de plataforma.
 */
export async function buildPodContactsDirectory(orgId = "pandoras", limit = 15): Promise<string> {
  const rows = await db
    .select({
      name: nexusPodContacts.name,
      role: nexusPodContacts.role,
      relationship: nexusPodContacts.relationship,
      context: nexusPodContacts.context,
      podCode: nexusDealPods.code,
      podName: nexusDealPods.displayName,
      podStatus: nexusDealPods.status,
      podConfig: nexusDealPods.config,
    })
    .from(nexusPodContacts)
    .innerJoin(nexusDealPods, eq(nexusDealPods.id, nexusPodContacts.podId))
    .where(and(eq(nexusPodContacts.canonicalOrgId, orgId), eq(nexusDealPods.status, "ACTIVE")))
    .limit(limit);

  if (rows.length === 0) return "";

  const lines = rows.map((row) => {
    const ctx = (row.context ?? {}) as PodContactContext;
    const demo = Boolean((row.podConfig as Record<string, unknown> | null)?.demo);
    const bits = [
      `- ${row.name}`,
      row.role,
      ctx.company,
      `pod ${row.podCode}${demo ? " (demo)" : ""} · ${row.podName}`,
      ctx.dealId ? `sala ${ctx.dealId}` : "",
      ctx.projectSummary ? `proyecto: ${ctx.projectSummary}` : "",
      (ctx.pending ?? []).length ? `pendiente: ${(ctx.pending ?? []).join("; ")}` : "",
    ].filter(Boolean);
    return bits.join(" · ");
  });

  return [
    "[DIRECTORIO DE CONTACTOS DE DEAL PODS · contexto para el jefe, no es un mensaje del usuario]",
    "Estas son las personas registradas en los pods y su estado actual:",
    ...lines,
    "Usa este directorio para responder preguntas sobre contactos, negocios o pendientes. No lo transcribas como bloque.",
    "[FIN DEL DIRECTORIO]",
  ].join("\n");
}

import crypto from "crypto";
import { db } from "@saasfly/db";
import {
  projects,
  smavEngagements,
  hermesTenantNotifications,
  nexusBroadcasts,
} from "@saasfly/db/schema";
import { eq, desc, inArray } from "@saasfly/db-core";
import {
  sendSmavDiscord,
  type SmavDiscordResult,
} from "./discord";
import type {
  SmavActivityItem,
  SmavAdminEngagement,
  SmavDataRequest,
  SmavDataSubmission,
  SmavIntake,
  SmavInternalState,
  SmavMessage,
  SmavResultSection,
  SmavResults,
  SmavStatus,
  SmavTenantState,
  SmavVertical,
} from "./types";

type SmavRow = typeof smavEngagements.$inferSelect;

export interface SmavIntakePayload {
  vertical: SmavVertical;
  brand: string;
  website?: string;
  country?: string;
  city?: string;
  industry?: string;
  offer?: string;
  idealCustomer?: string;
  channels?: string[];
  socialHandles?: Partial<SmavIntake["socialHandles"]>;
  bestContentLinks?: string;
  goals?: string[];
  monthlyLeads?: string;
  adBudget?: string;
  timeline?: string;
  notes?: string;
  contactName?: string;
  contactEmail?: string;
}

interface ServiceOk<T> {
  ok: true;
  data: T;
  notify?: SmavDiscordResult;
}
interface ServiceError {
  ok: false;
  code: string;
  status: number;
  message: string;
}
type ServiceResult<T> = ServiceOk<T> | ServiceError;

const SMAV_LINK_BASE = "https://nexus.pandoras.finance/smav";

function toIso(value: Date | string | null | undefined, fallback = new Date().toISOString()): string {
  if (!value) return fallback;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toISOString();
}

function asString(value: unknown, max = 2000): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function asStringArray(value: unknown, maxItems = 20, maxLength = 500): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim().slice(0, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

function normalizeVertical(value: unknown): SmavVertical {
  return value === "hermes" ||
    value === "growth" ||
    value === "rwa" ||
    value === "nonprofit" ||
    value === "rescue" ||
    value === "unsure"
    ? value
    : "unsure";
}

function normalizeIntake(raw: unknown): SmavIntake | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (Object.keys(obj).length === 0) return null;
  const handles = (obj.socialHandles && typeof obj.socialHandles === "object"
    ? obj.socialHandles
    : {}) as Record<string, unknown>;
  return {
    vertical: normalizeVertical(obj.vertical),
    brand: asString(obj.brand, 200),
    website: asString(obj.website, 300),
    country: asString(obj.country, 120),
    city: asString(obj.city, 120),
    industry: asString(obj.industry, 160),
    offer: asString(obj.offer, 1500),
    idealCustomer: asString(obj.idealCustomer, 1500),
    channels: asStringArray(obj.channels, 15, 60),
    socialHandles: {
      instagram: asString(handles.instagram, 300),
      tiktok: asString(handles.tiktok, 300),
      youtube: asString(handles.youtube, 300),
      linkedin: asString(handles.linkedin, 300),
    },
    bestContentLinks: asString(obj.bestContentLinks, 800),
    goals: asStringArray(obj.goals, 15, 100),
    monthlyLeads: asString(obj.monthlyLeads, 100),
    adBudget: asString(obj.adBudget, 100),
    timeline: asString(obj.timeline, 100),
    notes: asString(obj.notes, 2000),
    contactName: asString(obj.contactName, 160),
    contactEmail: asString(obj.contactEmail, 200),
    source: obj.source === "internal" ? "internal" : "portal",
    submittedAt: typeof obj.submittedAt === "string" ? obj.submittedAt : undefined,
  };
}

function normalizeRequests(raw: unknown): SmavDataRequest[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item): SmavDataRequest => ({
      id: asString(item.id, 80),
      title: asString(item.title, 200),
      description: asString(item.description, 1000),
      items: asStringArray(item.items, 30, 300),
      status: item.status === "submitted" ? "submitted" : "pending",
      createdAt: asString(item.createdAt, 40) || new Date().toISOString(),
      requestedBy: asString(item.requestedBy, 200) || undefined,
      submittedAt: typeof item.submittedAt === "string" ? item.submittedAt : null,
    }))
    .filter((item) => item.id && item.title);
}

function normalizeSubmissions(raw: unknown): SmavDataSubmission[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item): SmavDataSubmission => ({
      id: asString(item.id, 80),
      requestId: asString(item.requestId, 80) || null,
      response: asString(item.response, 4000),
      note: asString(item.note, 1000) || undefined,
      submittedBy: asString(item.submittedBy, 200) || undefined,
      createdAt: asString(item.createdAt, 40) || new Date().toISOString(),
    }))
    .filter((item) => item.id);
}

function normalizeMessages(raw: unknown): SmavMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item): SmavMessage => ({
      id: asString(item.id, 80) || `msg_${crypto.randomUUID()}`,
      author: item.author === "team" ? "team" : "tenant",
      body: asString(item.body, 4000),
      at: asString(item.at, 40) || new Date().toISOString(),
    }))
    .filter((item) => item.body);
}

function normalizeResults(raw: unknown): SmavResults | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const summary = asString(obj.summary, 3000);
  const sectionsRaw = Array.isArray(obj.sections) ? obj.sections : [];
  const sections: SmavResultSection[] = sectionsRaw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, index) => ({
      id: asString(item.id, 80) || `section-${index + 1}`,
      title: asString(item.title, 200),
      summary: asString(item.summary, 1500) || undefined,
      bullets: asStringArray(item.bullets, 30, 800),
    }))
    .filter((item) => item.title || (item.bullets && item.bullets.length > 0) || item.summary);
  if (!summary && sections.length === 0) return null;
  return {
    generatedAt: asString(obj.generatedAt, 40) || new Date().toISOString(),
    summary,
    sections,
    nextSteps: asStringArray(obj.nextSteps, 20, 600),
  };
}

function normalizeActivity(raw: unknown): SmavActivityItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item): SmavActivityItem => ({
      id: asString(item.id, 80),
      type: asString(item.type, 60),
      at: asString(item.at, 40) || new Date().toISOString(),
      actor: item.actor === "team" ? "team" : item.actor === "system" ? "system" : "tenant",
      label: asString(item.label, 300),
    }))
    .filter((item) => item.id && item.label);
}

function normalizeInternal(raw: unknown): SmavInternalState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const obj = raw as Record<string, unknown>;
  return {
    notes: asString(obj.notes, 4000) || undefined,
    manualTasks: asStringArray(obj.manualTasks, 30, 300),
    parserNotes: asString(obj.parserNotes, 4000) || undefined,
    audienceNotes: asString(obj.audienceNotes, 4000) || undefined,
    updatedAt: asString(obj.updatedAt, 40) || undefined,
  };
}

function activityItem(
  type: string,
  actor: SmavActivityItem["actor"],
  label: string,
): SmavActivityItem {
  return {
    id: `act_${crypto.randomUUID()}`,
    type,
    at: new Date().toISOString(),
    actor,
    label,
  };
}

/** Tipos de actividad que el tenant puede ver (nunca notas/operación interna). */
const TENANT_VISIBLE_ACTIVITY_TYPES = new Set([
  "INTAKE_SUBMITTED",
  "INTAKE_APPROVED",
  "DATA_REQUESTED",
  "DATA_SUBMITTED",
  "TEAM_MESSAGE",
  "TENANT_MESSAGE",
  "ANALYZING",
  "RESULTS_PUBLISHED",
]);

function tenantStateFromRow(row: SmavRow): SmavTenantState {
  return {
    organizationSlug: row.organizationSlug,
    status: row.status as SmavStatus,
    intake: normalizeIntake(row.intake),
    dataRequests: normalizeRequests(row.dataRequests),
    dataSubmissions: normalizeSubmissions(row.dataSubmissions),
    messages: normalizeMessages(row.messages),
    approvedAt: row.approvedAt ? toIso(row.approvedAt) : null,
    results: normalizeResults(row.results),
    activity: normalizeActivity(row.activity).filter((item) => TENANT_VISIBLE_ACTIVITY_TYPES.has(item.type)),
    updatedAt: toIso(row.updatedAt),
  };
}

function adminFromRow(row: SmavRow, projectTitle: string | null): SmavAdminEngagement {
  return {
    ...tenantStateFromRow(row),
    id: row.id,
    projectTitle,
    approvedBy: row.approvedBy ?? null,
    internalState: normalizeInternal(row.internalState),
    // El equipo ve la actividad completa (incluye operación interna).
    activity: normalizeActivity(row.activity),
    createdAt: toIso(row.createdAt),
  };
}

async function findRow(slug: string): Promise<SmavRow | null> {
  const clean = slug.trim().toLowerCase();
  if (!clean) return null;
  const [row] = await db
    .select()
    .from(smavEngagements)
    .where(eq(smavEngagements.organizationSlug, clean))
    .limit(1);
  return row ?? null;
}

async function findProjectTitle(slug: string): Promise<string | null> {
  const [project] = await db
    .select({ title: projects.title })
    .from(projects)
    .where(eq(projects.slug, slug))
    .limit(1);
  return project?.title ?? null;
}

async function insertTenantNotice(input: {
  slug: string;
  title: string;
  body: string;
  dedupeKey: string;
  severity?: "info" | "warning" | "critical";
}): Promise<boolean> {
  try {
    const inserted = await db
      .insert(hermesTenantNotifications)
      .values({
        id: `ntf_${crypto.randomUUID()}`,
        tenantId: input.slug,
        kind: "SMAV",
        severity: input.severity ?? "info",
        title: input.title.slice(0, 200),
        body: input.body.slice(0, 2000),
        link: `/growth-os/organizations/${input.slug}/smav`,
        dedupeKey: input.dedupeKey.slice(0, 160),
        metadataJson: null,
      })
      .onConflictDoNothing()
      .returning({ id: hermesTenantNotifications.id });
    return Array.isArray(inserted) && inserted.length > 0;
  } catch (error) {
    console.warn(
      "[SMAV] No se pudo insertar aviso in-app:",
      error instanceof Error ? error.message : error,
    );
    return false;
  }
}

/**
 * Notificación central de Nexus (tabla canónica `nexus_broadcasts`).
 * Aparece en el modal del Command Center de Nexus para que el equipo apruebe
 * o revise el diagnóstico. No dispara WhatsApp/Telegram: sólo in-app + Discord.
 */
async function insertNexusSmavNotice(input: {
  title: string;
  content: string;
  type?: "ANNOUNCEMENT" | "ALERT" | "UPDATE" | "URGENT";
}): Promise<boolean> {
  try {
    await db.insert(nexusBroadcasts).values({
      title: input.title.slice(0, 256),
      content: input.content.slice(0, 4000),
      type: input.type ?? "ALERT",
      targetType: "GLOBAL",
      authorName: "Pandora's · SMAV",
      authorRole: "SYSTEM",
      isActive: true,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
    return true;
  } catch (error) {
    console.warn(
      "[SMAV] No se pudo insertar aviso central en Nexus:",
      error instanceof Error ? error.message : error,
    );
    return false;
  }
}

function adminLink(slug: string): string {
  return `${SMAV_LINK_BASE}?org=${encodeURIComponent(slug)}`;
}

export function getSmavAdminLink(slug: string): string {
  return adminLink(slug);
}

function emptyIntakeForInternal(brand: string, vertical: SmavVertical, note?: string): SmavIntake {
  return {
    vertical: normalizeVertical(vertical),
    brand,
    website: "",
    country: "",
    city: "",
    industry: "",
    offer: "",
    idealCustomer: "",
    channels: [],
    socialHandles: { instagram: "", tiktok: "", youtube: "", linkedin: "" },
    bestContentLinks: "",
    goals: [],
    monthlyLeads: "",
    adBudget: "",
    timeline: "",
    notes: note ? asString(note, 2000) : "",
    contactName: "",
    contactEmail: "",
    source: "internal",
    submittedAt: new Date().toISOString(),
  };
}

export async function getSmavTenantState(slug: string): Promise<SmavTenantState | null> {
  const row = await findRow(slug);
  return row ? tenantStateFromRow(row) : null;
}

export async function getSmavAdminEngagement(slug: string): Promise<SmavAdminEngagement | null> {
  const row = await findRow(slug);
  if (!row) return null;
  return adminFromRow(row, await findProjectTitle(row.organizationSlug));
}

export async function listSmavAdminEngagements(): Promise<SmavAdminEngagement[]> {
  const rows = await db
    .select()
    .from(smavEngagements)
    .orderBy(desc(smavEngagements.updatedAt))
    .limit(200);
  if (rows.length === 0) return [];
  const slugs = rows.map((row) => row.organizationSlug);
  const projectRows = await db
    .select({ slug: projects.slug, title: projects.title })
    .from(projects)
    .where(inArray(projects.slug, slugs));
  const titles = new Map(projectRows.map((project) => [project.slug, project.title]));
  return rows.map((row) => adminFromRow(row, titles.get(row.organizationSlug) ?? null));
}

export async function submitSmavIntake(input: {
  slug: string;
  payload: SmavIntakePayload;
  actorId: string;
}): Promise<ServiceResult<SmavTenantState>> {
  const slug = input.slug.trim().toLowerCase();
  if (!slug) return { ok: false, code: "INVALID_ORG", status: 400, message: "Organización requerida." };

  const existing = await findRow(slug);
  if (existing && existing.status !== "INTAKE_RECEIVED") {
    return {
      ok: false,
      code: "INTAKE_LOCKED",
      status: 409,
      message: "Tu diagnóstico ya está en proceso. Usa el portal para responder solicitudes o revisar resultados.",
    };
  }

  const payload = input.payload;
  const intake: SmavIntake = {
    vertical: normalizeVertical(payload.vertical),
    brand: asString(payload.brand, 200),
    website: asString(payload.website, 300),
    country: asString(payload.country, 120),
    city: asString(payload.city, 120),
    industry: asString(payload.industry, 160),
    offer: asString(payload.offer, 1500),
    idealCustomer: asString(payload.idealCustomer, 1500),
    channels: asStringArray(payload.channels, 15, 60),
    socialHandles: {
      instagram: asString(payload.socialHandles?.instagram, 300),
      tiktok: asString(payload.socialHandles?.tiktok, 300),
      youtube: asString(payload.socialHandles?.youtube, 300),
      linkedin: asString(payload.socialHandles?.linkedin, 300),
    },
    bestContentLinks: asString(payload.bestContentLinks, 800),
    goals: asStringArray(payload.goals, 15, 100),
    monthlyLeads: asString(payload.monthlyLeads, 100),
    adBudget: asString(payload.adBudget, 100),
    timeline: asString(payload.timeline, 100),
    notes: asString(payload.notes, 2000),
    contactName: asString(payload.contactName, 160),
    contactEmail: asString(payload.contactEmail, 200),
    source: "portal",
    submittedAt: new Date().toISOString(),
  };

  if (!intake.brand) {
    return { ok: false, code: "INVALID_INPUT", status: 400, message: "El nombre de la marca es obligatorio." };
  }

  const now = new Date();
  const previousActivity = existing ? normalizeActivity(existing.activity) : [];
  const activity = [
    ...previousActivity,
    activityItem("INTAKE_SUBMITTED", "tenant", "Diagnóstico enviado por el tenant"),
  ];
  let row: SmavRow;

  if (existing) {
    const [updated] = await db
      .update(smavEngagements)
      .set({
        intake,
        status: "INTAKE_RECEIVED",
        activity,
        updatedAt: now,
      })
      .where(eq(smavEngagements.id, existing.id))
      .returning();
    row = updated!;
  } else {
    const [inserted] = await db
      .insert(smavEngagements)
      .values({
        id: `smav_${crypto.randomUUID()}`,
        organizationSlug: slug,
        status: "INTAKE_RECEIVED",
        intake,
        dataRequests: [],
        dataSubmissions: [],
        results: null,
        messages: [],
        internalState: {},
        activity,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    row = inserted!;
  }

  const nexusNotice = existing
    ? false
    : await insertNexusSmavNotice({
        title: `SMAV: nuevo diagnóstico de ${intake.brand}`,
        content: `El tenant \`${slug}\` envió su diagnóstico SMAV.\n\nVertical: ${intake.vertical}\nObjetivos: ${intake.goals.join(", ") || "—"}\n\nRevisa y aprueba el diagnóstico en Nexus:\n${adminLink(slug)}`,
        type: "ALERT",
      });

  const notify = await sendSmavDiscord({
    title: "Nuevo diagnóstico SMAV recibido",
    description: `**${intake.brand}** (\`${slug}\`) envió su diagnóstico. Revisa y aprueba desde Nexus.`,
    fields: [
      { name: "Organización", value: slug, inline: true },
      { name: "Vertical", value: intake.vertical, inline: true },
      { name: "Web", value: intake.website || "—", inline: true },
      { name: "Objetivos", value: intake.goals.join(", ") || "—", inline: false },
      { name: "Canales", value: intake.channels.join(", ") || "—", inline: false },
      { name: "Presupuesto", value: intake.adBudget || "—", inline: true },
      { name: "Contacto", value: [intake.contactName, intake.contactEmail].filter(Boolean).join(" · ") || "—", inline: false },
      { name: "Aviso Nexus", value: nexusNotice ? "creado" : "no creado", inline: true },
    ],
    link: adminLink(slug),
    color: 0x8b5cf6,
  });

  return { ok: true, data: tenantStateFromRow(row), notify };
}

async function ensureInternalRow(
  slug: string,
  vertical: SmavVertical = "unsure",
  note?: string,
): Promise<{ ok: true; row: SmavRow } | ServiceError> {
  const clean = slug.trim().toLowerCase();
  if (!clean) return { ok: false, code: "INVALID_ORG", status: 400, message: "Organización requerida." };
  const existing = await findRow(clean);
  if (existing) return { ok: true, row: existing };

  const title = await findProjectTitle(clean);
  if (!title) {
    return { ok: false, code: "ORG_NOT_FOUND", status: 404, message: `No existe el tenant '${clean}'.` };
  }
  const now = new Date();
  const intake = emptyIntakeForInternal(title, vertical, note);
  const [inserted] = await db
    .insert(smavEngagements)
    .values({
      id: `smav_${crypto.randomUUID()}`,
      organizationSlug: clean,
      status: "INTAKE_RECEIVED",
      intake,
      dataRequests: [],
      dataSubmissions: [],
      results: null,
      messages: [],
      internalState: note ? { notes: asString(note, 4000) } : {},
      activity: [activityItem("INTERNAL_CREATED", "team", "Diagnóstico interno creado por el equipo")],
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return { ok: true, row: inserted! };
}

export async function createSmavInternal(input: {
  slug: string;
  vertical?: SmavVertical;
  note?: string;
  actorId: string;
}): Promise<ServiceResult<SmavAdminEngagement>> {
  const clean = input.slug.trim().toLowerCase();
  const existing = await findRow(clean);
  let row: SmavRow;
  if (existing) {
    const now = new Date();
    const internal = normalizeInternal(existing.internalState);
    const intake = normalizeIntake(existing.intake);
    const nextInternal: SmavInternalState = {
      ...internal,
      notes: input.note ? asString(input.note, 4000) : internal.notes,
      updatedAt: now.toISOString(),
    };
    const title = (await findProjectTitle(clean)) ?? clean;
    const [updated] = await db
      .update(smavEngagements)
      .set({
        internalState: nextInternal,
        intake: intake
          ? { ...intake, source: intake.source ?? "internal" }
          : emptyIntakeForInternal(title, input.vertical ?? "unsure", input.note),
        activity: [
          ...normalizeActivity(existing.activity),
          activityItem("INTERNAL_UPDATED", "team", "Seguimiento interno actualizado"),
        ],
        updatedAt: now,
      })
      .where(eq(smavEngagements.id, existing.id))
      .returning();
    row = updated!;
  } else {
    const ensured = await ensureInternalRow(clean, input.vertical ?? "unsure", input.note);
    if (!ensured.ok) return ensured;
    row = ensured.row;
  }

  const notify = await sendSmavDiscord({
    title: "SMAV · Análisis interno activo",
    description: `Equipo Pandora's abrió/actualizó el diagnóstico de \`${clean}\`.`,
    fields: [
      { name: "Organización", value: clean, inline: true },
      { name: "Vertical", value: normalizeIntake(row.intake)?.vertical ?? "unsure", inline: true },
      { name: "Nota", value: input.note ? asString(input.note, 500) : "—", inline: false },
    ],
    link: adminLink(clean),
    color: 0x10b981,
  });

  return {
    ok: true,
    data: adminFromRow(row, await findProjectTitle(row.organizationSlug)),
    notify,
  };
}

export async function approveSmavIntake(input: {
  slug: string;
  actorId: string;
  note?: string;
}): Promise<ServiceResult<SmavAdminEngagement>> {
  const existing = await findRow(input.slug);
  if (!existing) {
    return { ok: false, code: "NOT_FOUND", status: 404, message: "Diagnóstico no encontrado." };
  }
  const slug = existing.organizationSlug;
  if (existing.status === "CLOSED") {
    return { ok: false, code: "INVALID_STATUS", status: 409, message: "El diagnóstico está cerrado." };
  }
  if (existing.status === "APPROVED") {
    return {
      ok: true,
      data: adminFromRow(existing, await findProjectTitle(slug)),
    };
  }
  if (existing.status !== "INTAKE_RECEIVED") {
    return {
      ok: false,
      code: "INVALID_STATUS",
      status: 409,
      message: "El diagnóstico ya está en proceso.",
    };
  }

  const now = new Date();
  const note = asString(input.note, 2000);
  const messages = normalizeMessages(existing.messages);
  if (note) {
    messages.push({
      id: `msg_${crypto.randomUUID()}`,
      author: "team",
      body: note,
      at: now.toISOString(),
    });
  }
  const [updated] = await db
    .update(smavEngagements)
    .set({
      status: "APPROVED",
      approvedAt: now,
      approvedBy: asString(input.actorId, 200) || "equipo",
      messages,
      activity: [
        ...normalizeActivity(existing.activity),
        activityItem("INTAKE_APPROVED", "team", "Diagnóstico aprobado por el equipo"),
      ],
      updatedAt: now,
    })
    .where(eq(smavEngagements.id, existing.id))
    .returning();

  await insertTenantNotice({
    slug,
    title: "Tu diagnóstico SMAV fue aprobado",
    body: note
      ? `El equipo aprobó tu diagnóstico y te dejó una nota: ${note}`
      : "El equipo revisó tu información. Si necesitamos datos o tenemos preguntas, te avisaremos aquí.",
    dedupeKey: `smav:approved:${existing.id}`,
    severity: "info",
  });

  return {
    ok: true,
    data: adminFromRow(updated!, await findProjectTitle(slug)),
  };
}

export async function sendSmavTeamMessage(input: {
  slug: string;
  body: string;
  actorId: string;
}): Promise<ServiceResult<SmavAdminEngagement>> {
  const existing = await findRow(input.slug);
  if (!existing) {
    return { ok: false, code: "NOT_FOUND", status: 404, message: "Diagnóstico no encontrado." };
  }
  if (existing.status === "CLOSED") {
    return { ok: false, code: "INVALID_STATUS", status: 409, message: "El diagnóstico está cerrado." };
  }
  const body = asString(input.body, 4000);
  if (!body) {
    return { ok: false, code: "INVALID_INPUT", status: 400, message: "Escribe el mensaje para el tenant." };
  }
  const slug = existing.organizationSlug;
  const now = new Date();
  const message: SmavMessage = {
    id: `msg_${crypto.randomUUID()}`,
    author: "team",
    body,
    at: now.toISOString(),
  };
  const [updated] = await db
    .update(smavEngagements)
    .set({
      messages: [...normalizeMessages(existing.messages), message],
      activity: [
        ...normalizeActivity(existing.activity),
        activityItem("TEAM_MESSAGE", "team", "Mensaje del equipo enviado al tenant"),
      ],
      updatedAt: now,
    })
    .where(eq(smavEngagements.id, existing.id))
    .returning();

  await insertTenantNotice({
    slug,
    title: "SMAV: nuevo mensaje del equipo",
    body: body.slice(0, 1800),
    dedupeKey: `smav:team-msg:${message.id}`,
    severity: "info",
  });

  return {
    ok: true,
    data: adminFromRow(updated!, await findProjectTitle(slug)),
  };
}

export async function submitSmavTenantMessage(input: {
  slug: string;
  body: string;
  actorId: string;
}): Promise<ServiceResult<SmavTenantState>> {
  const existing = await findRow(input.slug);
  if (!existing) {
    return { ok: false, code: "NOT_FOUND", status: 404, message: "No hay un diagnóstico activo para esta organización." };
  }
  if (existing.status === "CLOSED") {
    return { ok: false, code: "INVALID_STATUS", status: 409, message: "Este diagnóstico está cerrado." };
  }
  const body = asString(input.body, 4000);
  if (!body) {
    return { ok: false, code: "INVALID_INPUT", status: 400, message: "Escribe tu mensaje." };
  }
  const slug = existing.organizationSlug;
  const now = new Date();
  const message: SmavMessage = {
    id: `msg_${crypto.randomUUID()}`,
    author: "tenant",
    body,
    at: now.toISOString(),
  };
  const [updated] = await db
    .update(smavEngagements)
    .set({
      messages: [...normalizeMessages(existing.messages), message],
      activity: [
        ...normalizeActivity(existing.activity),
        activityItem("TENANT_MESSAGE", "tenant", "Mensaje del tenant recibido"),
      ],
      updatedAt: now,
    })
    .where(eq(smavEngagements.id, existing.id))
    .returning();

  const intake = normalizeIntake(existing.intake);
  const nexusNotice = await insertNexusSmavNotice({
    title: `SMAV: ${intake?.brand || slug} te envió un mensaje`,
    content: `El tenant \`${slug}\` respondió en SMAV:\n\n"${body.slice(0, 800)}"\n\nRevisa y responde en Nexus:\n${adminLink(slug)}`,
    type: "ALERT",
  });

  const notify = await sendSmavDiscord({
    title: "SMAV · Nuevo mensaje del tenant",
    description: `\`${slug}\` envió un mensaje en el diagnóstico.`,
    fields: [
      { name: "Organización", value: slug, inline: true },
      { name: "Estado", value: existing.status, inline: true },
      { name: "Mensaje", value: body.slice(0, 800), inline: false },
      { name: "Aviso Nexus", value: nexusNotice ? "creado" : "no creado", inline: true },
    ],
    link: adminLink(slug),
    color: 0x3b82f6,
  });

  return { ok: true, data: tenantStateFromRow(updated!), notify };
}

export async function requestSmavData(input: {
  slug: string;
  title: string;
  description?: string;
  items?: string[];
  actorId: string;
}): Promise<ServiceResult<SmavAdminEngagement>> {
  const ensured = await ensureInternalRow(input.slug);
  if (!ensured.ok) return ensured;
  const existing = ensured.row;
  const slug = existing.organizationSlug;
  if (existing.status === "CLOSED") {
    return { ok: false, code: "INVALID_STATUS", status: 409, message: "El diagnóstico está cerrado." };
  }
  if (existing.status === "INTAKE_RECEIVED") {
    return {
      ok: false,
      code: "APPROVAL_REQUIRED",
      status: 409,
      message: "Aprueba el diagnóstico antes de solicitar datos.",
    };
  }
  const now = new Date();
  const requests = normalizeRequests(existing.dataRequests);
  const request: SmavDataRequest = {
    id: `req_${crypto.randomUUID()}`,
    title: asString(input.title, 200),
    description: asString(input.description, 1000),
    items: asStringArray(input.items, 30, 300),
    status: "pending",
    createdAt: now.toISOString(),
    requestedBy: asString(input.actorId, 200) || "equipo",
    submittedAt: null,
  };
  if (!request.title) {
    return { ok: false, code: "INVALID_INPUT", status: 400, message: "El título de la solicitud es obligatorio." };
  }

  const activity = [
    ...normalizeActivity(existing.activity),
    activityItem("DATA_REQUESTED", "team", `Solicitud de datos: ${request.title}`),
  ];
  const [updated] = await db
    .update(smavEngagements)
    .set({
      status: "WAITING_DATA",
      dataRequests: [...requests, request],
      activity,
      updatedAt: now,
    })
    .where(eq(smavEngagements.id, existing.id))
    .returning();

  const notificationInserted = await insertTenantNotice({
    slug,
    title: "SMAV: necesitamos datos para continuar",
    body: `${request.title}${request.description ? ` — ${request.description}` : ""}. Entra a tu portal para responder.`,
    dedupeKey: `smav:request:${request.id}`,
    severity: "warning",
  });

  const notify = await sendSmavDiscord({
    title: "SMAV · Datos solicitados al tenant",
    description: `Se solicitó información a \`${slug}\` para continuar el diagnóstico.`,
    fields: [
      { name: "Organización", value: slug, inline: true },
      { name: "Solicitud", value: request.title, inline: false },
      ...(request.description ? [{ name: "Detalle", value: request.description, inline: false }] : []),
      ...(request.items.length ? [{ name: "Puntos", value: request.items.map((item) => `• ${item}`).join("\n"), inline: false }] : []),
      { name: "Aviso in-app", value: notificationInserted ? "registrado" : "no registrado", inline: true },
    ],
    link: adminLink(slug),
    color: 0xf59e0b,
  });

  return {
    ok: true,
    data: adminFromRow(updated!, await findProjectTitle(slug)),
    notify,
  };
}

export async function submitSmavTenantData(input: {
  slug: string;
  responses: Array<{ requestId: string; response: string }>;
  note?: string;
  actorId: string;
}): Promise<ServiceResult<SmavTenantState>> {
  const existing = await findRow(input.slug);
  if (!existing) {
    return { ok: false, code: "NOT_FOUND", status: 404, message: "No hay un diagnóstico activo para esta organización." };
  }
  if (existing.status === "CLOSED") {
    return { ok: false, code: "INVALID_STATUS", status: 409, message: "Este diagnóstico está cerrado." };
  }
  const requests = normalizeRequests(existing.dataRequests);
  const pendingById = new Map(
    requests.filter((request) => request.status === "pending").map((request) => [request.id, request]),
  );
  const now = new Date();
  const submissions = normalizeSubmissions(existing.dataSubmissions);
  const respondedRequestIds = new Set<string>();
  const created: SmavDataSubmission[] = [];

  for (const response of input.responses ?? []) {
    const request = pendingById.get(response.requestId);
    const text = asString(response.response, 4000);
    if (!request || !text) continue;
    respondedRequestIds.add(request.id);
    const submission: SmavDataSubmission = {
      id: `sub_${crypto.randomUUID()}`,
      requestId: request.id,
      response: text,
      note: asString(input.note, 1000) || undefined,
      submittedBy: asString(input.actorId, 200) || "tenant",
      createdAt: now.toISOString(),
    };
    created.push(submission);
  }

  if (created.length === 0) {
    return { ok: false, code: "NO_RESPONSES", status: 400, message: "Responde al menos una solicitud pendiente." };
  }

  const updatedRequests = requests.map((request) =>
    respondedRequestIds.has(request.id)
      ? { ...request, status: "submitted" as const, submittedAt: now.toISOString() }
      : request,
  );
  const activity = [
    ...normalizeActivity(existing.activity),
    activityItem("DATA_SUBMITTED", "tenant", `Datos recibidos (${created.length} respuesta${created.length === 1 ? "" : "s"})`),
  ];
  const [updated] = await db
    .update(smavEngagements)
    .set({
      status: "DATA_RECEIVED",
      dataRequests: updatedRequests,
      dataSubmissions: [...submissions, ...created],
      activity,
      updatedAt: now,
    })
    .where(eq(smavEngagements.id, existing.id))
    .returning();

  const slug = existing.organizationSlug;
  await insertNexusSmavNotice({
    title: `SMAV: ${normalizeIntake(existing.intake)?.brand || slug} envió datos`,
    content: `El tenant \`${slug}\` respondió ${created.length} solicitud(es) de datos.\n\nRevisa en Nexus:\n${adminLink(slug)}`,
    type: "UPDATE",
  });

  const notify = await sendSmavDiscord({
    title: "SMAV · Datos recibidos del tenant",
    description: `\`${input.slug}\` respondió ${created.length} solicitud(es). Listo para analizar.`,
    fields: [
      { name: "Organización", value: input.slug, inline: true },
      {
        name: "Solicitudes respondidas",
        value: updatedRequests
          .filter((request) => respondedRequestIds.has(request.id))
          .map((request) => `• ${request.title}`)
          .join("\n") || "—",
        inline: false,
      },
      ...(input.note ? [{ name: "Nota del tenant", value: asString(input.note, 500), inline: false }] : []),
    ],
    link: adminLink(input.slug),
    color: 0x3b82f6,
  });

  return { ok: true, data: tenantStateFromRow(updated!), notify };
}

export async function markSmavAnalyzing(input: {
  slug: string;
  actorId: string;
}): Promise<ServiceResult<SmavAdminEngagement>> {
  const existing = await findRow(input.slug);
  if (!existing) {
    return { ok: false, code: "NOT_FOUND", status: 404, message: "Diagnóstico no encontrado." };
  }
  if (existing.status === "CLOSED") {
    return { ok: false, code: "INVALID_STATUS", status: 409, message: "El diagnóstico está cerrado." };
  }
  if (existing.status === "INTAKE_RECEIVED") {
    return {
      ok: false,
      code: "APPROVAL_REQUIRED",
      status: 409,
      message: "Aprueba el diagnóstico antes de marcarlo en análisis.",
    };
  }
  const now = new Date();
  const [updated] = await db
    .update(smavEngagements)
    .set({
      status: "ANALYZING",
      activity: [
        ...normalizeActivity(existing.activity),
        activityItem("ANALYZING", "team", "Diagnóstico en análisis por el equipo"),
      ],
      updatedAt: now,
    })
    .where(eq(smavEngagements.id, existing.id))
    .returning();
  return {
    ok: true,
    data: adminFromRow(updated!, await findProjectTitle(existing.organizationSlug)),
  };
}

export async function publishSmavResults(input: {
  slug: string;
  results: {
    summary: string;
    sections?: Array<{ id?: string; title: string; summary?: string; bullets?: string[] }>;
    nextSteps?: string[];
  };
  actorId: string;
}): Promise<ServiceResult<SmavAdminEngagement>> {
  const ensured = await ensureInternalRow(input.slug);
  if (!ensured.ok) return ensured;
  const existing = ensured.row;
  const slug = existing.organizationSlug;
  if (existing.status === "CLOSED") {
    return { ok: false, code: "INVALID_STATUS", status: 409, message: "El diagnóstico está cerrado." };
  }
  if (existing.status === "INTAKE_RECEIVED") {
    return {
      ok: false,
      code: "APPROVAL_REQUIRED",
      status: 409,
      message: "Aprueba el diagnóstico antes de publicar resultados.",
    };
  }
  const summary = asString(input.results.summary, 3000);
  const sections = (input.results.sections ?? [])
    .map((section, index) => ({
      id: asString(section.id, 80) || `section-${index + 1}`,
      title: asString(section.title, 200),
      summary: asString(section.summary, 1500) || undefined,
      bullets: asStringArray(section.bullets, 30, 800),
    }))
    .filter((section) => section.title || section.summary || (section.bullets && section.bullets.length > 0));
  if (!summary && sections.length === 0) {
    return { ok: false, code: "INVALID_INPUT", status: 400, message: "Agrega un resumen o al menos una sección de resultados." };
  }
  const results: SmavResults = {
    generatedAt: new Date().toISOString(),
    summary,
    sections,
    nextSteps: asStringArray(input.results.nextSteps, 20, 600),
  };
  const now = new Date();
  const activity = [
    ...normalizeActivity(existing.activity),
    activityItem("RESULTS_PUBLISHED", "team", "Resultados publicados para el tenant"),
  ];
  const [updated] = await db
    .update(smavEngagements)
    .set({
      status: "RESULTS_READY",
      results,
      activity,
      updatedAt: now,
    })
    .where(eq(smavEngagements.id, existing.id))
    .returning();

  await insertTenantNotice({
    slug,
    title: "Tus resultados SMAV están listos",
    body: summary || "Tu diagnóstico de crecimiento y visibilidad ya está disponible en el portal.",
    dedupeKey: `smav:results:${results.generatedAt}`,
    severity: "info",
  });

  const notify = await sendSmavDiscord({
    title: "SMAV · Resultados publicados",
    description: `Se publicaron resultados para \`${slug}\`.`,
    fields: [
      { name: "Organización", value: slug, inline: true },
      { name: "Secciones", value: String(sections.length), inline: true },
      { name: "Resumen", value: summary ? asString(summary, 500) : "—", inline: false },
    ],
    link: adminLink(slug),
    color: 0x10b981,
  });

  return {
    ok: true,
    data: adminFromRow(updated!, await findProjectTitle(slug)),
    notify,
  };
}

export async function updateSmavInternal(input: {
  slug: string;
  notes?: string;
  parserNotes?: string;
  audienceNotes?: string;
  manualTasks?: string[];
  actorId: string;
}): Promise<ServiceResult<SmavAdminEngagement>> {
  const existing = await findRow(input.slug);
  if (!existing) {
    return { ok: false, code: "NOT_FOUND", status: 404, message: "Diagnóstico no encontrado." };
  }
  const now = new Date();
  const current = normalizeInternal(existing.internalState);
  const next: SmavInternalState = {
    notes: input.notes !== undefined ? asString(input.notes, 4000) : current.notes,
    parserNotes: input.parserNotes !== undefined ? asString(input.parserNotes, 4000) : current.parserNotes,
    audienceNotes: input.audienceNotes !== undefined ? asString(input.audienceNotes, 4000) : current.audienceNotes,
    manualTasks: input.manualTasks !== undefined ? asStringArray(input.manualTasks, 30, 300) : current.manualTasks,
    updatedAt: now.toISOString(),
  };
  const [updated] = await db
    .update(smavEngagements)
    .set({
      internalState: next,
      activity: [
        ...normalizeActivity(existing.activity),
        activityItem("INTERNAL_NOTES", "team", "Notas internas actualizadas"),
      ],
      updatedAt: now,
    })
    .where(eq(smavEngagements.id, existing.id))
    .returning();
  return {
    ok: true,
    data: adminFromRow(updated!, await findProjectTitle(existing.organizationSlug)),
  };
}

export async function notifySmavTeam(input: {
  slug?: string;
  message?: string;
  actorId: string;
}): Promise<ServiceResult<{ notify: SmavDiscordResult }>> {
  const slug = input.slug?.trim().toLowerCase() || "";
  let fields = [] as Array<{ name: string; value: string; inline?: boolean }>;
  let row: SmavRow | null = null;
  if (slug) {
    row = await findRow(slug);
    if (row) {
      const title = await findProjectTitle(slug);
      const requests = normalizeRequests(row.dataRequests);
      const pending = requests.filter((request) => request.status === "pending");
      fields = [
        { name: "Organización", value: `${title ?? slug} (${slug})`, inline: true },
        { name: "Estado", value: row.status, inline: true },
        { name: "Solicitudes pendientes", value: pending.map((request) => `• ${request.title}`).join("\n") || "—", inline: false },
        ...(normalizeInternal(row.internalState).manualTasks?.length
          ? [{ name: "Trabajo manual", value: normalizeInternal(row.internalState).manualTasks!.map((task) => `• ${task}`).join("\n"), inline: false }]
          : []),
      ];
    }
  }
  const message = asString(input.message, 1500);
  if (!message && !slug) {
    return { ok: false, code: "INVALID_INPUT", status: 400, message: "Indica un mensaje o una organización." };
  }
  const notify = await sendSmavDiscord({
    title: "SMAV · Aviso del equipo",
    description: message || `Recordatorio de seguimiento para \`${slug}\`: revisa audiencias, datos pendientes y publicación de resultados.`,
    fields,
    link: slug ? adminLink(slug) : undefined,
    color: 0x8b5cf6,
  });
  return { ok: true, data: { notify } };
}

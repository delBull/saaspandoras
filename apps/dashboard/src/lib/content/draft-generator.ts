import OpenAI from "openai";
import postgres from "postgres";
import { ensureXPosts } from "@/lib/content/x-publisher";
import { FORBIDDEN_TERMS, topicsFor, type ContentFormat, type ContentTopic } from "@/lib/content/topic-bank";
import { normalizeOrgSlug } from "@/lib/governance/autonomy";

/**
 * 🏭 Generador de borradores de X
 *
 * No publica y no decide el tema: toma una tesis del banco, escribe un texto y
 * lo deja en `x_posts` con `approved = false`. La aprobación es el lote de
 * `/admin/content`.
 *
 * Guardarraíles:
 *  - si no hay llave de modelo, no inventa: devuelve `NOT_CONFIGURED`;
 *  - si el texto menciona un término prohibido, se descarta entero;
 *  - si no hay banco de temas para la organización, no genera nada;
 *  - tope de pendientes sin aprobar para no inundar la cola.
 */

const MIN_LEN = 80;
const MAX_LEN = 260;
const MAX_PENDING_UNAPPROVED = 40;
const FORMATS: ContentFormat[] = ["ficha", "cita", "dato", "plano", "hilo"];

export interface DraftSummary {
  org: string;
  generated: number;
  skipped: number;
  rejected: number;
  reason?: string;
  drafts: Array<{ series: string; topic: string; scheduledAt: string; text: string }>;
}

let client: ReturnType<typeof postgres> | null = null;
function sql() {
  if (!client) {
    const url =
      process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 2, idle_timeout: 20 });
  }
  return client;
}

function llm(): OpenAI | null {
  if (!process.env.OPENAI_API_KEY) return null;
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 30000, maxRetries: 1 });
}

function violated(text: string): string | null {
  const normalized = text.toLowerCase();
  const hit = FORBIDDEN_TERMS.find((term) => normalized.includes(term));
  return hit ?? null;
}

function systemPrompt(topic: ContentTopic): string {
  return [
    "Eres el editor de S'Narai, una marca de Títulos de Propiedad en Bucerías, México.",
    "Escribes para X (Twitter): una idea por pieza, sin adornos, sin signos de exclamación.",
    "Reglas absolutas:",
    "- Nada de precios, rendimientos, plusvalía, utilidad garantizada, fraccionado, fideicomiso, NOM-151, noches ni renta hotelera.",
    "- No inventes cifras, fechas, nombres ni instituciones.",
    "- No prometas nada que no esté en el documento.",
    "- Español neutro de México. Sobrio, concreto, sin emojis.",
    `- Formato permitido: ${FORMATS.join(", ")}. Sugerido: ${topic.format}.`,
    `- Longitud: entre ${MIN_LEN} y ${MAX_LEN} caracteres.`,
    'Devuelve sólo JSON: {"text":"...","format":"ficha"}',
  ].join("\n");
}

function userPrompt(topic: ContentTopic, igContext: string[]): string {
  const context = igContext.length
    ? `Piezas recientes de Instagram (para no repetir el mismo ángulo):\n- ${igContext.join("\n- ")}`
    : "Sin piezas recientes de referencia.";
  return [
    `Tesis de la pieza: ${topic.thesis}`,
    `Evidencia en la que se apoya: ${topic.evidence}`,
    topic.ban?.length ? `No mencionar: ${topic.ban.join(", ")}` : "",
    context,
  ]
    .filter(Boolean)
    .join("\n\n");
}

function nextSlot(previous: Date | null): Date {
  const base = previous && previous.getTime() > Date.now() ? previous : new Date();
  const next = new Date(base.getTime() + 86_400_000);
  // 20:00 CDMX = 02:00 UTC del día siguiente.
  next.setUTCHours(2, 0, 0, 0);
  return next;
}

export async function generateXDrafts(input: {
  org: string;
  count?: number;
  dryRun?: boolean;
}): Promise<DraftSummary> {
  const org = normalizeOrgSlug(input.org);
  const summary: DraftSummary = { org, generated: 0, skipped: 0, rejected: 0, drafts: [] };

  const topics = topicsFor(org);
  if (!topics.length) {
    summary.reason = `sin banco de temas para ${org}`;
    return summary;
  }

  const model = llm();
  if (!model) {
    summary.reason = "NOT_CONFIGURED: falta OPENAI_API_KEY";
    return summary;
  }

  await ensureXPosts();
  const db = sql();

  const pendingRows = await db<Array<{ pending: number }>>`
    select count(*)::int as pending
    from x_posts
    where canonical_org_id = ${org} and status = 'pending' and approved = false
  `;
  const pending = pendingRows[0]?.pending ?? 0;
  if (pending >= MAX_PENDING_UNAPPROVED) {
    summary.reason = `cola con ${pending} borradores sin aprobar (tope ${MAX_PENDING_UNAPPROVED})`;
    return summary;
  }

  const existing = await db<Array<{ series: string; text: string; scheduled_at: string }>>`
    select series, text, scheduled_at from x_posts where canonical_org_id = ${org}
  `;
  const usedSeries = new Set(existing.map((row) => row.series));
  const usedText = new Set(existing.map((row) => row.text.toLowerCase().replace(/\s+/g, " ").trim()));

  const igRows = await db<Array<{ title: string }>>`
    select title from content_publications
    where status in ('pending', 'published')
    order by scheduled_at desc limit 12
  `;
  const igContext = igRows.map((row) => row.title).filter(Boolean);

  let cursor = existing.reduce<Date | null>((max, row) => {
    const date = new Date(row.scheduled_at);
    return !max || date > max ? date : max;
  }, null);

  const wanted = Math.min(10, Math.max(1, input.count ?? 5));
  const candidates: Array<{ topic: ContentTopic; series: string }> = [];
  for (const topic of topics) {
    for (const variant of ["a", "b"] as const) {
      const series = `x-${topic.id}-${variant}`;
      if (!usedSeries.has(series)) candidates.push({ topic, series });
    }
  }

  for (const candidate of candidates) {
    if (summary.generated >= wanted) break;

    try {
      const response = await model.chat.completions.create({
        // Modelo explícito, nunca `HERMES_COGNITIVE_MODEL` (otro proveedor).
        model: process.env.CONTENT_DRAFT_MODEL ?? process.env.PROSPECTING_MODEL ?? "gpt-4o-mini",
        temperature: 0.4,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt(candidate.topic) },
          { role: "user", content: userPrompt(candidate.topic, igContext) },
        ],
      });

      const raw = response.choices[0]?.message?.content ?? "{}";
      const parsed = JSON.parse(raw) as { text?: unknown; format?: unknown };
      const text = typeof parsed.text === "string" ? parsed.text.trim() : "";
      const requestedFormat = String(parsed.format ?? "").toLowerCase();
      const format = (FORMATS as string[]).includes(requestedFormat)
        ? (requestedFormat as ContentFormat)
        : candidate.topic.format;

      if (text.length < MIN_LEN || text.length > MAX_LEN) {
        summary.rejected++;
        continue;
      }
      const banned = violated(text);
      if (banned) {
        summary.rejected++;
        continue;
      }
      const normalized = text.toLowerCase().replace(/\s+/g, " ").trim();
      if (usedText.has(normalized)) {
        summary.skipped++;
        continue;
      }

      cursor = nextSlot(cursor);

      if (!input.dryRun) {
        const inserted = await db<Array<{ id: string }>>`
          insert into x_posts (canonical_org_id, series, format, text, scheduled_at, approved)
          values (${org}, ${candidate.series}, ${format}, ${text}, ${cursor.toISOString()}, false)
          on conflict (canonical_org_id, series) do nothing
          returning id
        `;
        if (!inserted.length) {
          summary.skipped++;
          continue;
        }
      }

      usedText.add(normalized);
      summary.generated++;
      summary.drafts.push({
        series: candidate.series,
        topic: candidate.topic.id,
        scheduledAt: cursor.toISOString(),
        text,
      });
    } catch (error) {
      summary.reason = error instanceof Error ? error.message : "error del modelo";
      break;
    }
  }

  return summary;
}

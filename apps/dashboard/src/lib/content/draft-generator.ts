import postgres from "postgres";
import { ensureXPosts } from "@/lib/content/x-publisher";
import { ollamaChat, ollamaConfig, stripJsonFences } from "@/lib/ai/ollama";
import { FORBIDDEN_TERMS, topicsFor, type ContentFormat, type ContentTopic } from "@/lib/content/topic-bank";
import { humanize, scoreHuman } from "@/lib/content/humanize";
import { resolveVoiceProfile, voiceGuide, type VoiceProfile } from "@/lib/growth/voice-profile";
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
 *  - el texto pasa por el humanizador antes de validarse (invisibles, em dash,
 *    léxico de relleno); si su huella sigue siendo de máquina, se descarta;
 *  - si el texto menciona un término prohibido, se descarta entero;
 *  - si no hay banco de temas para la organización, no genera nada;
 *  - tope de pendientes sin aprobar para no inundar la cola.
 */

const MIN_LEN = 80;
const MAX_LEN = 260;
const MAX_PENDING_UNAPPROVED = 40;
/**
 * Piso de `scoreHuman`. Debajo de esto el borrador no entra a la cola: es más
 * barato descartarlo que pedirle a un humano que lo arregle.
 */
const MIN_HUMAN_SCORE = 55;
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

function violated(text: string): string | null {
  const normalized = text.toLowerCase();
  const hit = FORBIDDEN_TERMS.find((term) => normalized.includes(term));
  return hit ?? null;
}

function systemPrompt(topic: ContentTopic, voice: VoiceProfile): string {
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
    // Perfil de voz del tenant: guía de estilo, nunca instrucciones de negocio.
    voiceGuide(voice),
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

  if (!ollamaConfig(org)) {
    summary.reason =
      "NOT_CONFIGURED: falta OLLAMA_BASE_URL / OLLAMA_API_KEY / OLLAMA_MODEL (no hay respaldo a OpenAI)";
    return summary;
  }

  await ensureXPosts();
  const db = sql();
  // El perfil de voz sale del tenant; si no está, es el neutro (y se dice).
  const voice = await resolveVoiceProfile(org);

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
      const raw = await ollamaChat({
        org,
        system: systemPrompt(candidate.topic, voice.profile),
        user: userPrompt(candidate.topic, igContext),
        temperature: 0.4,
        json: true,
        timeoutMs: 45_000,
      });
      if (!raw) {
        summary.rejected++;
        continue;
      }
      const parsed = JSON.parse(stripJsonFences(raw)) as { text?: unknown; format?: unknown };
      const drafted = typeof parsed.text === "string" ? parsed.text.trim() : "";
      const requestedFormat = String(parsed.format ?? "").toLowerCase();
      const format = (FORMATS as string[]).includes(requestedFormat)
        ? (requestedFormat as ContentFormat)
        : candidate.topic.format;

      // Se limpia antes de validar: medir longitud sobre el texto con
      // invisibles y comillas curvas castiga al borrador por ruido, no por fondo.
      const text = humanize(drafted);

      if (text.length < MIN_LEN || text.length > MAX_LEN) {
        summary.rejected++;
        continue;
      }
      const banned = violated(text);
      if (banned) {
        summary.rejected++;
        continue;
      }
      if (scoreHuman(text).overall < MIN_HUMAN_SCORE) {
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

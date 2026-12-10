import postgres from "postgres";
import { ensureXPosts } from "@/lib/content/x-publisher";
import { ollamaChat, ollamaConfig, stripJsonFences } from "@/lib/ai/ollama";
import { FORBIDDEN_TERMS, selectTopicsForRun, selectTopicsByMode, topicsFor, CONTENT_MODES, type ContentFormat, type ContentMode, type ContentTopic } from "@/lib/content/topic-bank";
import {
  findSalesCta,
  openQuestionPiece,
  OPEN_QUESTION_MAX_LEN,
  OPEN_QUESTION_MIN_LEN,
  type OpenQuestionPiece,
} from "@/lib/content/open-question";
import { isWeekendIn } from "@/lib/time/business-week";
import {
  applyHumanizer,
  HumanizerBlockedError,
  logHumanizerLine,
  resolveHumanizerPolicy,
  type HumanizerVerdict,
} from "@/lib/content/humanizer-gate";
import { regionConflicts, socialCopy, type SocialCopy } from "@/lib/outreach/variants";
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
 *  - el día manda el banco: `selectTopicsForRun` pone primero las tesis
 *    `weekendOnly` en sábado y domingo y las excluye entre semana; la pregunta
 *    abierta del sábado no la escribe el modelo, sale rotada del banco
 *    (`lib/content/open-question.ts`) y no lleva CTA de venta;
 *  - el texto pasa por la puerta del humanizador (`applyHumanizer`): invisibles,
 *    em dash y léxico de relleno; si su score queda por debajo de 55, se descarta
 *    (el umbral del tenant marca `REVIEW` y se registra);
 *  - si el texto menciona un término prohibido, se descarta entero;
 *  - la matriz de `variants.ts` entra como decisión (`socialCopy`): ángulo por
 *    región del activo, un solo CTA y rechazo si la pieza nombra la otra costa;
 *  - si no hay banco de temas para la organización, no genera nada;
 *  - tope de pendientes sin aprobar para no inundar la cola.
 */

const MIN_LEN = 80;
const MAX_LEN = 260;
const MAX_PENDING_UNAPPROVED = 40;
/**
 * Piso de la cola de X. El humanizador mide con el umbral del tenant
 * (`tenantRuntimeConfig.humanizer.minScore`, default 60) y marca `REVIEW` por
 * debajo; este piso es otra decisión: el borrador no entra a la cola si ni
 * siquiera llega a 55. Un texto `REVIEW` entre 55 y el umbral entra marcado.
 */
const MIN_HUMAN_SCORE = 55;
const FORMATS: ContentFormat[] = ["ficha", "cita", "dato", "plano", "hilo", "open_question"];

/**
 * Mínimo de tesis por modo para que la tanda diga algo.
 *
 * `docs/MODOS-DE-CONTENIDO.md` §2: «un modo con una sola pieza no se distingue de
 * un buen día; dos piezas por modo y por formato es el mínimo para ver un piso».
 * Si la configuración del tenant pide un modo que el banco no alcanza, la
 * corrida **no falla**: se salta ese modo y se devuelve `BANK_SHORT` con el
 * motivo, para no inventar temas ni publicar una muestra que no se puede leer.
 */
const MIN_TOPICS_PER_MODE = 2;

export interface DraftSummary {
  org: string;
  generated: number;
  skipped: number;
  rejected: number;
  reason?: string;
  /** Día de la corrida según la zona de negocio; decide qué temas entran. */
  weekend: boolean;
  /**
   * Modos declarados en `tenantRuntimeConfig.content.modes`. Lista vacía = sin
   * configuración: la corrida usa todos los modos, como antes del experimento.
   */
  modes: ContentMode[];
  /**
   * Modos configurados que el banco no alcanza (`BANK_SHORT`). La corrida sigue
   * con los demás; no se completa la tanda con temas de otro modo.
   */
  bankShort?: Array<{ mode: ContentMode; available: number; min: number }>;
  drafts: Array<{
    series: string;
    topic: string;
    scheduledAt: string;
    text: string;
    score: number;
    verdict: HumanizerVerdict;
    /** Sólo en la pregunta abierta: qué variante de la rotación salió. */
    variant?: number;
  }>;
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

function systemPrompt(topic: ContentTopic, voice: VoiceProfile, social: SocialCopy): string {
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
    // Matriz de copy aplicada a redes: decide geografía y cierre, no redacta.
    `- Geografía del activo: ${social.angle}`,
    `- Cierre: ${social.ctaRule}`,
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

export interface DraftCandidate {
  topic: ContentTopic;
  series: string;
  /** Presente en la pregunta abierta: no pasa por el modelo. */
  piece?: OpenQuestionPiece;
}

/**
 * Modos declarados por el tenant (`tenantRuntimeConfig.content.modes`).
 *
 * Sin configuración la lista vuelve vacía y la corrida usa todos los modos, que
 * es el comportamiento anterior al experimento. Un elemento que no es uno de
 * los cuatro modos se descarta: no se adivina a qué modo quiso referirse, y el
 * orden de salida es el canónico de `CONTENT_MODES`, no el del JSON del tenant.
 */
export function normalizeContentModes(value: unknown): ContentMode[] {
  if (!Array.isArray(value)) return [];
  const declared = new Set<string>();
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const mode = entry.trim().toLowerCase();
    if ((CONTENT_MODES as string[]).includes(mode)) declared.add(mode);
  }
  return CONTENT_MODES.filter((mode) => declared.has(mode));
}

/**
 * Tesis del lote que pertenecen a los modos configurados.
 *
 * Usa `selectTopicsByMode` —el selector del experimento— un modo por vez y
 * conserva el orden que ya decidió el día: la pieza de franja fija del sábado no
 * pierde su prioridad porque además se filtre por modo. Sin modos configurados
 * devuelve el lote intacto.
 */
export function filterTopicsByModes(
  topics: ContentTopic[],
  modes: ContentMode[],
): ContentTopic[] {
  if (!modes.length) return [...topics];
  const kept = new Set(
    modes.flatMap((mode) => selectTopicsByMode(mode, topics).map((topic) => topic.id)),
  );
  return topics.filter((topic) => kept.has(topic.id));
}

/**
 * Modos configurados que el banco del día no alcanza a cubrir.
 *
 * Se informa, no se corrige: completar la tanda con tesis de otro modo rompería
 * la comparación (`BANK_SHORT`).
 */
export function bankShortFor(
  topics: ContentTopic[],
  modes: ContentMode[],
): Array<{ mode: ContentMode; available: number; min: number }> {
  return modes
    .map((mode) => ({ mode, available: selectTopicsByMode(mode, topics).length, min: MIN_TOPICS_PER_MODE }))
    .filter((entry) => entry.available < entry.min);
}

/**
 * Candidatos del lote, en el orden en que el día los pide.
 *
 * Es la parte del generador que **sí** se puede probar sin base ni modelo: la
 * pregunta abierta va primero con su franja de sábado y las series ya usadas se
 * descartan. Si mañana alguien reordena el banco o cambia el día, esto falla.
 */
export function draftCandidatesFor(
  runTopics: ContentTopic[],
  input: { now: Date; usedSeries: ReadonlySet<string> },
): DraftCandidate[] {
  const candidates: DraftCandidate[] = [];
  for (const topic of runTopics) {
    if (topic.format === "open_question") {
      // Una sola pieza por semana y franja: no se genera texto con el modelo.
      const piece = openQuestionPiece(topic, input.now);
      if (piece && !input.usedSeries.has(piece.series)) {
        candidates.push({ topic, series: piece.series, piece });
      }
      continue;
    }
    for (const variant of ["a", "b"] as const) {
      const series = `x-${topic.id}-${variant}`;
      if (!input.usedSeries.has(series)) candidates.push({ topic, series });
    }
  }
  return candidates;
}

export async function generateXDrafts(input: {
  org: string;
  count?: number;
  dryRun?: boolean;
  /**
   * Instante de la corrida. Entra como parámetro para poder correr un sábado
   * en seco; en producción es el reloj del servidor.
   */
  now?: Date;
}): Promise<DraftSummary> {
  const org = normalizeOrgSlug(input.org);
  const now = input.now ?? new Date();
  // El día se lee en la zona de negocio, no en UTC: un sábado 20:00 en CDMX ya
  // es domingo en UTC y la pieza saldría con el ángulo equivocado.
  const weekend = isWeekendIn(now);
  const summary: DraftSummary = {
    org,
    generated: 0,
    skipped: 0,
    rejected: 0,
    weekend,
    modes: [],
    drafts: [],
  };

  const topics = topicsFor(org);
  if (!topics.length) {
    summary.reason = `sin banco de temas para ${org}`;
    return summary;
  }
  // Entre semana los temas `weekendOnly` no se usan; el fin de semana van
  // primero. La decisión es del día, no del modelo.
  let runTopics = selectTopicsForRun(topics, { weekend });
  if (!runTopics.length) {
    summary.reason = `sin temas para ${weekend ? "fin de semana" : "entre semana"} en ${org}`;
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
  // Umbral del humanizador y región declarada para contenido. Sin región, la
  // matriz usa «México» y la pieza no puede nombrar costa (no se adivina).
  const humanizerPolicy = await resolveHumanizerPolicy(org);
  const regionRows = await db<
    Array<{ region: string | null; language: string | null; modes: unknown }>
  >`
    select tenant_runtime_config->'content'->>'region' as region,
           tenant_runtime_config->'content'->>'language' as language,
           tenant_runtime_config->'content'->'modes' as modes
    from projects
    where slug = ${org}
    limit 1
  `;
  const social = socialCopy({
    language: regionRows[0]?.language ?? null,
    region: regionRows[0]?.region ?? null,
  });

  // Modo del experimento: si el tenant declaró `content.modes`, la tanda se
  // arma sólo con esas tesis para que la muestra sea comparable
  // (`docs/MODOS-DE-CONTENIDO.md`). Sin configuración: todos los modos, como
  // siempre. El modo no cambia la tesis ni la prueba; filtra qué se publica.
  const modes = normalizeContentModes(regionRows[0]?.modes ?? null);
  summary.modes = modes;
  if (modes.length) {
    // Se mide sobre el lote del día antes de filtrar: el mínimo es del banco,
    // no de lo que sobrevivió al filtro.
    const bankShort = bankShortFor(runTopics, modes);
    if (bankShort.length) summary.bankShort = bankShort;
    runTopics = filterTopicsByModes(runTopics, modes);
    if (!runTopics.length) {
      summary.reason = `BANK_SHORT: ${bankShort
        .map((entry) => `${entry.mode} ${entry.available}/${entry.min}`)
        .join(", ")} — ningún modo configurado alcanza el mínimo de tesis`;
      return summary;
    }
  }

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
  const candidates = draftCandidatesFor(runTopics, { now, usedSeries });

  // La pieza semanal de franja fija no compite por el presupuesto del lote: si
  // compitiera, un `count` bajo la dejaría fuera todas las semanas.
  let produced = 0;
  for (const candidate of candidates) {
    if (produced >= wanted) break;

    try {
      /** Texto, formato y franja: los decide el modelo o el banco rotado. */
      let drafted: string;
      let format: ContentFormat;
      let slot: Date;

      if (candidate.piece) {
        const cta = findSalesCta(candidate.piece.text);
        if (cta.length) {
          summary.rejected++;
          summary.reason = `pregunta abierta con CTA (${cta.join(", ")}) en ${candidate.series}`;
          continue;
        }
        drafted = candidate.piece.text;
        format = "open_question";
        slot = candidate.piece.scheduledAt;
      } else {
        const raw = await ollamaChat({
          org,
          system: systemPrompt(candidate.topic, voice.profile, social),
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
        drafted = typeof parsed.text === "string" ? parsed.text.trim() : "";
        const requestedFormat = String(parsed.format ?? "").toLowerCase();
        format = (FORMATS as string[]).includes(requestedFormat)
          ? (requestedFormat as ContentFormat)
          : candidate.topic.format;
        slot = nextSlot(cursor);
      }

      // Puerta única: limpia (invisibles, tipografía, relleno), mide y bloquea
      // términos prohibidos. El piso de cola y la geografía son decisiones de
      // este generador, no de la puerta.
      let gate;
      try {
        gate = applyHumanizer(drafted, {
          org,
          surface: "x",
          minScore: humanizerPolicy.minScore,
          banned: FORBIDDEN_TERMS,
        });
      } catch (error) {
        if (error instanceof HumanizerBlockedError) {
          summary.rejected++;
          continue;
        }
        throw error;
      }
      const text = gate.text;
      logHumanizerLine({
        org,
        surface: "x",
        score: gate.score,
        verdict: gate.verdict,
        minScore: gate.minScore,
        reference: candidate.series,
      });

      // Longitud por formato: una pregunta abierta no tiene el cuerpo de una
      // ficha, pero tampoco puede quedarse en un titular.
      const minLen = candidate.topic.format === "open_question" ? OPEN_QUESTION_MIN_LEN : MIN_LEN;
      const maxLen = candidate.topic.format === "open_question" ? OPEN_QUESTION_MAX_LEN : MAX_LEN;
      if (text.length < minLen || text.length > maxLen) {
        summary.rejected++;
        continue;
      }
      if (gate.score < MIN_HUMAN_SCORE) {
        summary.rejected++;
        continue;
      }
      // La región es del activo: una pieza del Pacífico no nombra el Caribe.
      if (regionConflicts(text, social.region).length) {
        summary.rejected++;
        continue;
      }
      const normalized = text.toLowerCase().replace(/\s+/g, " ").trim();
      if (usedText.has(normalized)) {
        summary.skipped++;
        continue;
      }

      // El cursor diario sólo avanza con las piezas que elige el cursor. La
      // pregunta abierta tiene franja propia (sábado 21:00) y no la mueve.
      if (!candidate.piece) cursor = slot;

      if (!input.dryRun) {
        const inserted = await db<Array<{ id: string }>>`
          insert into x_posts (canonical_org_id, series, format, text, scheduled_at, approved)
          values (${org}, ${candidate.series}, ${format}, ${text}, ${slot.toISOString()}, false)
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
      if (!candidate.piece) produced++;
      summary.drafts.push({
        series: candidate.series,
        topic: candidate.topic.id,
        scheduledAt: slot.toISOString(),
        text,
        score: Math.round(gate.score),
        verdict: gate.verdict,
        ...(candidate.piece ? { variant: candidate.piece.variant } : {}),
      });
    } catch (error) {
      summary.reason = error instanceof Error ? error.message : "error del modelo";
      break;
    }
  }

  return summary;
}

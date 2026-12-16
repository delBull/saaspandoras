/**
 * 🌐 Traducción automática de posts del blog (Gemini).
 *
 * La clave se lee de `process.env.SOCIAL_GOOGLE_GEMINI_API_KEY` (en local vive
 * en el `.env.local` de saaspandoras; nunca se imprime ni se devuelve). Si no
 * está configurada se lanza `TRANSLATION_NOT_CONFIGURED` de forma explícita:
 * nunca se inventa una traducción ni se guarda texto vacío.
 *
 * Modelos verificados con llamada real el 16 dic 2026:
 *   - `gemini-3.1-flash-lite`  → principal (más barato/rápido).
 *   - `gemini-3-flash-preview` → respaldo si el principal falla.
 *   (`gemini-2.5-flash` / `-lite` respondían 404 «no longer available to new
 *   users» y `gemini-pro-latest` 429 por cuota con esa misma clave.)
 *
 * Cada campo (title, summary, body_md) se traduce en una llamada de texto
 * plano: el modelo devuelve SOLO la traducción, sin JSON ni comentarios, para
 * que sea trivial validar que es texto y no una disculpa.
 */

import type { BlogPostLang } from './posts';

export const BLOG_TRANSLATION_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-3-flash-preview',
] as const;

const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

export type BlogTranslationErrorCode =
  | 'TRANSLATION_NOT_CONFIGURED'
  | 'TRANSLATION_FAILED'
  | 'TRANSLATION_INVALID';

export class BlogTranslationError extends Error {
  code: BlogTranslationErrorCode;

  constructor(code: BlogTranslationErrorCode, message: string) {
    super(message);
    this.name = 'BlogTranslationError';
    this.code = code;
  }
}

const LANGUAGE_NAME: Record<BlogPostLang, string> = {
  en: 'English',
  es: 'Spanish (neutral Latin American Spanish)',
};

type FieldKind = 'title' | 'summary' | 'body_md';

const FIELD_LABEL: Record<FieldKind, string> = {
  title: 'título',
  summary: 'resumen',
  body_md: 'cuerpo en markdown',
};

const SYSTEM_INSTRUCTION = `You are a strict professional translator for a software engineering blog.

Rules:
- Return ONLY the translation, as plain markdown text. No preamble, no explanations, no apologies, no notes, no surrounding code fences.
- Preserve the exact markdown structure: headings, lists, numbered lists, links, blockquotes, tables, line breaks and paragraphs.
- Do NOT translate code blocks, inline code, commands, file paths, URLs, environment variable names, route names, or proper nouns.
- Keep technical terms that are normally used in English (build, deploy, pooler, slug, endpoint, cache, cron, runtime) in English.
- Do NOT add adjectives, emphasis, examples or information that is not in the original.
- Preserve the first person and the short sentence style.
- If the text is already in the target language, return it unchanged.
- Never refuse and never answer with an apology; always translate the content.`;

const REFUSAL_PATTERN =
  /^(i'?m sorry|i am sorry|sorry,|i can'?t (help|translate|assist)|as an ai|lo siento,? pero|como (un|una) modelo|no puedo traducir|no puedo ayudarte|no puedo hacer eso)/i;

function stripOuterFence(text: string): string {
  const trimmed = text.trim();
  const match = /^```(?:markdown|md)?\r?\n([\s\S]*?)\r?\n```$/i.exec(trimmed);
  return match ? match[1]!.trim() : trimmed;
}

function parseGeminiText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const candidates = (payload as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return '';
  const content = (candidates[0] as { content?: { parts?: unknown } })?.content;
  const parts = content?.parts;
  if (!Array.isArray(parts)) return '';
  const texts: string[] = [];
  for (const part of parts) {
    if (!part || typeof part !== 'object') continue;
    const { text, thought } = part as { text?: unknown; thought?: unknown };
    if (thought === true) continue;
    if (typeof text === 'string') texts.push(text);
  }
  return texts.join('').trim();
}

function validateTranslation(text: string, kind: FieldKind): string {
  const cleaned = stripOuterFence(text);
  if (!cleaned) {
    throw new BlogTranslationError('TRANSLATION_INVALID', 'El modelo devolvió una traducción vacía.');
  }
  if (REFUSAL_PATTERN.test(cleaned)) {
    throw new BlogTranslationError(
      'TRANSLATION_INVALID',
      'El modelo respondió con una disculpa en lugar de una traducción.',
    );
  }
  if (kind === 'title') {
    const singleLine = cleaned.replace(/\s+/g, ' ').trim();
    if (!singleLine) {
      throw new BlogTranslationError('TRANSLATION_INVALID', 'El modelo devolvió un título vacío.');
    }
    return singleLine;
  }
  return cleaned;
}

async function callGeminiModel(
  apiKey: string,
  model: string,
  prompt: string,
  maxOutputTokens: number,
): Promise<string> {
  const res = await fetch(`${GEMINI_ENDPOINT}/${model}:generateContent`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens,
      },
    }),
    signal: AbortSignal.timeout(60000),
  });

  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 300);
    const error = new Error(`Gemini ${model} HTTP ${res.status}${detail ? `: ${detail}` : ''}`);
    (error as Error & { status?: number }).status = res.status;
    throw error;
  }

  const payload: unknown = await res.json();
  return parseGeminiText(payload);
}

async function translateTextField(
  apiKey: string,
  text: string,
  args: { sourceLang: BlogPostLang; targetLang: BlogPostLang; kind: FieldKind },
): Promise<{ text: string; model: string }> {
  const prompt = `Translate the following ${args.kind === 'body_md' ? 'markdown body' : args.kind} from ${LANGUAGE_NAME[args.sourceLang]} to ${LANGUAGE_NAME[args.targetLang]}. Return only the translation.\n\n${text}`;
  const maxOutputTokens = args.kind === 'body_md' ? 12288 : args.kind === 'summary' ? 1024 : 256;

  const failures: string[] = [];
  for (const model of BLOG_TRANSLATION_MODELS) {
    try {
      const raw = await callGeminiModel(apiKey, model, prompt, maxOutputTokens);
      const validated = validateTranslation(raw, args.kind);
      return { text: validated, model };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push(`${model}: ${message}`);
    }
  }

  throw new BlogTranslationError(
    'TRANSLATION_FAILED',
    `No se pudo traducir con Gemini (${failures.join(' · ')}).`,
  );
}

export type BlogTranslationInput = {
  title: string;
  summary: string | null;
  body_md: string;
};

export type BlogTranslationOutput = {
  title: string;
  summary: string | null;
  body_md: string;
  models: string[];
};

/** Traduce title, summary y body_md en paralelo. Lanza error explícito si no hay clave o falla. */
export async function translateBlogPost(
  input: BlogTranslationInput,
  args: { sourceLang: BlogPostLang; targetLang: BlogPostLang },
): Promise<BlogTranslationOutput> {
  const apiKey = process.env.SOCIAL_GOOGLE_GEMINI_API_KEY;
  if (!apiKey) {
    throw new BlogTranslationError(
      'TRANSLATION_NOT_CONFIGURED',
      'La traducción no está configurada en este entorno: falta SOCIAL_GOOGLE_GEMINI_API_KEY.',
    );
  }
  if (args.sourceLang === args.targetLang) {
    throw new BlogTranslationError(
      'TRANSLATION_INVALID',
      'El idioma destino debe ser distinto al idioma original.',
    );
  }

  const [title, summary, body] = await Promise.all([
    translateTextField(apiKey, input.title, { ...args, kind: 'title' }),
    input.summary && input.summary.trim()
      ? translateTextField(apiKey, input.summary, { ...args, kind: 'summary' })
      : Promise.resolve(null),
    translateTextField(apiKey, input.body_md, { ...args, kind: 'body_md' }),
  ]);

  return {
    title: title.text,
    summary: summary ? summary.text : null,
    body_md: body.text,
    models: Array.from(
      new Set([title.model, summary?.model, body.model].filter((m): m is string => Boolean(m))),
    ),
  };
}

/**
 * Segmentación de listas de personas dentro de una página.
 *
 * Las páginas de ponentes y directorios publican **muchas** personas en una
 * misma URL. Sin segmentación, el recolector `directory` produce un solo
 * candidato por página (el texto completo) y el extractor sólo puede devolver
 * una persona: una lista de 120 ponentes rendía 1 prospecto.
 *
 * Esta función **no inventa nada**: corta el texto de la página en tramos y
 * cada tramo conserva literalmente lo que la fuente publica. Un tramo sólo
 * existe si hay un nombre de persona seguido —en la misma línea o en la
 * siguiente— de un cargo reconocible.
 *
 * Se aplica sobre `markdown` (no sobre `text`) porque `WebExtractTool.text`
 * colapsa los saltos de línea y destruye la estructura nombre/cargo/empresa.
 */

export interface PersonSegment {
  /** Nombre tal como aparece en la fuente. */
  name: string;
  /** Cargo tal como aparece, sin normalizar. */
  role: string | null;
  /** Tramo literal que empieza en el nombre (incluye cargo y empresa). */
  text: string;
}

/** Palabras que aparecen en mayúscula inicial pero no son personas. */
const NON_PERSON_TOKENS = new Set([
  "agenda",
  "award",
  "awards",
  "break",
  "breakfast",
  "breakout",
  "challenge",
  "chair", // "Chair" como palabra suelta no es nombre; va en el cargo
  "close",
  "closing",
  "committee",
  "conference",
  "day",
  "deal",
  "deals",
  "design",
  "dinner",
  "exchange",
  "expo",
  "forum",
  "friday",
  "future",
  "general",
  "group",
  "hotel",
  "hotels",
  "investment",
  "investments",
  "keynote",
  "law",
  "leadership",
  "lunch",
  "management",
  "meet",
  "members",
  "moderator",
  "monday",
  "money",
  "morning",
  "network",
  "networking",
  "news",
  "numbers",
  "opening",
  "panel",
  "panelist",
  "plenary",
  "press",
  "program",
  "programme",
  "reception",
  "register",
  "registration",
  "round",
  "saturday",
  "session",
  "sessions",
  "speaker",
  "speakers",
  "speed",
  "sponsor",
  "sponsors",
  "staff",
  "summit",
  "sunday",
  "team",
  "tech",
  "the",
  "thursday",
  "tuesday",
  "venue",
  "wednesday",
  "welcome",
  "workshop",
]);

/** Cargos reconocibles. Se exige que el cargo empiece por uno de estos. */
const ROLE_WORDS =
  "(?:Chief [A-Z][a-z]+ Officer|CEO|CFO|COO|CTO|CIO|CPO|CMO|President|Managing Director|" +
  "Managing Partner|General Partner|Senior Managing Director|Director General|" +
  "Director of [A-Z][a-z]+|Director|Head of [A-Z][a-z]+(?: [A-Za-z&]+){0,3}|Head|" +
  "Founder|Co-Founder|Chairman|Chairwoman|Chairperson|Chair|Partner|Principal|" +
  "Senior Vice President|Executive Vice President|Group President|Vice President|SVP|EVP|VP|" +
  "Senior Advisor|Advisor|Board Member|Member of the Board|Professor)";

const PARTICLE = "(?:de|del|van|von|da|di|du|la|le|bin|al)";
const CAPITALIZED = "[A-ZÁÉÍÓÚÑ][a-zà-ÿ\\u00C0-\\u017F'’\\-]+";
// Las palabras del nombre se separan por espacio, nunca por salto de línea:
// sin esto "Accor\nIan Ackland" se leería como una sola persona.
const GAP = "[ \\t]+";
const FULL_NAME = `(${CAPITALIZED}(?:${GAP}(?:${CAPITALIZED}|${PARTICLE})){1,3})`;

/**
 * `Nombre , Cargo` (una línea) o `Nombre\nCargo` (bloques de tarjeta).
 * El separador es la coma/guion o el salto de línea; nunca se inventa.
 */
const PERSON_RE = new RegExp(
  `${FULL_NAME}[ \\t]*(?:[,–—][ \\t]*|\\n[ \\t]*)(${ROLE_WORDS}\\b[^\\n]{0,140})`,
  "g",
);

const DEFAULT_MAX_SEGMENTS = 24;
const MAX_SEGMENT_CHARS = 420;

function normalizeLine(line: string): string {
  return line
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/^\s*[-#*+>]+\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function toLines(markdown: string): string {
  return markdown
    .split(/\r?\n/)
    .map(normalizeLine)
    .filter((line) => line.length > 0)
    .join("\n");
}

function isPersonName(raw: string): boolean {
  const tokens = raw.split(/\s+/).filter(Boolean);
  if (tokens.length < 2 || tokens.length > 4) return false;
  const lowered = tokens.map((token) => token.toLowerCase());
  if (lowered.some((token) => NON_PERSON_TOKENS.has(token))) return false;
  // Un nombre no lleva dos partículas seguidas ni empieza por partícula.
  if (lowered.some((token, index) => index < tokens.length - 1 && lowered[index + 1] === token)) {
    return false;
  }
  return true;
}

/**
 * Corta el markdown de una página en tramos por persona.
 *
 * `max` limita cuántos tramos se devuelven (control de costo). `maxChars`
 * acota el tramo: lo que sigue al nombre ya no aporta si es infinito.
 */
export function segmentSpeakers(
  markdown: string,
  options: { max?: number; maxChars?: number } = {},
): PersonSegment[] {
  const max = Math.max(1, options.max ?? DEFAULT_MAX_SEGMENTS);
  const maxChars = Math.max(80, options.maxChars ?? MAX_SEGMENT_CHARS);
  const body = toLines(markdown ?? "");
  if (!body.trim()) return [];

  const hits: Array<{ name: string; role: string; start: number; end: number }> = [];
  PERSON_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = PERSON_RE.exec(body)) !== null) {
    const name = (match[1] ?? "").trim();
    if (!isPersonName(name)) continue;
    hits.push({
      name,
      role: (match[2] ?? "").trim(),
      start: match.index,
      end: match.index + match[0].length,
    });
    if (hits.length >= max * 3) break;
  }

  const segments: PersonSegment[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < hits.length; index += 1) {
    const hit = hits[index]!;
    const next = hits[index + 1];
    // El tramo llega hasta el siguiente nombre: ahí va la empresa del primero.
    const stop = Math.min(body.length, next ? next.start : hit.end + maxChars, hit.start + maxChars);
    const text = body.slice(hit.start, stop).trim();
    if (!text) continue;
    const key = hit.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    segments.push({ name: hit.name, role: hit.role || null, text });
    if (segments.length >= max) break;
  }
  return segments;
}

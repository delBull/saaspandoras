/**
 * 🧽 Humanizador de borradores (puerto TS de `li-human`)
 *
 * Origen: repo MIT `Jakeschincariol/linkedin-agent-skill`, scripts
 * `skills/li-human/humanize.py` + `detect.py` + `slop.json`. Aquí se porta
 * **sólo** la capa lingüística. No se trae nada de publicación: este módulo no
 * habla con LinkedIn ni con ningún proveedor, es entrada → salida de texto.
 *
 * Tres pasadas, en este orden (igual que el original):
 *
 *  1. INVISIBLE    borra lo que ningún teclado produce: zero-width, word joiner,
 *                  guion suave, BOM, caracteres de etiqueta Unicode (contrabando
 *                  de ASCII invisible) y normaliza espacios duros a espacio.
 *  2. TIPOGRÁFICA  em dash → coma, en dash → guion, comillas curvas → rectas,
 *                  puntos suspensivos → tres puntos, viñeta → guion.
 *  3. LÉXICA       sustituye el léxico de relleno por palabras planas, conserva
 *                  mayúsculas y **no toca URLs ni correos** (se apartan antes).
 *
 * Diferencias deliberadas con el original, todas anotadas:
 *  - El original termina en `text.strip() + "\n"`; aquí se devuelve el texto
 *    recortado sin salto final, porque el llamador lo inserta tal cual.
 *  - `WORD_RE`, `PRONOUNS` y `CONTRACTIONS` aceptan acentos y las contracciones
 *    reales del español (`del`, `al`); si no, todo texto en español puntuaría
 *    cero en VOICE y el generador rechazaría borradores buenos.
 *  - Los umbrales de `scoreHuman` están calibrados para español neutro de
 *    México (ver `SCALES`), no para el inglés de LinkedIn del upstream. `VOICE`
 *    añade señales propias del español (coherencia tú/usted, muletillas) además
 *    de las contracciones inglesas.
 *
 * Las señales estructurales (regla de tres, "no es sólo X, es Y", muro de
 * hashtags) se **reportan**, nunca se reescriben: cambiar la forma de una frase
 * pide criterio, no una expresión regular.
 */

// ---------------------------------------------------------------------------
// Léxico de relleno
// ---------------------------------------------------------------------------

export interface SlopEntry {
  find: string;
  /** cadena vacía = se borra el término */
  replace: string;
  family: string;
}

/**
 * Léxico portado de `slop.json`. `replace` es español/inglés plano y mantiene la
 * frase gramatical. Editable: es del repo, no del upstream.
 */
export const SLOP_LEXICON: SlopEntry[] = [
  // verbos
  { find: 'delve into', replace: 'look at', family: 'verbs' },
  { find: 'delve', replace: 'look', family: 'verbs' },
  { find: 'deep dive', replace: 'breakdown', family: 'nouns' },
  { find: 'dive deep into', replace: 'get into', family: 'verbs' },
  { find: 'leverage', replace: 'use', family: 'verbs' },
  { find: 'leveraging', replace: 'using', family: 'verbs' },
  { find: 'utilize', replace: 'use', family: 'verbs' },
  { find: 'utilizing', replace: 'using', family: 'verbs' },
  { find: 'harness', replace: 'use', family: 'verbs' },
  { find: 'embark on', replace: 'start', family: 'verbs' },
  { find: 'foster', replace: 'build', family: 'verbs' },
  { find: 'facilitate', replace: 'help', family: 'verbs' },
  { find: 'showcase', replace: 'show', family: 'verbs' },
  { find: 'unlock', replace: 'get', family: 'verbs' },
  { find: 'elevate', replace: 'improve', family: 'verbs' },
  { find: 'streamline', replace: 'simplify', family: 'verbs' },
  { find: 'spearhead', replace: 'lead', family: 'verbs' },
  { find: 'underscore', replace: 'show', family: 'verbs' },
  { find: 'underscores', replace: 'shows', family: 'verbs' },
  { find: 'cultivate', replace: 'build', family: 'verbs' },
  { find: 'amplify', replace: 'boost', family: 'verbs' },
  { find: 'curate', replace: 'pick', family: 'verbs' },
  { find: 'curated', replace: 'picked', family: 'verbs' },
  { find: 'empower', replace: 'let', family: 'verbs' },
  { find: 'revolutionize', replace: 'change', family: 'verbs' },
  { find: 'aprovechar el poder de', replace: 'usar', family: 'verbs' },
  { find: 'desbloquear el potencial de', replace: 'aprovechar', family: 'verbs' },
  { find: 'potenciar', replace: 'mejorar', family: 'verbs' },
  { find: 'sumérgete en', replace: 'entra en', family: 'verbs' },
  { find: 'sumergirse en', replace: 'entrar en', family: 'verbs' },
  { find: 'adéntrate en', replace: 'entra en', family: 'verbs' },
  { find: 'llevar al siguiente nivel', replace: 'mejorar', family: 'verbs' },
  { find: 'lleva al siguiente nivel', replace: 'mejora', family: 'verbs' },
  // adjetivos
  { find: 'transformative', replace: 'big', family: 'adjectives' },
  { find: 'robust', replace: 'solid', family: 'adjectives' },
  { find: 'seamless', replace: 'clean', family: 'adjectives' },
  { find: 'seamlessly', replace: 'cleanly', family: 'adjectives' },
  { find: 'pivotal', replace: 'key', family: 'adjectives' },
  { find: 'crucial', replace: 'important', family: 'adjectives' },
  { find: 'vital', replace: 'important', family: 'adjectives' },
  { find: 'comprehensive', replace: 'complete', family: 'adjectives' },
  { find: 'cutting-edge', replace: 'new', family: 'adjectives' },
  { find: 'game-changing', replace: 'big', family: 'adjectives' },
  { find: 'game-changer', replace: 'big deal', family: 'nouns' },
  { find: 'groundbreaking', replace: 'new', family: 'adjectives' },
  { find: 'unparalleled', replace: 'unmatched', family: 'adjectives' },
  { find: 'invaluable', replace: 'useful', family: 'adjectives' },
  { find: 'meticulous', replace: 'careful', family: 'adjectives' },
  { find: 'meticulously', replace: 'carefully', family: 'adjectives' },
  { find: 'myriad of', replace: 'many', family: 'adjectives' },
  { find: 'myriad', replace: 'many', family: 'adjectives' },
  { find: 'multifaceted', replace: 'complicated', family: 'adjectives' },
  { find: 'holistic', replace: 'whole', family: 'adjectives' },
  { find: 'bespoke', replace: 'custom', family: 'adjectives' },
  { find: 'innovative', replace: 'new', family: 'adjectives' },
  { find: 'profound', replace: 'big', family: 'adjectives' },
  { find: 'remarkable', replace: 'notable', family: 'adjectives' },
  { find: 'compelling', replace: 'convincing', family: 'adjectives' },
  { find: 'integral', replace: 'completo', family: 'adjectives' },
  { find: 'sinérgico', replace: 'combinado', family: 'adjectives' },
  { find: 'disruptivo', replace: 'distinto', family: 'adjectives' },
  { find: 'de vanguardia', replace: 'nuevo', family: 'adjectives' },
  // sustantivos
  { find: 'tapestry', replace: 'mix', family: 'nouns' },
  { find: 'realm', replace: 'world', family: 'nouns' },
  { find: 'landscape', replace: 'market', family: 'nouns' },
  { find: 'journey', replace: 'process', family: 'nouns' },
  { find: 'testament to', replace: 'proof of', family: 'nouns' },
  { find: 'a testament to', replace: 'proof of', family: 'nouns' },
  { find: 'cornerstone', replace: 'base', family: 'nouns' },
  { find: 'beacon', replace: 'signal', family: 'nouns' },
  { find: 'paradigm', replace: 'model', family: 'nouns' },
  { find: 'synergy', replace: 'overlap', family: 'nouns' },
  { find: 'ecosystem', replace: 'system', family: 'nouns' },
  { find: 'treasure trove', replace: 'pile', family: 'nouns' },
  { find: 'plethora of', replace: 'lots of', family: 'nouns' },
  { find: 'plethora', replace: 'lots', family: 'nouns' },
  { find: 'arsenal', replace: 'set', family: 'nouns' },
  { find: 'north star', replace: 'goal', family: 'nouns' },
  { find: 'piedra angular de', replace: 'base de', family: 'nouns' },
  { find: 'eje central de', replace: 'base de', family: 'nouns' },
  { find: 'abanico de posibilidades', replace: 'opciones', family: 'nouns' },
  { find: 'sinergias', replace: 'acuerdos', family: 'nouns' },
  { find: 'sinergia', replace: 'acuerdo', family: 'nouns' },
  { find: 'soluciones innovadoras', replace: 'soluciones nuevas', family: 'nouns' },
  { find: 'experiencia única', replace: 'experiencia', family: 'nouns' },
  { find: 'de clase mundial', replace: 'reconocido', family: 'nouns' },
  { find: 'cambio de paradigma', replace: 'cambio', family: 'nouns' },
  // conectores
  { find: 'moreover', replace: 'also', family: 'connectives' },
  { find: 'furthermore', replace: 'also', family: 'connectives' },
  { find: 'additionally', replace: 'also', family: 'connectives' },
  { find: 'nevertheless', replace: 'still', family: 'connectives' },
  { find: 'consequently', replace: 'so', family: 'connectives' },
  { find: 'thus', replace: 'so', family: 'connectives' },
  { find: 'hence', replace: 'so', family: 'connectives' },
  { find: 'notably', replace: '', family: 'connectives' },
  { find: 'importantly', replace: '', family: 'connectives' },
  { find: 'ultimately', replace: 'in the end', family: 'connectives' },
  { find: 'in essence', replace: 'basically', family: 'connectives' },
  { find: 'in conclusion', replace: 'so', family: 'connectives' },
  { find: 'when it comes to', replace: 'with', family: 'connectives' },
  { find: 'in order to', replace: 'to', family: 'connectives' },
  { find: 'a wide range of', replace: 'many', family: 'connectives' },
  { find: 'it is worth noting that', replace: 'note that', family: 'connectives' },
  { find: 'had the opportunity to', replace: 'got to', family: 'connectives' },
  { find: 'cabe destacar que', replace: 'note que', family: 'connectives' },
  { find: 'es importante señalar que', replace: 'note que', family: 'connectives' },
  { find: 'en definitiva', replace: 'en resumen', family: 'connectives' },
  // aperturas y cierres
  { find: "in today's fast-paced world", replace: 'right now', family: 'openers' },
  { find: "in today's digital age", replace: 'right now', family: 'openers' },
  { find: 'in the ever-evolving landscape of', replace: 'in', family: 'openers' },
  { find: 'in the ever-changing world of', replace: 'in', family: 'openers' },
  { find: "let's face it", replace: '', family: 'openers' },
  { find: "here's the thing", replace: '', family: 'openers' },
  { find: 'picture this', replace: '', family: 'openers' },
  { find: 'imagine a world where', replace: 'imagine if', family: 'openers' },
  { find: "it's no secret that", replace: '', family: 'openers' },
  { find: "we've all been there", replace: '', family: 'openers' },
  { find: 'i am excited to announce', replace: '', family: 'openers' },
  { find: "i'm thrilled to share", replace: '', family: 'openers' },
  { find: 'i am humbled to', replace: '', family: 'openers' },
  { find: 'without further ado', replace: '', family: 'openers' },
  { find: 'buckle up', replace: '', family: 'openers' },
  { find: 'the harsh truth is', replace: '', family: 'openers' },
  { find: 'spoiler alert', replace: '', family: 'openers' },
  { find: 'let that sink in', replace: '', family: 'closers' },
  { find: 'the choice is yours', replace: '', family: 'closers' },
  { find: 'food for thought', replace: '', family: 'closers' },
  { find: 'the future is here', replace: '', family: 'closers' },
  { find: 'what are your thoughts?', replace: '', family: 'closers' },
  { find: 'drop a comment below', replace: '', family: 'closers' },
  { find: 'at the end of the day', replace: '', family: 'closers' },
  { find: 'needle-moving', replace: 'useful', family: 'closers' },
  { find: 'move the needle', replace: 'make a difference', family: 'closers' },
  { find: 'read that again', replace: '', family: 'closers' },
  { find: "you're welcome", replace: '', family: 'closers' },
  { find: 'save this for later', replace: '', family: 'closers' },
  { find: "who's with me", replace: '', family: 'closers' },
  { find: 'en el mundo acelerado de hoy', replace: 'hoy', family: 'openers' },
  { find: 'en la era digital', replace: 'hoy', family: 'openers' },
  { find: 'en el mundo de hoy', replace: 'hoy', family: 'openers' },
  { find: 'en el mundo actual', replace: 'hoy', family: 'openers' },
  { find: 'en el mundo de', replace: 'en', family: 'openers' },
  { find: 'en la era de', replace: 'en', family: 'openers' },
  { find: 'descubre cómo', replace: 'mira cómo', family: 'openers' },
  { find: 'descubre el', replace: 'mira el', family: 'openers' },
  { find: 'descubre la', replace: 'mira la', family: 'openers' },
  { find: 'sin lugar a dudas', replace: '', family: 'closers' },
  { find: 'que esto te haga reflexionar', replace: '', family: 'closers' },
];

// ---------------------------------------------------------------------------
// Paso 0 — URLs y correos a salvo
// ---------------------------------------------------------------------------

const URL_RE = /https?:\/\/\S+|www\.\S+|\S+@\S+\.\S+/g;
const SENT_RE = /[^.!?\n]+[.!?]*/g;
/** Palabras con acentos: el original era `[A-Za-z']+` y no entiende español. */
const WORD_RE = /[A-Za-zÀ-ÖØ-öø-ÿ']+/g;

function protectUrls(text: string): { text: string; urls: string[] } {
  const urls: string[] = [];
  const masked = text.replace(URL_RE, (match) => {
    urls.push(match);
    return `\u0000URL${urls.length - 1}\u0000`;
  });
  return { text: masked, urls };
}

function restoreUrls(text: string, urls: string[]): string {
  let out = text;
  urls.forEach((url, index) => {
    out = out.split(`\u0000URL${index}\u0000`).join(url);
  });
  return out;
}

// ---------------------------------------------------------------------------
// Paso 1 — invisibles
// ---------------------------------------------------------------------------

const INVISIBLE_DELETE: Array<{ name: string; chars: string }> = [
  { name: 'ZERO WIDTH SPACE', chars: '\u200B' },
  { name: 'ZERO WIDTH NON-JOINER', chars: '\u200C' },
  { name: 'ZERO WIDTH JOINER', chars: '\u200D' },
  { name: 'WORD JOINER', chars: '\u2060' },
  { name: 'BOM', chars: '\uFEFF' },
  { name: 'SOFT HYPHEN', chars: '\u00AD' },
  { name: 'MONGOLIAN VOWEL SEPARATOR', chars: '\u180E' },
  { name: 'ARABIC LETTER MARK', chars: '\u061C' },
  { name: 'LEFT-TO-RIGHT MARK', chars: '\u200E' },
  { name: 'RIGHT-TO-LEFT MARK', chars: '\u200F' },
];

const INVISIBLE_TO_SPACE: Array<{ name: string; chars: string }> = [
  { name: 'NO-BREAK SPACE', chars: '\u00A0' },
  { name: 'NARROW NO-BREAK SPACE', chars: '\u202F' },
  { name: 'THIN SPACE', chars: '\u2009' },
  { name: 'FIGURE SPACE', chars: '\u2007' },
  { name: 'EM SPACE', chars: '\u2003' },
  { name: 'EN SPACE', chars: '\u2002' },
];

const TAG_CHARS_RE = /[\u{E0000}-\u{E007F}]/gu;
/** Cualquier carácter de formato (Cf) restante es invisible por definición. */
const STRAY_FORMAT_RE = /\p{Cf}/gu;

export interface HumanizeHit {
  name: string;
  count: number;
  action: string;
}

function passInvisible(text: string): { text: string; hits: HumanizeHit[] } {
  const hits: HumanizeHit[] = [];
  let out = text;

  for (const entry of INVISIBLE_DELETE) {
    const count = out.split(entry.chars).length - 1;
    if (!count) continue;
    hits.push({ name: entry.name, count, action: 'delete' });
    out = out.split(entry.chars).join('');
  }

  const tags = out.match(TAG_CHARS_RE);
  if (tags?.length) {
    hits.push({ name: 'TAG CHARACTERS', count: tags.length, action: 'delete' });
    out = out.replace(TAG_CHARS_RE, '');
  }

  for (const entry of INVISIBLE_TO_SPACE) {
    const count = out.split(entry.chars).length - 1;
    if (!count) continue;
    hits.push({ name: entry.name, count, action: 'space' });
    out = out.split(entry.chars).join(' ');
  }

  const stray = out.match(STRAY_FORMAT_RE);
  if (stray?.length) {
    hits.push({ name: 'other invisible format chars', count: stray.length, action: 'delete' });
    out = out.replace(STRAY_FORMAT_RE, '');
  }

  return { text: out, hits };
}

// ---------------------------------------------------------------------------
// Paso 2 — tipografía
// ---------------------------------------------------------------------------

const TYPOGRAPHIC: Array<{ from: string; to: string; name: string }> = [
  { from: '—', to: ', ', name: 'EM DASH' },
  { from: '–', to: '-', name: 'EN DASH' },
  { from: '‘', to: "'", name: 'LEFT SINGLE QUOTE' },
  { from: '’', to: "'", name: 'RIGHT SINGLE QUOTE' },
  { from: '“', to: '"', name: 'LEFT DOUBLE QUOTE' },
  { from: '”', to: '"', name: 'RIGHT DOUBLE QUOTE' },
  { from: '…', to: '...', name: 'HORIZONTAL ELLIPSIS' },
  { from: '′', to: "'", name: 'PRIME' },
  { from: '·', to: '-', name: 'MIDDLE DOT' },
  { from: '•', to: '-', name: 'BULLET' },
  { from: '→', to: '->', name: 'RIGHTWARDS ARROW' },
];

function passTypographic(text: string): { text: string; hits: HumanizeHit[] } {
  const hits: HumanizeHit[] = [];
  let out = text;

  for (const entry of TYPOGRAPHIC) {
    const count = out.split(entry.from).length - 1;
    if (!count) continue;
    hits.push({ name: entry.name, count, action: entry.to.trim() || '(space)' });
    if (entry.from === '—') {
      // Una raya al final de línea se va sin coma: la coma insertada se leería
      // como un cierre de frase y rompería un saludo («Hello Mitchell,»).
      out = out.replace(/\s*—[ \t]*(?=\n)/g, '');
      // " palabra — palabra " y "palabra—palabra" colapsan a coma + espacio.
      out = out.replace(/\s*—\s*/g, ', ');
    } else if (entry.from === '–') {
      out = out.replace(/\s*–\s*(?=\d)/g, '-'); // 5–10 -> 5-10
      out = out.replace(/\s+–\s+/g, ', '); // usado como raya
      out = out.split('–').join('-');
    } else {
      out = out.split(entry.from).join(entry.to);
    }
  }

  // Una coma insertada delante de puntuación existente se lee mal.
  out = out.replace(/,\s*([,.;:!?])/g, '$1');
  return { text: out, hits };
}

// ---------------------------------------------------------------------------
// Paso 3 — léxico
// ---------------------------------------------------------------------------

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function slopPattern(find: string): RegExp {
  const parts = find
    .trim()
    .split(/\s+/)
    .map((part) => escapeRegExp(part));
  const start = /^[\wÀ-ÿ]/.test(find) ? '\\b' : '';
  const end = /[\wÀ-ÿ]$/.test(find) ? '\\b' : '';
  return new RegExp(`${start}${parts.join('\\s+')}${end}`, 'gi');
}

function matchCase(source: string, replacement: string): string {
  if (!replacement) return replacement;
  if (source === source.toUpperCase() && source.length > 1) return replacement.toUpperCase();
  if (source[0] === source[0]?.toUpperCase()) {
    return replacement[0]!.toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

/** Entradas más largas primero, para que la frase gane a la palabra suelta. */
const SLOP_BY_LENGTH: SlopEntry[] = [...SLOP_LEXICON].sort((a, b) => b.find.length - a.find.length);

function passLexical(text: string): { text: string; hits: HumanizeHit[] } {
  const hits: HumanizeHit[] = [];
  let out = text;

  for (const entry of SLOP_BY_LENGTH) {
    const pattern = slopPattern(entry.find);
    const found = out.match(pattern);
    if (!found?.length) continue;
    hits.push({ name: entry.find, count: found.length, action: entry.replace || '(deleted)' });
    out = out.replace(pattern, (match) => matchCase(match, entry.replace));
  }

  // Limpieza después de los borrados.
  out = out.replace(/[ \t]{2,}/g, ' ');
  out = out.replace(/^[ \t]*([,.;:])\s*/gm, '');
  // Borrar una frase entera ("let that sink in") deja la puntuación huérfana
  // pegada a la anterior: "Six exits. ." → "Six exits." El upstream deja el
  // doble punto; aquí se colapsa antes de comerse el espacio.
  out = out.replace(/(\.)\s+\./g, '.');
  out = out.replace(/([,;:])\s*\1/g, '$1');
  out = out.replace(/,\s*,/g, ',');
  out = out.replace(/\s+([,.;:!?])/g, '$1');
  out = out.replace(/^[ \t]+$/gm, '');
  out = out.replace(/\n{3,}/g, '\n\n');
  // Una raya que se volvió coma delante de un conector deja una coma spliced
  // ("es importante, also, es prueba"). Se promueve a punto.
  out = out.replace(/,\s*(also|so|still|basically|in the end)\s*,\s*/g, (_m, word: string) => {
    return `. ${word[0]!.toUpperCase()}${word.slice(1)}, `;
  });
  return { text: out, hits };
}

// ---------------------------------------------------------------------------
// Señales estructurales (se reportan, no se reescriben)
// ---------------------------------------------------------------------------

interface StructureRule {
  id: string;
  name: string;
  regex: RegExp;
  fix: string;
}

const STRUCTURES: StructureRule[] = [
  {
    id: 'not-just',
    name: '"It\'s not just X, it\'s Y"',
    regex: /\bit'?s not (?:just|only) [^.!?\n]{2,60}[,.] it'?s\b/gi,
    fix: 'Di la única cosa que quieres decir. Borra la mitad de la preparación.',
  },
  {
    id: 'not-only',
    name: '"Not only X but also Y"',
    regex: /\bnot only\b[^.!?\n]{2,80}\bbut also\b/gi,
    fix: 'Pártelo en dos frases o quita la mitad más débil.',
  },
  {
    id: 'triad',
    name: 'Rule-of-three triad',
    regex: /\b\w+, \w+, and \w+\./gi,
    fix: 'Dos elementos o cuatro. Tres es el ritmo por defecto del modelo.',
  },
  {
    id: 'rocket',
    name: 'Emoji de cohete / fuego / foco / destello / diana',
    regex: /[\u{1F680}\u{1F525}\u{1F4A1}\u2728\u{1F3AF}]/gu,
    fix: 'Un emoji como máximo, y ninguno de esos cinco.',
  },
  {
    id: 'hashtag-wall',
    name: 'Muro de hashtags (5+)',
    regex: /(?:#\w+[ \t]*){5,}/g,
    fix: 'Tres hashtags. El muro ya no ayuda.',
  },
  {
    id: 'as-an-ai',
    name: 'Autorreferencia de modelo',
    regex: /\bas an ai\b|\bas a language model\b|como modelo de lenguaje/gi,
    fix: 'Borra la frase.',
  },
  {
    id: 'in-summary',
    name: 'Apertura de ensayo al cerrar',
    regex: /^[ \t]*(?:in summary|to summarize|in conclusion|en resumen|en conclusión)\b/gim,
    fix: 'Una pieza no necesita párrafo de conclusión.',
  },
  {
    id: 'engagement-bait',
    name: 'Cebo de interacción',
    regex: /\b(?:agree\?|thoughts\?|who else\b|am i wrong\?)[ \t]*$/gim,
    fix: 'Pregunta sólo lo que tú preguntarías, sobre lo que está arriba.',
  },
  {
    id: 'no-solo-sino',
    name: '"No solo X, sino Y"',
    regex: /\bno (?:solo|solamente)\b[^.!?\n]{2,80}\bsino\b/gi,
    fix: 'Di la mitad que importa. La otra mitad es preparación.',
  },
  {
    id: 'mundo-de',
    name: '"En el mundo de…" (apertura de folleto)',
    regex: /\ben el mundo (?:de|actual|de hoy)\b/gi,
    fix: 'Empieza por el hecho, no por el decorado.',
  },
  {
    id: 'sumergete',
    name: '"Sumérgete / adéntrate"',
    regex: /\b(?:sumérgete|sumergirse|adéntrate|adentrarse)\b/gi,
    fix: 'Entra en el tema con una frase concreta.',
  },
  {
    id: 'descubre',
    name: '"Descubre…" (invitación de folleto)',
    regex: /\bdescubre\b/gi,
    fix: 'Enseña el dato; no anuncies el descubrimiento.',
  },
];

export interface StructureFlag {
  name: string;
  count: number;
  fix: string;
}

// ---------------------------------------------------------------------------
// API pública — humanize
// ---------------------------------------------------------------------------

export interface HumanizeReport {
  invisible: HumanizeHit[];
  typographic: HumanizeHit[];
  lexical: HumanizeHit[];
  structures: StructureFlag[];
}

/** Quita caracteres invisibles. Los espacios duros pasan a espacio normal. */
export function stripInvisible(text: string): string {
  return passInvisible(text).text;
}

/** Sólo las tres pasadas de limpieza, con el reporte de lo que cambió. */
export function humanizeWithReport(text: string): { text: string; report: HumanizeReport } {
  const masked = protectUrls(text);
  const invisible = passInvisible(masked.text);
  const typographic = passTypographic(invisible.text);
  const lexical = passLexical(typographic.text);
  const clean = restoreUrls(lexical.text, masked.urls).trim();

  return {
    text: clean,
    report: {
      invisible: invisible.hits,
      typographic: typographic.hits,
      lexical: lexical.hits,
      structures: scanStructures(clean),
    },
  };
}

/** Texto limpio, sin el reporte. Es lo que consume el generador. */
export function humanize(text: string): string {
  return humanizeWithReport(text).text;
}

// ---------------------------------------------------------------------------
// API pública — scoreHuman
// ---------------------------------------------------------------------------

export const HUMAN_CHECKS = [
  'BURSTINESS',
  'SPECIFICITY',
  'SLOP DENSITY',
  'FINGERPRINT',
  'VOICE',
] as const;

export type HumanCheckName = (typeof HUMAN_CHECKS)[number];
export type HumanVerdict = 'PASS' | 'REVIEW' | 'FLAGGED';

export interface HumanCheck {
  score: number;
  detail: string;
}

export interface HumanScore {
  checks: Record<HumanCheckName, HumanCheck>;
  /** 0–100. 60 % media + 40 % peor check. */
  overall: number;
  verdict: HumanVerdict;
}

/** Umbrales calibrados para español neutro de México (el upstream era inglés). */
const SCALES = {
  burstiness: { human: 0.55, machine: 0.15 },
  specificity: { human: 5.0, machine: 0.4 },
  slop: { human: 0.0, machine: 3.0 },
  fingerprint: { human: 0.0, machine: 12.0 },
  contractions: { human: 1.5, machine: 0.0 },
  person: { human: 6.0, machine: 1.0 },
} as const;

const CONTRACTIONS_RE = /\b\w+'(?:s|t|re|ve|ll|d|m)\b|\b(?:del|al)\b/gi;
const PRONOUNS_RE =
  /\b(?:i|me|my|mine|we|us|our|you|your|yo|mi|mí|nosotros|nosotras|nos|nuestro|nuestra|nuestros|nuestras|tú|tu|te|ti|usted|ustedes|vosotros)\b/gi;
/**
 * Señales de español mexicano. La VOICE original se calibró con contracciones
 * inglesas (`it's`, `we're`): un texto en español impecable puntuaba bajo aunque
 * tuviera voz. Aquí se mide lo que sí distingue a una persona escribiendo en
 * español: coherencia de trato (tú o usted, no los dos), muletillas de habla y
 * conectores de folleto. No es un detector de autor: es una señal más.
 */
const ES_MARKERS_RE =
  /\b(?:que|de|la|el|los|las|en|con|para|por|una|un|es|son|más|pero|como|este|esta|entre|desde|cuando|sobre)\b/gi;
const ES_TUTEO_RE =
  /\b(?:tú|tu|tus|te|ti|contigo|puedes|tienes|quieres|sabes|haces|vives|buscas|necesitas|mira|revisa|escríbeme)\b/gi;
const ES_USTED_RE =
  /\b(?:usted|ustedes|su|sus|le|les|puede|tiene|quiere|sabe|hace|vive|busca|necesita|mire|revise|escríbame)\b/gi;
const ES_FILLERS_RE =
  /\b(?:o sea|la verdad|en realidad|digamos|básicamente|obviamente|sencillamente|de alguna manera|en cierta forma|valga la redundancia)\b/gi;
const NUMBERS_RE = /\b\d[\d,.]*%?\b|\$\d/g;
const PROPER_RE = /(?<![.!?]\s)(?<!^)\b[A-ZÀ-Ý][a-zà-ÿ]{2,}\b/gm;

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value));
}

/** Mapea `value` a 0–100 donde `human` → 100 y `machine` → 0. */
function scale(value: number, human: number, machine: number): number {
  if (human === machine) return 50;
  return clamp(((value - machine) / (human - machine)) * 100);
}

function sentences(text: string): string[] {
  return (text.match(SENT_RE) ?? [])
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.split(/\s+/).filter(Boolean).length > 2);
}

function words(text: string): string[] {
  return text.match(WORD_RE) ?? [];
}

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** Desviación estándar poblacional (`statistics.pstdev`). */
function pstdev(values: number[]): number {
  const average = mean(values);
  return Math.sqrt(mean(values.map((value) => (value - average) ** 2)));
}

function checkBurstiness(text: string): HumanCheck {
  const lengths = sentences(text).map((sentence) => sentence.split(/\s+/).filter(Boolean).length);
  if (lengths.length < 4) return { score: 50, detail: 'demasiado corto para juzgar' };
  const average = mean(lengths);
  const cv = average ? pstdev(lengths) / average : 0;
  return {
    score: scale(cv, SCALES.burstiness.human, SCALES.burstiness.machine),
    detail: `variación ${cv.toFixed(2)} en ${lengths.length} frases (buscar 0.45+)`,
  };
}

function checkSpecificity(text: string): HumanCheck {
  const list = words(text);
  if (list.length < 25) return { score: 50, detail: 'demasiado corto para juzgar' };
  const hits =
    (text.match(NUMBERS_RE)?.length ?? 0) + new Set(text.match(PROPER_RE) ?? []).size;
  const density = (hits * 100) / list.length;
  return {
    score: scale(density, SCALES.specificity.human, SCALES.specificity.machine),
    detail: `${hits} marcas concretas, ${density.toFixed(1)} por 100 palabras (buscar 3+)`,
  };
}

function checkSlop(text: string): HumanCheck {
  const list = words(text);
  if (!list.length) return { score: 50, detail: 'vacío' };
  let hits = 0;
  const found: string[] = [];
  for (const entry of SLOP_LEXICON) {
    const count = text.match(slopPattern(entry.find))?.length ?? 0;
    if (!count) continue;
    hits += count;
    found.push(entry.find);
  }
  const density = (hits * 100) / list.length;
  const ordered = found.sort();
  let detail = `${hits} términos de relleno, ${density.toFixed(1)} por 100 palabras`;
  if (ordered.length) {
    detail += ` (${ordered.slice(0, 4).join(', ')}${ordered.length > 4 ? ', ...' : ''})`;
  }
  return { score: scale(density, SCALES.slop.human, SCALES.slop.machine), detail };
}

function checkFingerprint(text: string): HumanCheck {
  const invisible = text.match(STRAY_FORMAT_RE)?.length ?? 0;
  const em = text.split('—').length - 1;
  const curly = [...'‘’“”'].reduce((sum, char) => sum + (text.split(char).length - 1), 0);
  const ellipsis = text.split('…').length - 1;
  const nbsp = ['\u00A0', '\u202F', '\u2009'].reduce(
    (sum, char) => sum + (text.split(char).length - 1),
    0,
  );
  const total = invisible * 4 + em * 2 + curly + ellipsis + nbsp;
  const per1k = (total * 1000) / Math.max(text.length, 1);
  return {
    score: scale(per1k, SCALES.fingerprint.human, SCALES.fingerprint.machine),
    detail: `${invisible} invisibles, ${em} em dash, ${curly} comilla curva, ${ellipsis} puntos suspensivos, ${nbsp} espacio duro`,
  };
}

function checkVoice(text: string): HumanCheck {
  const list = words(text);
  if (list.length < 25) return { score: 50, detail: 'demasiado corto para juzgar' };
  const per100 = 100 / list.length;
  const contractions = (text.match(CONTRACTIONS_RE)?.length ?? 0) * per100;
  const person = (text.match(PRONOUNS_RE)?.length ?? 0) * per100;

  let tells = 0;
  const names: string[] = [];
  for (const rule of STRUCTURES) {
    const count = text.match(rule.regex)?.length ?? 0;
    if (!count) continue;
    tells += count;
    names.push(rule.id);
  }

  const bullets = (text.match(/^[ \t]*[-*•][ \t]+(.+)$/gm) ?? []).map(
    (line) => line.split(/\s+/).filter(Boolean).length,
  );
  const uniform = bullets.length >= 3 && pstdev(bullets) < 1.6;

  const spanish = checkSpanishVoice(text, list);
  const contractionScore = scale(contractions, SCALES.contractions.human, SCALES.contractions.machine);
  const personScore = scale(person, SCALES.person.human, SCALES.person.machine);
  const structureScore = clamp(100 - tells * 22);

  // En español el peso de la coherencia de trato sustituye al de las
  // contracciones: `del`/`al` ya cuentan arriba, pero lo que decide si suena a
  // persona es que no mezcle «tú» con «usted» ni llene de muletillas.
  let score = spanish
    ? contractionScore * 0.25 + personScore * 0.25 + structureScore * 0.25 + spanish.score * 0.25
    : contractionScore * 0.35 + personScore * 0.35 + structureScore * 0.3;
  if (uniform) {
    score -= 12;
    names.push('uniform-bullets');
  }

  let detail =
    `${contractions.toFixed(1)} contracciones, ${person.toFixed(1)} pronombres personales ` +
    `por 100 palabras, ${tells} señal(es) estructural(es)`;
  if (names.length) detail += ` [${names.slice(0, 4).join(', ')}]`;
  if (spanish) detail += ` · ${spanish.detail}`;
  return { score: clamp(score), detail };
}

/**
 * Voz en español: coherencia tú/usted, muletillas y frases de folleto.
 * Devuelve `null` cuando el texto no tiene densidad suficiente de español: no
 * se juzga un idioma que no está.
 */
function checkSpanishVoice(text: string, list: string[]): { score: number; detail: string } | null {
  if (list.length < 12) return null;
  const per100 = 100 / list.length;
  const markers = (text.match(ES_MARKERS_RE)?.length ?? 0) * per100;
  if (markers < 4) return null;

  const tuteo = (text.match(ES_TUTEO_RE)?.length ?? 0) * per100;
  const usted = (text.match(ES_USTED_RE)?.length ?? 0) * per100;
  const address = tuteo + usted;
  const coherence = address >= 0.5 ? scale(Math.max(tuteo, usted) / address, 0.95, 0.5) : 50;

  const fillers = (text.match(ES_FILLERS_RE)?.length ?? 0) * per100;
  const fillerScore = scale(fillers, 0.8, 5.0);
  const mixed = tuteo >= 1 && usted >= 1;

  let score = coherence * 0.75 + fillerScore * 0.25;
  if (mixed) score -= 25;

  return {
    score: clamp(score),
    detail:
      `ES: ${tuteo.toFixed(1)} tuteo / ${usted.toFixed(1)} usted, ` +
      `${fillers.toFixed(1)} muletillas por 100 palabras${mixed ? ' [trato mezclado]' : ''}`,
  };
}

function scanStructures(text: string): StructureFlag[] {
  const flags: StructureFlag[] = [];
  for (const rule of STRUCTURES) {
    const count = text.match(rule.regex)?.length ?? 0;
    if (count) flags.push({ name: rule.name, count, fix: rule.fix });
  }
  // La uniformidad de longitud de frase también es estructural.
  const lengths = sentences(text).map((sentence) => sentence.split(/\s+/).filter(Boolean).length);
  if (lengths.length >= 4) {
    const average = mean(lengths);
    const cv = average ? pstdev(lengths) / average : 0;
    if (cv < 0.35) {
      flags.push({
        name: `Longitud de frase uniforme (variación ${cv.toFixed(2)})`,
        count: lengths.length,
        fix: 'Parte una frase en dos. Deja otra larga. La máquina escribe parejo.',
      });
    }
  }
  return flags;
}

/**
 * Cinco comprobaciones locales, 0–100 cada una (100 = más humano):
 * variación de longitud de frase, concreción, densidad de relleno, huella
 * tipográfica y voz.
 */
export function scoreHuman(text: string): HumanScore {
  const checks: Record<HumanCheckName, HumanCheck> = {
    BURSTINESS: checkBurstiness(text),
    SPECIFICITY: checkSpecificity(text),
    'SLOP DENSITY': checkSlop(text),
    FINGERPRINT: checkFingerprint(text),
    VOICE: checkVoice(text),
  };
  const scores = HUMAN_CHECKS.map((name) => checks[name].score);
  const weakest = Math.min(...scores);
  // El check más débil arrastra el veredicto: a un detector le basta una señal.
  const overall = mean(scores) * 0.6 + weakest * 0.4;
  const verdict: HumanVerdict =
    overall >= 70 && weakest >= 55 ? 'PASS' : overall >= 50 ? 'REVIEW' : 'FLAGGED';
  return { checks, overall, verdict };
}

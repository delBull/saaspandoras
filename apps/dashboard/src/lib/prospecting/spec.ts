import {
  ASSET_REGIONS,
  DEFAULT_RULES,
  DOORS,
  SCHEDULES,
  SOURCE_TYPES,
  type AssetRegion,
  type Door,
  type IssuerException,
  type JobSpec,
  type ProspectRules,
  type Schedule,
  type SourceType,
} from "./types";

/** Sólo http(s) y host válido. */
export function safeUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function asString(value: unknown, max = 255): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

export function asInt(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

function asDoors(value: unknown): Door[] {
  if (!Array.isArray(value)) return [];
  const set = new Set<Door>();
  for (const item of value) {
    if (typeof item === "string" && (DOORS as readonly string[]).includes(item)) {
      set.add(item as Door);
    }
  }
  return [...set];
}

function asSources(value: unknown): SourceType[] {
  if (!Array.isArray(value)) return [];
  const set = new Set<SourceType>();
  for (const item of value) {
    if (typeof item === "string" && (SOURCE_TYPES as readonly string[]).includes(item)) {
      set.add(item as SourceType);
    }
  }
  return [...set];
}

function asStringList(value: unknown, maxItems = 20, maxLen = 120): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    const parsed = asString(item, maxLen);
    if (parsed && !out.includes(parsed)) out.push(parsed);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function asSchedule(value: unknown): Schedule {
  const raw = String(value ?? "").toUpperCase();
  return (SCHEDULES as readonly string[]).includes(raw) ? (raw as Schedule) : "MANUAL";
}

/**
 * Región del activo declarada por el operador. Un valor no reconocido **no se
 * adivina**: `null`, y el copy sale con el gancho neutro.
 */
export function asAssetRegion(value: unknown): AssetRegion | null {
  const raw = String(value ?? "").trim().toLowerCase();
  return (ASSET_REGIONS as readonly string[]).includes(raw) ? (raw as AssetRegion) : null;
}

function normalizeRules(value: unknown): ProspectRules {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    minConfidence: asInt(raw.minConfidence, DEFAULT_RULES.minConfidence, 0, 100),
    maxAgeDays: asInt(raw.maxAgeDays, DEFAULT_RULES.maxAgeDays, 0, 3650),
    requireEmail: raw.requireEmail === true,
    excludeDomains: asStringList(raw.excludeDomains, 30, 120).map((d) =>
      d.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0] ?? d,
    ),
    excludeKeywords: asStringList(raw.excludeKeywords, 30, 60),
    sourceRelevance: asSourceRelevance(raw.sourceRelevance),
    targetDoors: asTargetDoors(raw.targetDoors),
    issuerAllowlist: asIssuerExceptions(raw.issuerAllowlist),
    issuerBlocklist: asIssuerExceptions(raw.issuerBlocklist),
  };
}

/** `{ adv: ["family office", …] }` saneado: sólo fuentes conocidas y frases. */
function asSourceRelevance(value: unknown): Partial<Record<SourceType, string[]>> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Partial<Record<SourceType, string[]>> = {};
  for (const [key, terms] of Object.entries(value as Record<string, unknown>)) {
    if (!(SOURCE_TYPES as readonly string[]).includes(key)) continue;
    const parsed = asStringList(terms, 20, 80);
    if (parsed.length > 0) out[key as SourceType] = parsed;
  }
  return out;
}

/**
 * `{ "https://evento/agenda": "CONSOLIDATOR" }` saneado.
 *
 * La clave tiene que ser una URL http(s) y el valor una puerta del catálogo; lo
 * que no cumpla se descarta en silencio (el job sigue siendo válido).
 */
function asTargetDoors(value: unknown): Record<string, Door> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, Door> = {};
  for (const [key, door] of Object.entries(value as Record<string, unknown>)) {
    const url = safeUrl(key);
    if (!url) continue;
    if (typeof door !== "string" || !(DOORS as readonly string[]).includes(door)) continue;
    out[url] = door as Door;
  }
  return out;
}

/** Lista blanca / exclusiones por emisor: `match` y `reason` son obligatorios. */
function asIssuerExceptions(value: unknown): IssuerException[] {
  if (!Array.isArray(value)) return [];
  const out: IssuerException[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Record<string, unknown>;
    const match = asString(raw.match, 120);
    const reason = asString(raw.reason, 300);
    if (!match || !reason) continue;
    if (out.some((entry) => entry.match.toLowerCase() === match.toLowerCase())) continue;
    const door =
      typeof raw.door === "string" && (DOORS as readonly string[]).includes(raw.door)
        ? (raw.door as Door)
        : undefined;
    out.push(door ? { match, reason, door } : { match, reason });
    if (out.length >= 50) break;
  }
  return out;
}

/**
 * Normaliza cualquier entrada (body de API o jsonb de la DB) a un `JobSpec`
 * completo. Nunca lanza: si un campo es inválido cae al default y se ignora.
 */
export function normalizeSpec(value: unknown, fallbackQuery = ""): JobSpec {
  const raw = (value ?? {}) as Record<string, unknown>;
  const query = asString(raw.query, 500) ?? fallbackQuery;
  const targetUrls: string[] = [];
  if (Array.isArray(raw.targetUrls)) {
    for (const item of raw.targetUrls) {
      const url = safeUrl(item);
      if (url && !targetUrls.includes(url)) targetUrls.push(url);
      if (targetUrls.length >= 15) break;
    }
  }
  const sources = asSources(raw.sources);
  const resolvedSources: SourceType[] = sources.length
    ? sources
    : targetUrls.length
      ? ["corporate"]
      : ["press", "corporate"];

  return {
    query,
    doors: asDoors(raw.doors),
    sources: resolvedSources,
    targetUrls,
    keywords: asStringList(raw.keywords, 20, 80),
    rules: normalizeRules(raw.rules),
    maxItemsPerSource: asInt(raw.maxItemsPerSource, 8, 1, 20),
    region: asAssetRegion(raw.region),
  };
}

/** Texto legible del spec para mostrar en la UI. */
export function describeSpec(spec: JobSpec): string[] {
  const notes: string[] = [];
  notes.push(`Consulta: “${spec.query || "(sin texto)"}”`);
  if (spec.doors.length) notes.push(`Puertas: ${spec.doors.join(", ")}`);
  notes.push(`Fuentes: ${spec.sources.join(", ")}`);
  if (spec.targetUrls.length) notes.push(`Targets: ${spec.targetUrls.length} URL(s)`);
  if (spec.keywords.length) notes.push(`Palabras clave: ${spec.keywords.join(", ")}`);
  notes.push(
    spec.region
      ? `Región del activo: ${spec.region}`
      : "Región del activo: sin declarar (el copy usa el gancho neutro)",
  );
  notes.push(
    `Reglas: confianza ≥ ${spec.rules.minConfidence} · edad ≤ ${spec.rules.maxAgeDays || "∞"} días${
      spec.rules.requireEmail ? " · sólo con correo" : ""
    }`,
  );
  const scoped = Object.entries(spec.rules.sourceRelevance ?? {});
  for (const [source, terms] of scoped) {
    if (terms.length) notes.push(`Relevancia en ${source}: ${terms.join(" · ")}`);
  }
  const declaredDoors = Object.entries(spec.rules.targetDoors ?? {});
  for (const [url, door] of declaredDoors) {
    notes.push(`Puerta declarada para ${url}: ${door}`);
  }
  for (const entry of spec.rules.issuerAllowlist ?? []) {
    notes.push(`Lista blanca: ${entry.match} — ${entry.reason}`);
  }
  for (const entry of spec.rules.issuerBlocklist ?? []) {
    notes.push(`Excluido: ${entry.match} — ${entry.reason}`);
  }
  return notes;
}

// ─── relevancia por fuente ───────────────────────────────────────────────────

/**
 * Términos de relevancia que el job declara para una fuente.
 *
 * La lista vive en el `spec` del job (jsonb), no en el colector: el operador
 * decide qué es un prospecto relevante y el colector sólo obedece.
 */
export function relevanceTerms(spec: JobSpec, source: SourceType): string[] {
  const terms = spec.rules.sourceRelevance?.[source];
  if (!Array.isArray(terms)) return [];
  return terms.map((term) => term.trim()).filter((term) => term.length > 1);
}

function normalizeForRelevance(value: string): string {
  return ` ${value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")} `;
}

/**
 * `true` si el texto contiene alguno de los términos como **frase completa**
 * (palabras enteras, sin importar acentos, mayúsculas ni puntuación).
 *
 * Deliberadamente no se usa la raíz suelta: «capital» dentro de «capitalización»
 * no es una señal. Se admite el plural del último término («family offices»),
 * porque así es como se llaman las firmas en el feed. Con lista vacía no se
 * filtra nada.
 */
export function matchesRelevanceTerms(text: string, terms: string[]): boolean {
  if (terms.length === 0) return true;
  const haystack = normalizeForRelevance(text);
  return terms.some((term) => {
    const needle = normalizeForRelevance(term).trim();
    if (!needle) return false;
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^| )${escaped}(?:s|es)?(?= |$)`).test(haystack);
  });
}

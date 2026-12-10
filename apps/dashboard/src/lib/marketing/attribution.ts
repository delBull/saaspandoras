/**
 * Atribución de campañas (Google Ads y equivalentes).
 *
 * El clic de un anuncio llega con `?gclid=` y/o `?utm_*`. Esos valores se
 * guardan en una cookie **httpOnly** (el JavaScript de la página no los lee) y
 * los leen los endpoints públicos del embudo en el servidor:
 * `/api/v1/public/email-consent` y `/api/v1/public/conversion`.
 *
 * Reglas:
 *  - sólo se persisten los cuatro campos que se usan para conciliar con Ads;
 *  - se recortan y se validan por charset, así que un valor basura se descarta
 *    en lugar de guardarse a medias;
 *  - la cookie dura 90 días: es la ventana en la que Ads todavía puede cerrar la
 *    conversión, y más tiempo del que tarda el embudo en decidir;
 *  - `httpOnly` + `sameSite=lax`: no la lee terceros ni se manda en POST
 *    cross-site, pero sí acompaña la navegación normal dentro del sitio.
 */

export const ATTRIBUTION_COOKIE = 'pd_attr';
export const ATTRIBUTION_MAX_AGE = 60 * 60 * 24 * 90;

export interface Attribution {
  gclid?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
}

export const ATTRIBUTION_FIELDS = [
  'gclid',
  'utm_source',
  'utm_medium',
  'utm_campaign',
] as const;

export type AttributionField = (typeof ATTRIBUTION_FIELDS)[number];

/** `gclid` es más largo que un utm; ambos tienen tope para no inflar el payload. */
const MAX_LENGTH: Record<AttributionField, number> = {
  gclid: 200,
  utm_source: 100,
  utm_medium: 100,
  utm_campaign: 100,
};

/** Charset real de los valores de campaña. Fuera de esto no se guarda. */
const ALLOWED_RE = /^[A-Za-z0-9][A-Za-z0-9._~%+:/-]*$/;

function clean(field: AttributionField, value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim().slice(0, MAX_LENGTH[field]);
  if (!trimmed) return undefined;
  return ALLOWED_RE.test(trimmed) ? trimmed : undefined;
}

/** Lee los campos de atribución de una query (`URLSearchParams`). */
export function readAttribution(params: URLSearchParams): Attribution {
  const out: Attribution = {};
  for (const field of ATTRIBUTION_FIELDS) {
    const value = clean(field, params.get(field));
    if (value) out[field] = value;
  }
  return out;
}

/** Igual que `readAttribution`, pero desde un JSON ya parseado. */
export function readAttributionFromObject(source: unknown): Attribution {
  if (!source || typeof source !== 'object') return {};
  const record = source as Record<string, unknown>;
  const out: Attribution = {};
  for (const field of ATTRIBUTION_FIELDS) {
    const value = clean(field, record[field]);
    if (value) out[field] = value;
  }
  return out;
}

export function isAttributionEmpty(attribution: Attribution): boolean {
  return ATTRIBUTION_FIELDS.every((field) => !attribution[field]);
}

/** Serializa para la cookie: JSON codificado, porque el valor no admite `"` ni `,`. */
export function serializeAttribution(attribution: Attribution): string {
  return encodeURIComponent(JSON.stringify(attribution));
}

/**
 * Lee la cookie. Un valor corrupto no rompe el embudo: se devuelve vacío y el
 * siguiente clic con parámetros la reescribe.
 */
export function parseAttribution(raw: string | null | undefined): Attribution {
  if (!raw) return {};
  try {
    return readAttributionFromObject(JSON.parse(decodeURIComponent(raw)));
  } catch {
    return {};
  }
}

/**
 * Mezcla: el clic nuevo gana campo por campo, y los campos que el clic nuevo no
 * trae se conservan del anterior (un `?utm_source=google` sin `gclid` no borra
 * el `gclid` que ya estaba).
 */
export function mergeAttribution(
  base: Attribution,
  patch: Attribution,
): Attribution {
  const out: Attribution = { ...base };
  for (const field of ATTRIBUTION_FIELDS) {
    if (patch[field]) out[field] = patch[field];
  }
  return out;
}

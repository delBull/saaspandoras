/**
 * Criterio de comentario por organización.
 *
 * El comentario no lo escribe un modelo: lo escribe una persona y el sistema
 * sólo entrega el andamiaje. Este archivo es **configuración, no código**: si el
 * criterio de una organización cambia, se cambia aquí y no en las acciones ni en
 * la pantalla.
 *
 * Lo que este archivo NO hace: publicar, decidir por nadie ni inventar datos. La
 * plantilla deja marcas entre corchetes que la persona rellena con un dato que
 * pueda sostener; el borrador nunca afirma algo que el sistema no sepa.
 *
 * Estructura (contrato estable, la consume `lib/marketing/engagement.ts`):
 *
 *   { plantilla: string, reglas: string[], prohibido: string[] }
 *
 * Marcas que `renderDraftTemplate` sustituye: `{topic}`, `{author}`,
 * `{platform}`, `{url}`, `{context}`. Una marca sin valor se resuelve a cadena
 * vacía; la línea queda limpia, no con un hueco inventado.
 */

export type EngagementCriteria = {
  /** Texto base del borrador. Se rellena con los datos del candidato. */
  plantilla: string;
  /** Lo que el comentario tiene que cumplir. */
  reglas: string[];
  /** Lo que no se escribe, nunca. */
  prohibido: string[];
};

/** Criterio heredado por cualquier tenant que no declare el suyo. */
export const DEFAULT_ENGAGEMENT_CRITERIA: EngagementCriteria = {
  plantilla: [
    'Sobre «{topic}»: [un dato propio — una cifra, una fecha o un caso que puedas sostener].',
    'Por eso [la consecuencia concreta para quien está decidiendo eso hoy].',
    '¿[pregunta abierta que esa persona pueda contestar desde su experiencia]?',
  ].join('\n'),
  reglas: [
    'Un dato propio, una consecuencia y una pregunta. Nada más.',
    'Dos a cuatro frases. Si no cabe, no es un comentario: es un post.',
    'Sin enlaces en el primer comentario.',
    'El dato tiene que ser tuyo: medido, fechado o visto en tu operación.',
    'Una sola pregunta, al final, que se pueda contestar sin investigar.',
    'Se responde a lo que dice el hilo, no al titular.',
  ],
  prohibido: [
    '«Great post», «muy interesante», «totalmente de acuerdo» y cualquier relleno equivalente.',
    'Enlaces al producto, al perfil o al newsletter en el primer comentario.',
    'Cifras que no puedas sostener con una fuente o con tu propia operación.',
    'El mismo comentario copiado en dos hilos.',
    'Corregir a alguien sin aportar el dato que lo sostiene.',
  ],
};

/**
 * Ajustes por organización. Se **fusionan** con el criterio por defecto: la
 * entrada del tenant sólo declara lo que cambia (una regla más, una plantilla
 * propia) y hereda el resto. Una organización sin entrada usa el default tal
 * cual — heredar es el comportamiento, no la excepción.
 */
export const ENGAGEMENT_CRITERIA: Record<string, Partial<EngagementCriteria>> = {
  pandoras: {
    reglas: [
      ...DEFAULT_ENGAGEMENT_CRITERIA.reglas,
      // El hilo de dinero o de riesgo exige distinguir lo que se sabe de lo que
      // se supone; es la misma regla que se pide en la conversación pública.
      'Si el hilo habla de dinero o de riesgo, separa lo que se sabe de lo que se supone.',
      'Si no hay dato propio, no hay comentario: se salta el candidato con el motivo escrito.',
    ],
  },
};

/**
 * Normaliza el id de organización igual que el resto del portal (`org_<slug>` →
 * `<slug>`), sin importar el módulo de autonomía: esto es configuración y se
 * puede leer desde cualquier capa.
 */
function normalize(canonicalOrgId: string | null | undefined): string {
  const raw = String(canonicalOrgId ?? '')
    .trim()
    .toLowerCase();
  if (!raw) return 'pandoras';
  return raw.startsWith('org_') ? raw.slice(4) : raw;
}

/**
 * Criterio efectivo del tenant. Nunca devuelve `undefined`: un tenant
 * desconocido hereda el criterio por defecto.
 */
export function criteriaFor(canonicalOrgId: string | null | undefined): EngagementCriteria {
  const override = ENGAGEMENT_CRITERIA[normalize(canonicalOrgId)];
  if (!override) return DEFAULT_ENGAGEMENT_CRITERIA;
  return {
    plantilla: override.plantilla ?? DEFAULT_ENGAGEMENT_CRITERIA.plantilla,
    reglas: override.reglas ?? DEFAULT_ENGAGEMENT_CRITERIA.reglas,
    prohibido: override.prohibido ?? DEFAULT_ENGAGEMENT_CRITERIA.prohibido,
  };
}

/** Datos del candidato que la plantilla puede insertar. */
export type EngagementTemplateValues = {
  topic?: string | null;
  author?: string | null;
  platform?: string | null;
  url?: string | null;
  context?: string | null;
};

/**
 * Rellena la plantilla del tenant.
 *
 * Reglas de sustitución:
 *  - Sólo se sustituyen las cinco marcas conocidas. Una marca desconocida se
 *    deja tal cual: es texto de la plantilla, no un error que haya que tapar.
 *  - Una marca sin valor queda vacía y la línea se recorta; si el valor era
 *    `{context}`, se recorta además a 400 caracteres para que el borrador no
 *    sea el post entero pegado.
 *  - No se inventa ningún dato: los corchetes de la plantilla se quedan a la
 *    vista hasta que una persona los reemplace.
 */
export function renderDraftTemplate(
  criteria: EngagementCriteria,
  values: EngagementTemplateValues,
): string {
  const map: Record<string, string> = {
    '{topic}': String(values.topic ?? '').trim(),
    '{author}': String(values.author ?? '').trim(),
    '{platform}': String(values.platform ?? '').trim(),
    '{url}': String(values.url ?? '').trim(),
    '{context}': String(values.context ?? '')
      .trim()
      .slice(0, 400),
  };

  let text = criteria.plantilla;
  for (const [token, value] of Object.entries(map)) {
    text = text.split(token).join(value);
  }

  return text
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    // Una línea que sólo era una marca vacía («Sobre «»:») no se deja a medias.
    .filter((line) => !/^Sobre «\s*»:?$/.test(line.trim()))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

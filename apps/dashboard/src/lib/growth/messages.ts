/**
 * 💬 Mensajes por tenant
 *
 * El tenant define cómo habla su Hermes; el sistema sólo propone y rellena.
 * Las plantillas viven en `tenantRuntimeConfig.messages` (aditivo). Si no hay
 * nada configurado, se usa la plantilla por defecto de la marca — nunca un
 * mensaje inventado por el modelo en el momento del envío.
 *
 * Reglas de contenido (S'Narai y sucesores): sin precios, sin rendimientos, sin
 * promesas de renta. El mensaje abre la conversación, no la cierra.
 */
import { db } from '@saasfly/db';
import { projects } from '@saasfly/db/schema';
import { eq } from '@saasfly/db-core';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';
import {
  applyHumanizer,
  logHumanizerLine,
  type HumanizerSurface,
} from '@/lib/content/humanizer-gate';

export interface TenantMessages {
  firstResponse: string;
  followUp: string;
  closeWhatsApp: string;
  signature: string;
}

const PLATFORM_DEFAULTS: TenantMessages = {
  firstResponse:
    'Hola {{nombre}}, soy del equipo de {{proyecto}}. Gracias por escribir. Cuéntame qué necesitas y te paso la información exacta; si prefieres, seguimos por WhatsApp.',
  followUp:
    'Hola {{nombre}}, ¿pudiste revisar lo que te envié? Si te sirve, te comparto el detalle y las preguntas frecuentes.',
  closeWhatsApp:
    'Hola {{nombre}}, soy del equipo de {{proyecto}}. Te escribo para dar seguimiento a tu consulta. ¿Te comparto el detalle por aquí?',
  signature: 'Equipo de {{proyecto}}',
};

const SNARAI_DEFAULTS: TenantMessages = {
  firstResponse:
    'Hola {{nombre}}, soy del equipo de S\'Narai. Gracias por escribir. Te comparto el dossier y el contrato tipo para que los revises con calma; si prefieres, te explico el modelo en dos minutos por aquí.',
  followUp:
    'Hola {{nombre}}, ¿pudiste revisar el dossier? Si te sirve, te mando el calendario del titular y las preguntas frecuentes.',
  closeWhatsApp:
    'Hola {{nombre}}, soy del equipo de S\'Narai. Te escribo para dar seguimiento a tu consulta. ¿Seguimos por aquí o prefieres que te llame?',
  signature: 'Equipo de S\'Narai',
};

const BRAND_DEFAULTS: Record<string, TenantMessages> = {
  snarai: SNARAI_DEFAULTS,
};

const BRAND_NAMES: Record<string, string> = {
  snarai: "S'Narai",
  pandoras: "Pandora's",
};

export async function resolveTenantMessages(orgId: string | null | undefined): Promise<TenantMessages> {
  const slug = normalizeOrgSlug(orgId);
  const fallback = BRAND_DEFAULTS[slug] ?? PLATFORM_DEFAULTS;

  try {
    const [row] = await db
      .select({ tenantRuntimeConfig: projects.tenantRuntimeConfig, extraConfig: projects.extraConfig })
      .from(projects)
      .where(eq(projects.slug, slug))
      .limit(1);

    const configured =
      (row?.tenantRuntimeConfig as any)?.messages ?? (row?.extraConfig as any)?.messages ?? null;
    if (!configured || typeof configured !== 'object') return fallback;

    return {
      firstResponse: pick(configured.firstResponse, fallback.firstResponse),
      followUp: pick(configured.followUp, fallback.followUp),
      closeWhatsApp: pick(configured.closeWhatsApp, fallback.closeWhatsApp),
      signature: pick(configured.signature, fallback.signature),
    };
  } catch (error) {
    // Un fallo de lectura no inventa mensajes ni los deja vacíos.
    console.error(
      `[messages] no se pudo leer la configuración de "${slug}"; se usa la de marca:`,
      error instanceof Error ? error.message : error,
    );
    return fallback;
  }
}

function pick(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

/**
 * Rellena `{{nombre}}`, `{{proyecto}}` y `{{telefono}}`. Nunca deja placeholders.
 *
 * El mensaje ya renderizado pasa por la puerta del humanizador: se limpia y se
 * mide en la superficie que declara el llamador (`telegram`, `whatsapp` o
 * `message`). Un score bajo **no** cambia el flujo: se registra una línea y el
 * mensaje sale igual. Un término prohibido sí lanza `HumanizerBlockedError` y
 * quien llama decide (no se envía).
 */
export function renderMessage(
  template: string,
  vars: { nombre?: string | null; org?: string | null; telefono?: string | null },
  options: { surface?: HumanizerSurface; minScore?: number } = {},
): string {
  const org = normalizeOrgSlug(vars.org);
  const name = (vars.nombre ?? '').trim();
  const values: Record<string, string> = {
    nombre: name || 'buen día',
    proyecto: BRAND_NAMES[org] ?? 'Pandora\'s',
    telefono: (vars.telefono ?? '').trim(),
  };
  const rendered = template.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (match, key: string) =>
    key in values ? values[key] as string : match,
  );

  const surface = options.surface ?? 'message';
  const gated = applyHumanizer(rendered, {
    org,
    surface,
    minScore: options.minScore,
  });
  logHumanizerLine({
    org,
    surface,
    score: gated.score,
    verdict: gated.verdict,
    minScore: gated.minScore,
  });
  return gated.text;
}

/** Enlace de WhatsApp con el mensaje ya escrito, si hay teléfono. */
export function whatsappLink(phone: string | null | undefined, text: string): string | null {
  const digits = String(phone ?? '').replace(/[^\d]/g, '');
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export type MessageField = keyof TenantMessages;

export interface MessageSuggestion {
  label: string;
  value: string;
}

/**
 * Variantes que Hermes propone. Son propuestas deterministas, no generadas en
 * el momento: el tenant elige o edita y **él** guarda. Ninguna promete precios,
 * rendimientos ni disponibilidad.
 */
export const MESSAGE_SUGGESTIONS: Record<MessageField, MessageSuggestion[]> = {
  firstResponse: [
    {
      label: 'Directo',
      value:
        'Hola {{nombre}}, soy del equipo de {{proyecto}}. Gracias por escribir. Te comparto el dossier y el contrato tipo para que los revises con calma.',
    },
    {
      label: 'Cálido',
      value:
        'Hola {{nombre}}, qué gusto saludarte. Soy del equipo de {{proyecto}}. Cuéntame qué te interesa y te paso la información exacta, sin rodeos.',
    },
    {
      label: 'Institucional',
      value:
        'Hola {{nombre}}, le saluda el equipo de {{proyecto}}. Con gusto le compartimos el expediente completo y el calendario del titular.',
    },
  ],
  followUp: [
    {
      label: 'Suave',
      value:
        'Hola {{nombre}}, ¿pudiste revisar lo que te envié? Si te sirve, te comparto el calendario del titular y las preguntas frecuentes.',
    },
    {
      label: 'Concreto',
      value:
        'Hola {{nombre}}, retomo tu consulta. ¿Te mando el detalle por aquí o prefieres que lo veamos por WhatsApp?',
    },
    {
      label: 'Pregunta abierta',
      value:
        'Hola {{nombre}}, ¿qué parte te gustaría revisar primero: el contrato, el calendario o la operación del inmueble?',
    },
  ],
  closeWhatsApp: [
    {
      label: 'Puente',
      value:
        'Hola {{nombre}}, soy del equipo de {{proyecto}}. Te escribo para dar seguimiento a tu consulta. ¿Seguimos por aquí o prefieres que te llame?',
    },
    {
      label: 'Sin presión',
      value:
        'Hola {{nombre}}, te dejo mi contacto directo del equipo de {{proyecto}}. Cuando quieras retomamos, sin compromiso.',
    },
    {
      label: 'Con documento',
      value:
        'Hola {{nombre}}, del equipo de {{proyecto}}. Si ya revisaste el documento, puedo resolver dudas puntuales por aquí.',
    },
  ],
  signature: [
    { label: 'Equipo', value: 'Equipo de {{proyecto}}' },
    { label: 'Personal', value: 'Hermes · Equipo de {{proyecto}}' },
    { label: 'Marca', value: '{{proyecto}}' },
  ],
};

export function suggestMessages(org: string | null | undefined): Record<MessageField, MessageSuggestion[]> {
  // Las propuestas son las mismas; el nombre del proyecto se resuelve al
  // renderizar, para que sirvan a cualquier tenant sin reescribirlas.
  void org;
  return MESSAGE_SUGGESTIONS;
}

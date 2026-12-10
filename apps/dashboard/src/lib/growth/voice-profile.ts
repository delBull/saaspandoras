/**
 * 🗣️ Perfil de voz por tenant (guía de estilo, no voz sintética)
 *
 * Esto **no** es `docs/HERMES-VOICE-TENANTS.md` (ElevenLabs, TTS, credenciales y
 * saldo). Aquí "voz" es registro escrito: tono, persona gramatical, si usa
 * contracciones, qué palabras vetadas y ejemplos de su propia pluma.
 *
 * Fuente de verdad: `projects.tenantRuntimeConfig.voiceProfile`, la misma llave
 * aditiva donde ya viven `messages`, `emailIdentity`, `autonomy`, `storage`. No
 * se crea una segunda fuente ni una tabla nueva.
 *
 * Regla dura: si el tenant no configuró nada, se usa el perfil neutro de la casa
 * y se reporta `source: 'default'`. Nunca se inventa un tono ni se rellenan
 * ejemplos que el tenant no escribió.
 */
import { db } from '@saasfly/db';
import { projects } from '@saasfly/db/schema';
import { eq } from '@saasfly/db-core';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';

export interface VoiceProfile {
  /** registro: "sobrio y directo", "cercano", "institucional"… */
  tone: string;
  /** persona gramatical: "first-plural", "first-singular", "second", "impersonal" */
  person: string;
  /** ¿admite contracciones y formas cortas? */
  contractions: boolean;
  /** palabras o frases que este tenant no quiere leer nunca */
  banned: string[];
  /** piezas reales del tenant, para imitar el ritmo sin inventarlo */
  examples: string[];
}

export interface ResolvedVoiceProfile {
  profile: VoiceProfile;
  source: 'tenant' | 'default';
}

/** Perfil neutro de la casa. No es un perfil de tenant: se declara como default. */
export const DEFAULT_VOICE_PROFILE: VoiceProfile = {
  tone: 'sobrio y directo',
  person: 'first-plural',
  contractions: true,
  banned: [],
  examples: [],
};

const MAX_BANNED = 20;
const MAX_EXAMPLES = 3;
const MAX_FIELD_LEN = 240;

const PERSON_GUIDE: Record<string, string> = {
  'first-plural': 'primera persona del plural (habla el equipo, no una marca abstracta)',
  'first-singular': 'primera persona del singular (habla una persona del equipo)',
  second: 'segunda persona del singular (le hablas al lector de tú)',
  impersonal: 'impersonal (sin "yo" ni "nosotros"; el hecho es el sujeto)',
};

function cleanString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, MAX_FIELD_LEN);
}

function cleanList(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    const text = cleanString(item);
    if (!text) continue;
    if (out.includes(text)) continue;
    out.push(text);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Normaliza lo que venga en `tenantRuntimeConfig.voiceProfile`. Lo que no es
 * válido se descarta pieza a pieza; no se completa con textos inventados.
 */
export function normalizeVoiceProfile(raw: unknown): VoiceProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;

  const tone = cleanString(source.tone);
  const person = cleanString(source.person);
  const contractions = typeof source.contractions === 'boolean' ? source.contractions : null;
  const banned = cleanList(source.banned, MAX_BANNED);
  const examples = cleanList(source.examples, MAX_EXAMPLES);

  // Sin tono no hay perfil: un `{ examples: [...] }` suelto no define voz.
  if (!tone) return null;

  return {
    tone,
    person: person ?? DEFAULT_VOICE_PROFILE.person,
    contractions: contractions ?? DEFAULT_VOICE_PROFILE.contractions,
    banned,
    examples,
  };
}

/**
 * Lee el perfil del tenant. Un fallo de DB o un bloque inválido devuelven el
 * perfil neutro **marcado como default**: no se simula configuración ausente.
 */
export async function resolveVoiceProfile(
  orgId: string | null | undefined,
): Promise<ResolvedVoiceProfile> {
  const slug = normalizeOrgSlug(orgId);

  try {
    const [row] = await db
      .select({ tenantRuntimeConfig: projects.tenantRuntimeConfig })
      .from(projects)
      .where(eq(projects.slug, slug))
      .limit(1);

    const configured = normalizeVoiceProfile((row?.tenantRuntimeConfig as any)?.voiceProfile);
    if (!configured) return { profile: DEFAULT_VOICE_PROFILE, source: 'default' };
    return { profile: configured, source: 'tenant' };
  } catch (error) {
    console.error(
      `[voice-profile] no se pudo leer la voz de "${slug}"; se usa la neutra:`,
      error instanceof Error ? error.message : error,
    );
    return { profile: DEFAULT_VOICE_PROFILE, source: 'default' };
  }
}

/**
 * Bloque de estilo listo para el prompt de sistema. Determinista y acotado: no
 * crece con el tenant ni abre la puerta a instrucciones arbitrarias.
 */
export function voiceGuide(profile: VoiceProfile): string {
  const person = PERSON_GUIDE[profile.person] ?? profile.person;
  const lines = [
    'Guía de estilo del tenant:',
    `- Tono: ${profile.tone}.`,
    `- Persona: ${person}.`,
    profile.contractions
      ? '- Formas cortas y contracciones: sí, cuando suenen naturales.'
      : '- Formas cortas y contracciones: no; registro completo.',
  ];
  if (profile.banned.length) {
    lines.push(`- Palabras que este tenant no usa: ${profile.banned.join(', ')}.`);
  }
  if (profile.examples.length) {
    lines.push('- Ritmo a imitar (texto real del tenant, no lo copies literalmente):');
    for (const example of profile.examples) {
      lines.push(`  · ${example.replace(/\s+/g, ' ')}`);
    }
  }
  return lines.join('\n');
}

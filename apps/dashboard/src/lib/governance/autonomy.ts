/**
 * 🎚️ Autonomía por tenant
 *
 * Un solo lugar decide cuánta autonomía tiene un agente dentro de una
 * organización. Lo leen la emisión de claves de agente y la política proactiva.
 *
 * Reglas que no se negocian:
 *  - **Ausencia de preset = `strict`.** No configurar nunca concede autonomía.
 *  - Un fallo de base de datos tampoco concede autonomía: se degrada a `strict`
 *    y se registra el error (`source: 'default_after_error'`).
 *  - El preset no ejecuta nada: sólo decide qué acciones quedan detrás de una
 *    aprobación humana. La compuerta sigue siendo `requiresHumanApproval`.
 */
import { db } from '@saasfly/db';
import { projects } from '@saasfly/db/schema';
import { eq } from '@saasfly/db-core';

export type AutonomyPreset = 'strict' | 'balanced' | 'auto_low_risk';

export const AUTONOMY_PRESETS: readonly AutonomyPreset[] = [
  'strict',
  'balanced',
  'auto_low_risk',
] as const;

/** Acciones que con este preset el agente **no** ejecuta por su cuenta. */
const APPROVAL_PATTERNS: Record<AutonomyPreset, string[]> = {
  // Todo lo que sale hacia fuera o cambia autoridad o estado lo decide un humano.
  strict: [
    'email.*',
    'whatsapp.*',
    'publish.*',
    'content.*',
    'payment.*',
    'deal.sign',
    'domain.*',
    'identity.*',
    'agent.*',
  ],
  // Lo interno fluye; lo externo y lo irreversible, no.
  balanced: [
    'email.*',
    'whatsapp.*',
    'publish.*',
    'payment.*',
    'deal.sign',
    'domain.*',
    'identity.*',
  ],
  // Sólo lo irreversible.
  auto_low_risk: ['payment.*', 'deal.sign', 'domain.*', 'identity.*', '*.delete'],
};

const REQUIRE_PROACTIVE_APPROVAL: Record<AutonomyPreset, boolean> = {
  strict: true,
  balanced: true,
  auto_low_risk: false,
};

export type AutonomySource = 'tenant' | 'default' | 'default_after_error';

export interface TenantAutonomy {
  preset: AutonomyPreset;
  requireApprovalFor: string[];
  requireProactiveApproval: boolean;
  source: AutonomySource;
}

export const DEFAULT_AUTONOMY_PRESET: AutonomyPreset = 'strict';

export function isAutonomyPreset(value: unknown): value is AutonomyPreset {
  return typeof value === 'string' && (AUTONOMY_PRESETS as readonly string[]).includes(value);
}

export function autonomyFor(preset: AutonomyPreset, source: AutonomySource = 'tenant'): TenantAutonomy {
  return {
    preset,
    requireApprovalFor: [...APPROVAL_PATTERNS[preset]],
    requireProactiveApproval: REQUIRE_PROACTIVE_APPROVAL[preset],
    source,
  };
}

/** `org_snarai` → `snarai`. El prefijo es contexto, no autoridad. */
export function normalizeOrgSlug(orgId: string | null | undefined): string {
  const raw = String(orgId ?? '').trim().toLowerCase();
  if (!raw) return 'pandoras';
  return raw.startsWith('org_') ? raw.slice(4) : raw;
}

export const DEFAULT_AUTONOMY: TenantAutonomy = autonomyFor(DEFAULT_AUTONOMY_PRESET, 'default');

export async function resolveAutonomy(
  orgId: string | null | undefined,
): Promise<TenantAutonomy> {
  const slug = normalizeOrgSlug(orgId);

  try {
    const [row] = await db
      .select({ tenantRuntimeConfig: projects.tenantRuntimeConfig })
      .from(projects)
      .where(eq(projects.slug, slug))
      .limit(1);

    const preset = (row?.tenantRuntimeConfig as any)?.autonomy?.preset;
    if (isAutonomyPreset(preset)) return autonomyFor(preset, 'tenant');

    return DEFAULT_AUTONOMY;
  } catch (error) {
    // Degradar a lo más restrictivo es seguro; esconderlo no.
    console.error(
      `[autonomy] no se pudo leer el preset de "${slug}"; se aplica strict:`,
      error instanceof Error ? error.message : error,
    );
    return autonomyFor(DEFAULT_AUTONOMY_PRESET, 'default_after_error');
  }
}

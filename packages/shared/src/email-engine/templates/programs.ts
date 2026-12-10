/**
 * Registro de programas de email por organización.
 *
 * Un programa es una secuencia con id estable. La organización lo elige en
 * `projects.tenantRuntimeConfig.emailProgram`; si no lo elige, se usa el
 * programa por defecto. Si el valor configurado no existe en este registro, no
 * se envía nada: se reporta, en lugar de mandar el programa equivocado.
 */

import { SECUENCIA_BASE, type ProgramaEmail } from './narai/program';
import { SECUENCIA_SAAS } from './pandoras/program';

export interface ProgramaEmailSecuencia {
  /** Id canónico: es también la columna `sequence` de `email_sends`. */
  id: string;
  label: string;
  /** Pasos en orden; `day` es el día desde el alta. */
  steps: ProgramaEmail[];
}

export const PROGRAMAS_EMAIL: Record<string, ProgramaEmailSecuencia> = {
  narai_base: {
    id: 'narai_base',
    label: "S'Narai · secuencia base",
    steps: SECUENCIA_BASE,
  },
  pandoras_saas: {
    id: 'pandoras_saas',
    label: 'Pandoras Growth OS · comprador de plataforma',
    steps: SECUENCIA_SAAS,
  },
};

export const PROGRAMA_EMAIL_DEFAULT = 'narai_base';

export type EmailProgramSource = 'tenant' | 'default' | 'missing';

export type EmailProgramSelection =
  | { program: ProgramaEmailSecuencia; source: 'tenant' | 'default' }
  | { program: null; source: 'missing'; reason: string };

/**
 * Elige el programa de una organización.
 *
 * - sin configuración → programa por defecto, si existe;
 * - configuración desconocida → no hay programa y se explica por qué;
 * - el registro sin programa por defecto → tampoco hay programa.
 */
export function selectEmailProgram(configured?: string | null): EmailProgramSelection {
  const wanted = typeof configured === 'string' ? configured.trim() : '';

  if (wanted) {
    const found = PROGRAMAS_EMAIL[wanted];
    if (found) return { program: found, source: 'tenant' };
    return {
      program: null,
      source: 'missing',
      reason: `programa de email desconocido: "${wanted.slice(0, 60)}"`,
    };
  }

  const fallback = PROGRAMAS_EMAIL[PROGRAMA_EMAIL_DEFAULT];
  if (fallback) return { program: fallback, source: 'default' };

  return {
    program: null,
    source: 'missing',
    reason: `sin programa configurado y sin programa por defecto válido (${PROGRAMA_EMAIL_DEFAULT})`,
  };
}

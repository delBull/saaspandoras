/**
 * 🛡️ Política de auto-aprobación de agentes A2A (variante A)
 *
 * Hermes NO aprueba: esta función pura decide. Hermes sólo prepara el alta y
 * ejecuta la decisión; el LLM nunca participa en el veredicto (si pudiera, un
 * mensaje podría pedir "apruébame").
 *
 * Variante A — deliberadamente estrecha:
 *   Sólo el PRIMER agente de un colaborador ya vetado por un humano (permiso
 *   `developer`), con wallet cuya llave privada se demostró, y capacidades de
 *   lectura o acción acotada. Todo lo demás → bandeja humana.
 *
 * Cada regla es una línea; cambiar la política es un PR con tests, no un prompt.
 * La decisión se guarda con `policy_version` para poder auditarla después.
 */
import { A2A_CAPABILITIES } from '@saasfly/shared';

export const A2A_POLICY_VERSION = 'a2a-v1';

/**
 * Capacidades que un humano debe aprobar siempre (nivel T2).
 *
 * Crear deals o pods entra aquí a propósito: el agente los deja en DRAFT, pero
 * abrir una sala comercial no es una decisión que deba tomarse sola.
 */
export const A2A_ELEVATED_CAPABILITIES = new Set<string>([
  'hermes.knowledge.grant',
  'hermes.deals.create',
  'hermes.dealPods.create',
  'community.publish_post',
]);

/** Tope de agentes ACTIVOS por persona (más allá se pide ampliación). */
export const A2A_MAX_ACTIVE_AGENTS = 2;
/** Días de vida que la política concede sola. */
export const A2A_AUTO_EXPIRY_DAYS = 90;
/** La verificación de wallet caduca: no vale una firma de hace un año. */
export const A2A_WALLET_PROOF_MAX_AGE_DAYS = 30;
/** Días tras una revocación en los que no se auto-aprueba nada de esa persona. */
export const A2A_REVOCATION_COOLDOWN_DAYS = 30;

export interface A2APolicyInput {
  collaborator: {
    status: string | null;
    role: string | null;
    /** `developer` otorgado por un humano, o rol ADMIN/SUPER_ADMIN. */
    canDevelop: boolean;
    verifiedWalletAddress: string | null;
    walletVerifiedAt: Date | null;
  };
  request: {
    kind: 'AGENT' | 'EXPANSION';
    walletAddress: string;
    capabilities: string[];
  };
  context: {
    /** Agentes ACTIVOS del colaborador (incluye los de peticiones ya aprobadas). */
    activeAgents: number;
    /** ¿Revocó algún agente en la ventana de enfriamiento? */
    revokedRecently: boolean;
    /** Auto-aprobaciones de hoy para esta persona. */
    autoApprovalsToday: number;
  };
  now?: Date;
}

export interface A2APolicyResult {
  allow: boolean;
  /** Código determinista para auditoría y para explicarle al usuario. */
  code:
    | 'ALLOW'
    | 'NOT_AN_AGENT_REQUEST'
    | 'COLLABORATOR_INACTIVE'
    | 'NO_DEVELOPER_PERMISSION'
    | 'WALLET_NOT_VERIFIED'
    | 'WALLET_PROOF_STALE'
    | 'WALLET_MISMATCH'
    | 'NOT_FIRST_AGENT'
    | 'AGENT_CAP_REACHED'
    | 'ELEVATED_CAPABILITY'
    | 'NO_CAPABILITIES'
    | 'REVOCATION_COOLDOWN'
    | 'DAILY_AUTO_LIMIT';
  /** Explicación legible (para el panel y el registro). */
  reason: string;
  policyVersion: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function evaluateA2AAutoApproval(input: A2APolicyInput): A2APolicyResult {
  const now = input.now ?? new Date();
  const deny = (code: A2APolicyResult['code'], reason: string): A2APolicyResult => ({
    allow: false,
    code,
    reason,
    policyVersion: A2A_POLICY_VERSION,
  });

  // 0. Esta política sólo aprueba ALTAS; las ampliaciones las decide un humano.
  if (input.request.kind !== 'AGENT') {
    return deny('NOT_AN_AGENT_REQUEST', 'Las ampliaciones (más agentes o más días) las aprueba una persona.');
  }

  // 1. El colaborador debe estar activo.
  if (String(input.collaborator.status ?? '') !== 'ACTIVE') {
    return deny('COLLABORATOR_INACTIVE', 'El colaborador no está activo.');
  }

  // 2. Ancla de confianza: un humano ya lo vetó para el Dev Hub.
  if (!input.collaborator.canDevelop) {
    return deny('NO_DEVELOPER_PERMISSION', 'Falta el permiso developer (lo otorga un administrador).');
  }

  // 3. Wallet demostrada por firma.
  if (!input.collaborator.verifiedWalletAddress || !input.collaborator.walletVerifiedAt) {
    return deny('WALLET_NOT_VERIFIED', 'La wallet del agente no está verificada por firma.');
  }

  // 4. La firma no caduca indefinidamente.
  if (now.getTime() - new Date(input.collaborator.walletVerifiedAt).getTime() > A2A_WALLET_PROOF_MAX_AGE_DAYS * DAY_MS) {
    return deny('WALLET_PROOF_STALE', `La verificación de wallet tiene más de ${A2A_WALLET_PROOF_MAX_AGE_DAYS} días.`);
  }

  // 5. Debe ser EXACTAMENTE la wallet verificada (no otra cualquiera).
  if (String(input.collaborator.verifiedWalletAddress).toLowerCase() !== String(input.request.walletAddress).toLowerCase()) {
    return deny('WALLET_MISMATCH', 'La wallet solicitada no es la que se verificó.');
  }

  // 6. Sólo el primer agente entra solo. El segundo lo mira una persona.
  if (input.context.activeAgents > 0) {
    return deny('NOT_FIRST_AGENT', 'Sólo el primer agente se aprueba automáticamente; el resto lo revisa un administrador.');
  }
  if (input.context.activeAgents >= A2A_MAX_ACTIVE_AGENTS) {
    return deny('AGENT_CAP_REACHED', `Ya tienes ${A2A_MAX_ACTIVE_AGENTS} agentes activos; pide una ampliación.`);
  }

  // 7. Nada elevado: eso siempre pasa por una persona.
  const elevated = input.request.capabilities.filter((capability) => A2A_ELEVATED_CAPABILITIES.has(capability));
  if (elevated.length > 0) {
    return deny('ELEVATED_CAPABILITY', `Requiere aprobación humana: ${elevated.join(', ')}.`);
  }

  // 8. Sólo capacidades del catálogo (defensa en profundidad: la API ya recorta).
  const known = new Set(A2A_CAPABILITIES.map((capability) => capability.id));
  if (input.request.capabilities.length === 0 || input.request.capabilities.some((capability) => !known.has(capability))) {
    return deny('NO_CAPABILITIES', 'La petición no tiene capacidades válidas.');
  }

  // 9. Enfriamiento: quien revocó hace poco no entra solo.
  if (input.context.revokedRecently) {
    return deny(
      'REVOCATION_COOLDOWN',
      `Hubo una revocación en los últimos ${A2A_REVOCATION_COOLDOWN_DAYS} días; lo revisa una persona.`,
    );
  }

  // 10. Tope diario: corta bucles y fuerza revisión si algo se comporta raro.
  if (input.context.autoApprovalsToday >= 1) {
    return deny('DAILY_AUTO_LIMIT', 'Ya se aprobó automáticamente un agente hoy; el resto lo revisa una persona.');
  }

  return {
    allow: true,
    code: 'ALLOW',
    reason: `Primer agente, wallet verificada, capacidades de lectura/acción acotada. Caduca en ${A2A_AUTO_EXPIRY_DAYS} días.`,
    policyVersion: A2A_POLICY_VERSION,
  };
}

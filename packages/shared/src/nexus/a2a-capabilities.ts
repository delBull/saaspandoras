/**
 * 🔐 Catálogo de capacidades para agentes A2A y límites por perfil
 *
 * Fuente ÚNICA de verdad: la usan la API de alta, la bandeja de aprobación y la
 * UI del Developer Hub. Si un agente pide una capacidad que su rol no permite, se
 * rechaza aquí **antes** de escribir nada en `hermes_agents`.
 *
 * Importante: estas capacidades son las que `A2AMessageHandler` evalúa de verdad
 * (`getRequiredCapability`). No se listan tipos sin handler (p. ej. `media.*`,
 * `demand.*`), porque un agente que las tenga recibiría UNSUPPORTED_MESSAGE_TYPE.
 */
import type { NexusRole } from './nexus-rbac';

export interface A2ACapabilitySpec {
  id: string;
  label: string;
  /** Qué puede hacer el agente, en una línea (se muestra en la UI). */
  detail: string;
}

export const A2A_CAPABILITIES: A2ACapabilitySpec[] = [
  {
    id: 'hermes.status.read',
    label: 'Estado del sistema',
    detail: 'Consultar salud y capacidades del Hub (status.query / heartbeat).',
  },
  {
    id: 'hermes.knowledge.query',
    label: 'Consultar conocimiento',
    detail: 'Leer la base de conocimiento autorizada del tenant.',
  },
  {
    id: 'hermes.contacts.read',
    label: 'Consultar contactos',
    detail: 'Leer contactos del tenant (sin modificarlos).',
  },
  {
    id: 'hermes.deals.read',
    label: 'Consultar deals',
    detail: 'Leer salas y estado de deals del tenant.',
  },
  {
    id: 'hermes.artifact.share',
    label: 'Entregar artefactos',
    detail: 'Registrar/compartir artefactos generados por el agente.',
  },
  {
    id: 'hermes.artifact.request',
    label: 'Solicitar artefactos',
    detail: 'Pedir a Hermes un artefacto existente.',
  },
  {
    id: 'hermes.escalation.create',
    label: 'Escalar a humano',
    detail: 'Crear una escalación cuando el agente no puede resolver.',
  },
  {
    id: 'agenda.meeting.create',
    label: 'Agendar reuniones',
    detail: 'Crear reuniones en la agenda del tenant (con o sin invitados).',
  },
  {
    id: 'hermes.tasks.read',
    label: 'Consultar tareas',
    detail: 'Leer tareas del tenant por responsable, estado, prioridad, área, deal o pod.',
  },
  {
    id: 'hermes.tasks.write',
    label: 'Operar tareas',
    detail: 'Crear, asignar, editar, cerrar, reabrir y cancelar tareas del tenant.',
  },
  {
    id: 'community.publish_post',
    label: 'Proponer publicaciones',
    detail: 'Preparar publicaciones para aprobación humana. Nunca publica por sí solo.',
  },
  {
    id: 'hermes.deals.create',
    label: 'Crear deals (borrador)',
    detail: 'Abrir salas de deal en DRAFT. Compartir, invitar y firmar sigue siendo humano.',
  },
  {
    id: 'hermes.dealPods.create',
    label: 'Crear pods (borrador)',
    detail: 'Crear deal pods en DRAFT, sin contactos ni accesos.',
  },
  {
    id: 'hermes.knowledge.grant',
    label: 'Otorgar conocimiento',
    detail: 'Compartir conocimiento con otros agentes. Elevado: no para operaciones.',
  },
];

export const A2A_CAPABILITY_IDS = A2A_CAPABILITIES.map((c) => c.id);

const ALL = A2A_CAPABILITY_IDS;

/** Capacidades por rol. Cerrado a propósito: lo que no está, no se puede pedir. */
const BY_ROLE: Record<NexusRole, string[]> = {
  SUPER_ADMIN: ALL,
  ADMIN: ALL,
  // "Casi admin sin ser yo": opera de verdad, pero no reparte conocimiento a otros
  // agentes ni toca finanzas/institucional.
  ADMIN_OPERATIONS: [
    'hermes.status.read',
    'hermes.knowledge.query',
    'hermes.contacts.read',
    'hermes.deals.read',
    'hermes.artifact.share',
    'hermes.artifact.request',
    'hermes.escalation.create',
    'agenda.meeting.create',
    // Operación real: tareas completas y borradores de deal/pod. Publicar no entra aquí.
    'hermes.tasks.read',
    'hermes.tasks.write',
    'hermes.deals.create',
    'hermes.dealPods.create',
    'community.publish_post',
  ],
  ADMIN_COMPLIANCE: [
    'hermes.status.read',
    'hermes.knowledge.query',
    'hermes.contacts.read',
    'hermes.artifact.request',
  ],
  ADMIN_MARKETING: [
    'hermes.status.read',
    'hermes.knowledge.query',
    'hermes.artifact.share',
    'hermes.artifact.request',
    'hermes.tasks.read',
    'hermes.tasks.write',
    'community.publish_post',
  ],
  TENANT_ADMIN: [
    'hermes.status.read',
    'hermes.knowledge.query',
    'hermes.deals.read',
    'agenda.meeting.create',
    'hermes.tasks.read',
    'hermes.tasks.write',
  ],
  COMMUNITY_MANAGER: ['hermes.status.read', 'hermes.knowledge.query'],
  OPERATOR: [
    'hermes.status.read',
    'hermes.knowledge.query',
    'hermes.contacts.read',
    'hermes.deals.read',
    'agenda.meeting.create',
    'hermes.tasks.read',
    'hermes.tasks.write',
  ],
  MARKETING: ['hermes.status.read', 'hermes.knowledge.query', 'hermes.artifact.share'],
  VIEWER: ['hermes.status.read'],
};

export interface A2ALimits {
  perHour: number;
  perDay: number;
  /** Días máximos de vida de la credencial que este rol puede pedir. */
  maxDays: number;
}

/** Límites sugeridos por rol. Se copian al alta; luego se pueden ajustar por agente. */
const LIMITS_BY_ROLE: Record<NexusRole, A2ALimits> = {
  SUPER_ADMIN: { perHour: 600, perDay: 10_000, maxDays: 365 },
  ADMIN: { perHour: 300, perDay: 5_000, maxDays: 180 },
  ADMIN_OPERATIONS: { perHour: 120, perDay: 1_000, maxDays: 90 },
  ADMIN_COMPLIANCE: { perHour: 120, perDay: 1_000, maxDays: 90 },
  ADMIN_MARKETING: { perHour: 120, perDay: 1_000, maxDays: 90 },
  TENANT_ADMIN: { perHour: 120, perDay: 1_000, maxDays: 90 },
  COMMUNITY_MANAGER: { perHour: 60, perDay: 500, maxDays: 30 },
  OPERATOR: { perHour: 60, perDay: 500, maxDays: 30 },
  MARKETING: { perHour: 60, perDay: 500, maxDays: 30 },
  VIEWER: { perHour: 20, perDay: 200, maxDays: 30 },
};

export function a2aCapabilitiesForRole(role: string | null | undefined): string[] {
  const key = String(role ?? '').toUpperCase() as NexusRole;
  return BY_ROLE[key] ? [...BY_ROLE[key]] : [...BY_ROLE.VIEWER];
}

export function a2aLimitsForRole(role: string | null | undefined): A2ALimits {
  const key = String(role ?? '').toUpperCase() as NexusRole;
  return LIMITS_BY_ROLE[key] ?? LIMITS_BY_ROLE.VIEWER;
}

/**
 * Recorta una petición de capacidades a lo que el rol permite.
 * Devuelve lo aceptado y lo denegado para poder explicárselo a la persona.
 */
export function filterRequestedCapabilities(
  role: string | null | undefined,
  requested: unknown
): { accepted: string[]; denied: string[]; unknown: string[] } {
  const allowed = new Set(a2aCapabilitiesForRole(role));
  const list = Array.isArray(requested) ? requested.map((c) => String(c).trim()).filter(Boolean) : [];
  const accepted: string[] = [];
  const denied: string[] = [];
  const unknown: string[] = [];

  for (const capability of Array.from(new Set(list))) {
    if (!A2A_CAPABILITY_IDS.includes(capability)) {
      unknown.push(capability);
      continue;
    }
    if (!allowed.has(capability)) {
      denied.push(capability);
      continue;
    }
    accepted.push(capability);
  }

  // Un agente sin capacidades no puede hacer nada: se exige al menos una.
  return { accepted, denied, unknown };
}

/** Identificador de agente válido para el protocolo (no puede suplantar agentes fijos). */
export const RESERVED_AGENT_IDS = ['sofia', 'hermes', 'community', 'pandoras'];

export function isValidAgentId(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const id = value.trim();
  if (!/^[a-z0-9][a-z0-9._-]{2,63}$/i.test(id)) return false;
  return !RESERVED_AGENT_IDS.includes(id.toLowerCase());
}

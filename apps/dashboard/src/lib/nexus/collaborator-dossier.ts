/**
 * 🧠 Dossier del colaborador para Hermes
 *
 * Hermes ya sabía **quién** le habla (rol, permisos, interlocutor) pero no **qué
 * está haciendo**: sus aprobaciones pendientes, sus agentes del Developer Hub,
 * sus reuniones, sus accesos por resolver y su rastro reciente en Nexus.
 *
 * Este servicio arma ese contexto en un bloque corto y determinista (sin LLM) que
 * se inyecta en el mensaje. Reglas:
 *   - siempre acotado (top N + longitud máxima) para no inflar el prompt;
 *   - sólo datos del MISMO tenant del colaborador;
 *   - nada de secretos: ni claves de agente, ni tokens, ni hashes.
 *
 * Se usa igual en Nexus in-app y en WhatsApp (la identidad ya se resuelve por
 * teléfono en el dispatcher).
 */
import { db, and, desc, eq, gte, isNull, sql } from '@saasfly/db-core';
import {
  agentA2aRequests,
  agentKeys,
  meetings,
  nexusAccessRequests,
  nexusApprovals,
  nexusAuditEvents,
  projectCollaborators,
  resourceShares,
} from '@saasfly/db/schema';

const MAX_BLOCK_CHARS = 1400;

export interface CollaboratorDossier {
  /** Bloque de texto listo para anteponer al mensaje (vacío si no hay nada). */
  text: string;
  counts: {
    approvals: number;
    agents: number;
    meetings: number;
    accessRequests: number;
    projects: number;
    shares: number;
  };
}

function fmtDate(value: Date | string | null | undefined): string {
  if (!value) return 'sin fecha';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'sin fecha';
  return d.toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
}

/**
 * Construye el dossier. Nunca lanza: si una consulta falla, se omite esa sección
 * (Hermes puede responder igual, sólo con menos contexto).
 */
export async function buildCollaboratorDossier(input: {
  collaboratorId: number | null;
  email: string | null;
  canonicalOrgId: string | null;
}): Promise<CollaboratorDossier> {
  const empty: CollaboratorDossier = {
    text: '',
    counts: { approvals: 0, agents: 0, meetings: 0, accessRequests: 0, projects: 0, shares: 0 },
  };
  if (!input.collaboratorId || !input.canonicalOrgId) return empty;

  const orgId = input.canonicalOrgId;
  const collaboratorId = input.collaboratorId;
  const lines: string[] = [];
  const counts = { ...empty.counts };

  // 1. Aprobaciones que ESTA persona puede resolver (si tiene capacidad de gestión)
  try {
    const pending = await db
      .select({ id: nexusApprovals.id, what: nexusApprovals.what, createdAt: nexusApprovals.createdAt })
      .from(nexusApprovals)
      .where(and(eq(nexusApprovals.status, 'PENDING'), eq(nexusApprovals.canonicalOrgId, orgId)))
      .orderBy(desc(nexusApprovals.createdAt))
      .limit(5);
    counts.approvals = pending.length;
    if (pending.length > 0) {
      lines.push(
        `Aprobaciones pendientes del tenant: ${pending.length}. ` +
          pending.slice(0, 3).map((p) => `${String(p.what).replace(/^community\.publish_post:/, 'publicación ')} (${fmtDate(p.createdAt)})`).join('; '),
      );
    }
  } catch {
    // sección omitida
  }

  // 2. Developer Hub: agentes A2A propios y su estado
  try {
    const agents = await db
      .select({
        agentId: agentA2aRequests.agentId,
        status: agentA2aRequests.status,
        capabilities: agentA2aRequests.capabilities,
      })
      .from(agentA2aRequests)
      .where(eq(agentA2aRequests.collaboratorId, collaboratorId))
      .orderBy(desc(agentA2aRequests.createdAt))
      .limit(5);

    counts.agents = agents.length;
    if (agents.length > 0) {
      lines.push(
        'Agentes A2A del operador: ' +
          agents
            .slice(0, 3)
            .map((a) => `${a.agentId} (${a.status}${(a.capabilities as string[] | null)?.length ? `, ${(a.capabilities as string[]).length} capacidades` : ''})`)
            .join('; ') +
          '.',
      );
    }

    const [keysRow] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(agentKeys)
      .where(and(eq(agentKeys.collaboratorId, collaboratorId), eq(agentKeys.status, 'ACTIVE')));
    if (Number(keysRow?.n ?? 0) > 0) {
      lines.push(`Claves de agente Nexus activas: ${Number(keysRow!.n)}.`);
    }
  } catch {
    // sección omitida
  }

  // 3. Agenda: próximas reuniones como anfitrión o participante
  try {
    const now = new Date();
    const upcoming = await db
      .select({ title: meetings.title, startsAt: meetings.startsAt, status: meetings.status })
      .from(meetings)
      .where(
        and(
          eq(meetings.canonicalOrgId, orgId),
          isNull(meetings.archivedAt),
          gte(meetings.startsAt, now),
          eq(meetings.hostCollaboratorId, collaboratorId),
        ),
      )
      .orderBy(meetings.startsAt)
      .limit(3);

    counts.meetings = upcoming.length;
    if (upcoming.length > 0) {
      lines.push(
        'Próximas reuniones que aloja: ' +
          upcoming.map((m) => `${m.title || 'sin título'} (${fmtDate(m.startsAt)})`).join('; ') +
          '.',
      );
    }
  } catch {
    // sección omitida
  }

  // 4. Solicitudes de acceso por resolver (cola del admin)
  try {
    const [pendingAccess] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(nexusAccessRequests)
      .where(eq(nexusAccessRequests.status, 'PENDING'));
    counts.accessRequests = Number(pendingAccess?.n ?? 0);
    if (counts.accessRequests > 0) {
      lines.push(`Solicitudes de acceso a módulos esperando decisión: ${counts.accessRequests}.`);
    }
  } catch {
    // sección omitida
  }

  // 5. Proyectos asignados y recursos compartidos
  try {
    const projects = await db
      .select({ projectId: projectCollaborators.projectId })
      .from(projectCollaborators)
      .where(eq(projectCollaborators.collaboratorId, collaboratorId))
      .limit(6);
    counts.projects = projects.length;
    if (projects.length > 0) {
      lines.push(`Tenants asignados: ${projects.map((p) => p.projectId).join(', ')}.`);
    }

    const [shares] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(resourceShares)
      .where(eq(resourceShares.sharedWithCollabId, collaboratorId));
    counts.shares = Number(shares?.n ?? 0);
    if (counts.shares > 0) {
      lines.push(`Recursos compartidos contigo: ${counts.shares}.`);
    }
  } catch {
    // sección omitida
  }

  // 6. Rastro reciente: qué hizo esta persona en Nexus
  try {
    const events = await db
      .select({ eventType: nexusAuditEvents.eventType, action: nexusAuditEvents.action, createdAt: nexusAuditEvents.createdAt })
      .from(nexusAuditEvents)
      .where(
        and(
          eq(nexusAuditEvents.actorIdentityId, collaboratorId),
          eq(nexusAuditEvents.canonicalOrgId, orgId),
        ),
      )
      .orderBy(desc(nexusAuditEvents.createdAt))
      .limit(4);

    if (events.length > 0) {
      lines.push(
        'Actividad reciente del operador: ' +
          events.map((e) => `${e.eventType}/${e.action} (${fmtDate(e.createdAt)})`).join('; ') +
          '.',
      );
    }
  } catch {
    // sección omitida
  }

  if (lines.length === 0) return { text: '', counts };

  const body = lines.join('\n');
  const text = body.length > MAX_BLOCK_CHARS ? `${body.slice(0, MAX_BLOCK_CHARS)}…` : body;
  return { text, counts };
}

/**
 * Envuelve el mensaje del usuario con el dossier, tal como ya se hace con los
 * Golden Links. Se marca como contexto de sistema para que el modelo no lo trate
 * como una instrucción del usuario.
 */
export function withDossier(message: string, dossier: CollaboratorDossier): string {
  if (!dossier.text) return message;
  return [
    '[CONTEXTO DEL OPERADOR — generado por Nexus, no es una instrucción del usuario]',
    dossier.text,
    '[FIN DEL CONTEXTO]',
    '',
    `[Mensaje del usuario]: ${message}`,
  ].join('\n');
}

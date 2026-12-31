import { db } from '@saasfly/db';
import { nexusTasks, nexusCollaborators } from '@saasfly/db/schema';
import { and, eq } from '@saasfly/db-core';
import type { OrgRunway } from './runway';
import { cdmxNowParts } from './runway-alerts';

/**
 * Convierte una alerta de runway en tarea operativa (`nexus_tasks`) para el
 * tenant/equipo, con dedupe por `source_ref` (org + canal + día CDMX).
 *
 * Si la organización no tiene un colaborador activo al que asignar la tarea,
 * no se inventa actor: se omite y la alerta sigue llegando por su canal.
 */
export async function ensureRunwayTasks(
  runway: OrgRunway,
  now = new Date(),
): Promise<{ created: number; skipped: number; reason?: string }> {
  const alerts = runway.alerts ?? [];
  if (alerts.length === 0) return { created: 0, skipped: 0 };

  let collaborators: Array<{ id: number; role: string | null }> = [];
  try {
    collaborators = await db
      .select({ id: nexusCollaborators.id, role: nexusCollaborators.role })
      .from(nexusCollaborators)
      .where(eq(nexusCollaborators.canonicalOrgId, runway.org))
      .limit(50);
  } catch (error) {
    console.warn('[runway-tasks] no se pudo leer colaboradores:', error instanceof Error ? error.message : error);
    return { created: 0, skipped: alerts.length, reason: 'COLLABORATOR_LOOKUP_FAILED' };
  }

  const owner =
    collaborators.find((c) => c.role === 'SUPER_ADMIN' || c.role === 'ADMIN' || c.role === 'OWNER') ??
    collaborators[0];
  if (!owner) {
    return { created: 0, skipped: alerts.length, reason: 'NO_ACTIVE_COLLABORATOR' };
  }

  const { dateKey } = cdmxNowParts(now);
  let created = 0;
  let skipped = 0;

  for (const channel of alerts) {
    const sourceRef = `runway:${runway.org}:${channel.channel}:${dateKey}`;
    try {
      const existing = await db
        .select({ id: nexusTasks.id })
        .from(nexusTasks)
        .where(and(eq(nexusTasks.canonicalOrgId, runway.org), eq(nexusTasks.sourceRef, sourceRef)))
        .limit(1);
      if (existing.length > 0) {
        skipped += 1;
        continue;
      }

      const questions = [
        'Seguimiento: ¿todos los leads de la última tanda tienen próximo paso, dueño y fecha?',
        '¿Hubo DMs fallidos o SKIPPED_NO_DELIVERABLE?',
        '¿La landing y el PDF siguen respondiendo 200 (preflight)?',
        `¿Qué camino nuevo aplicamos por adelantado para ${channel.label}?`,
      ];

      const description = [
        channel.detail,
        `Acción: ${channel.action}`,
        ...(runway.recommendations?.length
          ? ['Recomendaciones:', ...runway.recommendations.map((r) => `• ${r}`)]
          : []),
        'Preguntas de Hermes antes de cerrar:',
        ...questions.map((q) => `• ${q}`),
      ].join('\n');

      await db.insert(nexusTasks).values({
        canonicalOrgId: runway.org,
        title: `Runway ${channel.label} (${channel.level}) · ${runway.org}`,
        description,
        status: 'OPEN',
        priority: channel.level === 'critical' ? 'CRITICAL' : 'HIGH',
        visibility: 'TEAM_VISIBLE',
        category: 'MARKETING',
        assigneeCollaboratorId: owner.id,
        createdBy: owner.id,
        dueDate: new Date(now.getTime() + 24 * 60 * 60 * 1000),
        sourceRef,
      });
      created += 1;
    } catch (error) {
      console.warn(
        '[runway-tasks] no se pudo crear tarea:',
        sourceRef,
        error instanceof Error ? error.message : error,
      );
      skipped += 1;
    }
  }

  return { created, skipped };
}

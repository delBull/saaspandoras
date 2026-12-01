import { db, eq } from '@saasfly/db-core';
import { nexusCollaborators } from '@saasfly/db/schema';
import { createTenantNotification } from '@/lib/notifications/tenant-notifications';
import { sendEmail } from '@/lib/email/client';

/**
 * Aviso de asignación de tarea: in-app **y** email.
 *
 * Antes se podía asignar una tarea y la persona no se enteraba de nada: la ruta
 * de tareas no llamaba a ningún notificador. Aquí se reutilizan los dos canales
 * que ya existen (notificaciones del tenant + cliente de correo de reuniones) en
 * vez de inventar otro sistema.
 *
 * Fail-soft a propósito: si el correo falla, la tarea ya está asignada y la
 * notificación in-app queda; no se pierde trabajo por un proveedor caído. Lo que
 * sí se registra es el fallo en logs.
 */
export interface TaskAssignmentNotice {
  tenantId: string;
  taskId: string;
  title: string;
  assigneeCollaboratorId: number;
  assignedByName?: string | null;
}

export async function notifyTaskAssignment(
  notice: TaskAssignmentNotice,
): Promise<{ inApp: boolean; email: boolean; telegram: boolean }> {
  const [assignee] = await db
    .select({
      name: nexusCollaborators.name,
      email: nexusCollaborators.email,
      status: nexusCollaborators.status,
      telegramUserId: nexusCollaborators.telegramUserId,
    })
    .from(nexusCollaborators)
    .where(eq(nexusCollaborators.id, notice.assigneeCollaboratorId))
    .limit(1);

  if (!assignee) return { inApp: false, email: false, telegram: false };
  if (String(assignee.status ?? '').toUpperCase() !== 'ACTIVE') {
    return { inApp: false, email: false, telegram: false };
  }

  const link = '/nexus/ops?tab=work';
  const body = `${notice.assignedByName ? `${notice.assignedByName} te asignó` : 'Te asignaron'} una tarea: ${notice.title}`;

  const inApp = await createTenantNotification({
    tenantId: notice.tenantId,
    kind: 'SYSTEM',
    severity: 'info',
    title: 'Nueva tarea asignada',
    body,
    link,
    // La misma asignación no se duplica; una reasignación sí genera aviso nuevo.
    dedupeKey: `task-assign:${notice.taskId}:${notice.assigneeCollaboratorId}`,
    metadata: { taskId: notice.taskId, assigneeCollaboratorId: notice.assigneeCollaboratorId },
  });

  let email = false;
  if (assignee.email) {
    try {
      await sendEmail({
        to: assignee.email,
        subject: `Nueva tarea en Nexus: ${notice.title}`,
        html: `
          <div style="font-family:system-ui,sans-serif;line-height:1.5;color:#111">
            <p>Hola ${assignee.name ?? ''},</p>
            <p>${body}.</p>
            <p><a href="https://nexus.pandoras.finance/ops?tab=work">Abrir en Nexus</a></p>
            <p style="color:#666;font-size:12px">Pandora's Nexus · Operations</p>
          </div>`,
      });
      email = true;
    } catch (err: any) {
      // La tarea ya está asignada: se avisa en logs, no se rompe la operación.
      console.error('[TaskNotifications] Email de asignación falló:', err?.message || err);
    }
  }

  // Telegram: es el canal del TMA. Sólo si la persona ya vinculó su cuenta.
  let telegram = false;
  if (assignee.telegramUserId) {
    const { sendTelegramTeamMessage } = await import('./telegram-notify');
    telegram = await sendTelegramTeamMessage(
      assignee.telegramUserId,
      `<b>Nueva tarea en Nexus</b>\n${body}\n\nAbrir: https://nexus.pandoras.finance/nexus/ops?tab=work`,
    );
  }

  return { inApp, email, telegram };
}

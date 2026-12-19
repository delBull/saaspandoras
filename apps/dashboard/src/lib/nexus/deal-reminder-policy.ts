/**
 * Política de recordatorios de firma de Deal Rooms.
 *
 * Una sala en `DRAFT` todavía no ha sido enviada al firmante: recordársela
 * filtraría un borrador interno y podría contactar a alguien antes de que el
 * operador decida enviarla. Sólo las salas efectivamente enviadas o en revisión
 * son elegibles; las archivadas nunca.
 */
export const REMINDER_ELIGIBLE_STATUSES = ['PROPOSAL_SENT', 'REVIEW'] as const;

export function isReminderEligibleStatus(status: string): boolean {
  return (REMINDER_ELIGIBLE_STATUSES as readonly string[]).includes(status);
}

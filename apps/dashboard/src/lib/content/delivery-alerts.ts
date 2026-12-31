import { recordActionEvent } from '@/lib/governance/action-ledger';

/**
 * Alerta cuando una keyword no pudo entregar su regalo (plantilla o URL
 * faltante). Registra el fallo en el ledger y avisa al equipo/tenant para
 * corregir la config antes de que un usuario lo descubra.
 */
export async function reportSkippedDeliverable(input: {
  orgId: string;
  network: 'instagram' | 'facebook';
  keyword: string;
  code?: string | null;
  detail: string;
  externalId?: string | null;
}): Promise<void> {
  await recordActionEvent({
    orgId: input.orgId,
    actionType: 'keyword.deliver',
    status: 'SKIPPED',
    resourceScope: `keyword:${input.keyword.toUpperCase()}`,
    proposedBy: `${input.network}:webhook`,
    result: {
      network: input.network,
      keyword: input.keyword,
      code: input.code ?? null,
      detail: input.detail,
      externalId: input.externalId ?? null,
    },
  });

  const text = [
    '<b>Keyword sin entregable</b>',
    `Organización: ${input.orgId}`,
    `Red: ${input.network}`,
    `Keyword: ${input.keyword}${input.code ? ` (${input.code})` : ''}`,
    `Detalle: ${input.detail}`,
    '',
    'Revisa keywords/entregables en projects.extra_config.community y vuelve a probar el DM.',
  ].join('\n');

  try {
    if (input.orgId === 'pandoras') {
      const { notifyTeamTelegram } = await import('@/lib/nexus/telegram-notify');
      await notifyTeamTelegram(text, { roles: ['SUPER_ADMIN', 'ADMIN', 'ADMIN_OPERATIONS'] });
    } else {
      const { notifyTenant } = await import('@/lib/marketing/launches');
      await notifyTenant(input.orgId, text);
    }
  } catch (error) {
    console.warn(
      '[delivery-alerts] no se pudo avisar keyword sin entregable:',
      error instanceof Error ? error.message : error,
    );
  }
}

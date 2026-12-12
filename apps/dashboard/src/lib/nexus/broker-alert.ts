/**
 * Handoff ejecutivo → aviso real al equipo.
 *
 * `CommercialCloserService.notifySalesTeam(handoff)` sólo envía si recibe un
 * `sender` con `sendTelegramAlert`, y **nadie se lo pasaba**: la llamada del
 * dispatcher de WhatsApp devolvía siempre sin enviar nada
 * (`IMPLEMENTED — NOT WIRED`). El contrato vive en `hermes-core`, que no puede
 * importar el bot del equipo del dashboard; esta pieza es la frontera: inyecta el
 * primitivo que ya existe (`sendTelegramTeamMessage`, 2xx real) sin abrir un
 * segundo camino de aviso ni duplicar el formateo del handoff.
 *
 * Destino: `HERMES_BROKER_ALERT_CHAT_ID` o `TELEGRAM_ADMIN_CHAT_ID` (lo resuelve
 * `notifySalesTeam`). Si ninguna está configurada, no se inventa un chat: el
 * handoff queda sin aviso, igual que hoy, pero ahora por configuración y no por
 * falta de cableado.
 */
import { CommercialCloserService } from '@saasfly/hermes-core';
import type { ExecutiveHandoffSummary } from '@saasfly/hermes-core';
import { sendTelegramTeamMessage } from './telegram-notify';

const brokerAlertSender = {
  sendTelegramAlert: (chatId: string, message: string) => sendTelegramTeamMessage(chatId, message),
};

/** Envía el resumen de handoff al canal de alertas del bróker/equipo comercial. */
export async function notifyBrokerHandoff(handoff: ExecutiveHandoffSummary): Promise<void> {
  await CommercialCloserService.notifySalesTeam(handoff, brokerAlertSender);
}

/**
 * 🧪 Handoff ejecutivo → Telegram del equipo.
 *
 * `notifySalesTeam` existía desde antes pero **nadie le pasaba `sender`**, así que
 * la condición `sender?.sendTelegramAlert` era siempre falsa: un lead de WhatsApp
 * con handoff ejecutivo no avisaba a nadie. El test falla si se vuelve a llamar
 * sin el sender (el caso "sin sender" queda como control negativo).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sent: Array<{ chatId: string; text: string }> = [];

vi.mock('../telegram-notify', () => ({
  sendTelegramTeamMessage: vi.fn(async (chatId: string, text: string) => {
    sent.push({ chatId: String(chatId), text });
    return true;
  }),
}));

const { notifyBrokerHandoff } = await import('../broker-alert');
const { CommercialCloserService } = await import('@saasfly/hermes-core');

const handoff = {
  id: 'handoff-1',
  leadId: 'lead-1',
  leadName: 'Ana Pérez',
  primaryChannel: 'whatsapp' as const,
  contactIdentifier: '5215500000000',
  urgency: 'HIGH' as const,
  opportunity: {
    interestSummary: 'Quiere unidad completa',
    budgetEstimate: '$250,000',
    resolvedObjections: [],
    unresolvedConcerns: [],
  },
  recommendedClosingAngle: 'Cerrar con visita presencial',
  conversationSummary: 'Preguntó por financiamiento.',
  dispatchedAt: new Date().toISOString(),
};

const originalBroker = process.env.HERMES_BROKER_ALERT_CHAT_ID;
const originalAdmin = process.env.TELEGRAM_ADMIN_CHAT_ID;

beforeEach(() => {
  sent.length = 0;
});

afterEach(() => {
  if (originalBroker === undefined) delete process.env.HERMES_BROKER_ALERT_CHAT_ID;
  else process.env.HERMES_BROKER_ALERT_CHAT_ID = originalBroker;
  if (originalAdmin === undefined) delete process.env.TELEGRAM_ADMIN_CHAT_ID;
  else process.env.TELEGRAM_ADMIN_CHAT_ID = originalAdmin;
});

describe('notifyBrokerHandoff', () => {
  it('envía el resumen del handoff al chat de alertas configurado', async () => {
    process.env.HERMES_BROKER_ALERT_CHAT_ID = '798431743';
    delete process.env.TELEGRAM_ADMIN_CHAT_ID;

    await notifyBrokerHandoff(handoff);

    expect(sent).toHaveLength(1);
    expect(sent[0]!.chatId).toBe('798431743');
    expect(sent[0]!.text).toContain('NUEVO LEAD CALIFICADO PARA CIERRE');
    expect(sent[0]!.text).toContain('Ana Pérez');
  });

  it('sin sender no se envía nada (control: el defecto original)', async () => {
    process.env.HERMES_BROKER_ALERT_CHAT_ID = '798431743';

    await CommercialCloserService.notifySalesTeam(handoff);

    expect(sent).toHaveLength(0);
  });

  it('sin chat configurado no inventa destinatario', async () => {
    delete process.env.HERMES_BROKER_ALERT_CHAT_ID;
    delete process.env.TELEGRAM_ADMIN_CHAT_ID;

    await notifyBrokerHandoff(handoff);

    expect(sent).toHaveLength(0);
  });
});

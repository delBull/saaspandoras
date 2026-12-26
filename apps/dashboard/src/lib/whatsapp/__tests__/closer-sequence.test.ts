import { describe, expect, it } from 'vitest';
import {
  WHATSAPP_SERVICE_WINDOW_MS,
  closerFollowupBlockReason,
  isOptOutMessage,
  isWithinWhatsAppServiceWindow,
  normalizeCloserPhone,
  planFollowupsFromInbound,
} from '../closer-sequence';

describe('WhatsApp · secuencia del cerrador', () => {
  describe('normalizeCloserPhone', () => {
    it('deja sólo dígitos', () => {
      expect(normalizeCloserPhone('+52 1 322 137 4392')).toBe('5213221374392');
      expect(normalizeCloserPhone('(322) 137-4392')).toBe('3221374392');
    });

    it('tolera null/undefined', () => {
      expect(normalizeCloserPhone(null)).toBe('');
      expect(normalizeCloserPhone(undefined)).toBe('');
    });
  });

  describe('isOptOutMessage', () => {
    it.each([
      'ALTO',
      'alto.',
      'Stop',
      ' BAJA ',
      'no molestar',
      'No me escribas',
      'NO ME ESCRIBAN MÁS',
      'por favor no me envíes más mensajes',
      'no me manden mensajes por favor',
      'darme de baja',
      'Quiero darme de baja',
      'cancelar mi suscripción',
      'no quiero recibir más mensajes',
      'unsubscribe',
      'opt out',
      'Please stop',
    ])('reconoce "%s" como opt-out', (text) => {
      expect(isOptOutMessage(text)).toBe(true);
    });

    it.each([
      'Hola, quiero información',
      'alto rendimiento',
      '¿cuánto cuesta el plan?',
      'baja temperatura',
      'no me interesa el modelo, pero quiero el dossier',
      '',
      '   ',
      'ALTO'.repeat(30),
    ])('NO trata "%s" como opt-out', (text) => {
      expect(isOptOutMessage(text)).toBe(false);
    });
  });

  describe('planFollowupsFromInbound', () => {
    it('programa dos toques: followUp a +4 h y closeWhatsApp a +20 h', () => {
      const inbound = new Date('2026-12-26T18:00:00.000Z');
      const planned = planFollowupsFromInbound(inbound);

      expect(planned).toHaveLength(2);
      expect(planned[0]).toEqual({
        step: 1,
        templateKey: 'followUp',
        scheduledAt: new Date('2026-12-26T22:00:00.000Z'),
      });
      expect(planned[1]).toEqual({
        step: 2,
        templateKey: 'closeWhatsApp',
        scheduledAt: new Date('2026-12-27T14:00:00.000Z'),
      });
    });

    it('no muta la fecha de entrada', () => {
      const inbound = new Date('2026-12-26T18:00:00.000Z');
      const before = inbound.getTime();
      planFollowupsFromInbound(inbound);
      expect(inbound.getTime()).toBe(before);
    });

    it('ambos toques caen dentro de la ventana de servicio de 24 h', () => {
      const inbound = new Date('2026-12-26T18:00:00.000Z');
      for (const step of planFollowupsFromInbound(inbound)) {
        expect(step.scheduledAt.getTime() - inbound.getTime()).toBeLessThan(WHATSAPP_SERVICE_WINDOW_MS);
        expect(isWithinWhatsAppServiceWindow(inbound, step.scheduledAt)).toBe(true);
      }
    });
  });

  describe('isWithinWhatsAppServiceWindow', () => {
    const inbound = new Date('2026-12-26T12:00:00.000Z');

    it('acepta dentro de las 24 h (Date y string ISO)', () => {
      expect(isWithinWhatsAppServiceWindow(inbound, new Date(inbound.getTime() + 3_600_000))).toBe(true);
      expect(isWithinWhatsAppServiceWindow(inbound.toISOString(), new Date(inbound.getTime() + 3_600_000))).toBe(true);
    });

    it('acepta exactamente el borde de 24 h', () => {
      expect(isWithinWhatsAppServiceWindow(inbound, new Date(inbound.getTime() + WHATSAPP_SERVICE_WINDOW_MS))).toBe(
        true,
      );
    });

    it('rechaza fuera de 24 h', () => {
      expect(
        isWithinWhatsAppServiceWindow(inbound, new Date(inbound.getTime() + WHATSAPP_SERVICE_WINDOW_MS + 1)),
      ).toBe(false);
    });

    it('rechaza fechas futuras, nulas e inválidas', () => {
      expect(isWithinWhatsAppServiceWindow(inbound, new Date(inbound.getTime() - 1))).toBe(false);
      expect(isWithinWhatsAppServiceWindow(null)).toBe(false);
      expect(isWithinWhatsAppServiceWindow(undefined)).toBe(false);
      expect(isWithinWhatsAppServiceWindow('no-es-fecha')).toBe(false);
    });
  });

  describe('closerFollowupBlockReason', () => {
    const open = {
      optedOut: false,
      paused: false,
      handoff: false,
      hasLead: true,
      consent: true,
      closed: false,
      serviceWindowOpen: true,
    };

    it('no bloquea cuando todo está en regla', () => {
      expect(closerFollowupBlockReason(open)).toBeNull();
    });

    it('respeta la prioridad de bloqueos', () => {
      expect(closerFollowupBlockReason({ ...open, optedOut: true, paused: true })).toBe('OPTED_OUT');
      expect(closerFollowupBlockReason({ ...open, paused: true, handoff: true })).toBe('PAUSED_BY_OWNER');
      expect(closerFollowupBlockReason({ ...open, handoff: true, closed: true })).toBe('HUMAN_HANDOFF');
      expect(closerFollowupBlockReason({ ...open, closed: true, hasLead: false })).toBe('LEAD_CLOSED');
      expect(closerFollowupBlockReason({ ...open, hasLead: false, consent: false })).toBe('NO_LEAD');
      expect(closerFollowupBlockReason({ ...open, consent: false, serviceWindowOpen: false })).toBe('NO_CONSENT');
      expect(closerFollowupBlockReason({ ...open, serviceWindowOpen: false })).toBe('WINDOW_EXPIRED');
    });
  });
});

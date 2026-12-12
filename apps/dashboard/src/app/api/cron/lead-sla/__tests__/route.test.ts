/**
 * 🧪 `/api/cron/lead-sla` — el orden "enviar y después marcar".
 *
 * El defecto que cubre: el cron escribía el evento `SLA_ALERT` **antes** de
 * enviar. Si Telegram fallaba, el evento ya existía y la alerta se perdía para
 * siempre (la corrida siguiente la descartaba por el `semantic_hash`).
 *
 * Estos tests fallan si se vuelve a marcar antes de enviar:
 *  - con envío fallido no debe existir `insert into marketing_lead_events`;
 *  - con envío exitoso el insert debe ocurrir **después** del envío.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

/** Orden global de efectos: 'send' | 'insert'. */
const order: string[] = [];

const leads = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Ana',
    phone_number: '5215500000000',
    source: 'widget',
    created_at: new Date(Date.now() - 90 * 60 * 1000).toISOString(),
    slug: 'snarai',
  },
];

/** Resultado del envío que el test controla. */
let deliveredCount = 0;

vi.mock('@/lib/nexus/telegram-notify', () => ({
  notifyTeamTelegram: vi.fn(async () => {
    order.push('send');
    return deliveredCount;
  }),
}));

vi.mock('@/lib/growth/messages', () => ({
  resolveTenantMessages: vi.fn(async () => ({
    firstResponse: 'Hola {{nombre}}',
    followUp: 'x',
    closeWhatsApp: 'y',
    signature: 'z',
  })),
  renderMessage: vi.fn((template: string) => template.replace('{{nombre}}', 'Ana')),
  whatsappLink: vi.fn(() => 'https://wa.me/5215500000000'),
}));

vi.mock('@/lib/content/humanizer-gate', () => ({
  HumanizerBlockedError: class HumanizerBlockedError extends Error {
    terms: string[] = [];
  },
}));

type Handler = (strings: TemplateStringsArray, ...args: unknown[]) => Promise<unknown[]>;

const sqlCalls: string[] = [];
const fakeSql = ((strings: TemplateStringsArray) => {
  const text = strings.join(' ');
  sqlCalls.push(text);
  if (/select[\s\S]*from marketing_leads/i.test(text)) return Promise.resolve(leads);
  if (/insert into marketing_lead_events/i.test(text)) {
    order.push('insert');
    return Promise.resolve([{ id: 'event-1' }]);
  }
  return Promise.resolve([]);
}) as unknown as Handler & {
  json: (value: unknown) => string;
  end: () => Promise<void>;
};
fakeSql.json = (value: unknown) => JSON.stringify(value);
fakeSql.end = async () => {};

vi.mock('postgres', () => ({
  default: () => fakeSql,
}));

const { GET } = await import('../route');

function request() {
  return new NextRequest('http://localhost/api/cron/lead-sla?key=k', {
    headers: { authorization: 'Bearer k' },
  });
}

beforeEach(() => {
  order.length = 0;
  sqlCalls.length = 0;
  deliveredCount = 0;
  process.env.CRON_SECRET = 'k';
  process.env.CONTENT_DATABASE_URL = 'postgres://test/test';
});

afterEach(() => {
  delete process.env.CONTENT_DATABASE_URL;
});

describe('cron/lead-sla — orden enviar → marcar', () => {
  it('si Telegram no entrega nada, NO escribe el evento (la alerta no se pierde)', async () => {
    deliveredCount = 0;

    const res = await GET(request());
    const body = (await res.json()) as { ok: boolean; alerted: number; failed: number };

    expect(body.ok).toBe(true);
    expect(body.alerted).toBe(0);
    expect(body.failed).toBe(1);
    expect(order).toEqual(['send']);
    expect(sqlCalls.some((q) => /insert into marketing_lead_events/i.test(q))).toBe(false);
  });

  it('si Telegram entrega, marca el evento después del envío', async () => {
    deliveredCount = 1;

    const res = await GET(request());
    const body = (await res.json()) as { ok: boolean; alerted: number; failed: number };

    expect(body.alerted).toBe(1);
    expect(body.failed).toBe(0);
    expect(order).toEqual(['send', 'insert']);
  });
});

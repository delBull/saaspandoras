/**
 * 🧪 Cron `growth-followups` — marcador por día.
 *
 * Defecto: el cron avisaba del mismo paso vencido **todos los días** porque no
 * escribía ningún marcador. Ahora escribe `marketing_lead_events` con
 * `semantic_hash = 'followup:<lead>:<día>'` después de un envío exitoso, y los
 * leads con el marcador de hoy quedan fuera. Los tests fallan si el marcador
 * desaparece, si se escribe antes de enviar o si deja de ser diario.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const LEAD_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_LEAD_ID = '33333333-3333-4333-8333-333333333333';

const inserts: Array<Record<string, any>> = [];
/** Filas que devuelve cada consulta, en orden: [due, alreadyNotified]. */
let dueRows: Array<Record<string, unknown>> = [];
let markerRows: Array<{ semanticHash: string | null }> = [];
let insertReturnsRow = true;
let ownerChatResult = true;
let teamResult = 1;

vi.mock('@/lib/nexus/telegram-notify', () => ({
  sendTelegramTeamMessage: vi.fn(async () => ownerChatResult),
  notifyTeamTelegram: vi.fn(async () => teamResult),
}));

vi.mock('@saasfly/db', () => {
  let selectCount = 0;
  const chain: any = {
    from: () => chain,
    leftJoin: () => chain,
    where: () => chain,
    limit: () => Promise.resolve(dueRows),
    // Segunda consulta (marcadores de hoy): termina en `where` sin limit.
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(markerRows).then(resolve, reject),
  };
  return {
    db: {
      select: () => {
        selectCount++;
        // La primera consulta lleva `.limit()`; la segunda se resuelve por `await`.
        return selectCount === 1 ? chain : chain;
      },
      insert: () => ({
        values: (values: Record<string, any>) => {
          inserts.push(values);
          return {
            onConflictDoNothing: () => ({
              returning: async () => (insertReturnsRow ? [{ id: 'event-1' }] : []),
            }),
          };
        },
      }),
    },
  };
});

const { GET } = await import('../route');
const { followupDayKey, followupMarkerHash } = await import('@/lib/marketing/followup-marker');

function request() {
  return new Request('http://localhost/api/cron/growth-followups', {
    headers: { authorization: 'Bearer k' },
  });
}

function lead(overrides: Record<string, unknown> = {}) {
  return {
    id: LEAD_ID,
    name: 'Ana',
    email: 'ana@example.com',
    nextStep: 'Llamar para confirmar visita',
    dueAt: new Date('2026-12-01T10:00:00.000Z'),
    crmStage: 'QUALIFIED',
    projectId: 148,
    ownerCollaboratorId: 7,
    ownerChat: '798431743',
    projectSlug: 'pandoras',
    ...overrides,
  };
}

beforeEach(() => {
  inserts.length = 0;
  dueRows = [lead()];
  markerRows = [];
  insertReturnsRow = true;
  ownerChatResult = true;
  teamResult = 1;
  process.env.CRON_SECRET = 'k';
});

describe('cron/growth-followups — marcador diario', () => {
  it('escribe el marcador del día después de enviar', async () => {
    const res = await GET(request());
    const body = (await res.json()) as { telegramSent: number; day: string };

    expect(body.telegramSent).toBe(1);
    expect(inserts).toHaveLength(1);
    expect(inserts[0]!.type).toBe('FOLLOWUP_ALERT');
    expect(inserts[0]!.leadId).toBe(LEAD_ID);
    expect(inserts[0]!.semanticHash).toBe(`followup:${LEAD_ID}:${body.day}`);
    expect(inserts[0]!.semanticHash).toBe(followupMarkerHash(LEAD_ID, body.day));
  });

  it('el marcador es diario: cambia cuando cambia el día', () => {
    const hoy = followupMarkerHash(LEAD_ID, '2026-12-12');
    const manana = followupMarkerHash(LEAD_ID, '2026-12-13');

    expect(hoy).toBe(`followup:${LEAD_ID}:2026-12-12`);
    expect(hoy).not.toBe(manana);
  });

  it('un lead con el marcador de hoy no vuelve a avisar', async () => {
    const today = followupDayKey();
    markerRows = [{ semanticHash: `followup:${LEAD_ID}:${today}` }];

    const res = await GET(request());
    const body = (await res.json()) as { telegramSent: number; skipped: number };

    expect(body.telegramSent).toBe(0);
    expect(body.skipped).toBe(1);
    expect(inserts).toHaveLength(0);
  });

  it('el marcador de OTRO lead no bloquea a este', async () => {
    const today = followupDayKey();
    markerRows = [{ semanticHash: `followup:${OTHER_LEAD_ID}:${today}` }];

    const res = await GET(request());
    const body = (await res.json()) as { telegramSent: number };

    expect(body.telegramSent).toBe(1);
    expect(inserts).toHaveLength(1);
  });

  it('si no se entrega nada, no escribe marcador (se reintenta)', async () => {
    ownerChatResult = false;

    const res = await GET(request());
    const body = (await res.json()) as { telegramSent: number; failed: number };

    expect(body.telegramSent).toBe(0);
    expect(body.failed).toBe(1);
    expect(inserts).toHaveLength(0);
  });

  it('si el marcador ya existía (conflicto), no cuenta como aviso nuevo', async () => {
    insertReturnsRow = false;

    const res = await GET(request());
    const body = (await res.json()) as { telegramSent: number; skipped: number };

    expect(body.telegramSent).toBe(1);
    expect(body.skipped).toBe(1);
  });

  it('sin responsable usa el aviso al equipo comercial, no inventa un chat', async () => {
    dueRows = [lead({ ownerChat: null, ownerCollaboratorId: null })];

    const res = await GET(request());
    const body = (await res.json()) as { telegramSent: number };

    expect(body.telegramSent).toBe(1);
    expect(inserts).toHaveLength(1);
  });
});

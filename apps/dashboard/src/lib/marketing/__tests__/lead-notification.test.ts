/**
 * 🧪 Aviso de lead — un solo mensaje y el canal del **proyecto** del lead.
 *
 * Contexto: los leads de `snarai` (y de cualquier tenant con webhook propio) no
 * avisaban a nadie porque el único emisor era la acción `NOTIFY_TEAM` del Growth
 * Engine, que se ejecuta dentro de una transacción y cuyo fallo se descarta en
 * silencio. Entre 2026-08-09 y 2026-12-12 hubo 30+ leads y **cero** filas de
 * `NOTIFY_TEAM` en `growth_actions_log`: el aviso nunca salió.
 *
 * Lo que fija este test:
 *  - el canal se resuelve por el **proyecto del lead**, no por un chat fijo;
 *  - un lead produce **exactamente un** mensaje (el dedupe lo da el aviso in-app);
 *  - un lead de un tenant no se publica en el canal de otro;
 *  - la plataforma usa el aviso del equipo, nunca el canal de un tenant.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const projects: Record<number, { id: number; slug: string; title: string; discordWebhookUrl: string | null }> = {
  17: { id: 17, slug: 'snarai', title: "S'Narai", discordWebhookUrl: 'https://discord.com/api/webhooks/17/snarai' },
  186: { id: 186, slug: 'demo-celeste', title: 'Celeste', discordWebhookUrl: null },
  148: { id: 148, slug: 'pandoras', title: 'Pandoras Growth OS', discordWebhookUrl: null },
};

const state = {
  /** ¿El Growth Engine ya publicó `NOTIFY_TEAM` para el lead? */
  engineNotified: false,
};

vi.mock('@/lib/marketing/platform-project', () => ({
  PLATFORM_PROJECT_SLUG: 'pandoras',
  findProjectById: vi.fn(async (id: number) => projects[id] ?? null),
  findProjectBySlug: vi.fn(async (slug: string) =>
    Object.values(projects).find((p) => p.slug === slug) ?? null,
  ),
}));

const notifyLeadCaptured = vi.fn(
  async (_input: Record<string, unknown>): Promise<{ inApp: boolean; webhook: 'SENT' | 'SKIPPED' | 'FAILED' }> => ({
    inApp: true,
    webhook: 'SENT',
  }),
);
const insertTenantNotification = vi.fn(async (_input: Record<string, unknown>) => true);

vi.mock('@saasfly/hermes-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/hermes-core')>();
  return { ...actual, notifyLeadCaptured, insertTenantNotification };
});

const notifyTenantTelegram = vi.fn(async (_org: string, _text: string) => 1);
const notifyTeamTelegram = vi.fn(async (_text: string) => 1);

vi.mock('@/lib/nexus/telegram-notify', () => ({ notifyTenantTelegram, notifyTeamTelegram }));

vi.mock('@saasfly/db-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/db-core')>();
  return {
    ...actual,
    db: {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => (state.engineNotified ? [{ id: 'gal-1' }] : []),
          }),
        }),
      }),
    },
  };
});

const { notifyLeadCreated, buildLeadTelegramText, leadLink } = await import('../lead-notification');

const lead = {
  projectId: 17,
  leadId: 'lead-snarai-1',
  email: 'ana@example.com',
  name: 'Ana',
  origin: 'https://snarai.aztecaz.xyz',
  sourceDetail: 'capture_page',
};

beforeEach(() => {
  state.engineNotified = false;
  notifyLeadCaptured.mockClear();
  notifyLeadCaptured.mockResolvedValue({ inApp: true, webhook: 'SENT' });
  insertTenantNotification.mockClear();
  notifyTenantTelegram.mockClear();
  notifyTeamTelegram.mockClear();
  process.env.NEXT_PUBLIC_APP_URL = 'https://dash.pandoras.finance';
});

describe('notifyLeadCreated — canal por proyecto', () => {
  it('usa el webhook del proyecto del lead y manda un solo mensaje', async () => {
    const result = await notifyLeadCreated(lead);

    expect(result).toMatchObject({ outcome: 'SENT', channel: 'project_webhook', orgSlug: 'snarai' });
    expect(notifyLeadCaptured).toHaveBeenCalledTimes(1);
    expect(notifyLeadCaptured.mock.calls[0]![0]).toMatchObject({
      canonicalOrgId: 'snarai',
      leadId: 'lead-snarai-1',
      projectWebhookUrl: 'https://discord.com/api/webhooks/17/snarai',
      origin: 'https://snarai.aztecaz.xyz',
    });
    // Un solo canal: el genérico del tenant y Telegram no se tocan.
    expect(notifyTenantTelegram).not.toHaveBeenCalled();
    expect(notifyTeamTelegram).not.toHaveBeenCalled();
  });

  it('un lead ya avisado no genera un segundo mensaje', async () => {
    notifyLeadCaptured.mockResolvedValueOnce({ inApp: false, webhook: 'SKIPPED' });

    const result = await notifyLeadCreated({ ...lead, leadId: 'lead-snarai-2' });

    expect(result).toMatchObject({ outcome: 'DUPLICATE', delivered: 0 });
    expect(notifyTenantTelegram).not.toHaveBeenCalled();
    expect(notifyTeamTelegram).not.toHaveBeenCalled();
  });

  it('si el Growth Engine ya avisó, sólo queda el registro in-app', async () => {
    state.engineNotified = true;

    const result = await notifyLeadCreated(lead);

    expect(result).toMatchObject({ outcome: 'SENT', channel: 'growth_engine' });
    expect(insertTenantNotification).toHaveBeenCalledTimes(1);
    expect(insertTenantNotification.mock.calls[0]![0]).toMatchObject({
      tenantId: 'snarai',
      dedupeKey: 'lead:lead-snarai-1',
    });
    // Sin segundo mensaje: el equipo ya lo recibió.
    expect(notifyLeadCaptured).not.toHaveBeenCalled();
  });

  it('sin canal Discord avisa por Telegram de la organización, no del equipo global', async () => {
    notifyLeadCaptured.mockResolvedValueOnce({ inApp: true, webhook: 'SKIPPED' });

    const result = await notifyLeadCreated({ ...lead, projectId: 186, leadId: 'lead-celeste-1' });

    expect(result).toMatchObject({ outcome: 'SENT', channel: 'telegram_tenant', orgSlug: 'demo-celeste' });
    expect(notifyTenantTelegram).toHaveBeenCalledTimes(1);
    expect(notifyTenantTelegram.mock.calls[0]![0]).toBe('demo-celeste');
    expect(notifyTeamTelegram).not.toHaveBeenCalled();
  });

  it('el proyecto de plataforma usa el aviso del equipo', async () => {
    notifyLeadCaptured.mockResolvedValueOnce({ inApp: true, webhook: 'SKIPPED' });

    const result = await notifyLeadCreated({ ...lead, projectId: 148, leadId: 'lead-platform-1' });

    expect(result).toMatchObject({ outcome: 'SENT', channel: 'telegram_team' });
    expect(notifyTeamTelegram).toHaveBeenCalledTimes(1);
    expect(notifyTenantTelegram).not.toHaveBeenCalled();
  });

  it('leads de dos tenants distintos no se mezclan', async () => {
    await notifyLeadCreated({ ...lead, leadId: 'lead-a' });
    await notifyLeadCreated({ ...lead, projectId: 186, leadId: 'lead-b' });

    const orgs = notifyLeadCaptured.mock.calls.map(
      ([input]) => (input as { canonicalOrgId: string }).canonicalOrgId,
    );
    expect(orgs).toEqual(['snarai', 'demo-celeste']);
    // El de Celeste no arrastra el webhook de S'Narai.
    expect(notifyLeadCaptured.mock.calls[1]![0]).toMatchObject({ projectWebhookUrl: null });
  });

  it('un proyecto inexistente no avisa y lo declara', async () => {
    const result = await notifyLeadCreated({ ...lead, projectId: 9999, leadId: 'lead-x' });

    expect(result).toMatchObject({ outcome: 'NO_PROJECT', delivered: 0, orgSlug: null });
    expect(notifyLeadCaptured).not.toHaveBeenCalled();
    expect(notifyTenantTelegram).not.toHaveBeenCalled();
    expect(notifyTeamTelegram).not.toHaveBeenCalled();
  });

  it('el texto del aviso lleva enlace al lead, su organización y su origen', () => {
    const text = buildLeadTelegramText({ ...lead, orgSlug: 'snarai' });

    expect(text).toContain('snarai');
    expect(text).toContain('lead-snarai-1');
    expect(text).toContain('snarai.aztecaz.xyz');
    expect(text).toContain(leadLink('snarai'));
  });
});

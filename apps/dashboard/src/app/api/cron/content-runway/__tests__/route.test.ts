import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrgRunway } from '@/lib/content/runway';

const collectContentRunway = vi.fn();
const ensureRunwayAlertsSchema = vi.fn();
const findDueRunwayAlerts = vi.fn();
const recordRunwayAlerts = vi.fn();
const hasWeeklyDigestBeenSent = vi.fn();
const recordWeeklyDigest = vi.fn();
const shouldSendWeeklyDigest = vi.fn();
const cdmxNowParts = vi.fn();
const notifyTeamTelegram = vi.fn();
const notifyTenant = vi.fn();
const ensureRunwayTasks = vi.fn();
const sendEmail = vi.fn();

vi.mock('@/lib/content/runway', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/content/runway')>();
  return { ...actual, collectContentRunway: (...args: any[]) => collectContentRunway(...args) };
});
vi.mock('@/lib/content/runway-alerts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/content/runway-alerts')>();
  return {
    ...actual,
    ensureRunwayAlertsSchema: (...args: any[]) => ensureRunwayAlertsSchema(...args),
    findDueRunwayAlerts: (...args: any[]) => findDueRunwayAlerts(...args),
    recordRunwayAlerts: (...args: any[]) => recordRunwayAlerts(...args),
    hasWeeklyDigestBeenSent: (...args: any[]) => hasWeeklyDigestBeenSent(...args),
    recordWeeklyDigest: (...args: any[]) => recordWeeklyDigest(...args),
    shouldSendWeeklyDigest: (...args: any[]) => shouldSendWeeklyDigest(...args),
    cdmxNowParts: (...args: any[]) => cdmxNowParts(...args),
  };
});
vi.mock('@/lib/nexus/telegram-notify', () => ({
  notifyTeamTelegram: (...args: any[]) => notifyTeamTelegram(...args),
  notifyTenantTelegram: vi.fn(async () => 1),
}));
vi.mock('@/lib/marketing/launches', () => ({
  notifyTenant: (...args: any[]) => notifyTenant(...args),
}));
vi.mock('@/lib/content/runway-tasks', () => ({
  ensureRunwayTasks: (...args: any[]) => ensureRunwayTasks(...args),
}));
vi.mock('@/lib/email/client', () => ({
  sendEmail: (...args: any[]) => sendEmail(...args),
}));

import { GET } from '../route';

const runway: OrgRunway = {
  org: 'snarai',
  highestLevel: 'critical',
  channels: [
    {
      channel: 'blog',
      label: 'Blog',
      level: 'critical',
      pieces: 0,
      daysRunway: 0,
      warningDays: 7,
      criticalDays: 3,
      detail: '0 borradores listos en el blog.',
      action: 'Escribe o programa nuevos posts del blog.',
    },
  ],
  alerts: [
    {
      channel: 'blog',
      label: 'Blog',
      level: 'critical',
      pieces: 0,
      daysRunway: 0,
      warningDays: 7,
      criticalDays: 3,
      detail: '0 borradores listos en el blog.',
      action: 'Escribe o programa nuevos posts del blog.',
    },
  ],
  recommendations: ['Aplicar por adelantado: produce la siguiente tanda (8 piezas).'],
};

function request(url = 'https://dash.pandoras.finance/api/cron/content-runway', auth?: string) {
  return new Request(url, { headers: auth ? { authorization: auth } : {} });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('CRON_SECRET', 'cron-test');
  vi.stubEnv('ADMIN_EMAILS', 'ops@example.com, marco@example.com');
  collectContentRunway.mockResolvedValue([runway]);
  ensureRunwayAlertsSchema.mockResolvedValue(undefined);
  findDueRunwayAlerts.mockResolvedValue([
    { org: 'snarai', dueChannels: runway.alerts, highestLevel: 'critical' },
  ]);
  recordRunwayAlerts.mockResolvedValue(undefined);
  hasWeeklyDigestBeenSent.mockResolvedValue(false);
  recordWeeklyDigest.mockResolvedValue(undefined);
  shouldSendWeeklyDigest.mockReturnValue(false);
  cdmxNowParts.mockReturnValue({ dateKey: '2026-12-26', weekday: 'Sat', hour: 8, label: '2026-12-26' });
  notifyTeamTelegram.mockResolvedValue(1);
  notifyTenant.mockResolvedValue(1);
  ensureRunwayTasks.mockResolvedValue({ created: 1, skipped: 0 });
  sendEmail.mockResolvedValue({ success: true, id: 'email-1' });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('cron content-runway', () => {
  it('falla cerrado sin CRON_SECRET o con auth incorrecta', async () => {
    vi.stubEnv('CRON_SECRET', '');
    expect((await GET(request())).status).toBe(503);
    vi.stubEnv('CRON_SECRET', 'cron-test');
    expect((await GET(request(undefined, 'Bearer nope'))).status).toBe(401);
    expect(collectContentRunway).not.toHaveBeenCalled();
  });

  it('dry-run no escribe, no notifica ni manda correo', async () => {
    const res = await GET(
      request('https://dash.pandoras.finance/api/cron/content-runway?dry=1', 'Bearer cron-test'),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      ok: true,
      dryRun: true,
      alertsDue: 1,
      alertsSent: 0,
    });
    expect(ensureRunwayAlertsSchema).not.toHaveBeenCalled();
    expect(notifyTeamTelegram).not.toHaveBeenCalled();
    expect(notifyTenant).not.toHaveBeenCalled();
    expect(recordRunwayAlerts).not.toHaveBeenCalled();
  });

  it('envía la alerta al canal del tenant, registra dedupe y reporta fallo si no entrega', async () => {
    const res = await GET(request(undefined, 'Bearer cron-test'));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ alertsSent: 1, results: [{ org: 'snarai', sent: true }] });
    expect(notifyTenant).toHaveBeenCalledTimes(1);
    const [org, text] = notifyTenant.mock.calls[0]!;
    expect(org).toBe('snarai');
    expect(text).toContain('Radar de contenido');
    expect(text).toContain('Recomendaciones');
    expect(recordRunwayAlerts).toHaveBeenCalledWith(
      expect.objectContaining({ org: 'snarai', channels: runway.alerts }),
    );
    expect(ensureRunwayTasks).toHaveBeenCalledTimes(1);

    vi.clearAllMocks();
    notifyTenant.mockResolvedValue(0);
    findDueRunwayAlerts.mockResolvedValue([
      { org: 'snarai', dueChannels: runway.alerts, highestLevel: 'critical' },
    ]);
    const failed = await GET(request(undefined, 'Bearer cron-test'));
    expect(await failed.json()).toMatchObject({
      alertsSent: 0,
      results: [{ org: 'snarai', sent: false, error: 'TENANT_CHANNEL_NOT_DELIVERED' }],
    });
    expect(recordRunwayAlerts).not.toHaveBeenCalled();
  });

  it('manda el digest semanal por correo una sola vez cuando toca', async () => {
    shouldSendWeeklyDigest.mockReturnValue(true);
    const res = await GET(request(undefined, 'Bearer cron-test'));
    expect(await res.json()).toMatchObject({ weekly: { attempted: true, sent: true, reason: null } });
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ['ops@example.com', 'marco@example.com'],
        subject: 'Radar de contenido — 2026-12-26',
      }),
    );
    expect(recordWeeklyDigest).toHaveBeenCalledWith(
      expect.objectContaining({ dateKey: '2026-12-26', orgCount: 1 }),
    );

    vi.clearAllMocks();
    shouldSendWeeklyDigest.mockReturnValue(true);
    hasWeeklyDigestBeenSent.mockResolvedValue(true);
    const again = await GET(request(undefined, 'Bearer cron-test'));
    expect(await again.json()).toMatchObject({ weekly: { attempted: false, sent: false, reason: 'ALREADY_SENT' } });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('si el correo falla no marca el digest como enviado', async () => {
    shouldSendWeeklyDigest.mockReturnValue(true);
    sendEmail.mockRejectedValue(new Error('Resend caído'));
    const res = await GET(request(undefined, 'Bearer cron-test'));
    const body = await res.json();
    expect(body).toMatchObject({ weekly: { attempted: true, sent: false } });
    expect(body.weekly.reason).toContain('EMAIL_ERROR');
    expect(recordWeeklyDigest).not.toHaveBeenCalled();
  });
});

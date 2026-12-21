/**
 * Chequeo de servicios críticos para alertas operativas (#8).
 *
 * No confunde "no medido" con "caído": cada sonda declara su URL y cómo se
 * valida la respuesta. Cualquier timeout, error de red o payload inesperado
 * cuenta como fallo, y la alerta se envía por el mismo canal de operación que
 * el resto de avisos (`notifyTenant` → Discord de Pandora's / Telegram).
 */

export type ServiceProbe = {
  name: string;
  url: string;
  /** Códigos HTTP aceptados. Por defecto 200. */
  expectedStatuses?: number[];
  /** Validación adicional del JSON cuando el endpoint responde JSON. */
  validate?: (payload: unknown) => boolean;
};

export type ServiceCheckResult = {
  name: string;
  url: string;
  ok: boolean;
  status?: number;
  latencyMs: number;
  error?: string;
};

export const DEFAULT_SERVICE_PROBES: ServiceProbe[] = [
  {
    name: 'dashboard_hermes_health',
    url: 'https://dash.pandoras.finance/api/health/hermes',
    expectedStatuses: [200],
    validate: (payload) => {
      const overall = (payload as { overall?: unknown } | null)?.overall;
      return overall === 'healthy' || overall === 'degraded';
    },
  },
  {
    name: 'dashboard_hermes_v1_health',
    url: 'https://dash.pandoras.finance/api/v1/hermes/health',
    expectedStatuses: [200],
    validate: (payload) => (payload as { ok?: unknown } | null)?.ok === true,
  },
  {
    name: 'marketing_site',
    url: 'https://pandoras.finance/es/pre',
    expectedStatuses: [200],
  },
];

export async function checkServiceProbe(
  probe: ServiceProbe,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 8000,
): Promise<ServiceCheckResult> {
  const started = Date.now();
  try {
    const response = await fetchImpl(probe.url, {
      method: 'GET',
      headers: { accept: 'application/json,text/html;q=0.8' },
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });
    const latencyMs = Date.now() - started;
    const expected = probe.expectedStatuses ?? [200];
    if (!expected.includes(response.status)) {
      return {
        name: probe.name,
        url: probe.url,
        ok: false,
        status: response.status,
        latencyMs,
        error: `HTTP ${response.status}`,
      };
    }
    if (probe.validate) {
      const payload = await response.json().catch(() => null);
      if (!probe.validate(payload)) {
        return {
          name: probe.name,
          url: probe.url,
          ok: false,
          status: response.status,
          latencyMs,
          error: 'respuesta inesperada',
        };
      }
    }
    return { name: probe.name, url: probe.url, ok: true, status: response.status, latencyMs };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error de red';
    return {
      name: probe.name,
      url: probe.url,
      ok: false,
      latencyMs: Date.now() - started,
      error: message.slice(0, 160),
    };
  }
}

export function buildServiceFailureText(
  failures: ServiceCheckResult[],
  checkedAt = new Date(),
): string {
  const lines = [
    '<b>Servicio caído</b>',
    ...failures.map(
      (item) =>
        `• <b>${item.name}</b>: ${item.status ? `HTTP ${item.status}` : item.error ?? 'sin respuesta'}`,
    ),
    '',
    `Comprobado: ${checkedAt.toISOString()}`,
    'Revisar Vercel/Railway y logs del endpoint; el siguiente intento es en 15 min.',
  ];
  return lines.join('\n');
}

export function buildServiceRecoveryText(
  recovered: ServiceCheckResult[],
  checkedAt = new Date(),
): string {
  const lines = [
    '<b>Servicio recuperado</b>',
    ...recovered.map((item) => `• <b>${item.name}</b>: ${item.status ?? 200} en ${item.latencyMs} ms`),
    '',
    `Comprobado: ${checkedAt.toISOString()}`,
  ];
  return lines.join('\n');
}

/** Estado previo por servicio para no repetir la misma alerta cada tick. */
export type ServiceAlertState = {
  name: string;
  status: 'up' | 'down';
  lastAlertAt: Date | null;
};

export function shouldSendFailureAlert(
  previous: ServiceAlertState | undefined,
  now = new Date(),
  cooldownMinutes = 60,
): boolean {
  if (!previous || previous.status !== 'down' || !previous.lastAlertAt) return true;
  return now.getTime() - previous.lastAlertAt.getTime() >= cooldownMinutes * 60_000;
}

export function shouldSendRecoveryAlert(previous: ServiceAlertState | undefined): boolean {
  return previous?.status === 'down';
}

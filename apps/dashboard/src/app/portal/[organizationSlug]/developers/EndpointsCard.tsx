'use client';

import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

type EndpointRow = {
  method: string;
  path: string;
  auth: 'secret' | 'public' | 'portal';
  capability: string;
  descEs: string;
  descEn: string;
};

const ENDPOINTS: EndpointRow[] = [
  {
    method: 'POST',
    path: '/api/v1/integrations/events',
    auth: 'secret',
    capability: 'events:write',
    descEs: 'Ingesta de eventos al Event Spine con idempotencia, scope de proyecto y cuota.',
    descEn: 'Event ingestion to the Event Spine with idempotency, project scope and quota.',
  },
  {
    method: 'GET',
    path: '/api/v1/leads/status?leadId=|email=',
    auth: 'secret',
    capability: 'events:write',
    descEs: 'Consulta el estado de un lead del tenant (sólo del proyecto de la llave).',
    descEn: 'Read a tenant lead status (only within the key project’s scope).',
  },
  {
    method: 'POST',
    path: '/api/v1/webhooks/test',
    auth: 'secret',
    capability: 'events:write',
    descEs: 'Envía un ping firmado al callbackUrl configurado (Anti-SSRF).',
    descEn: 'Send a signed ping to the configured callbackUrl (Anti-SSRF).',
  },
  {
    method: 'GET',
    path: '/api/v1/dev/logs?limit=20',
    auth: 'secret',
    capability: 'events:write',
    descEs: 'Historial de eventos y entregas de webhooks de la llave.',
    descEn: 'Webhook events and delivery history for the key.',
  },
  {
    method: 'GET',
    path: '/api/v1/dev/usage',
    auth: 'secret',
    capability: 'events:write',
    descEs: 'Consumo mensual, rate limit y plan efectivo del tenant.',
    descEn: 'Monthly usage, rate limit and effective tenant plan.',
  },
  {
    method: 'POST',
    path: '/api/v1/marketing/leads/register',
    auth: 'public',
    capability: 'intake:write',
    descEs: 'Captura de leads desde landing (x-api-key o Bearer; respeta el proyecto).',
    descEn: 'Landing lead intake (x-api-key or Bearer; respects project scope).',
  },
  {
    method: 'POST',
    path: '/api/v1/hermes/intake/webhook',
    auth: 'public',
    capability: 'intake:write',
    descEs: 'Endpoint del SDK de intake Hermes (llave pública del snippet web).',
    descEn: 'Hermes intake SDK endpoint (public key from the web snippet).',
  },
  {
    method: 'GET/PUT',
    path: '/api/v1/tenant/{slug}/notification-channels',
    auth: 'portal',
    capability: 'channels.read/write',
    descEs: 'Canales de aviso del tenant; usa la cookie de sesión del portal, no API key.',
    descEn: 'Tenant notification channels; uses the portal session cookie, not an API key.',
  },
  {
    method: 'GET/POST',
    path: '/api/v1/tenant/{slug}/media-assets',
    auth: 'portal',
    capability: 'channels.write',
    descEs: 'Biblioteca de medios del tenant; requiere sesión del portal.',
    descEn: 'Tenant media library; requires a portal session.',
  },
];

const AUTH_LABEL: Record<EndpointRow['auth'], { es: string; en: string; tone: string }> = {
  secret: {
    es: 'sk_ (servidor)',
    en: 'sk_ (server)',
    tone: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  },
  public: {
    es: 'pk_ (pública)',
    en: 'pk_ (public)',
    tone: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  },
  portal: {
    es: 'Sesión de portal',
    en: 'Portal session',
    tone: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
  },
};

export function EndpointsCard({ organizationSlug = '{slug}' }: { organizationSlug?: string }) {
  const { tr } = usePortalI18n();
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-6 min-w-0 max-w-full overflow-hidden">
      <p className="text-[10px] font-mono uppercase tracking-[0.25em] text-zinc-400">
        {tr('Developer Hub del tenant', 'Tenant Developer Hub')}
      </p>
      <h2 className="mt-2 text-lg font-semibold text-white">
        {tr('Endpoints y autenticación', 'Endpoints & authentication')}
      </h2>
      <p className="mt-2 max-w-3xl text-[12px] leading-relaxed text-zinc-400">
        {tr(
          'Cada ruta resuelve la organización/proyecto en servidor. Las llaves secretas (sk_) van sólo en tu backend; las públicas (pk_) sólo sirven para intake. El slug es contexto de ruta, no autoridad.',
          'Every route resolves the organization/project server-side. Secret keys (sk_) are server-only; public keys (pk_) are for intake only. The slug is route context, not authority.',
        )}
      </p>

      <div className="mt-4 grid gap-3 md:grid-cols-2 min-w-0">
        <div className="rounded-xl border border-white/10 bg-black/30 p-4 min-w-0">
          <p className="text-[10px] font-mono uppercase tracking-widest text-emerald-300">
            {tr('Base y autenticación', 'Base & authentication')}
          </p>
          <pre tabIndex={0} className="mt-2 overflow-x-auto text-[11px] leading-relaxed text-zinc-300"><code>{`Base URL:
https://dash.pandoras.finance

Authorization: Bearer <sk_test_... | sk_live_...>
Content-Type: application/json`}</code></pre>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/30 p-4 min-w-0">
          <p className="text-[10px] font-mono uppercase tracking-widest text-amber-300">
            {tr('Ejemplo rápido', 'Quick example')}
          </p>
          <pre tabIndex={0} className="mt-2 overflow-x-auto text-[11px] leading-relaxed text-zinc-300"><code>{`curl -X POST \\
  "https://dash.pandoras.finance/api/v1/integrations/events" \\
  -H "Authorization: Bearer sk_test_..." \\
  -H "Content-Type: application/json" \\
  -d '{"eventId":"evt_1","eventType":"lead.new","payload":{}}'`}</code></pre>
          <p className="mt-2 text-[11px] text-zinc-400">
            {tr('Documentación ampliada:', 'Extended documentation:')}{' '}
            <a href="/developers/docs" className="text-emerald-300 underline">/developers/docs</a>.
          </p>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-white/10 max-w-full">
        <table className="w-full min-w-[680px] text-left">
          <thead className="bg-white/[0.03] text-[10px] font-mono uppercase tracking-widest text-zinc-400">
            <tr>
              <th className="px-3 py-2">{tr('Método', 'Method')}</th>
              <th className="px-3 py-2">{tr('Ruta', 'Path')}</th>
              <th className="px-3 py-2">{tr('Auth', 'Auth')}</th>
              <th className="px-3 py-2">{tr('Qué hace', 'What it does')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {ENDPOINTS.map((endpoint) => {
              const auth = AUTH_LABEL[endpoint.auth];
              return (
                <tr key={`${endpoint.method}-${endpoint.path}`} className="text-[11px] text-zinc-300">
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-[10px] text-emerald-300">
                    {endpoint.method}
                  </td>
                  <td className="px-3 py-2 font-mono text-[10px] text-zinc-400">
                    {endpoint.path.replace('{slug}', organizationSlug)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-[9px] ${auth.tone}`}>
                      {tr(auth.es, auth.en)}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-zinc-400">
                    {tr(endpoint.descEs, endpoint.descEn)}
                    <span className="block font-mono text-[9px] text-zinc-600">{endpoint.capability}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

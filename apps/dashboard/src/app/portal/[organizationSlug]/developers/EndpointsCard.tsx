/**
 * 📚 Endpoints del tenant (Developer Hub)
 *
 * Lista corta de los endpoints que el tenant puede usar hoy. La organización
 * viaja en el path y **el servidor la valida contra la sesión**: un tenant no
 * puede operar sobre otro aunque cambie el slug.
 *
 * Se mantiene a mano a propósito: es documentación operativa, no un registro
 * automático que pueda desincronizarse del código.
 */
'use client';

import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

const ENDPOINTS = [
  {
    method: 'GET',
    path: '/api/v1/tenant/{slug}/notification-channels',
    descEs: 'Canales de aviso (leads, aprobaciones, alertas).',
    descEn: 'Notification channels (leads, approvals, alerts).',
  },
  {
    method: 'PUT',
    path: '/api/v1/tenant/{slug}/notification-channels',
    descEs: 'Conecta el webhook de Discord del tenant.',
    descEn: 'Connect the tenant Discord webhook.',
  },
  {
    method: 'GET',
    path: '/api/v1/tenant/{slug}/media-assets',
    descEs: 'Biblioteca de medios: imágenes con URL pública.',
    descEn: 'Media library: images with a public URL.',
  },
  {
    method: 'POST',
    path: '/api/v1/tenant/{slug}/media-assets',
    descEs: 'Sube una imagen (multipart, JPG/PNG/WebP ≤ 8 MB).',
    descEn: 'Upload an image (multipart, JPG/PNG/WebP ≤ 8 MB).',
  },
  {
    method: 'POST',
    path: '/api/v1/hermes/media/render?organizationSlug={slug}',
    descEs: 'Genera una pieza con las plantillas (cover/statement/levels/cta).',
    descEn: 'Render a piece using the templates (cover/statement/levels/cta).',
  },
  {
    method: 'PATCH',
    path: '/api/v1/nexus/approvals',
    descEs: 'Resuelve una aprobación (sesión de portal del owner o admin de plataforma).',
    descEn: 'Resolve an approval (owner portal session or platform admin).',
  },
];

export function EndpointsCard({ organizationSlug = "{slug}" }: { organizationSlug?: string }) {
  const { tr } = usePortalI18n();
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-6 min-w-0 max-w-full overflow-hidden">
      <p className="text-[10px] font-mono uppercase tracking-[0.25em] text-zinc-400">
        {tr('Developer Hub del tenant', 'Tenant Developer Hub')}
      </p>
      <h2 className="mt-2 text-lg font-semibold text-white">
        {tr('Endpoints y conexión', 'Endpoints & connection')}
      </h2>
      <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-zinc-400">
        {tr(
          'Todas las rutas resuelven la organización en el servidor desde la sesión (o la API key del tenant). El {slug} es contexto de ruta, no autoridad. Este hub es del cliente; el Developer Hub de Nexus es operación interna y no se comparte.',
          'All routes resolve the organization server-side from the session (or the tenant API key). The {slug} is route context, not authority. This hub belongs to the client; the Nexus Developer Hub is internal operations and is not shared.',
        )}
      </p>

      <div className="mt-4 grid gap-3 md:grid-cols-2 min-w-0">
        <div className="rounded-xl border border-white/10 bg-black/30 p-4 min-w-0">
          <p className="text-[10px] font-mono uppercase tracking-widest text-emerald-300">
            {tr('Base y autenticación', 'Base & authentication')}
          </p>
          <pre tabIndex={0} className="mt-2 overflow-x-auto text-[11px] leading-relaxed text-zinc-300"><code>{`Base URL:
https://dash.pandoras.finance

Authorization: Bearer <tu_api_key>
Content-Type: application/json`}</code></pre>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/30 p-4 min-w-0">
          <p className="text-[10px] font-mono uppercase tracking-widest text-amber-300">
            {tr('Ejemplo rápido', 'Quick example')}
          </p>
          <pre tabIndex={0} className="mt-2 overflow-x-auto text-[11px] leading-relaxed text-zinc-300"><code>{`curl -X GET \\
  "https://dash.pandoras.finance/api/v1/tenant/${organizationSlug}/media-assets" \\
  -H "Authorization: Bearer <tu_api_key>"`}</code></pre>
          <p className="mt-2 text-[11px] text-zinc-400">
            {tr(
              'Genera y revoca API keys arriba. No expongas llaves secretas en el frontend. Documentación ampliada:',
              'Generate and revoke API keys above. Do not expose secret keys in the frontend. Extended documentation:',
            )}{' '}
            <a href="/developers/docs" className="text-emerald-300 underline">/developers/docs</a>.
          </p>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-white/10 max-w-full">
        <table className="w-full min-w-[560px] text-left">
          <thead className="bg-white/[0.03] text-[10px] font-mono uppercase tracking-widest text-zinc-400">
            <tr>
              <th className="px-3 py-2">{tr('Método', 'Method')}</th>
              <th className="px-3 py-2">{tr('Ruta', 'Path')}</th>
              <th className="px-3 py-2">{tr('Qué hace', 'What it does')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {ENDPOINTS.map((endpoint) => (
              <tr key={`${endpoint.method}-${endpoint.path}`} className="text-[11px] text-zinc-300">
                <td className="whitespace-nowrap px-3 py-2 font-mono text-[10px] text-emerald-300">
                  {endpoint.method}
                </td>
                <td className="px-3 py-2 font-mono text-[10px] text-zinc-400">{endpoint.path}</td>
                <td className="px-3 py-2 text-zinc-400">{tr(endpoint.descEs, endpoint.descEn)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

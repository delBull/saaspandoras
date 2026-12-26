import React from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, KeyRound, Terminal, Webhook } from 'lucide-react';

export const metadata = {
  title: "API Docs · Pandora's Growth OS",
  description:
    'Referencia de autenticación, Event Spine, leads, webhooks, logs y cuota para tenants con DEV_ACCESS.',
};

const SECTIONS = [
  { id: 'auth', label: 'Autenticación' },
  { id: 'keys', label: 'Llaves y entornos' },
  { id: 'events', label: 'Event Spine' },
  { id: 'leads', label: 'Leads e intake web' },
  { id: 'webhooks', label: 'Webhooks' },
  { id: 'logs', label: 'Logs y consumo' },
  { id: 'errors', label: 'Errores' },
];

function CodeBlock({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-xl border border-white/10 bg-black/50 p-4 text-[12px] leading-relaxed text-zinc-300">
      <code>{children}</code>
    </pre>
  );
}

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-zinc-950 font-sans text-zinc-300">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 md:flex-row sm:px-6">
        <aside className="w-full shrink-0 md:sticky md:top-8 md:h-fit md:w-64">
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <Link
              href="/developers"
              className="inline-flex min-h-[44px] items-center gap-2 text-xs font-semibold uppercase tracking-widest text-zinc-400 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" /> Volver al hub
            </Link>
            <div className="mt-3 mb-4 flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-500/30 bg-indigo-500/20">
                <BookOpen className="h-4 w-4 text-indigo-300" />
              </div>
              <h1 className="text-lg font-bold text-white">API Docs</h1>
            </div>
            <nav className="flex flex-wrap gap-1 md:flex-col">
              {SECTIONS.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="flex min-h-[40px] items-center rounded-lg px-3 text-sm text-zinc-400 transition hover:bg-white/5 hover:text-white"
                >
                  {section.label}
                </a>
              ))}
            </nav>
            <div className="mt-4 border-t border-white/10 pt-4">
              <p className="text-[11px] leading-relaxed text-zinc-500">
                Las llaves se crean y revocan en{' '}
                <code className="font-mono text-zinc-300">/portal/&lt;slug&gt;/developers</code>.
              </p>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 space-y-12 pb-24">
          <section id="auth" className="space-y-4 scroll-mt-8">
            <h2 className="flex items-center gap-2 text-3xl font-bold tracking-tight text-white">
              <KeyRound className="h-6 w-6 text-indigo-300" /> Autenticación
            </h2>
            <p className="leading-relaxed text-zinc-400">
              Todas las rutas server-to-server requieren una llave secreta del tenant en{' '}
              <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-white">
                Authorization: Bearer sk_test_... | sk_live_...
              </code>
              . Cada llave está ligada a un proyecto y entorno (staging/production); no puede operar
              sobre otro tenant.
            </p>
            <CodeBlock>{`Base URL: https://dash.pandoras.finance

Authorization: Bearer sk_live_<...>
Content-Type: application/json`}</CodeBlock>
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-200">
              Las llaves públicas (<code className="font-mono">pk_...</code>) son sólo para intake
              web. No pueden leer leads, escribir eventos ni probar webhooks: el servidor responde
              <code className="font-mono"> FORBIDDEN_KEY_TYPE</code>.
            </div>
          </section>

          <section id="keys" className="space-y-4 scroll-mt-8">
            <h2 className="text-2xl font-bold text-white">Llaves y entornos</h2>
            <ul className="list-inside list-disc space-y-2 text-sm leading-relaxed text-zinc-400">
              <li>
                <strong className="text-zinc-200">sk_test_</strong>: entorno staging/sandbox; cuota
                de pruebas. Disponible al activar DEV_ACCESS en sandbox.
              </li>
              <li>
                <strong className="text-zinc-200">sk_live_</strong>: entorno production; requiere
                plan comercial activo (Starter, Growth o Enterprise). Emitir la primera llave live
                activa el entorno live del proyecto.
              </li>
              <li>
                <strong className="text-zinc-200">pk_</strong>: llave pública de intake web (snippet
                de captura); segura en frontend.
              </li>
              <li>
                El secreto se muestra <strong className="text-zinc-200">una sola vez</strong>. Si se
                pierde, revoca la llave y crea otra.
              </li>
            </ul>
          </section>

          <section id="events" className="space-y-4 scroll-mt-8">
            <h2 className="flex items-center gap-2 text-2xl font-bold text-white">
              <Terminal className="h-5 w-5 text-emerald-300" /> Event Spine
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-md bg-emerald-500/20 px-2 py-1 font-mono text-xs font-bold text-emerald-300">
                POST
              </span>
              <code className="text-sm text-white">/api/v1/integrations/events</code>
            </div>
            <p className="text-sm leading-relaxed text-zinc-400">
              Requiere capability <code className="font-mono text-zinc-200">events:write</code>. El
              evento se valida con Zod, se acota al proyecto de la llave (si mandas otro{' '}
              <code className="font-mono">projectId</code> responde 403) y es idempotente por{' '}
              <code className="font-mono">eventId</code>. Cada llamada descuenta cuota y rate limit.
            </p>
            <CodeBlock>{`{
  "eventId": "evt_01J...",
  "eventType": "lead.new",
  "source": { "system": "mi-app", "channel": "web" },
  "occurredAt": "2026-12-26T12:00:00Z",
  "correlationId": "corr_123",
  "identity": { "email": "persona@dominio.com" },
  "attribution": { "utm_source": "linkedin" },
  "payload": { "plan": "starter" }
}`}</CodeBlock>
            <p className="text-xs text-zinc-500">
              <code className="font-mono">eventId</code>, <code className="font-mono">eventType</code>,{' '}
              <code className="font-mono">source.system</code>,{' '}
              <code className="font-mono">occurredAt</code> y{' '}
              <code className="font-mono">correlationId</code> son obligatorios.
            </p>
          </section>

          <section id="leads" className="space-y-4 scroll-mt-8">
            <h2 className="text-2xl font-bold text-white">Leads e intake web</h2>
            <div className="space-y-3 text-sm leading-relaxed text-zinc-400">
              <p>
                <span className="mr-2 rounded-md bg-blue-500/20 px-2 py-1 font-mono text-xs font-bold text-blue-300">GET</span>
                <code className="text-white">/api/v1/leads/status?leadId=&lt;id&gt;</code> o{' '}
                <code className="text-white">?email=&lt;email&gt;</code> — requiere{' '}
                <code className="font-mono">events:write</code>; devuelve sólo leads del proyecto de
                la llave.
              </p>
              <p>
                <span className="mr-2 rounded-md bg-emerald-500/20 px-2 py-1 font-mono text-xs font-bold text-emerald-300">POST</span>
                <code className="text-white">/api/v1/marketing/leads/register</code> — captura de
                leads desde landing; acepta <code className="font-mono">x-api-key</code> o Bearer y
                respeta el proyecto de la llave. Incluye <code className="font-mono">email</code> o
                teléfono y <code className="font-mono">consent</code>.
              </p>
              <p>
                <span className="mr-2 rounded-md bg-emerald-500/20 px-2 py-1 font-mono text-xs font-bold text-emerald-300">POST</span>
                <code className="text-white">/api/v1/hermes/intake/webhook</code> — endpoint del
                SDK de intake (<code className="font-mono">public/js/hermes-intake.js</code>); se
                usa con la llave pública del snippet web y acepta{' '}
                <code className="font-mono">email</code> o <code className="font-mono">phone</code>.
              </p>
            </div>
            <CodeBlock>{`<script>
  window.PandorasConfig = {
    projectId: '<projectId>',
    apiKey: 'pk_live_<...>'
  };
</script>
<script src="https://dash.pandoras.finance/js/hermes-intake.js" async></script>`}</CodeBlock>
          </section>

          <section id="webhooks" className="space-y-4 scroll-mt-8">
            <h2 className="flex items-center gap-2 text-2xl font-bold text-white">
              <Webhook className="h-5 w-5 text-sky-300" /> Webhooks
            </h2>
            <p className="text-sm leading-relaxed text-zinc-400">
              Configura la URL receptora desde el hub del portal (por entorno). El servidor valida
              anti-SSRF (sin IPs privadas/metadata; HTTPS en producción), firma cada entrega con
              HMAC-SHA256 y reintenta con backoff exponencial hasta 5 reintentos antes de DLQ.
            </p>
            <CodeBlock>{`POST <tu_callback_url>
Content-Type: application/json

x-core-signature: sha256=<hex HMAC-SHA256(whsec_..., rawRequestBody)>
x-core-event-id: <uuid>
x-core-version: v1
x-core-timestamp: <unix_seconds>

{
  "id": "<uuid>",
  "type": "lead.new",
  "version": "v1",
  "timestamp": 1798300000,
  "data": { "...": "payload del evento" }
}`}</CodeBlock>
            <p className="text-sm leading-relaxed text-zinc-400">
              Prueba desde el hub con <strong className="text-zinc-200">Enviar ping firmado</strong>{' '}
              o directamente:{' '}
              <code className="font-mono text-zinc-200">POST /api/v1/webhooks/test</code> con tu
              llave secreta. El secreto HMAC (<code className="font-mono">whsec_...</code>) se
              muestra una sola vez al generarlo o rotarlo y se guarda cifrado.
            </p>
            <div className="rounded-xl border border-white/10 bg-black/30 p-4 text-xs leading-relaxed text-zinc-400">
              Verificación en Node:
              <CodeBlock>{`import { createHmac, timingSafeEqual } from 'node:crypto';

const expected = 'sha256=' + createHmac('sha256', process.env.PANDORAS_WEBHOOK_SECRET)
  .update(rawBody) // cuerpo crudo, no JSON re-serializado
  .digest('hex');

const received = req.headers['x-core-signature'];
const ok = received?.length === expected.length &&
  timingSafeEqual(Buffer.from(received), Buffer.from(expected));`}</CodeBlock>
            </div>
          </section>

          <section id="logs" className="space-y-4 scroll-mt-8">
            <h2 className="text-2xl font-bold text-white">Logs y consumo</h2>
            <ul className="space-y-2 text-sm leading-relaxed text-zinc-400">
              <li>
                <code className="text-white">GET /api/v1/dev/logs?limit=20</code> — entregas de la
                llave autenticada (evento, estado, intentos, timestamps). Requiere{' '}
                <code className="font-mono">events:write</code>.
              </li>
              <li>
                <code className="text-white">GET /api/v1/dev/usage</code> — plan efectivo, eventos
                del mes, restante y rate limit del minuto.
              </li>
            </ul>
            <CodeBlock>{`# Cuotas de referencia
Sandbox/staging : 120 req/min · 10,000 eventos/mes
Starter          : 300 req/min · 50,000 eventos/mes
Growth (pro)     : 1,200 req/min · 500,000 eventos/mes
Enterprise       : 5,000 req/min · eventos ilimitados`}</CodeBlock>
          </section>

          <section id="errors" className="space-y-4 scroll-mt-8">
            <h2 className="text-2xl font-bold text-white">Errores</h2>
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="bg-white/[0.03] font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                  <tr>
                    <th className="px-4 py-2">Código</th>
                    <th className="px-4 py-2">HTTP</th>
                    <th className="px-4 py-2">Significado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-zinc-400">
                  {[
                    ['INVALID/REVOKED KEY', '401', 'Llave inexistente, revocada o inactiva.'],
                    ['FORBIDDEN_KEY_TYPE', '403', 'Se usó pk_ en una ruta que exige sk_.'],
                    ['FORBIDDEN_CAPABILITY', '403', 'La llave no tiene el permiso requerido.'],
                    ['FORBIDDEN_RESOURCE_SCOPE', '403', 'El recurso pertenece a otro proyecto.'],
                    ['VALIDATION_ERROR', '400', 'Body inválido según el esquema.'],
                    ['SSRF_REJECTED', '400', 'URL de webhook a red privada/metadata o no HTTPS en prod.'],
                    ['TOO_MANY_REQUESTS', '429', 'Rate limit por minuto excedido.'],
                    ['MONTHLY_QUOTA_EXCEEDED', '429', 'Cuota mensual de eventos agotada.'],
                  ].map(([code, status, meaning]) => (
                    <tr key={code}>
                      <td className="px-4 py-2 font-mono text-xs text-rose-300">{code}</td>
                      <td className="px-4 py-2 font-mono text-xs">{status}</td>
                      <td className="px-4 py-2 text-xs">{meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

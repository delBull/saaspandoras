import React from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, KeyRound, ShieldCheck, Terminal, Webhook } from 'lucide-react';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: "Developer Hub · Pandora's Growth OS",
  description:
    'APIs, webhooks y llaves de desarrollo del paquete DEV_ACCESS para tenants de Pandora’s Growth OS.',
};

/**
 * Landing pública de desarrolladores.
 *
 * La gestión real de llaves, webhooks, logs y consumo vive en el Developer Hub
 * del tenant (`/portal/<slug>/developers`), detrás de la sesión del portal y del
 * entitlement DEV_ACCESS. Esta página no consulta APIs de administración ni
 * muestra llaves: sólo explica el paquete y enlaza a la documentación y al portal.
 */
export default function DevelopersPage() {
  return (
    <main className="relative min-h-screen bg-zinc-950 text-zinc-100">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute right-0 top-0 h-[420px] w-[420px] -translate-y-1/2 translate-x-1/2 rounded-full bg-indigo-500/10 blur-[120px]" />
        <div className="absolute bottom-0 left-0 h-[420px] w-[420px] -translate-x-1/2 translate-y-1/2 rounded-full bg-emerald-500/5 blur-[120px]" />
      </div>

      <div className="relative mx-auto max-w-5xl space-y-14 px-4 py-14 sm:px-6">
        <header className="space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-indigo-300">
            <Terminal className="h-3.5 w-3.5" />
            DEV_ACCESS · Developer Hub
          </div>
          <h1 className="max-w-3xl text-4xl font-black tracking-tight text-white sm:text-5xl">
            Integra tu backend con Pandora’s Growth OS
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-zinc-400">
            El paquete <strong className="text-zinc-200">DEV_ACCESS</strong> expone llaves de API,
            webhooks firmados con HMAC, ingesta de eventos, logs de entregas y consumo real. La
            gestión de credenciales vive en el portal de tu organización, no en esta página pública.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/developers/docs"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-zinc-200"
            >
              <BookOpen className="h-4 w-4" />
              Ver documentación de API
            </Link>
            <Link
              href="/portal/login"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.03] px-5 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-white/10"
            >
              Entrar al portal de mi organización
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </header>

        <section className="grid gap-4 md:grid-cols-2">
          {[
            {
              icon: KeyRound,
              title: 'Llaves por tenant y por entorno',
              body: 'Llaves secretas (sk_test_ / sk_live_) para tu servidor y una llave pública (pk_) para el intake web. Las live requieren plan comercial activo.',
            },
            {
              icon: Webhook,
              title: 'Webhooks firmados',
              body: 'Configura tu endpoint HTTPS, rota el secreto HMAC y verifica x-core-signature sobre el cuerpo crudo. Anti-SSRF y reintentos con backoff.',
            },
            {
              icon: Terminal,
              title: 'Event Spine e ingesta de leads',
              body: 'POST /api/v1/integrations/events con scope de proyecto, idempotencia por eventId y cuota; captura de leads desde landings.',
            },
            {
              icon: ShieldCheck,
              title: 'Logs, consumo y aislamiento',
              body: 'Historial de entregas y cuota mensual reales. La organización y el proyecto se resuelven en servidor; una llave nunca opera otro tenant.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-2"
              >
                <Icon className="h-5 w-5 text-emerald-300" />
                <h2 className="text-sm font-semibold text-white">{item.title}</h2>
                <p className="text-xs leading-relaxed text-zinc-400">{item.body}</p>
              </div>
            );
          })}
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white">Dónde gestionar tus credenciales</h2>
          <ol className="space-y-2 text-sm leading-relaxed text-zinc-300">
            <li>
              1. Inicia sesión en el portal de tu organización:{' '}
              <Link href="/portal/login" className="text-emerald-300 underline underline-offset-2">
                /portal/login
              </Link>
              .
            </li>
            <li>
              2. Abre <code className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-xs text-zinc-200">Developer Hub</code>{' '}
              en la barra lateral del portal (<code className="font-mono text-xs">/portal/&lt;tu-organización&gt;/developers</code>).
            </li>
            <li>
              3. Activa el paquete DEV_ACCESS en sandbox (gratis) o usa tu plan comercial activo
              para emitir llaves live.
            </li>
          </ol>
          <p className="text-xs leading-relaxed text-zinc-500">
            El Developer Hub de Nexus es operación interna de Pandora’s y no se comparte con tenants.
            El hub del tenant pertenece a tu organización y sólo ve sus propios recursos.
          </p>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-black/30 p-5">
            <p className="font-mono text-[10px] uppercase tracking-widest text-emerald-300">
              Autenticación server-to-server
            </p>
            <pre className="mt-3 overflow-x-auto text-[11px] leading-relaxed text-zinc-300"><code>{`Authorization: Bearer sk_live_...
Content-Type: application/json

POST https://dash.pandoras.finance/api/v1/integrations/events`}</code></pre>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/30 p-5">
            <p className="font-mono text-[10px] uppercase tracking-widest text-amber-300">
              Reglas de seguridad
            </p>
            <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-zinc-400">
              <li>· La llave secreta sólo va en el servidor; nunca en frontend ni repositorios.</li>
              <li>· La llave pública sólo sirve para intake web; no puede leer leads ni escribir eventos.</li>
              <li>· El slug en la URL es contexto de ruta, no autoridad.</li>
              <li>· Si pierdes una llave, revócala y crea otra: el secreto se muestra una sola vez.</li>
            </ul>
          </div>
        </section>
      </div>
    </main>
  );
}

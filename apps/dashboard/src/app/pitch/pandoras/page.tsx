import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, Landmark, Layers, Lock, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Pandora's · Ronda de inversión",
  description:
    "Grupo con activos inmobiliarios propios y el software que los opera. Información bajo acuerdo de confidencialidad.",
  robots: { index: false, follow: false, nocache: true },
  openGraph: {
    title: "Pandora's · Ronda de inversión",
    description: "Activos propios, software de agentes con gobernanza y un modelo de licencias.",
  },
};

/**
 * Landing del Deal Pod "pandoras" (capital propio de la casa).
 *
 * Reglas que no se rompen:
 *  · El respaldo va primero: sin él, esto compite contra cien startups iguales.
 *  · Las cifras son estimaciones y se dicen como tales; el documento que las
 *    sostiene (avalúo, escritura) vive en la data room, no en la landing.
 *  · Sin promesas de rendimiento. Sin condiciones comerciales en abierto.
 *  · `noindex`: el acceso es individual y queda registrado.
 *  · La CTA entra al mismo flujo que village/patria: `/deal/PDR-PANDORAS-CAPITAL`.
 */
const COPY = {
  eyebrow: "Grupo con activos propios · Software de agentes",
  title: "No pedimos capital para probar una idea. Lo pedimos para escalar un sistema que ya opera nuestros propios inmuebles.",
  lede:
    "Pandora's es un grupo con activos inmobiliarios y el software que los opera: agentes que proponen, gobernanza que autoriza y operación que ejecuta. Nuestro primer activo es un desarrollo de 200 millones de pesos. La ronda financia llevar ese modelo a terceros con licencias, no con promesas.",
  cta: "Solicitar el memorándum",
  contact: "Hablar con el equipo",
  note:
    "El memorándum, el avalúo y la estructura societaria se entregan tras el acuerdo de confidencialidad. El acceso es individual y queda registrado.",
  stats: [
    ["209 MDP", "respaldo inmobiliario propio (estimado)"],
    ["2.0x", "valor comercial creado sobre el activo ancla"],
    ["7", "organizaciones operando en la plataforma"],
  ],
  backingTitle: "El respaldo",
  backingText:
    "No es una promesa de valor: son inmuebles. Un desarrollo en Riviera Nayarit valuado en 200 millones de pesos y una propiedad en Nuevo Vallarta de 9 millones. La plataforma los opera; el modelo de licencias los replica.",
  backingItems: [
    ["S'Narai · Riviera Nayarit", "Desarrollo inmobiliario propio. Costo de origen ≈100 MDP; valor comercial estimado ≈200 MDP. Primer activo operado con el modelo."],
    ["Nuevo Vallarta", "Propiedad inmobiliaria propia, ≈9 MDP. Reserva de valor del grupo."],
    ["Estructura del grupo", "S.A. de C.V. (marca, contratos y operación en México), LLC (propiedad intelectual y licencias internacionales) y SAPI (tenencia de inmuebles)."],
  ],
  cards: [
    ["El motor", "Ningún prompt, UI o enlace público concede permisos. Identidad, capability, policy y alcance se resuelven en el servidor, en ese orden, y cada acción deja registro."],
    ["El activo de prueba", "El primer inquilino de la plataforma es un activo propio. Probamos el modelo con nuestro capital antes de pedir el tuyo: eso es piel en el juego, no un caso de éxito prestado."],
    ["Multi-tenant de verdad", "Aislamiento por organización en datos y en cómputo. El gasto se mide y se cobra por tenant, incluida la operación de la casa."],
    ["El modelo que se replica", "Tres capas de licencia —proyecto, intermedia y master por país o vertical— con precio de lista. Escalar no exige vender la empresa."],
  ],
  processTitle: "Proceso",
  steps: [
    ["01", "Solicitud", "Dejas tus datos en la sala. Un humano revisa el perfil."],
    ["02", "Confidencialidad", "Firmas el acuerdo; el acceso queda registrado con fecha."],
    ["03", "Data room", "Avalúo, escrituras, estructura societaria, tracción y modelo financiero."],
    ["04", "Sesión", "Recorrido del producto en vivo y conversación de la ronda."],
  ],
  closing: "La ronda se conversa con los números a la vista, no con una presentación.",
  closingText:
    "El memorándum completo —respaldo, producto, tracción verificable, modelo de licencias, uso de capital y riesgos declarados— está en la sala, bajo acuerdo de confidencialidad. No se publican condiciones ni proyecciones en abierto.",
};

export default async function PandorasPitchPage({
  searchParams,
}: {
  searchParams: Promise<{ utm_source?: string | string[]; utm_campaign?: string | string[] }>;
}) {
  const sp = await searchParams;
  const t = COPY;

  // Conserva la atribución del origen: mismo patrón que village/patria.
  const params = new URLSearchParams();
  if (typeof sp.utm_source === "string" && sp.utm_source.trim()) {
    params.set("utm_source", sp.utm_source.trim().slice(0, 64));
  }
  if (typeof sp.utm_campaign === "string" && sp.utm_campaign.trim()) {
    params.set("utm_campaign", sp.utm_campaign.trim().slice(0, 64));
  }
  const dealHref = params.size > 0 ? `/deal/PDR-PANDORAS-CAPITAL?${params.toString()}` : "/deal/PDR-PANDORAS-CAPITAL";

  return (
    <main className="min-h-screen bg-[#07070B] text-white">
      <div className="mx-auto w-full max-w-5xl px-6 py-10 md:py-16">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500 text-sm font-black text-black">
              P
            </span>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.3em] text-zinc-400">Pandora&apos;s</p>
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-600">{t.eyebrow}</p>
            </div>
          </div>
          <span className="hidden rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-[10px] font-mono uppercase tracking-widest text-indigo-300 sm:block">
            Confidencial
          </span>
        </header>

        <section className="mt-14 max-w-3xl">
          <p className="text-[11px] font-mono uppercase tracking-[0.3em] text-indigo-400">{t.eyebrow}</p>
          <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight md:text-5xl">{t.title}</h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-zinc-400">{t.lede}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href={dealHref}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-semibold text-black transition-colors hover:bg-indigo-400"
            >
              <Lock className="h-4 w-4" />
              {t.cta}
            </Link>
            <a
              href="mailto:hola@pandoras.finance?subject=Pandora%27s%20%E2%80%94%20Ronda%20de%20inversi%C3%B3n"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-3 text-sm text-zinc-300 transition-colors hover:border-white/30 hover:text-white"
            >
              {t.contact}
              <ArrowRight className="h-4 w-4" />
            </a>
            <Link
              href="/pitch/pandoras/resumen"
              className="inline-flex items-center gap-1.5 text-[12px] text-zinc-500 transition-colors hover:text-zinc-300"
            >
              Ver resumen de una página
            </Link>
          </div>
          <p className="mt-3 text-[11px] text-zinc-600">{t.note}</p>
        </section>

        {/* Respaldo: la primera prueba que ve un fondo. */}
        <section className="mt-12 grid gap-3 sm:grid-cols-3">
          {t.stats.map(([value, label]) => (
            <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
              <p className="text-2xl font-semibold tracking-tight text-white">{value}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-zinc-500">{label}</p>
            </div>
          ))}
        </section>

        <section className="mt-14">
          <div className="flex items-center gap-2">
            <Landmark className="h-4 w-4 text-indigo-400" />
            <h2 className="text-[11px] font-mono uppercase tracking-[0.3em] text-zinc-400">{t.backingTitle}</h2>
          </div>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-zinc-400">{t.backingText}</p>

          <div className="mt-5 grid gap-3 md:grid-cols-3">
            {t.backingItems.map(([title, text]) => (
              <div key={title} className="rounded-2xl border border-white/10 bg-black/30 p-5">
                <Building2 className="h-4 w-4 text-indigo-400" />
                <h3 className="mt-3 text-sm font-semibold text-white">{title}</h3>
                <p className="mt-2 text-[12px] leading-relaxed text-zinc-500">{text}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-zinc-600">
            Valores comerciales estimados a la fecha. El avalúo independiente, las escrituras y el acta societaria están en la data
            room.
          </p>
        </section>

        <section className="mt-14 grid gap-4 md:grid-cols-2">
          {t.cards.map(([title, text], index) => {
            const Icon = [ShieldCheck, Layers, Building2, Landmark][index] ?? Lock;
            return (
              <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
                <Icon className="h-5 w-5 text-indigo-400" />
                <h2 className="mt-4 text-lg font-semibold text-white">{title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{text}</p>
              </div>
            );
          })}
        </section>

        <section className="mt-14">
          <h2 className="text-[11px] font-mono uppercase tracking-[0.3em] text-zinc-500">{t.processTitle}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {t.steps.map(([step, label, detail]) => (
              <div key={step} className="rounded-xl border border-white/10 bg-black/30 p-4">
                <p className="text-[10px] font-mono text-indigo-400">{step}</p>
                <p className="mt-1 text-sm font-medium text-white">{label}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-zinc-500">{detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-14 rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:p-8">
          <p className="text-lg font-medium text-white md:text-xl">{t.closing}</p>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">{t.closingText}</p>
          <Link
            href={dealHref}
            className="mt-5 inline-flex items-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-5 py-3 text-sm font-medium text-indigo-200 transition-colors hover:bg-indigo-500/20"
          >
            {t.cta}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        <footer className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-[11px] text-zinc-600 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Pandora&apos;s · Información sujeta a confidencialidad. Valores estimados, no realizados. No constituye oferta pública.
          </p>
          <p className="font-mono uppercase tracking-widest">PDR-PANDORAS-CAPITAL</p>
        </footer>
      </div>
    </main>
  );
}

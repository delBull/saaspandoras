import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Bot, Lock, ShieldCheck, Wallet } from "lucide-react";

export const metadata: Metadata = {
  title: "Pandora's · Ronda de inversión",
  description: "Infraestructura de agentes con autoridad acotada. Información bajo acuerdo de confidencialidad.",
  robots: { index: false, follow: false, nocache: true },
  openGraph: {
    title: "Pandora's · Ronda de inversión",
    description: "Información bajo acuerdo de confidencialidad.",
  },
};

/**
 * Landing del Deal Pod "pandoras" (capital propio de la casa).
 *
 * Reglas que no se rompen:
 *  · Sin cifras inventadas: aquí sólo afirmaciones verificables del producto.
 *  · Sin promesas de rendimiento ni retornos. Lo financiero vive tras el NDA.
 *  · `noindex`: no aparece en buscadores; el acceso es individual y queda registrado.
 *  · La CTA entra al mismo flujo que village/patria: `/deal/PDR-PANDORAS-CAPITAL`.
 */
const COPY = {
  eyebrow: "Infraestructura · Agentes con autoridad acotada",
  title: "Invierte en el sistema que estás usando para evaluarnos.",
  lede:
    "Pandora's es una plataforma multi-tenant donde agentes de IA operan con permisos explícitos: proponen, la gobernanza autoriza y la operación ejecuta. Cada tenant tiene su contexto, sus límites, sus créditos y su auditoría.",
  cta: "Firmar acuerdo y solicitar acceso",
  contact: "Hablar con el equipo",
  note: "Sin cifras ni condiciones en abierto. El acceso es individual, con acuerdo firmado y queda registrado.",
  cards: [
    ["Autoridad en servidor", "Ningún prompt, UI o enlace público concede permisos. La identidad, la capability y el scope se resuelven en el servidor, en ese orden."],
    ["Operación real, no demo", "Aprobaciones, agentes con credenciales rotables, cuotas por rol, generación de contenido con costo medido por pieza y distribución con atribución."],
    ["Multi-tenant de verdad", "Aislamiento por tenant en datos y en cómputo. El gasto se mide y se cobra por organización, incluido lo nuestro, que se trata como un tenant más."],
    ["Costos con tope", "El cómputo se paga sólo cuando se usa: los motores escalan a cero. El límite es una decisión de producto, no una promesa."],
  ],
  processTitle: "Proceso",
  steps: [
    ["01", "Confidencialidad", "Firmas el acuerdo en la sala."],
    ["02", "Acceso", "Un humano aprueba la entrada; queda registro de quién y cuándo."],
    ["03", "Información", "Producto, tracción verificable, uso de capital y riesgos declarados."],
    ["04", "Sesión", "Agenda, resumen y siguientes pasos con el equipo."],
  ],
  closing: "La ronda se conversa con la sala abierta, no con una presentación.",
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
          <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight md:text-6xl">{t.title}</h1>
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
          </div>
          <p className="mt-3 text-[11px] text-zinc-600">{t.note}</p>
        </section>

        <section className="mt-14 grid gap-4 md:grid-cols-2">
          {t.cards.map(([title, text], index) => {
            const Icon = [ShieldCheck, Bot, Wallet, Lock][index] ?? Lock;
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
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            El material completo —producto, tracción verificable, uso de capital y riesgos declarados— está en la
            sala, bajo acuerdo de confidencialidad. No se publican cifras ni proyecciones en abierto.
          </p>
          <Link
            href={dealHref}
            className="mt-5 inline-flex items-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-5 py-3 text-sm font-medium text-indigo-200 transition-colors hover:bg-indigo-500/20"
          >
            Solicitar acceso a la sala
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        <footer className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-[11px] text-zinc-600 sm:flex-row sm:items-center sm:justify-between">
          <p>Pandora&apos;s · Información sujeta a confidencialidad. No constituye oferta pública.</p>
          <p className="font-mono uppercase tracking-widest">PDR-PANDORAS-CAPITAL</p>
        </footer>
      </div>
    </main>
  );
}

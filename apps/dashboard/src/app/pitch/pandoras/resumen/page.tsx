import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Download, Lock } from "lucide-react";
import { ONE_PAGER } from "@/lib/nexus/pandoras-one-pager";

export const metadata: Metadata = {
  title: "Pandora's · Resumen de una página",
  description:
    "Respaldo inmobiliario propio, modelo de licencias y estructura de la ronda. Información confidencial.",
  robots: { index: false, follow: false, nocache: true },
};

/**
 * One-pager del inversionista.
 *
 * Se diseño como **documento**, no como landing: fondo claro, márgenes reales y
 * una sola columna, para que el PDF (por la ruta de descarga o con Cmd+P) salga
 * legible sin retoques. La versión web y el PDF comparten el mismo contenido
 * (`pandoras-one-pager.ts`), así no divergen.
 */
export default function PandorasOnePagerPage() {
  const p = ONE_PAGER;

  return (
    <main className="min-h-screen bg-zinc-100 py-8 print:bg-white print:py-0">
      {/* Reglas de impresión: carta, márgenes de 2 cm y sin botones. */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              @page { size: letter; margin: 2cm; }
              body { background: #fff !important; }
              .no-print { display: none !important; }
              .sheet { box-shadow: none !important; border: none !important; margin: 0 !important; max-width: none !important; }
              .sheet section { break-inside: avoid; }
            }
          `,
        }}
      />

      <div className="mx-auto w-full max-w-3xl px-4 print:max-w-none print:px-0">
        <article className="sheet rounded-2xl border border-zinc-200 bg-white px-8 py-10 text-zinc-900 shadow-sm sm:px-12 sm:py-14 print:px-0 print:py-0">
          <header className="flex items-start justify-between gap-6 border-b border-zinc-200 pb-5">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.35em] text-zinc-400">{p.brand}</p>
              <p className="mt-1 text-[10px] font-mono uppercase tracking-[0.25em] text-zinc-500">{p.kicker}</p>
            </div>
            <span className="rounded-full border border-zinc-300 px-3 py-1 text-[9px] font-mono uppercase tracking-widest text-zinc-500">
              Confidencial
            </span>
          </header>

          <section className="mt-8">
            <h1 className="text-3xl font-semibold leading-tight tracking-tight text-zinc-900 sm:text-4xl">
              {p.title}
            </h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-zinc-600">{p.lede}</p>
          </section>

          <section className="mt-8 grid gap-3 sm:grid-cols-3 print:grid-cols-3">
            {p.stats.map((s) => (
              <div key={s.label} className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3">
                <p className="text-xl font-semibold tracking-tight text-zinc-900">{s.value}</p>
                <p className="mt-1 text-[11px] leading-snug text-zinc-500">{s.label}</p>
              </div>
            ))}
          </section>

          <section className="mt-9">
            <h2 className="text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-400">Respaldo</h2>
            <div className="mt-3 space-y-3">
              {p.backing.map((b) => (
                <div key={b.name} className="border-l-2 border-zinc-900 pl-3">
                  <p className="text-[13px] font-semibold text-zinc-900">{b.name}</p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-zinc-600">{b.detail}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-9">
            <h2 className="text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-400">El motor</h2>
            <ul className="mt-3 space-y-2">
              {p.engine.map((item) => (
                <li key={item} className="text-[13px] leading-relaxed text-zinc-600">
                  <span className="mr-2 text-zinc-400">—</span>
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-9 grid gap-6 sm:grid-cols-2 print:grid-cols-2">
            <div>
              <h2 className="text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-400">
                Modelo de licencias
              </h2>
              <dl className="mt-3 space-y-2">
                {p.licenses.map(([name, price]) => (
                  <div key={name} className="flex items-baseline justify-between gap-3 border-b border-dashed border-zinc-200 pb-1.5">
                    <dt className="text-[13px] font-medium text-zinc-900">{name}</dt>
                    <dd className="text-right text-[12px] text-zinc-600">{price}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div>
              <h2 className="text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-400">La oferta</h2>
              <dl className="mt-3 space-y-2">
                {p.offer.map(([name, what, dilution]) => (
                  <div key={name} className="rounded-lg border border-zinc-200 px-3 py-2">
                    <dt className="text-[12px] font-semibold text-zinc-900">
                      {name} <span className="font-normal text-zinc-500">· dilución {dilution}</span>
                    </dt>
                    <dd className="mt-0.5 text-[12px] leading-snug text-zinc-600">{what}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          <section className="mt-9 flex flex-wrap items-center gap-3 print:hidden">
            <Link
              href={p.contact.room}
              className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-zinc-800"
            >
              <Lock className="h-4 w-4" />
              Solicitar el memorándum
            </Link>
            <a
              href="/api/public/pitch/pandoras/pdf"
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 px-4 py-2.5 text-[13px] font-medium text-zinc-700 transition-colors hover:border-zinc-400"
            >
              <Download className="h-4 w-4" />
              Descargar PDF
            </a>
            <a
              href={`mailto:${p.contact.email}`}
              className="inline-flex items-center gap-1.5 text-[12px] text-zinc-500 hover:text-zinc-700"
            >
              {p.contact.email}
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </section>

          <footer className="mt-10 border-t border-zinc-200 pt-4">
            <p className="text-[10px] leading-relaxed text-zinc-500">
              {p.disclaimer} Cifras al {p.cutoff}.
            </p>
            <p className="mt-1 text-[10px] font-mono uppercase tracking-widest text-zinc-400">
              {p.contact.roomLabel}
            </p>
          </footer>
        </article>
      </div>
    </main>
  );
}

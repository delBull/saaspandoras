import Link from "next/link";
import { ArrowRight } from "lucide-react";

import type { Dictionary } from "~/types";
import { TermsContent } from "~/components/terms-content";

const DASHBOARD_URL = "https://dash.pandoras.finance";
const TRIAL_URL = `${DASHBOARD_URL}/hermes/experience`;

const VERTICALS = [
  { key: "hermes", label: "Hermes" },
  { key: "growth", label: "Growth" },
  { key: "rwa", label: "RWA" },
] as const;

/**
 * Marco legal con el mismo chrome de las landings verticales (header, fondo y
 * footer). Vive fuera del layout `(marketing)` viejo para no arrastrar su
 * header/footer histórico ni el logo roto.
 */
export function LegalPage({
  lang,
  dict,
  defaultTab = "terms",
}: {
  lang: string;
  dict: Dictionary;
  defaultTab?: "terms" | "privacy";
}) {
  const base = `/${lang || "es"}`;

  return (
    <div className="min-h-screen bg-[#07070a] text-zinc-100 selection:bg-white selection:text-black">
      <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#07070a]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:px-8">
          <Link href="/v3" className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-white" />
            <span className="text-sm font-semibold uppercase tracking-[0.22em] text-white">
              Pandora&apos;s
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Verticales">
            {VERTICALS.map((vertical) => (
              <Link
                key={vertical.key}
                href={`${base}/${vertical.key}`}
                className="rounded-full border border-transparent px-3.5 py-1.5 text-xs font-medium tracking-wide text-zinc-400 transition hover:text-white"
              >
                {vertical.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <a
              href={`${DASHBOARD_URL}/portal/login`}
              className="hidden text-xs font-medium text-zinc-400 transition hover:text-white sm:inline"
            >
              Entrar
            </a>
            <a
              href={TRIAL_URL}
              className="inline-flex items-center gap-1.5 rounded-full bg-violet-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-400"
            >
              Probar 72 h
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      <main className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-x-0 -top-40 mx-auto h-[420px] max-w-5xl bg-gradient-to-b from-violet-600/20 via-indigo-600/10 to-transparent blur-3xl"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-4xl px-5 py-16 md:px-8 md:py-24">
          <p className="mb-4 text-[11px] font-medium uppercase tracking-[0.24em] text-violet-300">
            Pandora&apos;s · Legal
          </p>
          <TermsContent dict={dict} defaultTab={defaultTab} />
        </div>
      </main>

      <footer className="border-t border-white/[0.06] py-10">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="max-w-xl">
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-white">Pandora&apos;s</p>
              <p className="mt-3 text-xs leading-relaxed text-zinc-500">
                Pandora&apos;s es infraestructura tecnológica. No sustituye asesoría legal, fiscal ni
                financiera y no garantiza resultados de negocio.
              </p>
            </div>
            <nav className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-zinc-400" aria-label="Enlaces">
              {VERTICALS.map((vertical) => (
                <Link key={vertical.key} href={`${base}/${vertical.key}`} className="transition hover:text-white">
                  {vertical.label}
                </Link>
              ))}
              <a href={`${base}/terms`} className="transition hover:text-white">
                Términos
              </a>
              <a href={`${base}/privacy`} className="transition hover:text-white">
                Privacidad
              </a>
              <a href="https://pandoras.finance/v2/legal/data-deletion" className="transition hover:text-white">
                Eliminación de datos
              </a>
              <a href={`${DASHBOARD_URL}/portal/login`} className="transition hover:text-white">
                Portal
              </a>
            </nav>
          </div>
          <p className="mt-8 text-[11px] text-zinc-600">
            Pandora&apos;s Finance · pandoras.finance · Los importes y planes publicados corresponden a
            la oferta vigente de cada vertical.
          </p>
        </div>
      </footer>
    </div>
  );
}

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Cpu,
  Layers,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";

import type { VerticalContent, VerticalKey } from "~/lib/verticals/content";
import { LeadForm } from "./LeadForm";

const DASHBOARD_URL = "https://dash.pandoras.finance";

interface Accent {
  text: string;
  border: string;
  softBg: string;
  gradient: string;
  button: string;
  chip: string;
  focus: string;
  glow: string;
  icon: string;
}

const ACCENTS: Record<VerticalKey, Accent> = {
  hermes: {
    text: "text-violet-300",
    border: "border-violet-400/30",
    softBg: "bg-violet-500/10",
    gradient: "bg-gradient-to-r from-violet-200 via-violet-300 to-indigo-300 bg-clip-text text-transparent",
    button: "bg-violet-500 text-white hover:bg-violet-400",
    chip: "border-violet-400/25 bg-violet-500/10 text-violet-200",
    focus: "focus:ring-2 focus:ring-violet-400/40",
    glow: "from-violet-600/25 via-indigo-600/10",
    icon: "text-violet-300",
  },
  growth: {
    text: "text-emerald-300",
    border: "border-emerald-400/30",
    softBg: "bg-emerald-500/10",
    gradient: "bg-gradient-to-r from-emerald-200 via-teal-200 to-cyan-300 bg-clip-text text-transparent",
    button: "bg-emerald-400 text-zinc-950 hover:bg-emerald-300",
    chip: "border-emerald-400/25 bg-emerald-500/10 text-emerald-200",
    focus: "focus:ring-2 focus:ring-emerald-400/40",
    glow: "from-emerald-600/20 via-teal-600/10",
    icon: "text-emerald-300",
  },
  rwa: {
    text: "text-amber-300",
    border: "border-amber-400/30",
    softBg: "bg-amber-500/10",
    gradient: "bg-gradient-to-r from-amber-100 via-amber-200 to-orange-300 bg-clip-text text-transparent",
    button: "bg-amber-400 text-zinc-950 hover:bg-amber-300",
    chip: "border-amber-400/25 bg-amber-500/10 text-amber-200",
    focus: "focus:ring-2 focus:ring-amber-400/40",
    glow: "from-amber-600/20 via-orange-600/10",
    icon: "text-amber-300",
  },
};

const VERTICAL_ORDER: VerticalKey[] = ["hermes", "growth", "rwa"];
const VERTICAL_NAV_LABEL: Record<VerticalKey, string> = {
  hermes: "Hermes",
  growth: "Growth",
  rwa: "RWA",
};

const CAPABILITY_ICONS = [Sparkles, ShieldCheck, Workflow, Cpu, Layers, ArrowUpRight];

function isExternal(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

function CtaLink({
  href,
  className,
  children,
}: {
  href: string;
  className: string;
  children: React.ReactNode;
}) {
  if (href.startsWith("#")) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  }
  if (isExternal(href)) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

export function VerticalLanding({
  content,
  lang,
}: {
  content: VerticalContent;
  lang: string;
}) {
  const accent = ACCENTS[content.key];
  const base = `/${lang || "es"}`;

  return (
    <div className="min-h-screen bg-[#07070a] text-zinc-100 selection:bg-white selection:text-black">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#07070a]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:px-8">
          <Link href="/v3" className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-white" />
            <span className="text-sm font-semibold uppercase tracking-[0.22em] text-white">
              Pandora&apos;s
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Verticales">
            {VERTICAL_ORDER.map((key) => {
              const active = key === content.key;
              return (
                <Link
                  key={key}
                  href={`${base}/${key}`}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium tracking-wide transition ${
                    active
                      ? `${ACCENTS[key].softBg} ${ACCENTS[key].text} border ${ACCENTS[key].border}`
                      : "border border-transparent text-zinc-400 hover:text-white"
                  }`}
                >
                  {VERTICAL_NAV_LABEL[key]}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            <a
              href={`${DASHBOARD_URL}/portal/login`}
              className="hidden text-xs font-medium text-zinc-400 transition hover:text-white sm:inline"
            >
              Entrar
            </a>
            <CtaLink
              href={content.primaryCta.href}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${accent.button}`}
            >
              {content.key === "rwa" ? "Diagnóstico" : "Probar 72 h"}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </CtaLink>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          className={`pointer-events-none absolute inset-x-0 -top-40 mx-auto h-[520px] max-w-5xl bg-gradient-to-b ${accent.glow} to-transparent blur-3xl`}
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-20 md:px-8 md:pb-28 md:pt-28">
          <p className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium uppercase tracking-[0.2em] ${accent.chip}`}>
            {content.eyebrow}
          </p>
          <h1 className="mt-7 max-w-4xl text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl md:text-6xl">
            {content.title}{" "}
            <span className={`block ${accent.gradient}`}>{content.accent}</span>
          </h1>
          <p className="mt-7 max-w-2xl text-base leading-relaxed text-zinc-400 md:text-lg">
            {content.subtitle}
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <CtaLink
              href={content.primaryCta.href}
              className={`inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition ${accent.button}`}
            >
              {content.primaryCta.label}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </CtaLink>
            <CtaLink
              href={content.secondaryCta.href}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-6 py-3.5 text-sm font-medium text-zinc-200 transition hover:border-white/35 hover:text-white"
            >
              {content.secondaryCta.label}
            </CtaLink>
          </div>

          <ul className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {content.proof.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3.5 text-xs leading-relaxed text-zinc-300"
              >
                <Check className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${accent.icon}`} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Problem */}
      <section className="border-t border-white/[0.06] py-20 md:py-24">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 md:grid-cols-12 md:px-8">
          <div className="md:col-span-5">
            <h2 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
              {content.problemTitle}
            </h2>
            <p className="mt-5 text-sm leading-relaxed text-zinc-400 md:text-base">
              {content.problemBody}
            </p>
          </div>
          <div className="md:col-span-7">
            <ul className="grid gap-3 sm:grid-cols-2">
              {content.problemPoints.map((point, index) => (
                <li
                  key={point}
                  className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 text-sm leading-relaxed text-zinc-300"
                >
                  <span className={`mb-3 block text-[11px] font-semibold uppercase tracking-[0.2em] ${accent.text}`}>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="como-opera" className="border-t border-white/[0.06] py-20 md:py-24">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <p className={`text-[11px] font-medium uppercase tracking-[0.24em] ${accent.text}`}>
            Cómo opera
          </p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-white md:text-4xl">
            Cuatro pasos, cada uno con evidencia.
          </h2>
          <ol className="mt-12 grid gap-4 md:grid-cols-4">
            {content.steps.map((step) => (
              <li
                key={step.n}
                className="relative rounded-2xl border border-white/[0.07] bg-white/[0.02] p-6"
              >
                <span className={`text-xs font-semibold uppercase tracking-[0.24em] ${accent.text}`}>
                  {step.n}
                </span>
                <h3 className="mt-4 text-lg font-semibold tracking-tight text-white">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Owner / CTO */}
      <section id="cto" className="border-t border-white/[0.06] py-20 md:py-24">
        <div className="mx-auto grid max-w-6xl gap-4 px-5 md:grid-cols-2 md:px-8">
          <div className="rounded-3xl border border-white/[0.07] bg-white/[0.02] p-7 md:p-9">
            <p className={`text-[11px] font-medium uppercase tracking-[0.24em] ${accent.text}`}>
              Negocio
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white">
              {content.ownerTitle}
            </h2>
            <ul className="mt-6 space-y-3">
              {content.ownerPoints.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm leading-relaxed text-zinc-300">
                  <Check className={`mt-0.5 h-4 w-4 shrink-0 ${accent.icon}`} aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl border border-white/[0.07] bg-white/[0.02] p-7 md:p-9">
            <p className={`text-[11px] font-medium uppercase tracking-[0.24em] ${accent.text}`}>
              Tecnología
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white">
              {content.ctoTitle}
            </h2>
            <ul className="mt-6 space-y-3">
              {content.ctoPoints.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm leading-relaxed text-zinc-300">
                  <Check className={`mt-0.5 h-4 w-4 shrink-0 ${accent.icon}`} aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section id="capabilities" className="border-t border-white/[0.06] py-20 md:py-24">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <p className={`text-[11px] font-medium uppercase tracking-[0.24em] ${accent.text}`}>
            Capacidades
          </p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-white md:text-4xl">
            {content.capabilitiesTitle}
          </h2>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {content.capabilities.map((capability, index) => {
              const Icon = CAPABILITY_ICONS[index % CAPABILITY_ICONS.length] ?? Sparkles;
              return (
                <article
                  key={capability.title}
                  className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-6 transition hover:border-white/15"
                >
                  <Icon className={`h-5 w-5 ${accent.icon}`} aria-hidden="true" />
                  <h3 className="mt-4 text-base font-semibold tracking-tight text-white">
                    {capability.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">{capability.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Case */}
      <section className="border-t border-white/[0.06] py-20 md:py-24">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <div className="rounded-3xl border border-white/[0.08] bg-gradient-to-br from-white/[0.05] to-transparent p-7 md:p-10">
            <p className={`text-[11px] font-medium uppercase tracking-[0.24em] ${accent.text}`}>
              {content.caseKicker}
            </p>
            <h2 className="mt-3 max-w-3xl text-2xl font-semibold tracking-tight text-white md:text-3xl">
              {content.caseTitle}
            </h2>
            <p className="mt-4 max-w-3xl text-sm leading-relaxed text-zinc-400 md:text-base">
              {content.caseBody}
            </p>
            <dl className="mt-9 grid grid-cols-2 gap-4 md:grid-cols-4">
              {content.caseStats.map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-white/[0.07] bg-black/20 px-4 py-4">
                  <dt className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">{stat.label}</dt>
                  <dd className="mt-1.5 text-lg font-semibold tracking-tight text-white md:text-xl">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Plans */}
      <section id="planes" className="border-t border-white/[0.06] py-20 md:py-24">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <p className={`text-[11px] font-medium uppercase tracking-[0.24em] ${accent.text}`}>
            {content.plansKicker}
          </p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-white md:text-4xl">
            {content.plansTitle}
          </h2>
          {content.plansNote ? (
            <p className="mt-4 max-w-3xl text-sm leading-relaxed text-zinc-400">{content.plansNote}</p>
          ) : null}

          <div
            className={`mt-12 grid gap-4 ${
              content.plans.length >= 4
                ? "md:grid-cols-2 lg:grid-cols-4"
                : "md:grid-cols-3"
            }`}
          >
            {content.plans.map((plan) => (
              <article
                key={plan.name}
                className={`flex flex-col rounded-2xl border p-6 ${
                  plan.featured
                    ? `${accent.border} ${accent.softBg}`
                    : "border-white/[0.08] bg-white/[0.02]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-zinc-200">
                    {plan.name}
                  </h3>
                  {plan.featured ? (
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${accent.chip}`}>
                      Recomendado
                    </span>
                  ) : null}
                </div>
                <p className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-3xl font-semibold tracking-tight text-white">{plan.price}</span>
                  {plan.period ? (
                    <span className="text-xs text-zinc-500">{plan.period}</span>
                  ) : null}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-zinc-400">{plan.description}</p>
                <ul className="mt-5 flex-1 space-y-2">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-xs leading-relaxed text-zinc-300">
                      <Check className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${accent.icon}`} aria-hidden="true" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <CtaLink
                  href={plan.ctaHref}
                  className={`mt-6 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-xs font-semibold transition ${
                    plan.featured
                      ? accent.button
                      : "border border-white/15 text-zinc-200 hover:border-white/35 hover:text-white"
                  }`}
                >
                  {plan.ctaLabel}
                </CtaLink>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-white/[0.06] py-20 md:py-24">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-12 md:px-8">
          <div className="md:col-span-4">
            <p className={`text-[11px] font-medium uppercase tracking-[0.24em] ${accent.text}`}>
              Preguntas frecuentes
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white">
              Lo que conviene saber antes de hablar.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-zinc-400">
              Si tu pregunta no está aquí, escríbela en el formulario. Respondemos con claridad,
              incluso cuando la respuesta es que todavía no es el momento.
            </p>
          </div>
          <div className="md:col-span-8">
            <div className="divide-y divide-white/[0.07] rounded-2xl border border-white/[0.07] bg-white/[0.02]">
              {content.faq.map((item) => (
                <details key={item.q} className="group px-5 py-4 open:pb-5 md:px-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-zinc-100 marker:content-none">
                    <span>{item.q}</span>
                    <span className="select-none text-lg leading-none text-zinc-500 transition group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Contact */}
      <section id="contacto" className="border-t border-white/[0.06] py-20 md:py-24">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-12 md:px-8">
          <div className="md:col-span-5">
            <p className={`text-[11px] font-medium uppercase tracking-[0.24em] ${accent.text}`}>
              Contacto
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white md:text-4xl">
              {content.form.title}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-zinc-400 md:text-base">
              {content.form.description}
            </p>
            <div className="mt-8 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 text-sm leading-relaxed text-zinc-400">
              <p className="font-medium text-zinc-200">Correo directo</p>
              <a
                href="mailto:soporte@pandoras.finance"
                className="mt-1 inline-block text-zinc-300 underline decoration-white/20 underline-offset-4 transition hover:text-white"
              >
                soporte@pandoras.finance
              </a>
              <p className="mt-4 text-xs text-zinc-500">
                Todos los mensajes entran al CRM de Pandora&apos;s con su vertical, origen y
                consentimiento. Nada se pierde en una bandeja personal.
              </p>
            </div>
          </div>
          <div className="md:col-span-7">
            <LeadForm
              vertical={content.key}
              copy={content.form}
              roleOptions={content.formRoleOptions}
              lang={lang}
              buttonClass={accent.button}
              focusClass={accent.focus}
            />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] py-10">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="max-w-xl">
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-white">Pandora&apos;s</p>
              <p className="mt-3 text-xs leading-relaxed text-zinc-500">{content.disclaimer}</p>
            </div>
            <nav className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-zinc-400" aria-label="Enlaces">
              {VERTICAL_ORDER.map((key) => (
                <Link key={key} href={`${base}/${key}`} className="transition hover:text-white">
                  {VERTICAL_NAV_LABEL[key]}
                </Link>
              ))}
              <a href={`${base}/terms`} className="transition hover:text-white">
                Términos
              </a>
              <a href="https://pandoras.finance/v2/legal/privacy" className="transition hover:text-white">
                Privacidad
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

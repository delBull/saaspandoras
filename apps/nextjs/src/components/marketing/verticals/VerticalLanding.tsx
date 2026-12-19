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
import { LandingThemeToggle } from "./LandingThemeToggle";
import { LeadForm } from "./LeadForm";

const DASHBOARD_URL = "https://dash.pandoras.finance";
const WHATSAPP_NUMBER = "5213221374392";

const VERTICAL_ORDER: VerticalKey[] = ["hermes", "growth", "rwa"];
const VERTICAL_NAV_LABEL: Record<VerticalKey, string> = {
  hermes: "Hermes",
  growth: "Growth",
  rwa: "RWA",
};

const CAPABILITY_ICONS = [Sparkles, ShieldCheck, Workflow, Cpu, Layers, ArrowUpRight];

const UI = {
  es: {
    navAria: "Verticales",
    login: "Entrar",
    topCtaHermes: "Probar 72 h",
    topCtaRwa: "Due diligence",
    howKicker: "Cómo opera",
    howTitle: "Cuatro pasos, cada uno con evidencia.",
    business: "Negocio",
    trust: "Confianza",
    capabilities: "Capacidades",
    recommended: "Recomendado",
    faqKicker: "Preguntas frecuentes",
    faqTitle: "Lo que conviene saber antes de hablar.",
    faqBody:
      "Si tu pregunta no está aquí, escríbela en el formulario. Respondemos con claridad, incluso cuando la respuesta es que todavía no es el momento.",
    contactKicker: "Contacto",
    directEmail: "Correo directo",
    crmNote:
      "Todos los mensajes entran al CRM de Pandora's con su vertical, origen y consentimiento. Nada se pierde en una bandeja personal.",
    whatsappTitle: "¿Prefieres WhatsApp?",
    whatsappBody: "Escríbenos y te responde nuestro equipo por ese canal.",
    whatsappCta: "Abrir WhatsApp",
    whatsappMessage: "Hola, vengo de la landing de {vertical} y quiero hablar con el equipo.",
    footerLinksAria: "Enlaces",
    terms: "Términos",
    privacy: "Privacidad",
    portal: "Portal",
    footerNote:
      "Pandora's Finance · pandoras.finance · Los importes y planes publicados corresponden a la oferta vigente de cada vertical.",
    founderBadge: "Fase fundadora",
  },
  en: {
    navAria: "Verticals",
    login: "Sign in",
    topCtaHermes: "Try 72 h",
    topCtaRwa: "Due diligence",
    howKicker: "How it works",
    howTitle: "Four steps, each with evidence.",
    business: "Business",
    trust: "Trust",
    capabilities: "Capabilities",
    recommended: "Recommended",
    faqKicker: "Frequently asked questions",
    faqTitle: "What is worth knowing before we talk.",
    faqBody:
      "If your question is not here, write it in the form. We answer clearly, even when the answer is that now is not the right time.",
    contactKicker: "Contact",
    directEmail: "Direct email",
    crmNote:
      "Every message enters Pandora's CRM with its vertical, source and consent. Nothing gets lost in a personal inbox.",
    whatsappTitle: "Prefer WhatsApp?",
    whatsappBody: "Write to us and our team will reply on that channel.",
    whatsappCta: "Open WhatsApp",
    whatsappMessage: "Hi, I'm coming from the {vertical} landing page and I'd like to talk to the team.",
    footerLinksAria: "Links",
    terms: "Terms",
    privacy: "Privacy",
    portal: "Portal",
    footerNote:
      "Pandora's Finance · pandoras.finance · Published prices and plans reflect the current offer for each vertical.",
    founderBadge: "Founder phase",
  },
} as const;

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
  const locale = content.locale;
  const t = UI[locale];
  const base = `/${locale}`;
  const isRwa = content.key === "rwa";
  const topCtaLabel = isRwa ? t.topCtaRwa : t.topCtaHermes;
  const whatsappText = t.whatsappMessage.replace("{vertical}", content.name);
  const whatsappHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(whatsappText)}`;

  return (
    <div className={`pl-root pl-${content.key} min-h-screen`}>
      <style>{`
        .pl-root {
          --pl-bg: #07070a;
          --pl-fg: #f4f4f5;
          --pl-muted: #a1a1aa;
          --pl-subtle: #71717a;
          --pl-border: rgba(255,255,255,.08);
          --pl-border-strong: rgba(255,255,255,.16);
          --pl-panel: rgba(255,255,255,.02);
          --pl-panel-2: rgba(255,255,255,.04);
          --pl-code: rgba(0,0,0,.28);
          --pl-header: rgba(7,7,10,.82);
          --pl-accent: #c4b5fd;
          --pl-accent-strong: #a78bfa;
          --pl-accent-fg: #0b0713;
          --pl-soft: rgba(139,92,246,.12);
          --pl-glow: rgba(123,27,116,.32);
          --pl-grid: rgba(255,255,255,.045);
          background: var(--pl-bg);
          color: var(--pl-fg);
        }
        html.light .pl-root {
          --pl-bg: #f7f5ef;
          --pl-fg: #18181b;
          --pl-muted: #52525b;
          --pl-subtle: #71717a;
          --pl-border: rgba(24,24,27,.12);
          --pl-border-strong: rgba(24,24,27,.24);
          --pl-panel: rgba(24,24,27,.03);
          --pl-panel-2: rgba(24,24,27,.05);
          --pl-code: rgba(24,24,27,.05);
          --pl-header: rgba(250,249,246,.86);
          --pl-grid: rgba(24,24,27,.05);
        }
        .pl-hermes {
          --pl-accent: #c4b5fd; --pl-accent-strong: #8b5cf6; --pl-accent-fg: #0b0713;
          --pl-soft: rgba(139,92,246,.12); --pl-glow: rgba(88,28,135,.35);
        }
        html.light .pl-hermes { --pl-accent: #6d28d9; --pl-accent-strong: #5b21b6; --pl-accent-fg: #ffffff; --pl-soft: rgba(109,40,217,.08); --pl-glow: rgba(139,92,246,.16); }
        .pl-growth {
          --pl-accent: #86efac; --pl-accent-strong: #22c55e; --pl-accent-fg: #052e16;
          --pl-soft: rgba(34,197,94,.10); --pl-glow: rgba(6,78,59,.30);
        }
        html.light .pl-growth { --pl-accent: #15803d; --pl-accent-strong: #166534; --pl-accent-fg: #ffffff; --pl-soft: rgba(21,128,61,.08); --pl-glow: rgba(34,197,94,.14); }
        .pl-rwa {
          --pl-accent: #fcd34d; --pl-accent-strong: #f59e0b; --pl-accent-fg: #1c1205;
          --pl-soft: rgba(245,158,11,.10); --pl-glow: rgba(120,53,15,.30);
        }
        html.light .pl-rwa { --pl-accent: #b45309; --pl-accent-strong: #92400e; --pl-accent-fg: #ffffff; --pl-soft: rgba(180,83,9,.08); --pl-glow: rgba(245,158,11,.15); }
        .pl-bg-grid {
          background-image: linear-gradient(var(--pl-grid) 1px, transparent 1px), linear-gradient(90deg, var(--pl-grid) 1px, transparent 1px);
          background-size: 64px 64px;
        }
        .pl-panel { background: var(--pl-panel); border: 1px solid var(--pl-border); }
        .pl-panel-2 { background: var(--pl-panel-2); border: 1px solid var(--pl-border); }
        .pl-border { border-color: var(--pl-border); }
        .pl-muted { color: var(--pl-muted); }
        .pl-subtle { color: var(--pl-subtle); }
        .pl-accent { color: var(--pl-accent); }
        .pl-chip { border: 1px solid var(--pl-border-strong); background: var(--pl-soft); color: var(--pl-accent); }
        .pl-btn-primary { background: var(--pl-accent-strong); color: var(--pl-accent-fg); }
        .pl-btn-primary:hover { filter: brightness(1.08); }
        .pl-btn-ghost { border: 1px solid var(--pl-border-strong); color: var(--pl-fg); }
        .pl-btn-ghost:hover { background: var(--pl-panel-2); }
        .pl-accent-gradient {
          background-image: linear-gradient(90deg, var(--pl-accent), var(--pl-accent-strong));
          -webkit-background-clip: text; background-clip: text; color: transparent;
        }
        .pl-header { background: var(--pl-header); border-bottom: 1px solid var(--pl-border); }
        .pl-theme-toggle { border-color: var(--pl-border-strong); color: var(--pl-muted); }
        .pl-theme-toggle:hover { color: var(--pl-fg); background: var(--pl-panel-2); }
        .pl-root ::selection { background: var(--pl-accent-strong); color: var(--pl-accent-fg); }
      `}</style>

      <div className="pointer-events-none fixed inset-0 z-0 pl-bg-grid opacity-70" aria-hidden="true" />

      {/* Header */}
      <header className="pl-header sticky top-0 z-50 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:px-8">
          <Link href="/v3" className="flex items-center gap-2.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--pl-accent)]" />
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.24em]">
              Pandora&apos;s
            </span>
            <span className="pl-subtle font-mono text-[10px] uppercase tracking-[0.2em]">Finance</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label={t.navAria}>
            {VERTICAL_ORDER.map((key) => {
              const active = key === content.key;
              return (
                <Link
                  key={key}
                  href={`${base}/${key}`}
                  className={`rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] transition ${
                    active
                      ? "border border-[var(--pl-border-strong)] bg-[var(--pl-soft)] text-[var(--pl-accent)]"
                      : "pl-muted border border-transparent hover:text-[var(--pl-fg)]"
                  }`}
                >
                  {VERTICAL_NAV_LABEL[key]}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            <LandingThemeToggle lang={locale} />
            <a
              href={`${DASHBOARD_URL}/portal/login`}
              className="pl-muted hidden text-xs font-medium transition hover:text-[var(--pl-fg)] sm:inline"
            >
              {t.login}
            </a>
            <CtaLink
              href={content.primaryCta.href}
              className="pl-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition"
            >
              {topCtaLabel}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </CtaLink>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative z-10 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-x-0 -top-40 mx-auto h-[560px] max-w-5xl rounded-full blur-3xl"
          style={{ background: "radial-gradient(circle at center, var(--pl-glow), transparent 70%)" }}
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-20 md:px-8 md:pb-28 md:pt-28">
          <p className="pl-chip inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-[0.22em]">
            {content.eyebrow}
          </p>
          <h1 className="mt-7 max-w-4xl text-4xl font-semibold leading-[1.06] tracking-tight sm:text-5xl md:text-6xl">
            {content.title}{" "}
            <span className="pl-accent-gradient block">{content.accent}</span>
          </h1>
          <p className="pl-muted mt-7 max-w-2xl text-base leading-relaxed md:text-lg">
            {content.subtitle}
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <CtaLink
              href={content.primaryCta.href}
              className="pl-btn-primary inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition"
            >
              {content.primaryCta.label}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </CtaLink>
            <CtaLink
              href={content.secondaryCta.href}
              className="pl-btn-ghost inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-medium transition"
            >
              {content.secondaryCta.label}
            </CtaLink>
          </div>

          <ul className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {content.proof.map((item) => (
              <li
                key={item}
                className="pl-panel flex items-start gap-2.5 rounded-2xl px-4 py-3.5 text-xs leading-relaxed"
              >
                <Check className="pl-accent mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Problem */}
      <section className="pl-border relative z-10 border-t py-20 md:py-24">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 md:grid-cols-12 md:px-8">
          <div className="md:col-span-5">
            <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
              {content.problemTitle}
            </h2>
            <p className="pl-muted mt-5 text-sm leading-relaxed md:text-base">
              {content.problemBody}
            </p>
          </div>
          <div className="md:col-span-7">
            <ul className="grid gap-3 sm:grid-cols-2">
              {content.problemPoints.map((point, index) => (
                <li key={point} className="pl-panel rounded-2xl p-5 text-sm leading-relaxed">
                  <span className="pl-accent mb-3 block font-mono text-[10px] font-semibold uppercase tracking-[0.2em]">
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
      <section id="como-opera" className="pl-border relative z-10 border-t py-20 md:py-24">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <p className="pl-accent font-mono text-[10px] font-medium uppercase tracking-[0.24em]">
            {t.howKicker}
          </p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight md:text-4xl">
            {t.howTitle}
          </h2>
          <ol className="mt-12 grid gap-4 md:grid-cols-4">
            {content.steps.map((step) => (
              <li key={step.n} className="pl-panel relative rounded-2xl p-6">
                <span className="pl-accent font-mono text-[11px] font-semibold uppercase tracking-[0.24em]">
                  {step.n}
                </span>
                <h3 className="mt-4 text-lg font-semibold tracking-tight">{step.title}</h3>
                <p className="pl-muted mt-2 text-sm leading-relaxed">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Owner / Trust */}
      <section id="confianza" className="pl-border relative z-10 border-t py-20 md:py-24">
        <div className="mx-auto grid max-w-6xl gap-4 px-5 md:grid-cols-2 md:px-8">
          <div className="pl-panel rounded-3xl p-7 md:p-9">
            <p className="pl-accent font-mono text-[10px] font-medium uppercase tracking-[0.24em]">
              {t.business}
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight">{content.ownerTitle}</h2>
            <ul className="mt-6 space-y-3">
              {content.ownerPoints.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm leading-relaxed">
                  <Check className="pl-accent mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="pl-panel rounded-3xl p-7 md:p-9">
            <p className="pl-accent font-mono text-[10px] font-medium uppercase tracking-[0.24em]">
              {t.trust}
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight">{content.trustTitle}</h2>
            <ul className="mt-6 space-y-3">
              {content.trustPoints.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm leading-relaxed">
                  <Check className="pl-accent mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section id="capabilities" className="pl-border relative z-10 border-t py-20 md:py-24">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <p className="pl-accent font-mono text-[10px] font-medium uppercase tracking-[0.24em]">
            {t.capabilities}
          </p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight md:text-4xl">
            {content.capabilitiesTitle}
          </h2>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {content.capabilities.map((capability, index) => {
              const Icon = CAPABILITY_ICONS[index % CAPABILITY_ICONS.length] ?? Sparkles;
              return (
                <article
                  key={capability.title}
                  className="pl-panel rounded-2xl p-6 transition hover:border-[var(--pl-border-strong)]"
                >
                  <Icon className="pl-accent h-5 w-5" aria-hidden="true" />
                  <h3 className="mt-4 text-base font-semibold tracking-tight">{capability.title}</h3>
                  <p className="pl-muted mt-2 text-sm leading-relaxed">{capability.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Founder phase (sin casos ni cifras no autorizadas) */}
      <section className="pl-border relative z-10 border-t py-20 md:py-24">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <div className="pl-panel rounded-3xl p-7 md:p-10">
            <p className="pl-accent font-mono text-[10px] font-medium uppercase tracking-[0.24em]">
              {content.founderKicker}
            </p>
            <h2 className="mt-3 max-w-3xl text-2xl font-semibold tracking-tight md:text-3xl">
              {content.founderTitle}
            </h2>
            <p className="pl-muted mt-4 max-w-3xl text-sm leading-relaxed md:text-base">
              {content.founderBody}
            </p>
          </div>
        </div>
      </section>

      {/* Plans / Due diligence */}
      <section
        id={content.plans.length > 0 ? "planes" : "due-diligence"}
        className="pl-border relative z-10 border-t py-20 md:py-24"
      >
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <p className="pl-accent font-mono text-[10px] font-medium uppercase tracking-[0.24em]">
            {content.plansKicker}
          </p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight md:text-4xl">
            {content.plansTitle}
          </h2>
          {content.plansNote ? (
            <p className="pl-muted mt-4 max-w-3xl text-sm leading-relaxed">{content.plansNote}</p>
          ) : null}

          {content.plans.length > 0 ? (
            <div
              className={`mt-12 grid gap-4 ${
                content.plans.length >= 4 ? "md:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3"
              }`}
            >
              {content.plans.map((plan) => (
                <article
                  key={plan.name}
                  className={`flex flex-col rounded-2xl border p-6 ${
                    plan.featured
                      ? "border-[var(--pl-accent-strong)] bg-[var(--pl-soft)]"
                      : "border-[var(--pl-border)] bg-[var(--pl-panel)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.16em]">
                      {plan.name}
                    </h3>
                    {plan.featured ? (
                      <span className="pl-chip rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                        {t.recommended}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-4 flex items-baseline gap-1.5">
                    <span className="text-3xl font-semibold tracking-tight">{plan.price}</span>
                    {plan.period ? <span className="pl-subtle text-xs">{plan.period}</span> : null}
                  </p>
                  <p className="pl-muted mt-3 text-sm leading-relaxed">{plan.description}</p>
                  <ul className="mt-5 flex-1 space-y-2">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-xs leading-relaxed">
                        <Check className="pl-accent mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <CtaLink
                    href={plan.ctaHref}
                    className={`mt-6 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-xs font-semibold transition ${
                      plan.featured
                        ? "pl-btn-primary"
                        : "pl-btn-ghost"
                    }`}
                  >
                    {plan.ctaLabel}
                  </CtaLink>
                </article>
              ))}
            </div>
          ) : content.dueDiligencePoints?.length ? (
            <div className="pl-panel mt-12 rounded-3xl p-7 md:p-8">
              <ul className="grid gap-4 md:grid-cols-2">
                {content.dueDiligencePoints.map((point) => (
                  <li key={point} className="flex items-start gap-3 text-sm leading-relaxed">
                    <Check className="pl-accent mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                <CtaLink
                  href={content.primaryCta.href}
                  className="pl-btn-primary inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition"
                >
                  {content.primaryCta.label}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </CtaLink>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="pl-border relative z-10 border-t py-20 md:py-24">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-12 md:px-8">
          <div className="md:col-span-4">
            <p className="pl-accent font-mono text-[10px] font-medium uppercase tracking-[0.24em]">
              {t.faqKicker}
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">{t.faqTitle}</h2>
            <p className="pl-muted mt-4 text-sm leading-relaxed">{t.faqBody}</p>
          </div>
          <div className="md:col-span-8">
            <div className="pl-panel divide-y divide-[var(--pl-border)] rounded-2xl">
              {content.faq.map((item) => (
                <details key={item.q} className="group px-5 py-4 open:pb-5 md:px-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium marker:content-none">
                    <span>{item.q}</span>
                    <span className="pl-muted select-none text-lg leading-none transition group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="pl-muted mt-3 max-w-2xl text-sm leading-relaxed">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Reading (AEO) */}
      {content.reading.length ? (
        <section className="pl-border relative z-10 border-t py-14">
          <div className="mx-auto max-w-6xl px-5 md:px-8">
            <p className="pl-accent font-mono text-[10px] font-medium uppercase tracking-[0.24em]">
              {content.readingTitle}
            </p>
            <ul className="mt-5 grid gap-3 md:grid-cols-2">
              {content.reading.map((article) => (
                <li key={article.slug}>
                  <Link
                    href={`${base}/aprendizaje/${article.slug}`}
                    className="pl-panel group flex items-center justify-between gap-4 rounded-2xl p-5 text-sm font-medium transition hover:border-[var(--pl-border-strong)]"
                  >
                    <span>{article.title}</span>
                    <ArrowUpRight className="pl-accent h-4 w-4 shrink-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* Contact */}
      <section id="contacto" className="pl-border relative z-10 border-t py-20 md:py-24">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-12 md:px-8">
          <div className="md:col-span-5">
            <p className="pl-accent font-mono text-[10px] font-medium uppercase tracking-[0.24em]">
              {t.contactKicker}
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">
              {content.form.title}
            </h2>
            <p className="pl-muted mt-4 text-sm leading-relaxed md:text-base">
              {content.form.description}
            </p>
            <div className="pl-panel mt-8 rounded-2xl p-5 text-sm leading-relaxed">
              <p className="font-medium">{t.directEmail}</p>
              <a
                href="mailto:soporte@pandoras.finance"
                className="pl-muted mt-1 inline-block underline decoration-[var(--pl-border-strong)] underline-offset-4 transition hover:text-[var(--pl-fg)]"
              >
                soporte@pandoras.finance
              </a>
              <p className="pl-subtle mt-4 text-xs">{t.crmNote}</p>
            </div>
            <div className="pl-panel mt-4 rounded-2xl p-5 text-sm leading-relaxed">
              <p className="font-medium">{t.whatsappTitle}</p>
              <p className="pl-muted mt-1 text-xs">{t.whatsappBody}</p>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="pl-accent mt-3 inline-flex items-center gap-1.5 text-xs font-semibold underline underline-offset-4"
              >
                {t.whatsappCta}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
          <div className="md:col-span-7">
            <LeadForm
              vertical={content.key}
              copy={content.form}
              roleOptions={content.formRoleOptions}
              lang={locale}
            />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="pl-border relative z-10 border-t py-10">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="max-w-xl">
              <p className="font-mono text-sm font-semibold uppercase tracking-[0.22em]">Pandora&apos;s</p>
              <p className="pl-subtle mt-3 text-xs leading-relaxed">{content.disclaimer}</p>
            </div>
            <nav className="pl-muted flex flex-wrap gap-x-6 gap-y-2 text-xs" aria-label={t.footerLinksAria}>
              {VERTICAL_ORDER.map((key) => (
                <Link key={key} href={`${base}/${key}`} className="transition hover:text-[var(--pl-fg)]">
                  {VERTICAL_NAV_LABEL[key]}
                </Link>
              ))}
              <a href={`${base}/terms`} className="transition hover:text-[var(--pl-fg)]">
                {t.terms}
              </a>
              <a href="https://pandoras.finance/v2/legal/privacy" className="transition hover:text-[var(--pl-fg)]">
                {t.privacy}
              </a>
              <a href={`${DASHBOARD_URL}/portal/login`} className="transition hover:text-[var(--pl-fg)]">
                {t.portal}
              </a>
            </nav>
          </div>
          <p className="pl-subtle mt-8 text-[11px]">{t.footerNote}</p>
        </div>
      </footer>
    </div>
  );
}

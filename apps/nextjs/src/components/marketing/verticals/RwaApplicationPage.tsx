"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Check, Loader2, MessageCircle, ShieldCheck, X } from "lucide-react";

import { RWA_APPLICATION_COPY } from "~/lib/verticals/rwa-application";
import { LandingThemeToggle } from "./LandingThemeToggle";

const DASHBOARD_URL = "https://dash.pandoras.finance";
const WHATSAPP_NUMBER = "5213221374392";

const UTM_KEYS = ["gclid", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "origen"] as const;
const FIRST_TOUCH_COOKIE = "pandoras_ft";
const FIRST_TOUCH_DAYS = 30;

type SubmitState = "idle" | "loading" | "success";
type StepId = "contact" | "company" | "assetType" | "interest" | "details";

const STEP_IDS: StepId[] = ["contact", "company", "assetType", "interest", "details"];
const OPTIONAL_STEPS = new Set<StepId>(["interest"]);
const CHOICE_STEPS = new Set<StepId>(["assetType", "interest"]);

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

function readUtmFromUrl(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const params = new URLSearchParams(window.location.search);
  const out: Record<string, string> = {};
  for (const key of UTM_KEYS) {
    const value = params.get(key);
    if (value) out[key] = value.slice(0, 200);
  }
  return out;
}

function captureFirstTouch(): Record<string, string> {
  const existing = readCookie(FIRST_TOUCH_COOKIE);
  if (existing) {
    try {
      const parsed = JSON.parse(existing) as Record<string, string>;
      if (parsed && Object.keys(parsed).length) return parsed;
    } catch {
      /* cookie corrupta: se reescribe */
    }
  }
  const current = readUtmFromUrl();
  if (Object.keys(current).length) {
    document.cookie = `${FIRST_TOUCH_COOKIE}=${encodeURIComponent(JSON.stringify(current))}; path=/; max-age=${
      FIRST_TOUCH_DAYS * 86400
    }; SameSite=Lax`;
    return current;
  }
  return {};
}

function track(event: "landing_view" | "lead_submit", locale: "es" | "en", extra?: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  try {
    const payload = JSON.stringify({
      event,
      vertical: "rwa",
      lang: locale,
      path: window.location.pathname,
      referrer: document.referrer || null,
      ...extra,
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/verticals/track", new Blob([payload], { type: "application/json" }));
    } else {
      fetch("/api/verticals/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => undefined);
    }
  } catch {
    /* telemetría best-effort */
  }
}

export function RwaApplicationPage({ locale }: { locale: "es" | "en" }) {
  const t = RWA_APPLICATION_COPY[locale];
  const base = `/${locale}`;
  const otherLocaleHref = locale === "es" ? "/en/rwa/apply" : "/es/rwa/aplicar";
  const [state, setState] = useState<SubmitState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [form, setForm] = useState({
    name: "",
    email: "",
    company: "",
    phone: "",
    assetType: "",
    interest: "",
    message: "",
    consent: false,
    website_url: "",
  });

  const currentStep = STEP_IDS[stepIndex] ?? "contact";
  const stepCopy = t.form.steps[currentStep];
  const isLastStep = stepIndex === STEP_IDS.length - 1;
  const isChoiceStep = CHOICE_STEPS.has(currentStep);
  const isOptionalStep = OPTIONAL_STEPS.has(currentStep);
  const progress = Math.round(((stepIndex + 1) / STEP_IDS.length) * 100);

  useEffect(() => {
    const firstTouch = captureFirstTouch();
    track("landing_view", locale, { utm: firstTouch });
  }, [locale]);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError(null);
  }

  function validateStep(step: StepId): string | null {
    switch (step) {
      case "contact":
        if (!form.name.trim()) return t.form.errors.name;
        return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(form.email.trim()) ? null : t.form.errors.email;
      case "company":
        return form.company.trim() ? null : t.form.errors.company;
      case "assetType":
        return form.assetType ? null : t.form.errors.assetType;
      case "details":
        return form.consent ? null : t.form.errors.consent;
      default:
        return null;
    }
  }

  function goNext() {
    const validationError = validateStep(currentStep);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    if (isLastStep) {
      void submitApplication();
      return;
    }
    setStepIndex((index) => Math.min(index + 1, STEP_IDS.length - 1));
  }

  function skipStep() {
    setError(null);
    setStepIndex((index) => Math.min(index + 1, STEP_IDS.length - 1));
  }

  function goBack() {
    setError(null);
    setStepIndex((index) => Math.max(0, index - 1));
  }

  function choose(field: "assetType" | "interest", value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setError(null);
    setStepIndex((index) => Math.min(index + 1, STEP_IDS.length - 1));
  }

  async function submitApplication() {
    const requiredSteps: StepId[] = ["contact", "company", "assetType", "details"];
    for (const step of requiredSteps) {
      const validationError = validateStep(step);
      if (validationError) {
        setError(validationError);
        setStepIndex(STEP_IDS.indexOf(step));
        return;
      }
    }

    setState("loading");
    setError(null);
    try {
      const firstTouch = captureFirstTouch();
      const current = readUtmFromUrl();
      const utm = Object.keys(firstTouch).length ? firstTouch : current;
      const origen =
        new URLSearchParams(window.location.search).get("origen") ||
        (typeof utm.origen === "string" && utm.origen.trim() ? utm.origen : undefined);

      const response = await fetch("/api/verticals/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vertical: "rwa",
          lang: locale,
          name: form.name.trim(),
          email: form.email.trim(),
          company: form.company.trim(),
          phone: form.phone.trim() || undefined,
          assetType: form.assetType,
          interest: form.interest || undefined,
          message: form.message.trim() || undefined,
          consent: form.consent,
          website_url: form.website_url,
          landingPage: window.location.pathname,
          formType: "rwa_due_diligence",
          origen,
          ...utm,
        }),
      });

      const data = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!response.ok || !data?.ok) {
        setState("idle");
        setError(data?.error === "INVALID_INPUT" ? t.form.errors.invalid : t.form.errors.generic);
        return;
      }

      track("lead_submit", locale, {
        has_company: true,
        has_phone: Boolean(form.phone.trim()),
        rwa_application: true,
        utm,
      });
      setState("success");
    } catch {
      setState("idle");
      setError(t.form.errors.network);
    }
  }

  const fieldClass =
    "pl-panel w-full rounded-2xl px-5 py-4 text-lg text-[var(--pl-fg)] outline-none transition placeholder:text-[var(--pl-subtle)] focus:border-[var(--pl-accent-strong)]";
  const labelClass = "pl-muted mb-2 block font-mono text-[10px] font-medium uppercase tracking-[0.16em]";
  const whatsappText = encodeURIComponent(
    locale === "es"
      ? "Hola, vengo de la aplicación RWA y quiero revisar mi activo por due diligence."
      : "Hi, I'm coming from the RWA application and want to review my asset through due diligence.",
  );
  const applicantName = form.name.trim();
  const applicantCompany = form.company.trim();
  const applicantAssetType = form.assetType.trim();
  const successWhatsappMessage = encodeURIComponent(
    locale === "es"
      ? `Hola, soy ${applicantName || "un prospecto"}${applicantCompany ? ` de ${applicantCompany}` : ""}. Acabo de enviar mi aplicación RWA por due diligence${applicantAssetType ? ` (activo: ${applicantAssetType})` : ""}. Quiero dar seguimiento.`
      : `Hi, I'm ${applicantName || "a prospect"}${applicantCompany ? ` from ${applicantCompany}` : ""}. I just submitted my RWA application for due diligence${applicantAssetType ? ` (asset: ${applicantAssetType})` : ""}. I'd like to follow up.`,
  );
  const successWhatsappHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${successWhatsappMessage}`;

  return (
    <div className="pl-root pl-rwa min-h-screen">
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
          --pl-header: rgba(7,7,10,.82);
          --pl-accent: #fcd34d;
          --pl-accent-strong: #f59e0b;
          --pl-accent-fg: #1c1205;
          --pl-soft: rgba(245,158,11,.10);
          --pl-glow: rgba(120,53,15,.30);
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
          --pl-header: rgba(250,249,246,.86);
          --pl-grid: rgba(24,24,27,.05);
          --pl-accent: #b45309; --pl-accent-strong: #92400e; --pl-accent-fg: #ffffff;
          --pl-soft: rgba(180,83,9,.08); --pl-glow: rgba(245,158,11,.15);
        }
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
        @keyframes rwaStepIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .rwa-step-enter { animation: rwaStepIn .22s ease-out; }
        @media (prefers-reduced-motion: reduce) {
          .rwa-step-enter { animation: none; }
        }
      `}</style>

      <div className="pointer-events-none fixed inset-0 z-0 pl-bg-grid opacity-70" aria-hidden="true" />

      <header className="pl-header sticky top-0 z-50 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:px-8">
          <Link href="/v3" className="flex items-center gap-2.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--pl-accent)]" />
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.24em]">Pandora&apos;s</span>
            <span className="pl-subtle font-mono text-[10px] uppercase tracking-[0.2em]">Finance</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label={t.nav.aria}>
            {[
              { key: "hermes", label: "Hermes" },
              { key: "growth", label: "Growth" },
              { key: "rwa", label: "RWA" },
            ].map((item) => (
              <Link
                key={item.key}
                href={`${base}/${item.key}`}
                className={`rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] transition ${
                  item.key === "rwa"
                    ? "border border-[var(--pl-border-strong)] bg-[var(--pl-soft)] text-[var(--pl-accent)]"
                    : "pl-muted border border-transparent hover:text-[var(--pl-fg)]"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href={otherLocaleHref}
              className="pl-muted font-mono text-[10px] uppercase tracking-[0.18em] transition hover:text-[var(--pl-fg)]"
            >
              {locale === "es" ? "EN" : "ES"}
            </Link>
            <LandingThemeToggle lang={locale} />
            <a
              href={`${DASHBOARD_URL}/portal/login`}
              className="pl-muted hidden text-xs font-medium transition hover:text-[var(--pl-fg)] sm:inline"
            >
              {t.nav.login}
            </a>
            <a
              href="#aplicar"
              className="pl-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition"
            >
              {t.nav.cta}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-x-0 -top-40 mx-auto h-[560px] max-w-5xl rounded-full blur-3xl"
            style={{ background: "radial-gradient(circle at center, var(--pl-glow), transparent 70%)" }}
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-20 md:px-8 md:pb-28 md:pt-28">
            <p className="pl-chip inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-[0.22em]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {t.hero.eyebrow}
            </p>
            <h1 className="mt-7 max-w-4xl text-4xl font-semibold leading-[1.04] tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
              {t.hero.title}{" "}
              <span className="pl-accent-gradient block">{t.hero.accent}</span>
            </h1>
            <p className="pl-muted mt-7 max-w-3xl text-base leading-relaxed md:text-lg">{t.hero.subtitle}</p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <a
                href="#aplicar"
                className="pl-btn-primary inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition"
              >
                {t.hero.ctaPrimary}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href="#evaluamos"
                className="pl-btn-ghost inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-medium transition"
              >
                {t.hero.ctaSecondary}
              </a>
            </div>

            <ul className="mt-10 flex flex-wrap gap-2.5">
              {t.hero.chips.map((chip) => (
                <li
                  key={chip}
                  className="pl-panel inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium"
                >
                  <Check className="pl-accent h-3.5 w-3.5" aria-hidden="true" />
                  {chip}
                </li>
              ))}
            </ul>

            <div className="mt-10 max-w-3xl rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] p-5 text-sm leading-relaxed text-amber-100/90 md:p-6">
              {t.hero.warning}
            </div>
          </div>
        </section>

        {/* Truth */}
        <section className="pl-border relative z-10 border-t py-20 md:py-24">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 md:grid-cols-12 md:px-8">
            <div className="md:col-span-5">
              <p className="pl-accent font-mono text-[10px] font-medium uppercase tracking-[0.24em]">{t.truth.kicker}</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">{t.truth.title}</h2>
              <p className="pl-muted mt-5 text-sm leading-relaxed md:text-base">{t.truth.body}</p>
            </div>
            <div className="md:col-span-7">
              <ul className="grid gap-3 sm:grid-cols-2">
                {t.truth.bullets.map((point, index) => (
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

        {/* Evaluation */}
        <section id="evaluamos" className="pl-border relative z-10 border-t py-20 md:py-24">
          <div className="mx-auto max-w-6xl px-5 md:px-8">
            <p className="pl-accent font-mono text-[10px] font-medium uppercase tracking-[0.24em]">{t.evaluation.kicker}</p>
            <h2 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight md:text-4xl">{t.evaluation.title}</h2>
            <p className="pl-muted mt-4 max-w-3xl text-sm leading-relaxed md:text-base">{t.evaluation.body}</p>
            <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {t.evaluation.points.map((point) => (
                <article key={point} className="pl-panel rounded-2xl p-6">
                  <Check className="pl-accent h-4 w-4" aria-hidden="true" />
                  <p className="mt-4 text-sm leading-relaxed">{point}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Filter */}
        <section className="pl-border relative z-10 border-t py-20 md:py-24">
          <div className="mx-auto max-w-6xl px-5 md:px-8">
            <p className="pl-accent font-mono text-[10px] font-medium uppercase tracking-[0.24em]">{t.filter.kicker}</p>
            <h2 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight md:text-4xl">{t.filter.title}</h2>
            <p className="pl-muted mt-4 max-w-3xl text-sm leading-relaxed md:text-base">{t.filter.body}</p>
            <div className="mt-12 grid gap-4 md:grid-cols-2">
              <div className="rounded-3xl border border-emerald-400/25 bg-emerald-400/[0.05] p-6 md:p-8">
                <h3 className="text-lg font-semibold text-emerald-200">{t.filter.forYouTitle}</h3>
                <ul className="mt-5 space-y-3">
                  {t.filter.forYou.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-zinc-200">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-3xl border border-rose-400/25 bg-rose-400/[0.05] p-6 md:p-8">
                <h3 className="text-lg font-semibold text-rose-200">{t.filter.notForYouTitle}</h3>
                <ul className="mt-5 space-y-3">
                  {t.filter.notForYou.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-zinc-300">
                      <X className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Process */}
        <section className="pl-border relative z-10 border-t py-20 md:py-24">
          <div className="mx-auto max-w-6xl px-5 md:px-8">
            <p className="pl-accent font-mono text-[10px] font-medium uppercase tracking-[0.24em]">{t.process.kicker}</p>
            <h2 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight md:text-4xl">{t.process.title}</h2>
            <ol className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {t.process.steps.map((step) => (
                <li key={step.n} className="pl-panel relative rounded-2xl p-6">
                  <span className="pl-accent font-mono text-[11px] font-semibold uppercase tracking-[0.24em]">{step.n}</span>
                  <h3 className="mt-4 text-lg font-semibold tracking-tight">{step.title}</h3>
                  <p className="pl-muted mt-2 text-sm leading-relaxed">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Application form — Typeform style */}
        <section id="aplicar" className="pl-border relative z-10 border-t py-20 md:py-24">
          <div className="mx-auto max-w-3xl px-5 md:px-8">
            <p className="pl-accent font-mono text-[10px] font-medium uppercase tracking-[0.24em]">{t.form.kicker}</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">{t.form.title}</h2>
            <p className="pl-muted mt-4 max-w-2xl text-sm leading-relaxed md:text-base">{t.form.subtitle}</p>

            <div className="pl-panel mt-10 rounded-3xl p-6 md:p-10">
              {state === "success" ? (
                <div role="status" className="rwa-step-enter">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-400/10">
                    <Check className="h-5 w-5 text-emerald-300" aria-hidden="true" />
                  </div>
                  <h3 className="mt-5 text-2xl font-semibold tracking-tight md:text-3xl">{t.form.successTitle}</h3>
                  <p className="pl-muted mt-3 text-sm leading-relaxed md:text-base">{t.form.successBody}</p>
                  <p className="pl-subtle mt-4 text-xs leading-relaxed">{t.form.successNote}</p>
                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <a
                      href={successWhatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-5 py-3 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-400/20"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      {t.form.successWhatsappCta}
                    </a>
                    <Link
                      href={`${base}/rwa`}
                      className="pl-btn-ghost inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-medium transition"
                    >
                      {locale === "es" ? "Volver a RWA" : "Back to RWA"}
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setState("idle");
                        setError(null);
                        setStepIndex(0);
                        setForm({
                          name: "",
                          email: "",
                          company: "",
                          phone: "",
                          assetType: "",
                          interest: "",
                          message: "",
                          consent: false,
                          website_url: "",
                        });
                      }}
                      className="pl-muted text-xs font-medium underline underline-offset-4 transition hover:text-[var(--pl-fg)]"
                    >
                      {t.form.labels.another}
                    </button>
                  </div>
                  <p className="pl-subtle mt-3 text-[11px] leading-relaxed">{t.form.successWhatsappHint}</p>
                </div>
              ) : (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    goNext();
                  }}
                  noValidate
                >
                  <div className="flex items-center justify-between gap-4 font-mono text-[10px] uppercase tracking-[0.18em]">
                    <span className="pl-accent">
                      {t.form.labels.step} {stepIndex + 1} {t.form.labels.of} {STEP_IDS.length}
                    </span>
                    <span className="pl-muted">{progress}%</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuemin={1}
                    aria-valuemax={STEP_IDS.length}
                    aria-valuenow={stepIndex + 1}
                    className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--pl-panel-2)]"
                  >
                    <div
                      className="h-full rounded-full bg-[var(--pl-accent-strong)] transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  {error ? (
                    <div
                      role="alert"
                      aria-live="assertive"
                      className="mt-6 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-300"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{error}</span>
                    </div>
                  ) : null}

                  <div key={currentStep} className="rwa-step-enter mt-8">
                    <h3 className="text-2xl font-semibold leading-tight tracking-tight md:text-4xl">
                      {stepCopy.question}
                    </h3>
                    <p className="pl-muted mt-3 text-sm leading-relaxed md:text-base">{stepCopy.helper}</p>

                    <div className="mt-8">
                      {currentStep === "contact" ? (
                        <div className="grid gap-5">
                          <div>
                            <label htmlFor="rwa-name" className={labelClass}>
                              {t.form.labels.name}
                            </label>
                            <input
                              id="rwa-name"
                              name="name"
                              type="text"
                              autoComplete="name"
                              autoFocus
                              value={form.name}
                              onChange={(event) => update("name", event.target.value)}
                              onKeyDown={(event) => {
                                if (event.key === "Enter") {
                                  event.preventDefault();
                                  document.getElementById("rwa-email")?.focus();
                                }
                              }}
                              className={fieldClass}
                              placeholder={t.form.placeholders.name}
                            />
                          </div>
                          <div>
                            <label htmlFor="rwa-email" className={labelClass}>
                              {t.form.labels.email}
                            </label>
                            <input
                              id="rwa-email"
                              name="email"
                              type="email"
                              autoComplete="email"
                              value={form.email}
                              onChange={(event) => update("email", event.target.value)}
                              className={fieldClass}
                              placeholder={t.form.placeholders.email}
                            />
                          </div>
                        </div>
                      ) : null}

                      {currentStep === "company" ? (
                        <input
                          id="rwa-company"
                          name="company"
                          type="text"
                          autoComplete="organization"
                          autoFocus
                          aria-label={t.form.labels.company}
                          value={form.company}
                          onChange={(event) => update("company", event.target.value)}
                          className={fieldClass}
                          placeholder={t.form.placeholders.company}
                        />
                      ) : null}

                      {currentStep === "assetType" ? (
                        <div className="grid gap-3 sm:grid-cols-2">
                          {t.form.assetTypes.map((option) => (
                            <button
                              key={option}
                              type="button"
                              onClick={() => choose("assetType", option)}
                              className="group flex w-full items-center justify-between gap-4 rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-panel)] px-5 py-4 text-left text-sm font-medium transition hover:border-[var(--pl-accent-strong)] hover:bg-[var(--pl-soft)]"
                            >
                              <span>{option}</span>
                              <ArrowRight className="h-4 w-4 shrink-0 opacity-40 transition group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                      ) : null}

                      {currentStep === "interest" ? (
                        <div className="grid gap-3">
                          {t.form.interestOptions.map((option) => (
                            <button
                              key={option}
                              type="button"
                              onClick={() => choose("interest", option)}
                              className="group flex w-full items-center justify-between gap-4 rounded-2xl border border-[var(--pl-border)] bg-[var(--pl-panel)] px-5 py-4 text-left text-sm font-medium transition hover:border-[var(--pl-accent-strong)] hover:bg-[var(--pl-soft)]"
                            >
                              <span>{option}</span>
                              <ArrowRight className="h-4 w-4 shrink-0 opacity-40 transition group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                      ) : null}

                      {currentStep === "details" ? (
                        <div className="grid gap-5">
                          <div>
                            <label htmlFor="rwa-message" className={labelClass}>
                              {t.form.labels.message}
                            </label>
                            <textarea
                              id="rwa-message"
                              name="message"
                              rows={3}
                              autoFocus
                              value={form.message}
                              onChange={(event) => update("message", event.target.value)}
                              className={fieldClass}
                              placeholder={t.form.placeholders.message}
                            />
                          </div>
                          <div>
                            <label htmlFor="rwa-phone" className={labelClass}>
                              {t.form.labels.phone}
                            </label>
                            <input
                              id="rwa-phone"
                              name="phone"
                              type="tel"
                              autoComplete="tel"
                              value={form.phone}
                              onChange={(event) => update("phone", event.target.value)}
                              className={fieldClass}
                              placeholder={t.form.placeholders.phone}
                            />
                          </div>
                          <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed">
                            <input
                              type="checkbox"
                              checked={form.consent}
                              onChange={(event) => update("consent", event.target.checked)}
                              className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--pl-border-strong)] accent-[var(--pl-accent-strong)]"
                            />
                            <span className="pl-muted">
                              {t.form.labels.consentPre}
                              <a href={`${base}/terms`} className="pl-accent underline underline-offset-2">
                                {t.form.labels.consentLink}
                              </a>
                              {t.form.labels.consentPost}
                            </span>
                          </label>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="sr-only" aria-hidden="true">
                    <label htmlFor="rwa-website">Website</label>
                    <input
                      id="rwa-website"
                      name="website_url"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={form.website_url}
                      onChange={(event) => update("website_url", event.target.value)}
                    />
                  </div>

                  <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--pl-border)] pt-6">
                    <div>
                      {stepIndex > 0 ? (
                        <button
                          type="button"
                          onClick={goBack}
                          className="pl-muted inline-flex items-center gap-1.5 text-xs font-medium transition hover:text-[var(--pl-fg)]"
                        >
                          ← {t.form.labels.back}
                        </button>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                      {isOptionalStep && !isLastStep ? (
                        <button
                          type="button"
                          onClick={skipStep}
                          className="pl-muted text-xs font-medium underline underline-offset-4 transition hover:text-[var(--pl-fg)]"
                        >
                          {t.form.labels.skip}
                        </button>
                      ) : null}
                      {!isChoiceStep ? (
                        <button
                          type="submit"
                          disabled={state === "loading"}
                          className="pl-btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {state === "loading" ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                              {t.form.labels.sending}
                            </>
                          ) : isLastStep ? (
                            <>
                              {t.form.labels.submit}
                              <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </>
                          ) : (
                            <>
                              {t.form.labels.next}
                              <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </>
                          )}
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {!isChoiceStep && !isLastStep ? (
                    <p className="pl-subtle mt-4 text-center text-[11px] md:text-left">{t.form.labels.enterHint}</p>
                  ) : null}
                </form>
              )}
            </div>

            <div className="mt-6 flex flex-col gap-3 text-xs md:flex-row md:items-center md:justify-between">
              <p className="pl-subtle max-w-xl leading-relaxed">
                {locale === "es"
                  ? "Tus datos entran al CRM de Pandora's con el tag RWA y quedan asociados a nuestra organización (tenant pandoras). No se comparten con otros tenants."
                  : "Your data enters Pandora's CRM with the RWA tag and is associated with our organization (tenant pandoras). It is not shared with other tenants."}
              </p>
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}?text=${whatsappText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="pl-accent inline-flex items-center gap-1.5 font-semibold underline underline-offset-4"
              >
                {locale === "es" ? "¿Dudas? Escríbenos por WhatsApp" : "Questions? Message us on WhatsApp"}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="pl-border relative z-10 border-t py-10">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="max-w-xl">
              <p className="font-mono text-sm font-semibold uppercase tracking-[0.22em]">Pandora&apos;s</p>
              <p className="pl-subtle mt-3 text-xs leading-relaxed">{t.footer.disclaimer}</p>
            </div>
            <nav className="pl-muted flex flex-wrap gap-x-6 gap-y-2 text-xs" aria-label={t.nav.aria}>
              <Link href={`${base}/hermes`} className="transition hover:text-[var(--pl-fg)]">
                Hermes
              </Link>
              <Link href={`${base}/growth`} className="transition hover:text-[var(--pl-fg)]">
                Growth
              </Link>
              <Link href={`${base}/rwa`} className="transition hover:text-[var(--pl-fg)]">
                RWA
              </Link>
              <a
                href="https://app.pandoras.finance?utm_source=pandoras_rwa_apply&utm_medium=referral&utm_campaign=agora_marketplace"
                className="transition hover:text-[var(--pl-fg)]"
              >
                Agora Marketplace
              </a>
              <Link href={`${base}/terms`} className="transition hover:text-[var(--pl-fg)]">
                {locale === "es" ? "Términos" : "Terms"}
              </Link>
            </nav>
          </div>
          <p className="pl-subtle mt-8 text-[11px]">{t.footer.note}</p>
        </div>
      </footer>
    </div>
  );
}

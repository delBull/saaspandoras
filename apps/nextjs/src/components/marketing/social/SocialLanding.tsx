"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";

import type {
  SocialLandingCopy,
  SocialLocale,
  SocialMotivo,
  SocialVertical,
} from "~/lib/social/landings";

interface SocialLandingProps {
  motivo: SocialMotivo;
  locale: SocialLocale;
  copy: SocialLandingCopy;
  defaultVertical: SocialVertical;
}

type SubmitState = "idle" | "loading" | "success" | "error";

const UTM_KEYS = [
  "gclid",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "origen",
] as const;

const FIRST_TOUCH_COOKIE = "pandoras_ft";
const FIRST_TOUCH_DAYS = 30;
const WHATSAPP_NUMBER = "5213221374392";

const FORM_UI = {
  es: {
    name: "Nombre",
    namePh: "Nombre y apellido",
    email: "Correo",
    emailPh: "nombre@correo.com",
    company: "Empresa o proyecto",
    companyPh: "Nombre de tu empresa o proyecto",
    phone: "WhatsApp (opcional)",
    phonePh: "Opcional",
    vertical: "¿Qué quieres ordenar primero?",
    verticalGrowth: "Growth — captación, CRM y contenido",
    verticalHermes: "Hermes — atención y seguimiento con IA",
    interest: "¿Qué tipo de participación te interesa?",
    interestPh: "Selecciona una opción",
    interestCapital: "Asignar capital",
    interestDeals: "Acceder a deals privados",
    interestExplore: "Explorar oportunidades",
    interestBuild: "Construir dentro del sistema",
    message: "Contexto (opcional)",
    messagePh: "Cuéntanos brevemente qué proceso quieres ordenar o qué te gustaría saber.",
    consent:
      "Acepto que Pandora's me responda por correo sobre esta solicitud. Puedo pedir la baja en cualquier momento.",
    privacyPre: "He leído el ",
    privacyLabel: "aviso de privacidad",
    privacyPost: ".",
    submit: "Enviar solicitud",
    sending: "Enviando…",
    errName: "Escribe tu nombre.",
    errEmail: "Escribe un correo válido.",
    errCompany: "Escribe el nombre de tu empresa o proyecto.",
    errInterest: "Selecciona una opción.",
    errConsent: "Necesitamos tu consentimiento para responderte por correo.",
    errGeneric:
      "No pudimos registrar tu solicitud. Intenta de nuevo o escríbenos a soporte@pandoras.finance.",
    errInvalid: "Revisa los datos del formulario e intenta de nuevo.",
    errNetwork: "No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.",
    another: "Enviar otra solicitud",
    formKicker: "Formulario",
    privacyHref: "/es/privacy",
    termsHref: "/es/terms",
  },
  en: {
    name: "Name",
    namePh: "First and last name",
    email: "Email",
    emailPh: "name@email.com",
    company: "Company or project",
    companyPh: "Your company or project name",
    phone: "WhatsApp (optional)",
    phonePh: "Optional",
    vertical: "What do you want to organize first?",
    verticalGrowth: "Growth — capture, CRM and content",
    verticalHermes: "Hermes — AI attention and follow-up",
    interest: "What type of participation interests you?",
    interestPh: "Select an option",
    interestCapital: "Allocate capital",
    interestDeals: "Access private deals",
    interestExplore: "Explore opportunities",
    interestBuild: "Build inside the system",
    message: "Context (optional)",
    messagePh: "Tell us briefly which process you want to organize or what you would like to know.",
    consent:
      "I agree that Pandora's may reply by email about this request. I can opt out at any time.",
    privacyPre: "I have read the ",
    privacyLabel: "privacy notice",
    privacyPost: ".",
    submit: "Send request",
    sending: "Sending…",
    errName: "Please enter your name.",
    errEmail: "Please enter a valid email.",
    errCompany: "Please enter your company or project name.",
    errInterest: "Please select an option.",
    errConsent: "We need your consent to reply by email.",
    errGeneric:
      "We could not register your request. Try again or write to soporte@pandoras.finance.",
    errInvalid: "Please review the form fields and try again.",
    errNetwork: "We could not reach the server. Check your connection and try again.",
    another: "Send another request",
    formKicker: "Form",
    privacyHref: "/en/privacy",
    termsHref: "/en/terms",
  },
} as const;

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

function readAttributionFromUrl(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const params = new URLSearchParams(window.location.search);
  const out: Record<string, string> = {};
  for (const key of UTM_KEYS) {
    const value = params.get(key);
    if (value) out[key] = value.slice(0, 200);
  }
  const kw = params.get("kw") || params.get("keyword");
  if (kw) out.keyword = kw.slice(0, 120);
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
  const current = readAttributionFromUrl();
  if (Object.keys(current).length) {
    document.cookie = `${FIRST_TOUCH_COOKIE}=${encodeURIComponent(JSON.stringify(current))}; path=/; max-age=${
      FIRST_TOUCH_DAYS * 86400
    }; SameSite=Lax`;
    return current;
  }
  return {};
}

function buildAttribution(): Record<string, string> {
  const firstTouch = captureFirstTouch();
  const current = readAttributionFromUrl();
  // La URL actual manda para la pieza concreta (p. ej. un kw nuevo); el
  // first-touch conserva la fuente original si la URL no trae nada.
  return { ...firstTouch, ...current };
}

export function SocialLanding({ motivo, locale, copy, defaultVertical }: SocialLandingProps) {
  const t = FORM_UI[locale];
  const [state, setState] = useState<SubmitState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [whatsappHref, setWhatsappHref] = useState(() => {
    const message =
      motivo === "proyectos"
        ? "Hola, vengo de Pandora's y quiero hablar sobre mi proyecto o pyme."
        : "Hola, vengo de Pandora's y quiero información para invertir o participar.";
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  });
  const [form, setForm] = useState({
    name: "",
    email: "",
    company: "",
    phone: "",
    vertical: defaultVertical as SocialVertical,
    interest: "",
    message: "",
    consent: false,
    website_url: "",
  });

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const keyword = params.get("kw") || params.get("keyword") || params.get("utm_content") || "";
      const base =
        motivo === "proyectos"
          ? "Hola, vengo de Pandora's y quiero hablar sobre mi proyecto o pyme."
          : "Hola, vengo de Pandora's y quiero información para invertir o participar.";
      const message = keyword ? `${base} (ref: ${keyword.slice(0, 80)})` : base;
      setWhatsappHref(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`);
    } catch {
      /* fallback: mensaje estático */
    }
  }, [motivo]);

  useEffect(() => {
    if (motivo !== "proyectos") return;
    try {
      const payload = JSON.stringify({
        event: "landing_view",
        vertical: form.vertical,
        lang: locale,
        path: window.location.pathname,
        referrer: document.referrer || null,
      });
      if (navigator.sendBeacon) {
        navigator.sendBeacon(
          "/api/verticals/track",
          new Blob([payload], { type: "application/json" }),
        );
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
    // Sólo al montar; el vertical inicial viene de la URL/defecto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!form.name.trim()) {
      setState("error");
      setError(t.errName);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(form.email.trim())) {
      setState("error");
      setError(t.errEmail);
      return;
    }
    if (motivo === "proyectos" && !form.company.trim()) {
      setState("error");
      setError(t.errCompany);
      return;
    }
    if (motivo === "invertir" && !form.interest) {
      setState("error");
      setError(t.errInterest);
      return;
    }
    if (!form.consent) {
      setState("error");
      setError(t.errConsent);
      return;
    }

    setState("loading");
    const attribution = buildAttribution();
    const keyword = attribution.keyword || "";
    const landingPage = window.location.pathname;

    try {
      if (motivo === "proyectos") {
        const response = await fetch("/api/verticals/lead", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            vertical: form.vertical,
            lang: locale,
            name: form.name.trim(),
            email: form.email.trim(),
            company: form.company.trim(),
            phone: form.phone.trim() || undefined,
            message: form.message.trim() || undefined,
            consent: form.consent,
            website_url: form.website_url,
            landingPage,
            origen: (keyword || `redes_${motivo}`).slice(0, 80),
            ...attribution,
          }),
        });
        const data = (await response.json().catch(() => null)) as
          | { ok?: boolean; error?: string }
          | null;
        if (!response.ok || !data?.ok) {
          setState("error");
          setError(data?.error === "INVALID_INPUT" ? t.errInvalid : t.errGeneric);
          return;
        }
      } else {
        const response = await fetch("/api/redes/invertir", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name.trim(),
            email: form.email.trim(),
            phone: form.phone.trim() || undefined,
            interest: form.interest,
            consent: form.consent,
            website_url: form.website_url,
            landingPage,
            keyword: keyword || undefined,
            lang: locale,
            ...attribution,
          }),
        });
        const data = (await response.json().catch(() => null)) as
          | { ok?: boolean; error?: string }
          | null;
        if (!response.ok || !data?.ok) {
          setState("error");
          setError(data?.error === "INVALID_INPUT" ? t.errInvalid : t.errGeneric);
          return;
        }
      }

      setState("success");
    } catch {
      setState("error");
      setError(t.errNetwork);
    }
  }

  const fieldClass =
    "w-full rounded-xl border border-zinc-800 bg-zinc-950/70 px-4 py-3 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-zinc-500";
  const labelClass =
    "mb-2 block font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-zinc-500";

  return (
    <div className="min-h-screen bg-[#080808] text-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-6 md:px-8">
        <Link href="/v3" className="flex items-center gap-3">
          <span className="text-sm font-bold uppercase tracking-[0.22em] text-white">
            Pandora&apos;s
          </span>
          <span className="hidden text-[9px] uppercase tracking-[0.28em] text-zinc-600 sm:block">
            Finance
          </span>
        </Link>
        <Link
          href="/v3"
          className="text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-500 transition hover:text-white"
        >
          {locale === "es" ? "Conocer Pandora's" : "About Pandora's"} →
        </Link>
      </header>

      <main>
        <section className="relative overflow-hidden px-5 pb-20 pt-16 md:px-8 md:pb-28 md:pt-24">
          <div className="pointer-events-none absolute left-1/2 top-[-20%] h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-white/[0.03] blur-[120px]" />
          <div className="relative mx-auto max-w-5xl">
            <p className="font-mono text-[10px] uppercase tracking-[0.32em] text-zinc-500">
              {copy.eyebrow}
            </p>
            <h1 className="mt-6 max-w-4xl text-[clamp(2.3rem,6vw,4.8rem)] font-semibold leading-[1.04] tracking-tight">
              {copy.title}
              <br />
              <span className="font-light text-zinc-400">{copy.accent}</span>
            </h1>
            <p className="mt-7 max-w-2xl text-base font-light leading-relaxed text-zinc-400 md:text-lg">
              {copy.subtitle}
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <a
                href="#formulario"
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-[11px] font-black uppercase tracking-[0.18em] text-black transition hover:bg-zinc-200"
              >
                {copy.submitLabel}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <span className="inline-flex items-center gap-2 text-[11px] text-zinc-500">
                <ShieldCheck className="h-4 w-4 text-zinc-600" aria-hidden="true" />
                {locale === "es"
                  ? "Sin compromiso. Respondemos por correo."
                  : "No commitment. We reply by email."}
              </span>
            </div>
          </div>
        </section>

        <section className="border-t border-white/[0.06] px-5 py-16 md:px-8 md:py-20">
          <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-[0.9fr_1.1fr]">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-zinc-500">
                {copy.bulletsTitle}
              </p>
              <div className="mt-6 space-y-4">
                {copy.bullets.map((bullet, index) => (
                  <div
                    key={bullet.title}
                    className="rounded-2xl border border-zinc-800/70 bg-zinc-950/50 p-5"
                  >
                    <div className="flex items-center gap-3">
                      {index === 0 ? (
                        <Sparkles className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                      ) : index === 1 ? (
                        <Workflow className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                      )}
                      <h2 className="text-sm font-semibold tracking-tight text-white">
                        {bullet.title}
                      </h2>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-500">{bullet.body}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-zinc-500">
                {copy.stepsTitle}
              </p>
              <ol className="mt-6 space-y-6">
                {copy.steps.map((step) => (
                  <li key={step.n} className="flex gap-5">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-800 font-mono text-[11px] font-bold text-zinc-500">
                      {step.n}
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-white">{step.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-zinc-500">{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {copy.faq && copy.faq.length > 0 ? (
          <section
            id="preguntas"
            aria-labelledby="social-faq-title"
            className="border-t border-white/[0.06] px-5 py-16 md:px-8 md:py-20"
          >
            <div className="mx-auto max-w-3xl">
              <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-zinc-500">
                FAQ
              </p>
              <h2
                id="social-faq-title"
                className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl"
              >
                {copy.faqTitle ?? "Preguntas frecuentes"}
              </h2>
              <dl className="mt-8 divide-y divide-white/[0.06] border-y border-white/[0.06]">
                {copy.faq.map((item) => (
                  <div key={item.q} className="py-5">
                    <dt className="text-sm font-semibold text-white">{item.q}</dt>
                    <dd className="mt-2 text-sm leading-relaxed text-zinc-400">{item.a}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        ) : null}

        <section id="formulario" className="border-t border-white/[0.06] px-5 py-16 md:px-8 md:py-24">
          <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-[0.9fr_1.1fr]">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-zinc-500">
                {t.formKicker}
              </p>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">
                {copy.formTitle}
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-zinc-500">
                {copy.formDescription}
              </p>
              <div className="mt-8">
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-zinc-600">
                  {copy.linksTitle}
                </p>
                <ul className="mt-3 space-y-2 text-sm">
                  {copy.links.map((link) => (
                    <li key={`${link.label}-${link.href}`}>
                      <Link
                        href={link.href}
                        className="text-zinc-400 underline decoration-zinc-700 underline-offset-4 transition hover:text-white"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {state === "success" ? (
              <div role="status" className="rounded-3xl border border-zinc-800 bg-zinc-950/60 p-8 md:p-10">
                <CheckCircle2 className="h-6 w-6 text-emerald-400" aria-hidden="true" />
                <h3 className="mt-5 text-2xl font-semibold tracking-tight">
                  {copy.successTitle}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-zinc-400">{copy.successBody}</p>
                <button
                  type="button"
                  onClick={() => setState("idle")}
                  className="mt-6 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500 transition hover:text-white"
                >
                  {t.another}
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="rounded-3xl border border-zinc-800 bg-zinc-950/60 p-6 md:p-8"
              >
                {error ? (
                  <div
                    role="alert"
                    aria-live="assertive"
                    className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                ) : null}

                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <label htmlFor="social-name" className={labelClass}>
                      {t.name}
                    </label>
                    <input
                      id="social-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      value={form.name}
                      onChange={(event) => update("name", event.target.value)}
                      className={fieldClass}
                      placeholder={t.namePh}
                    />
                  </div>
                  <div>
                    <label htmlFor="social-email" className={labelClass}>
                      {t.email}
                    </label>
                    <input
                      id="social-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={form.email}
                      onChange={(event) => update("email", event.target.value)}
                      className={fieldClass}
                      placeholder={t.emailPh}
                    />
                  </div>
                  {motivo === "proyectos" ? (
                    <div>
                      <label htmlFor="social-company" className={labelClass}>
                        {t.company}
                      </label>
                      <input
                        id="social-company"
                        name="company"
                        type="text"
                        autoComplete="organization"
                        required
                        value={form.company}
                        onChange={(event) => update("company", event.target.value)}
                        className={fieldClass}
                        placeholder={t.companyPh}
                      />
                    </div>
                  ) : null}
                  <div>
                    <label htmlFor="social-phone" className={labelClass}>
                      {t.phone}
                    </label>
                    <input
                      id="social-phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      value={form.phone}
                      onChange={(event) => update("phone", event.target.value)}
                      className={fieldClass}
                      placeholder={t.phonePh}
                    />
                  </div>
                  {motivo === "proyectos" ? (
                    <div className="md:col-span-2">
                      <label htmlFor="social-vertical" className={labelClass}>
                        {t.vertical}
                      </label>
                      <select
                        id="social-vertical"
                        name="vertical"
                        value={form.vertical}
                        onChange={(event) =>
                          update("vertical", event.target.value as SocialVertical)
                        }
                        className={fieldClass}
                      >
                        <option value="growth">{t.verticalGrowth}</option>
                        <option value="hermes">{t.verticalHermes}</option>
                      </select>
                    </div>
                  ) : (
                    <div className="md:col-span-2">
                      <label htmlFor="social-interest" className={labelClass}>
                        {t.interest}
                      </label>
                      <select
                        id="social-interest"
                        name="interest"
                        required
                        value={form.interest}
                        onChange={(event) => update("interest", event.target.value)}
                        className={fieldClass}
                      >
                        <option value="">{t.interestPh}</option>
                        <option value="capital">{t.interestCapital}</option>
                        <option value="deals">{t.interestDeals}</option>
                        <option value="explore">{t.interestExplore}</option>
                        <option value="build">{t.interestBuild}</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="mt-5">
                  <label htmlFor="social-message" className={labelClass}>
                    {t.message}
                  </label>
                  <textarea
                    id="social-message"
                    name="message"
                    rows={3}
                    value={form.message}
                    onChange={(event) => update("message", event.target.value)}
                    className={fieldClass}
                    placeholder={t.messagePh}
                  />
                </div>

                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="social-website">Website</label>
                  <input
                    id="social-website"
                    name="website_url"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={form.website_url}
                    onChange={(event) => update("website_url", event.target.value)}
                  />
                </div>

                <label className="mt-6 flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-zinc-400">
                  <input
                    type="checkbox"
                    required
                    checked={form.consent}
                    onChange={(event) => update("consent", event.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-zinc-700 accent-white"
                  />
                  <span>
                    {t.consent}{" "}
                    <a
                      href={t.privacyHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-zinc-300 underline underline-offset-2"
                    >
                      {t.privacyPre}
                      {t.privacyLabel}
                    </a>
                    {t.privacyPost}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={state === "loading"}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3.5 text-sm font-semibold text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50 md:w-auto"
                >
                  {state === "loading" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      {t.sending}
                    </>
                  ) : (
                    copy.submitLabel
                  )}
                </button>
              </form>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.06] px-5 py-10 md:px-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-5 md:flex-row md:items-start md:justify-between">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.22em] text-white">
              Pandora&apos;s Finance
            </p>
            <p className="mt-3 text-[11px] leading-relaxed text-zinc-600">{copy.disclaimer}</p>
          </div>
          <nav className="flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-zinc-500">
            <Link href={`/${locale}/terms`} target="_blank" rel="noopener noreferrer" className="transition hover:text-white">
              {locale === "es" ? "Términos" : "Terms"}
            </Link>
            <Link href={`/${locale}/privacy`} target="_blank" rel="noopener noreferrer" className="transition hover:text-white">
              {locale === "es" ? "Privacidad" : "Privacy"}
            </Link>
            <Link href="/v3" className="transition hover:text-white">
              pandoras.finance
            </Link>
          </nav>
        </div>
      </footer>

      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={locale === "es" ? "Hablar por WhatsApp" : "Chat on WhatsApp"}
        className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-3 text-[11px] font-bold uppercase tracking-[0.14em] text-black shadow-[0_10px_40px_rgba(16,185,129,0.35)] transition hover:bg-emerald-400"
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        {locale === "es" ? "WhatsApp" : "WhatsApp"}
      </a>
    </div>
  );
}

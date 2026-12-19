"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, Loader2 } from "lucide-react";

import type { VerticalFormCopy, VerticalKey } from "~/lib/verticals/content";

interface LeadFormProps {
  vertical: VerticalKey;
  copy: VerticalFormCopy;
  roleOptions: string[];
  lang: string;
}

type SubmitState = "idle" | "loading" | "success" | "error";

const UTM_KEYS = ["gclid", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "origen"] as const;
const FIRST_TOUCH_COOKIE = "pandoras_ft";
const FIRST_TOUCH_DAYS = 30;

const L = {
  es: {
    name: "Nombre",
    namePh: "Nombre y apellido",
    email: "Correo de trabajo",
    emailPh: "nombre@empresa.com",
    company: "Empresa o proyecto",
    companyPh: "Nombre de tu empresa o proyecto",
    phone: "WhatsApp (opcional)",
    phonePh: "Opcional",
    consent: "Acepto que Pandora's me responda por correo sobre esta solicitud. Puedo pedir la baja en cualquier momento.",
    termsPre: "He leído el ",
    termsLink: "aviso de privacidad",
    termsPost: ".",
    more: "Cuéntanos más (opcional)",
    role: "Tu rol",
    interest: "¿Qué quieres ordenar primero?",
    message: "Contexto",
    submit: "Enviar solicitud",
    sending: "Enviando…",
    errName: "Escribe tu nombre.",
    errEmail: "Escribe un correo válido.",
    errCompany: "Escribe el nombre de tu empresa o proyecto.",
    errConsent: "Necesitamos tu consentimiento para responderte por correo.",
    errGeneric: "No pudimos registrar tu solicitud. Intenta de nuevo o escríbenos a soporte@pandoras.finance.",
    errInvalid: "Revisa los datos del formulario e intenta de nuevo.",
    errNetwork: "No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.",
    another: "Enviar otro mensaje",
  },
  en: {
    name: "Name",
    namePh: "First and last name",
    email: "Work email",
    emailPh: "name@company.com",
    company: "Company or project",
    companyPh: "Your company or project name",
    phone: "WhatsApp (optional)",
    phonePh: "Optional",
    consent: "I agree that Pandora's may reply by email about this request. I can opt out at any time.",
    termsPre: "I have read the ",
    termsLink: "privacy notice",
    termsPost: ".",
    more: "Tell us more (optional)",
    role: "Your role",
    interest: "What do you want to organize first?",
    message: "Context",
    submit: "Send request",
    sending: "Sending…",
    errName: "Please enter your name.",
    errEmail: "Please enter a valid email.",
    errCompany: "Please enter your company or project name.",
    errConsent: "We need your consent to reply by email.",
    errGeneric: "We could not register your request. Try again or write to soporte@pandoras.finance.",
    errInvalid: "Please review the form fields and try again.",
    errNetwork: "We could not reach the server. Check your connection and try again.",
    another: "Send another message",
  },
} as const;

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

/** Guarda la primera fuente no vacía durante 30 días (first-touch). */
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

function track(event: "landing_view" | "lead_submit", vertical: VerticalKey, lang: string, extra?: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  try {
    const payload = JSON.stringify({
      event,
      vertical,
      lang,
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
    /* telemetría best-effort: no bloquea la conversión */
  }
}

/**
 * Formulario de contacto de las tres verticales.
 *
 * Paso 1: nombre, correo de trabajo, empresa/proyecto (obligatorios) y
 * WhatsApp (opcional). Rol, interés y contexto se muestran colapsados como
 * opcionales. Mantiene el honeypot y envía UTM de primer toque.
 */
export function LeadForm({ vertical, copy, roleOptions, lang }: LeadFormProps) {
  const locale = lang === "en" ? "en" : "es";
  const t = L[locale];
  const [state, setState] = useState<SubmitState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    company: "",
    phone: "",
    role: "",
    interest: "",
    message: "",
    consent: false,
    website_url: "",
  });

  useEffect(() => {
    const firstTouch = captureFirstTouch();
    track("landing_view", vertical, locale, { utm: firstTouch });
  }, [vertical, locale]);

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
    if (!form.company.trim()) {
      setState("error");
      setError(t.errCompany);
      return;
    }
    if (!form.consent) {
      setState("error");
      setError(t.errConsent);
      return;
    }

    setState("loading");

    try {
      // First-touch: si ya hay cookie, manda esa fuente; si no, la URL actual.
      const firstTouch = captureFirstTouch();
      const current = readUtmFromUrl();
      const utm = Object.keys(firstTouch).length ? firstTouch : current;

      const response = await fetch("/api/verticals/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vertical,
          lang: locale,
          name: form.name.trim(),
          email: form.email.trim(),
          company: form.company.trim(),
          phone: form.phone.trim() || undefined,
          role: form.role || undefined,
          interest: form.interest || undefined,
          message: form.message.trim() || undefined,
          consent: form.consent,
          website_url: form.website_url,
          landingPage: window.location.pathname,
          ...utm,
        }),
      });

      const data = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!response.ok || !data?.ok) {
        setState("error");
        setError(data?.error === "INVALID_INPUT" ? t.errInvalid : t.errGeneric);
        return;
      }

      track("lead_submit", vertical, locale, {
        has_company: true,
        has_phone: Boolean(form.phone.trim()),
        utm,
      });
      setState("success");
    } catch {
      setState("error");
      setError(t.errNetwork);
    }
  }

  if (state === "success") {
    return (
      <div
        role="status"
        className="pl-panel rounded-3xl p-8 md:p-10"
      >
        <CheckCircle2 className="pl-accent h-6 w-6" aria-hidden="true" />
        <h3 className="mt-5 text-2xl font-semibold tracking-tight">{copy.successTitle}</h3>
        <p className="pl-muted mt-3 text-sm leading-relaxed">{copy.successBody}</p>
        <button
          type="button"
          onClick={() => setState("idle")}
          className="pl-muted mt-6 font-mono text-[11px] font-medium uppercase tracking-[0.18em] transition hover:text-[var(--pl-fg)]"
        >
          {t.another}
        </button>
      </div>
    );
  }

  const fieldClass =
    "pl-panel w-full rounded-xl px-4 py-3 text-sm outline-none transition placeholder:text-[var(--pl-subtle)] focus:border-[var(--pl-accent-strong)]";
  const labelClass = "pl-muted mb-2 block font-mono text-[10px] font-medium uppercase tracking-[0.16em]";

  return (
    <form onSubmit={handleSubmit} noValidate className="pl-panel rounded-3xl p-6 md:p-8">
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
          <label htmlFor="lead-name" className={labelClass}>
            {t.name}
          </label>
          <input
            id="lead-name"
            name="name"
            type="text"
            autoComplete="name"
            required
            aria-invalid={Boolean(error && !form.name.trim())}
            value={form.name}
            onChange={(event) => update("name", event.target.value)}
            className={fieldClass}
            placeholder={t.namePh}
          />
        </div>
        <div>
          <label htmlFor="lead-email" className={labelClass}>
            {t.email}
          </label>
          <input
            id="lead-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            aria-invalid={Boolean(error && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(form.email.trim()))}
            value={form.email}
            onChange={(event) => update("email", event.target.value)}
            className={fieldClass}
            placeholder={t.emailPh}
          />
        </div>
        <div>
          <label htmlFor="lead-company" className={labelClass}>
            {t.company}
          </label>
          <input
            id="lead-company"
            name="company"
            type="text"
            autoComplete="organization"
            required
            aria-invalid={Boolean(error && !form.company.trim())}
            value={form.company}
            onChange={(event) => update("company", event.target.value)}
            className={fieldClass}
            placeholder={t.companyPh}
          />
        </div>
        <div>
          <label htmlFor="lead-phone" className={labelClass}>
            {t.phone}
          </label>
          <input
            id="lead-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            value={form.phone}
            onChange={(event) => update("phone", event.target.value)}
            className={fieldClass}
            placeholder={t.phonePh}
          />
        </div>
      </div>

      <div className="mt-5">
        <button
          type="button"
          onClick={() => setShowMore((value) => !value)}
          aria-expanded={showMore}
          aria-controls="lead-more"
          className="pl-muted inline-flex items-center gap-1.5 text-xs font-medium transition hover:text-[var(--pl-fg)]"
        >
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${showMore ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
          {t.more}
        </button>

        {showMore ? (
          <div id="lead-more" className="mt-4 grid gap-5 md:grid-cols-2">
            <div>
              <label htmlFor="lead-role" className={labelClass}>
                {t.role}
              </label>
              <select
                id="lead-role"
                name="role"
                value={form.role}
                onChange={(event) => update("role", event.target.value)}
                className={fieldClass}
              >
                <option value="">{locale === "en" ? "Select" : "Selecciona"}</option>
                {roleOptions.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>
            {copy.interestOptions?.length ? (
              <div>
                <label htmlFor="lead-interest" className={labelClass}>
                  {t.interest}
                </label>
                <select
                  id="lead-interest"
                  name="interest"
                  value={form.interest}
                  onChange={(event) => update("interest", event.target.value)}
                  className={fieldClass}
                >
                  <option value="">{locale === "en" ? "Select" : "Selecciona"}</option>
                  {copy.interestOptions.map((interest) => (
                    <option key={interest} value={interest}>
                      {interest}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div className="md:col-span-2">
              <label htmlFor="lead-message" className={labelClass}>
                {t.message}
              </label>
              <textarea
                id="lead-message"
                name="message"
                rows={3}
                value={form.message}
                onChange={(event) => update("message", event.target.value)}
                className={fieldClass}
                placeholder={copy.messagePlaceholder}
              />
            </div>
          </div>
        ) : null}
      </div>

      {/* Honeypot anti-bots */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="lead-website">Website</label>
        <input
          id="lead-website"
          name="website_url"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={form.website_url}
          onChange={(event) => update("website_url", event.target.value)}
        />
      </div>

      <label className="mt-6 flex cursor-pointer items-start gap-3 text-xs leading-relaxed">
        <input
          type="checkbox"
          required
          checked={form.consent}
          onChange={(event) => update("consent", event.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--pl-border-strong)] accent-[var(--pl-accent-strong)]"
        />
        <span className="pl-muted">
          {t.consent}{" "}
          <a href={`/${locale}/terms`} className="pl-accent underline underline-offset-2">
            {t.termsPre}
            {t.termsLink}
          </a>
          {t.termsPost}
        </span>
      </label>

      <button
        type="submit"
        disabled={state === "loading"}
        className="pl-btn-primary mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 md:w-auto"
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
  );
}

"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

import type { VerticalFormCopy, VerticalKey } from "~/lib/verticals/content";

interface LeadFormProps {
  vertical: VerticalKey;
  copy: VerticalFormCopy;
  roleOptions: string[];
  lang: string;
  buttonClass: string;
  focusClass: string;
}

type SubmitState = "idle" | "loading" | "success" | "error";

const UTM_KEYS = ["gclid", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

/**
 * Formulario de contacto de las tres verticales.
 *
 * No habla con el dashboard directamente: manda al proxy `/api/verticals/lead`,
 * que resuelve el tenant `pandoras` en servidor y registra lead + consentimiento.
 */
export function LeadForm({
  vertical,
  copy,
  roleOptions,
  lang,
  buttonClass,
  focusClass,
}: LeadFormProps) {
  const [state, setState] = useState<SubmitState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    company: "",
    role: roleOptions[0] ?? "",
    interest: copy.interestOptions?.[0] ?? "",
    message: "",
    consent: false,
    website_url: "",
  });

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!form.name.trim()) {
      setError("Escribe tu nombre.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(form.email.trim())) {
      setError("Escribe un correo válido.");
      return;
    }
    if (!form.consent) {
      setError("Necesitamos tu consentimiento para responderte por correo.");
      return;
    }

    setState("loading");

    try {
      const params = new URLSearchParams(window.location.search);
      const utm: Record<string, string> = {};
      for (const key of UTM_KEYS) {
        const value = params.get(key);
        if (value) utm[key] = value.slice(0, 200);
      }

      const response = await fetch("/api/verticals/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vertical,
          lang,
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || undefined,
          company: form.company.trim() || undefined,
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
        setError(
          data?.error === "INVALID_INPUT"
            ? "Revisa los datos del formulario e intenta de nuevo."
            : "No pudimos registrar tu solicitud. Intenta de nuevo o escríbenos a soporte@pandoras.finance.",
        );
        return;
      }

      setState("success");
    } catch {
      setState("error");
      setError("No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.");
    }
  }

  if (state === "success") {
    return (
      <div
        role="status"
        className="rounded-3xl border border-emerald-400/25 bg-emerald-400/[0.06] p-8 md:p-10"
      >
        <CheckCircle2 className="h-6 w-6 text-emerald-300" aria-hidden="true" />
        <h3 className="mt-5 text-2xl font-semibold tracking-tight text-white">{copy.successTitle}</h3>
        <p className="mt-3 text-sm leading-relaxed text-zinc-300">{copy.successBody}</p>
        <button
          type="button"
          onClick={() => setState("idle")}
          className="mt-6 text-xs font-medium uppercase tracking-[0.18em] text-zinc-400 transition hover:text-white"
        >
          Enviar otro mensaje
        </button>
      </div>
    );
  }

  const fieldClass = `w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white placeholder:text-zinc-600 outline-none transition focus:border-white/25 ${focusClass}`;
  const labelClass = "mb-2 block text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-400";

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-3xl border border-white/10 bg-white/[0.02] p-6 md:p-8"
    >
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="lead-name" className={labelClass}>
            Nombre
          </label>
          <input
            id="lead-name"
            name="name"
            type="text"
            autoComplete="name"
            required
            value={form.name}
            onChange={(event) => update("name", event.target.value)}
            className={fieldClass}
            placeholder="Nombre y apellido"
          />
        </div>
        <div>
          <label htmlFor="lead-email" className={labelClass}>
            Correo de trabajo
          </label>
          <input
            id="lead-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(event) => update("email", event.target.value)}
            className={fieldClass}
            placeholder="nombre@empresa.com"
          />
        </div>
        <div>
          <label htmlFor="lead-company" className={labelClass}>
            Empresa o proyecto
          </label>
          <input
            id="lead-company"
            name="company"
            type="text"
            autoComplete="organization"
            value={form.company}
            onChange={(event) => update("company", event.target.value)}
            className={fieldClass}
            placeholder="Opcional"
          />
        </div>
        <div>
          <label htmlFor="lead-phone" className={labelClass}>
            Teléfono o WhatsApp
          </label>
          <input
            id="lead-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            value={form.phone}
            onChange={(event) => update("phone", event.target.value)}
            className={fieldClass}
            placeholder="Opcional"
          />
        </div>
        <div>
          <label htmlFor="lead-role" className={labelClass}>
            Tu rol
          </label>
          <select
            id="lead-role"
            name="role"
            value={form.role}
            onChange={(event) => update("role", event.target.value)}
            className={fieldClass}
          >
            {roleOptions.map((option) => (
              <option key={option} value={option} className="bg-zinc-950">
                {option}
              </option>
            ))}
          </select>
        </div>
        {copy.interestOptions?.length ? (
          <div>
            <label htmlFor="lead-interest" className={labelClass}>
              {copy.interestLabel ?? "Interés"}
            </label>
            <select
              id="lead-interest"
              name="interest"
              value={form.interest}
              onChange={(event) => update("interest", event.target.value)}
              className={fieldClass}
            >
              {copy.interestOptions.map((option) => (
                <option key={option} value={option} className="bg-zinc-950">
                  {option}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      <div className="mt-5">
        <label htmlFor="lead-message" className={labelClass}>
          {copy.messageLabel ?? "Contexto"}
        </label>
        <textarea
          id="lead-message"
          name="message"
          rows={4}
          maxLength={2000}
          value={form.message}
          onChange={(event) => update("message", event.target.value)}
          className={`${fieldClass} resize-y`}
          placeholder={copy.messagePlaceholder}
        />
      </div>

      {/* Honeypot: un humano nunca lo llena. */}
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <label htmlFor="lead-website-url">Sitio web</label>
        <input
          id="lead-website-url"
          name="website_url"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={form.website_url}
          onChange={(event) => update("website_url", event.target.value)}
        />
      </div>

      <label className="mt-5 flex items-start gap-3 text-xs leading-relaxed text-zinc-400">
        <input
          type="checkbox"
          name="consent"
          checked={form.consent}
          onChange={(event) => update("consent", event.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-white/20 bg-white/5"
        />
        <span>
          Acepto que Pandora&apos;s me contacte por correo sobre esta solicitud y que mi correo entre a
          su secuencia de seguimiento. Puedo darme de baja en un clic en cualquier momento. Consulta
          el{" "}
          <a
            href="https://pandoras.finance/v2/legal/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-zinc-300 underline decoration-white/20 underline-offset-2 hover:text-white"
          >
            aviso de privacidad
          </a>
          .
        </span>
      </label>

      {error ? (
        <p role="alert" className="mt-4 flex items-start gap-2 text-sm text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}

      <button
        type="submit"
        disabled={state === "loading"}
        className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${buttonClass}`}
      >
        {state === "loading" ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Enviando
          </>
        ) : (
          copy.submitLabel
        )}
      </button>

      <p className="mt-4 text-center text-[11px] leading-relaxed text-zinc-500">
        Respuesta por correo. No compartimos tus datos con terceros.
      </p>
    </form>
  );
}

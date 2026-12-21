"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";

type Locale = "es" | "en";
type Segment = "invertir" | "proyecto";
type SubmitState = "idle" | "loading" | "success" | "error";

const UTM_KEYS = [
  "gclid",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
] as const;

const FIRST_TOUCH_COOKIE = "pandoras_ft";
const FIRST_TOUCH_DAYS = 30;

const COPY = {
  es: {
    eyebrow: "Acceso anticipado · Pandora's",
    title: "La app abre por fases.",
    accent: "Empieza por aquí.",
    subtitle:
      "Estamos preparando el marketplace donde inversionistas, proyectos y empresas van a operar en un solo lugar. Déjanos tu contexto y te escribimos cuando abramos el siguiente grupo de acceso.",
    bullets: [
      "Inversionistas y participantes: acceso curado a proyectos y activos reales, con reglas visibles.",
      "Proyectos, pymes y empresas: ordena captación, CRM, atención y seguimiento con Growth y Hermes.",
      "Sin apertura automática: revisamos cada solicitud y no prometemos resultados ni rendimientos.",
    ],
    formKicker: "Solicitud de acceso anticipado",
    formTitle: "Cuéntanos por dónde entras",
    formDescription:
      "Usamos tus datos sólo para responderte sobre este acceso. Puedes pedir la baja en cualquier momento.",
    tabInvest: "Quiero invertir o participar",
    tabProject: "Tengo un proyecto o empresa",
    name: "Nombre",
    namePh: "Nombre y apellido",
    email: "Correo",
    emailPh: "nombre@correo.com",
    phone: "WhatsApp (opcional)",
    company: "Empresa o proyecto",
    companyPh: "Nombre de tu empresa o proyecto",
    vertical: "¿Qué quieres ordenar primero?",
    verticalGrowth: "Growth — captación, CRM y contenido",
    verticalHermes: "Hermes — atención y seguimiento con IA",
    interest: "¿Qué tipo de participación te interesa?",
    interestExplore: "Explorar oportunidades",
    interestDeals: "Acceder a deals privados",
    interestCapital: "Asignar capital",
    interestBuild: "Construir dentro del sistema",
    message: "Contexto (opcional)",
    messagePh: "Cuéntanos brevemente qué buscas o qué proceso quieres ordenar.",
    consent:
      "Acepto que Pandora's me responda por correo sobre esta solicitud. Puedo pedir la baja en cualquier momento.",
    privacyPre: "He leído el ",
    privacyLabel: "aviso de privacidad",
    privacyPost: ".",
    submit: "Solicitar acceso anticipado",
    sending: "Enviando…",
    errName: "Escribe tu nombre.",
    errEmail: "Escribe un correo válido.",
    errCompany: "Escribe el nombre de tu empresa o proyecto.",
    errConsent: "Necesitamos tu consentimiento para responderte por correo.",
    errGeneric: "No pudimos registrar tu solicitud. Intenta de nuevo o escríbenos a soporte@pandoras.finance.",
    errInvalid: "Revisa los datos del formulario e intenta de nuevo.",
    errNetwork: "No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.",
    successTitle: "Recibimos tu solicitud",
    successBody:
      "Tu perfil quedó registrado para el siguiente grupo de acceso. Si encaja con lo que estamos abriendo, te escribiremos por correo con los siguientes pasos.",
    another: "Enviar otra solicitud",
    backHub: "Ver las landings de proyectos y participación",
    disclaimer:
      "Contenido informativo. No constituye asesoramiento financiero, legal o de inversión. No garantizamos resultados ni rendimientos.",
  },
  en: {
    eyebrow: "Early access · Pandora's",
    title: "The app opens in phases.",
    accent: "Start here.",
    subtitle:
      "We are preparing the marketplace where investors, projects and companies will operate in one place. Share your context and we will write to you when the next access group opens.",
    bullets: [
      "Investors and participants: curated access to projects and real-world assets with visible rules.",
      "Projects, SMBs and companies: organize capture, CRM, attention and follow-up with Growth and Hermes.",
      "No automatic opening: we review every request and do not promise results or returns.",
    ],
    formKicker: "Early access request",
    formTitle: "Tell us how you want to start",
    formDescription:
      "We use your data only to reply about this access. You can opt out at any time.",
    tabInvest: "I want to invest or participate",
    tabProject: "I have a project or company",
    name: "Name",
    namePh: "First and last name",
    email: "Email",
    emailPh: "name@email.com",
    phone: "WhatsApp (optional)",
    company: "Company or project",
    companyPh: "Your company or project name",
    vertical: "What do you want to organize first?",
    verticalGrowth: "Growth — capture, CRM and content",
    verticalHermes: "Hermes — AI attention and follow-up",
    interest: "What type of participation interests you?",
    interestExplore: "Explore opportunities",
    interestDeals: "Access private deals",
    interestCapital: "Allocate capital",
    interestBuild: "Build inside the system",
    message: "Context (optional)",
    messagePh: "Tell us briefly what you are looking for or which process you want to organize.",
    consent:
      "I agree that Pandora's may reply by email about this request. I can opt out at any time.",
    privacyPre: "I have read the ",
    privacyLabel: "privacy notice",
    privacyPost: ".",
    submit: "Request early access",
    sending: "Sending…",
    errName: "Please enter your name.",
    errEmail: "Please enter a valid email.",
    errCompany: "Please enter your company or project name.",
    errConsent: "We need your consent to reply by email.",
    errGeneric: "We could not register your request. Try again or write to soporte@pandoras.finance.",
    errInvalid: "Please review the form fields and try again.",
    errNetwork: "We could not reach the server. Check your connection and try again.",
    successTitle: "We received your request",
    successBody:
      "Your profile is registered for the next access group. If it fits what we are opening, we will write to you by email with the next steps.",
    another: "Send another request",
    backHub: "See project and participation landings",
    disclaimer:
      "Informational content. Not financial, legal or investment advice. We do not guarantee results or returns.",
  },
} as const;

function readAttribution(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const out: Record<string, string> = {};
  const store = window.localStorage;
  let firstTouch: Record<string, string> = {};
  try {
    const raw = window.sessionStorage.getItem("pandoras_ft") || document.cookie.match(/(?:^|; )pandoras_ft=([^;]*)/)?.[1];
    if (raw) firstTouch = JSON.parse(decodeURIComponent(raw)) as Record<string, string>;
  } catch {
    firstTouch = {};
  }
  const params = new URLSearchParams(window.location.search);
  for (const key of UTM_KEYS) {
    const value = params.get(key) || firstTouch[key];
    if (value) out[key] = value.slice(0, 200);
  }
  const keyword = params.get("kw") || params.get("keyword") || firstTouch.keyword;
  if (keyword) out.keyword = keyword.slice(0, 120);
  if (Object.keys(out).length) {
    try {
      document.cookie = `${FIRST_TOUCH_COOKIE}=${encodeURIComponent(JSON.stringify(out))}; path=/; max-age=${
        FIRST_TOUCH_DAYS * 86400
      }; SameSite=Lax`;
    } catch {
      /* cookie no disponible */
    }
  }
  return out;
}

export function PreAccessLanding({ locale }: { locale: Locale }) {
  const t = COPY[locale];
  const [segment, setSegment] = useState<Segment>("invertir");
  const [state, setState] = useState<SubmitState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    company: "",
    vertical: "growth" as "growth" | "hermes",
    interest: "explore" as "explore" | "deals" | "capital" | "build",
    message: "",
    consent: false,
    website_url: "",
  });

  useEffect(() => {
    readAttribution();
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
    if (segment === "proyecto" && !form.company.trim()) {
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
    const attribution = readAttribution();
    const keyword = attribution.keyword || "PRE-APP";
    const landingPage = window.location.pathname;

    try {
      let response: Response;
      if (segment === "invertir") {
        response = await fetch("/api/redes/invertir", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name.trim(),
            email: form.email.trim(),
            phone: form.phone.trim() || undefined,
            interest: form.interest,
            consent: true,
            website_url: form.website_url,
            landingPage,
            keyword,
            lang: locale,
            gclid: attribution.gclid,
            utm_source: attribution.utm_source,
            utm_medium: attribution.utm_medium,
            utm_campaign: attribution.utm_campaign,
            utm_content: attribution.utm_content,
            utm_term: attribution.utm_term,
          }),
        });
      } else {
        response = await fetch("/api/verticals/lead", {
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
            consent: true,
            website_url: form.website_url,
            landingPage,
            origen: keyword,
            gclid: attribution.gclid,
            utm_source: attribution.utm_source,
            utm_medium: attribution.utm_medium,
            utm_campaign: attribution.utm_campaign,
            utm_content: attribution.utm_content,
            utm_term: attribution.utm_term,
          }),
        });
      }
      const data = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!response.ok || !data?.ok) {
        setState("error");
        setError(data?.error === "INVALID_INPUT" ? t.errInvalid : t.errGeneric);
        return;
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
          <span className="text-sm font-bold uppercase tracking-[0.22em] text-white">Pandora&apos;s</span>
          <span className="hidden text-[9px] uppercase tracking-[0.28em] text-zinc-600 sm:block">
            Finance
          </span>
        </Link>
        <Link
          href={`/${locale}/redes`}
          className="text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-500 transition hover:text-white"
        >
          {locale === "es" ? "Redes" : "Social"} →
        </Link>
      </header>

      <main>
        <section className="relative overflow-hidden px-5 pb-16 pt-12 md:px-8 md:pb-20 md:pt-16">
          <div className="pointer-events-none absolute left-1/2 top-[-20%] h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-white/[0.03] blur-[120px]" />
          <div className="relative mx-auto max-w-5xl">
            <p className="font-mono text-[10px] uppercase tracking-[0.32em] text-zinc-500">{t.eyebrow}</p>
            <h1 className="mt-6 max-w-4xl text-[clamp(2.3rem,6vw,4.8rem)] font-semibold leading-[1.04] tracking-tight">
              {t.title}
              <br />
              <span className="font-light text-zinc-400">{t.accent}</span>
            </h1>
            <p className="mt-7 max-w-2xl text-base font-light leading-relaxed text-zinc-400 md:text-lg">
              {t.subtitle}
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <a
                href="#formulario"
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-[11px] font-black uppercase tracking-[0.18em] text-black transition hover:bg-zinc-200"
              >
                {t.submit}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <span className="inline-flex items-center gap-2 text-[11px] text-zinc-500">
                <ShieldCheck className="h-4 w-4 text-zinc-600" aria-hidden="true" />
                {locale === "es" ? "Sin compromiso. Revisamos cada solicitud." : "No commitment. We review every request."}
              </span>
            </div>
            <ul className="mt-10 grid gap-3 md:grid-cols-3">
              {t.bullets.map((bullet) => (
                <li key={bullet} className="rounded-2xl border border-zinc-800/70 bg-zinc-950/50 p-4 text-xs leading-relaxed text-zinc-400">
                  {bullet}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="formulario" className="border-t border-white/[0.06] px-5 py-16 md:px-8 md:py-20">
          <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-[0.9fr_1.1fr]">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-zinc-500">{t.formKicker}</p>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">{t.formTitle}</h2>
              <p className="mt-4 text-sm leading-relaxed text-zinc-500">{t.formDescription}</p>
              <div className="mt-8 space-y-2 text-sm">
                <Link href={`/${locale}/redes/proyectos`} className="block text-zinc-400 underline decoration-zinc-700 underline-offset-4 transition hover:text-white">
                  {t.backHub}
                </Link>
              </div>
            </div>

            {state === "success" ? (
              <div role="status" className="rounded-3xl border border-zinc-800 bg-zinc-950/60 p-8 md:p-10">
                <CheckCircle2 className="h-6 w-6 text-emerald-400" aria-hidden="true" />
                <h3 className="mt-5 text-2xl font-semibold tracking-tight">{t.successTitle}</h3>
                <p className="mt-3 text-sm leading-relaxed text-zinc-400">{t.successBody}</p>
                <button
                  type="button"
                  onClick={() => setState("idle")}
                  className="mt-6 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500 transition hover:text-white"
                >
                  {t.another}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="rounded-3xl border border-zinc-800 bg-zinc-950/60 p-6 md:p-8">
                <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
                  {(["invertir", "proyecto"] as const).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setSegment(item)}
                      aria-pressed={segment === item}
                      className={`rounded-lg px-3 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] transition ${
                        segment === item ? "bg-white text-black" : "text-zinc-500 hover:text-zinc-200"
                      }`}
                    >
                      {item === "invertir" ? t.tabInvest : t.tabProject}
                    </button>
                  ))}
                </div>

                {error ? (
                  <div role="alert" aria-live="assertive" className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-300">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                ) : null}

                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <label htmlFor="pre-name" className={labelClass}>{t.name}</label>
                    <input id="pre-name" type="text" autoComplete="name" value={form.name} onChange={(e) => update("name", e.target.value)} placeholder={t.namePh} className={fieldClass} />
                  </div>
                  <div>
                    <label htmlFor="pre-email" className={labelClass}>{t.email}</label>
                    <input id="pre-email" type="email" autoComplete="email" value={form.email} onChange={(e) => update("email", e.target.value)} placeholder={t.emailPh} className={fieldClass} />
                  </div>
                  <div>
                    <label htmlFor="pre-phone" className={labelClass}>{t.phone}</label>
                    <input id="pre-phone" type="tel" autoComplete="tel" value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="+52 …" className={fieldClass} />
                  </div>

                  {segment === "proyecto" ? (
                    <>
                      <div>
                        <label htmlFor="pre-company" className={labelClass}>{t.company}</label>
                        <input id="pre-company" type="text" value={form.company} onChange={(e) => update("company", e.target.value)} placeholder={t.companyPh} className={fieldClass} />
                      </div>
                      <div className="md:col-span-2">
                        <label htmlFor="pre-vertical" className={labelClass}>{t.vertical}</label>
                        <select id="pre-vertical" value={form.vertical} onChange={(e) => update("vertical", e.target.value as "growth" | "hermes")} className={fieldClass}>
                          <option value="growth">{t.verticalGrowth}</option>
                          <option value="hermes">{t.verticalHermes}</option>
                        </select>
                      </div>
                      <div className="md:col-span-2">
                        <label htmlFor="pre-message" className={labelClass}>{t.message}</label>
                        <textarea id="pre-message" rows={3} value={form.message} onChange={(e) => update("message", e.target.value)} placeholder={t.messagePh} className={fieldClass} />
                      </div>
                    </>
                  ) : (
                    <div className="md:col-span-2">
                      <label htmlFor="pre-interest" className={labelClass}>{t.interest}</label>
                      <select id="pre-interest" value={form.interest} onChange={(e) => update("interest", e.target.value as typeof form.interest)} className={fieldClass}>
                        <option value="explore">{t.interestExplore}</option>
                        <option value="deals">{t.interestDeals}</option>
                        <option value="capital">{t.interestCapital}</option>
                        <option value="build">{t.interestBuild}</option>
                      </select>
                    </div>
                  )}
                </div>

                <input
                  type="text"
                  name="website_url"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  value={form.website_url}
                  onChange={(e) => update("website_url", e.target.value)}
                  className="hidden"
                />

                <label className="mt-5 flex items-start gap-3 text-xs leading-relaxed text-zinc-500">
                  <input type="checkbox" checked={form.consent} onChange={(e) => update("consent", e.target.checked)} className="mt-0.5 h-4 w-4 accent-white" />
                  <span>
                    {t.consent}{" "}
                    <Link href={`/${locale}/privacy`} target="_blank" className="underline decoration-zinc-700 underline-offset-2 hover:text-zinc-300">
                      {t.privacyLabel}
                    </Link>
                    .
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={state === "loading"}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 text-[11px] font-black uppercase tracking-[0.18em] text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {state === "loading" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      {t.sending}
                    </>
                  ) : (
                    <>
                      {t.submit}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.06] px-5 py-8 md:px-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 text-[11px] leading-relaxed text-zinc-600 md:flex-row md:items-center md:justify-between">
          <p className="max-w-3xl">{t.disclaimer}</p>
          <div className="flex gap-4">
            <Link href={`/${locale}/privacy`} className="transition hover:text-white">
              {locale === "es" ? "Privacidad" : "Privacy"}
            </Link>
            <Link href={`/${locale}/terms`} className="transition hover:text-white">
              {locale === "es" ? "Términos" : "Terms"}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

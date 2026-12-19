"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type {
  SmavIntake,
  SmavStatus,
  SmavTenantState,
  SmavVertical,
} from "@/lib/smav/types";

const VERTICAL_OPTIONS: Array<{ value: SmavVertical; label: string; hint: string }> = [
  { value: "hermes", label: "Hermes", hint: "Agentes de IA y atención" },
  { value: "growth", label: "Growth", hint: "CRM, contenido y crecimiento" },
  { value: "rwa", label: "RWA", hint: "Activos reales y estructura digital" },
  { value: "nonprofit", label: "Nonprofit / Fundación", hint: "Adopción, donativos y voluntariado" },
  { value: "rescue", label: "Red de rescate", hint: "Casos, clínicas, refugios y comunidad" },
  { value: "unsure", label: "Aún no lo sé", hint: "Quiero ordenar mi operación primero" },
];

const GOAL_OPTIONS = [
  "Conseguir más leads",
  "Aumentar seguidores",
  "Agendar más reuniones",
  "Ordenar mi seguimiento",
  "Lanzar una campaña",
  "Contenido y autoridad",
];

const CHANNEL_OPTIONS = [
  "Instagram",
  "TikTok",
  "YouTube",
  "LinkedIn",
  "WhatsApp",
  "Correo",
  "Sitio web",
  "Recomendaciones",
];

const BUDGET_OPTIONS = [
  "Menos de $300 USD/mes",
  "$300–$1,000 USD/mes",
  "$1,000–$3,000 USD/mes",
  "Más de $3,000 USD/mes",
  "Aún no lo defino",
];

const TIMELINE_OPTIONS = [
  "Inmediato (esta semana)",
  "En 2–4 semanas",
  "En 1–3 meses",
  "Solo explorando",
];

const STEP_TITLES = ["Enfoque", "Tu negocio", "Dónde te encuentran", "Metas y contexto", "Revisión"];

const STATUS_META: Record<SmavStatus, { label: string; title: string; description: string; tone: string }> = {
  INTAKE_RECEIVED: {
    label: "Diagnóstico recibido",
    title: "Recibimos tu información",
    description:
      "Estamos revisando tus respuestas. Si necesitamos algún dato adicional, te lo pediremos aquí mismo y te avisaremos en el portal.",
    tone: "border-violet-400/25 bg-violet-500/10 text-violet-200",
  },
  APPROVED: {
    label: "Diagnóstico aprobado",
    title: "Tu diagnóstico fue aprobado",
    description:
      "El equipo revisó tus respuestas. Si tenemos preguntas o necesitamos datos adicionales, te escribiremos aquí y te avisaremos en el portal.",
    tone: "border-sky-400/25 bg-sky-500/10 text-sky-200",
  },
  WAITING_DATA: {
    label: "Necesitamos datos",
    title: "Un paso más para preparar tu diagnóstico",
    description:
      "Para afinar el análisis necesitamos que completes los datos solicitados abajo. Puedes pegar enlaces, notas o cifras aproximadas.",
    tone: "border-amber-400/25 bg-amber-500/10 text-amber-200",
  },
  DATA_RECEIVED: {
    label: "Datos recibidos",
    title: "Estamos trabajando en tu diagnóstico",
    description:
      "Ya tenemos lo que pedimos. El equipo está preparando tus resultados; te avisaremos en cuanto estén listos.",
    tone: "border-sky-400/25 bg-sky-500/10 text-sky-200",
  },
  ANALYZING: {
    label: "En análisis",
    title: "Tu diagnóstico está en preparación",
    description:
      "Estamos analizando tu operación y tu presencia digital. Los resultados aparecerán aquí y te llegará un aviso al portal.",
    tone: "border-sky-400/25 bg-sky-500/10 text-sky-200",
  },
  RESULTS_READY: {
    label: "Resultados listos",
    title: "Tus resultados están listos",
    description:
      "Revisa el resumen, las oportunidades detectadas y los siguientes pasos recomendados para tu equipo.",
    tone: "border-emerald-400/25 bg-emerald-500/10 text-emerald-200",
  },
  CLOSED: {
    label: "Cerrado",
    title: "Diagnóstico cerrado",
    description: "Este diagnóstico quedó cerrado. Puedes consultar los resultados publicados.",
    tone: "border-white/15 bg-white/5 text-zinc-300",
  },
};

function emptyIntake(): SmavIntake {
  return {
    vertical: "unsure",
    brand: "",
    website: "",
    country: "",
    city: "",
    industry: "",
    offer: "",
    idealCustomer: "",
    channels: [],
    socialHandles: { instagram: "", tiktok: "", youtube: "", linkedin: "" },
    bestContentLinks: "",
    goals: [],
    monthlyLeads: "",
    adBudget: "",
    timeline: "",
    notes: "",
    contactName: "",
    contactEmail: "",
    source: "portal",
  };
}

function toggleItem(list: string[], item: string): string[] {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item];
}

const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white placeholder:text-zinc-600 outline-none transition focus:border-violet-400/60";
const labelClass = "mb-2 block text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-400";

export function SmavPortalClient({
  organizationSlug,
  organizationName,
  initialState,
  canWrite,
  loadError,
}: {
  organizationSlug: string;
  organizationName: string;
  initialState: SmavTenantState | null;
  canWrite: boolean;
  loadError: string | null;
}) {
  const [state, setState] = useState<SmavTenantState | null>(initialState);
  const [screen, setScreen] = useState<"welcome" | "wizard" | "status">(
    initialState ? "status" : "welcome",
  );
  const [step, setStep] = useState(0);
  const [intake, setIntake] = useState<SmavIntake>(
    initialState?.intake ? { ...emptyIntake(), ...initialState.intake, socialHandles: { ...emptyIntake().socialHandles, ...initialState.intake.socialHandles } } : emptyIntake(),
  );
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [dataNote, setDataNote] = useState("");
  const [submittingData, setSubmittingData] = useState(false);
  const [messageText, setMessageText] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  const pendingRequests = useMemo(
    () => (state?.dataRequests ?? []).filter((request) => request.status === "pending"),
    [state],
  );

  function update<K extends keyof SmavIntake>(key: K, value: SmavIntake[K]) {
    setIntake((prev) => ({ ...prev, [key]: value }));
  }

  async function submitIntake() {
    setError(null);
    if (!intake.brand.trim()) {
      setError("Escribe el nombre de tu marca u organización.");
      setStep(1);
      return;
    }
    if (!consent) {
      setError("Acepta el uso de esta información para preparar tu diagnóstico.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/v1/growth/smav", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationSlug,
          action: "submit_intake",
          ...intake,
          consent: true,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; state?: SmavTenantState; message?: string; error?: string }
        | null;
      if (!res.ok || !data?.ok || !data.state) {
        setError(data?.message || "No pudimos guardar tu diagnóstico. Intenta de nuevo.");
        return;
      }
      setState(data.state);
      setScreen("status");
    } catch {
      setError("Error de conexión. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  async function submitData() {
    setError(null);
    const payload = pendingRequests
      .map((request) => ({ requestId: request.id, response: (responses[request.id] ?? "").trim() }))
      .filter((item) => item.response.length > 0);
    if (payload.length === 0) {
      setError("Responde al menos una solicitud.");
      return;
    }
    setSubmittingData(true);
    try {
      const res = await fetch("/api/v1/growth/smav", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationSlug,
          action: "submit_data",
          responses: payload,
          note: dataNote.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; state?: SmavTenantState; message?: string }
        | null;
      if (!res.ok || !data?.ok || !data.state) {
        setError(data?.message || "No pudimos enviar los datos. Intenta de nuevo.");
        return;
      }
      setState(data.state);
      setResponses({});
      setDataNote("");
    } catch {
      setError("Error de conexión. Intenta de nuevo.");
    } finally {
      setSubmittingData(false);
    }
  }

  async function sendMessage() {
    setError(null);
    const text = messageText.trim();
    if (!text) {
      setError("Escribe tu mensaje.");
      return;
    }
    setSendingMessage(true);
    try {
      const res = await fetch("/api/v1/growth/smav", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationSlug,
          action: "send_message",
          message: text,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; state?: SmavTenantState; message?: string }
        | null;
      if (!res.ok || !data?.ok || !data.state) {
        setError(data?.message || "No pudimos enviar tu mensaje. Intenta de nuevo.");
        return;
      }
      setState(data.state);
      setMessageText("");
    } catch {
      setError("Error de conexión. Intenta de nuevo.");
    } finally {
      setSendingMessage(false);
    }
  }

  function startWizard(edit = false) {
    if (edit && state?.intake) {
      setIntake({
        ...emptyIntake(),
        ...state.intake,
        socialHandles: { ...emptyIntake().socialHandles, ...state.intake.socialHandles },
      });
    }
    setError(null);
    setStep(0);
    setScreen("wizard");
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-4xl p-4 sm:p-6 md:p-8">
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-5 text-sm text-rose-100">
          No se pudo cargar SMAV: {loadError}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 font-sans sm:p-6 md:p-8">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-violet-300">
            SMAV · Crecimiento y visibilidad
          </p>
          <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] font-mono text-zinc-300">
            {organizationName}
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {screen === "welcome" && "Descubre tu próximo movimiento"}
          {screen === "wizard" && "Cuéntanos de tu negocio"}
          {screen === "status" && state && STATUS_META[state.status].title}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
          {screen === "welcome" &&
            "Responde unas preguntas sobre tu operación y tus objetivos. Con eso preparamos un diagnóstico accionable y, si hace falta, te pedimos datos adicionales. Al final recibes resultados claros para tu equipo."}
          {screen === "wizard" &&
            "No hay respuestas incorrectas. Mientras más contexto nos des, más útil será el resultado. Puedes editar tus respuestas antes de enviar."}
          {screen === "status" && state && STATUS_META[state.status].description}
        </p>
      </header>

      {!canWrite && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3 text-xs leading-relaxed text-zinc-400">
          Tu rol es de sólo lectura: puedes ver el diagnóstico y los resultados, pero no enviar formularios.
        </div>
      )}

      {screen === "welcome" && (
        <section className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-6 md:p-10">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl border border-violet-400/30 bg-violet-500/10 p-3 text-violet-200">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-semibold text-white">Tres pasos simples</h2>
              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {[
                  { icon: FileText, title: "1 · Nos cuentas", body: "Tu negocio, canales, objetivos y contexto actual." },
                  { icon: MessageSquare, title: "2 · Te pedimos datos", body: "Si falta algo puntual, lo solicitamos aquí mismo." },
                  { icon: BarChart3, title: "3 · Recibes resultados", body: "Un diagnóstico con oportunidades y próximos pasos." },
                ].map((item) => (
                  <div key={item.title} className="rounded-2xl border border-white/[0.07] bg-black/20 p-4">
                    <item.icon className="h-4 w-4 text-violet-300" />
                    <p className="mt-3 text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">{item.body}</p>
                  </div>
                ))}
              </div>
              {canWrite ? (
                <button
                  type="button"
                  onClick={() => startWizard()}
                  className="mt-8 inline-flex items-center gap-2 rounded-full bg-violet-500 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-violet-400"
                >
                  Comenzar diagnóstico
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <p className="mt-8 text-xs text-zinc-500">Pide a un administrador de tu organización que inicie el diagnóstico.</p>
              )}
            </div>
          </div>
        </section>
      )}

      {screen === "wizard" && (
        <section className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-6 md:p-8">
          <div className="mb-6">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">
              <span>Paso {step + 1} de {STEP_TITLES.length}</span>
              <span>{STEP_TITLES[step]}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-400 transition-all"
                style={{ width: `${((step + 1) / STEP_TITLES.length) * 100}%` }}
              />
            </div>
          </div>

          {step === 0 && (
            <div className="space-y-6">
              <div>
                <label className={labelClass}>¿Qué quieres hacer crecer primero?</label>
                <div className="grid gap-3 sm:grid-cols-2">
                  {VERTICAL_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => update("vertical", option.value)}
                      className={`rounded-2xl border p-4 text-left transition ${
                        intake.vertical === option.value
                          ? "border-violet-400/60 bg-violet-500/10"
                          : "border-white/10 bg-black/20 hover:border-white/20"
                      }`}
                    >
                      <p className="text-sm font-semibold text-white">{option.label}</p>
                      <p className="mt-1 text-xs text-zinc-400">{option.hint}</p>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className={labelClass}>¿Qué objetivos tienes en mente?</label>
                <div className="flex flex-wrap gap-2">
                  {GOAL_OPTIONS.map((goal) => {
                    const active = intake.goals.includes(goal);
                    return (
                      <button
                        key={goal}
                        type="button"
                        onClick={() => update("goals", toggleItem(intake.goals, goal))}
                        className={`rounded-full border px-3.5 py-2 text-xs font-medium transition ${
                          active
                            ? "border-violet-400/50 bg-violet-500/15 text-violet-100"
                            : "border-white/10 bg-white/[0.02] text-zinc-400 hover:text-white"
                        }`}
                      >
                        {goal}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label htmlFor="smav-brand" className={labelClass}>Marca u organización *</label>
                <input id="smav-brand" value={intake.brand} onChange={(e) => update("brand", e.target.value)} className={inputClass} placeholder="Ej. S'Narai" />
              </div>
              <div>
                <label htmlFor="smav-website" className={labelClass}>Sitio web</label>
                <input id="smav-website" value={intake.website} onChange={(e) => update("website", e.target.value)} className={inputClass} placeholder="https://" />
              </div>
              <div>
                <label htmlFor="smav-industry" className={labelClass}>Giro o sector</label>
                <input id="smav-industry" value={intake.industry} onChange={(e) => update("industry", e.target.value)} className={inputClass} placeholder="Ej. Inmobiliario, SaaS, servicios" />
              </div>
              <div>
                <label htmlFor="smav-country" className={labelClass}>País</label>
                <input id="smav-country" value={intake.country} onChange={(e) => update("country", e.target.value)} className={inputClass} placeholder="México" />
              </div>
              <div>
                <label htmlFor="smav-city" className={labelClass}>Ciudad</label>
                <input id="smav-city" value={intake.city} onChange={(e) => update("city", e.target.value)} className={inputClass} placeholder="Bucerías, Nayarit" />
              </div>
              <div className="md:col-span-2">
                <label htmlFor="smav-offer" className={labelClass}>¿Qué ofreces hoy?</label>
                <textarea id="smav-offer" rows={3} value={intake.offer} onChange={(e) => update("offer", e.target.value)} className={`${inputClass} resize-y`} placeholder="Describe tu producto o servicio principal y qué lo diferencia." />
              </div>
              <div className="md:col-span-2">
                <label htmlFor="smav-customer" className={labelClass}>¿A quién quieres llegar?</label>
                <textarea id="smav-customer" rows={3} value={intake.idealCustomer} onChange={(e) => update("idealCustomer", e.target.value)} className={`${inputClass} resize-y`} placeholder="Ej. dueños de inmuebles en Riviera Nayarit; CTOs de empresas medianas." />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <label className={labelClass}>¿Dónde te encuentran hoy?</label>
                <div className="flex flex-wrap gap-2">
                  {CHANNEL_OPTIONS.map((channel) => {
                    const active = intake.channels.includes(channel);
                    return (
                      <button
                        key={channel}
                        type="button"
                        onClick={() => update("channels", toggleItem(intake.channels, channel))}
                        className={`rounded-full border px-3.5 py-2 text-xs font-medium transition ${
                          active
                            ? "border-violet-400/50 bg-violet-500/15 text-violet-100"
                            : "border-white/10 bg-white/[0.02] text-zinc-400 hover:text-white"
                        }`}
                      >
                        {channel}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {(["instagram", "tiktok", "youtube", "linkedin"] as const).map((network) => (
                  <div key={network}>
                    <label htmlFor={`smav-${network}`} className={labelClass}>
                      {network === "tiktok" ? "TikTok" : network === "youtube" ? "YouTube" : network === "linkedin" ? "LinkedIn" : "Instagram"}
                    </label>
                    <input
                      id={`smav-${network}`}
                      value={intake.socialHandles[network]}
                      onChange={(e) => update("socialHandles", { ...intake.socialHandles, [network]: e.target.value })}
                      className={inputClass}
                      placeholder="@cuenta o https://..."
                    />
                  </div>
                ))}
              </div>
              <div>
                <label htmlFor="smav-content-links" className={labelClass}>Enlaces a tu mejor contenido o reel (opcional)</label>
                <textarea id="smav-content-links" rows={2} value={intake.bestContentLinks} onChange={(e) => update("bestContentLinks", e.target.value)} className={`${inputClass} resize-y`} placeholder="Pega 1–3 enlaces que mejor te representen." />
              </div>
              <div>
                <label htmlFor="smav-notes" className={labelClass}>Algo más que debamos saber (opcional)</label>
                <textarea id="smav-notes" rows={2} value={intake.notes} onChange={(e) => update("notes", e.target.value)} className={`${inputClass} resize-y`} placeholder="Contexto, retos o intentos previos." />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label htmlFor="smav-leads" className={labelClass}>Leads o contactos al mes (aprox.)</label>
                <input id="smav-leads" value={intake.monthlyLeads} onChange={(e) => update("monthlyLeads", e.target.value)} className={inputClass} placeholder="Ej. 30–50, 200, aún no lo mido" />
              </div>
              <div>
                <label htmlFor="smav-budget" className={labelClass}>Presupuesto de pauta</label>
                <select id="smav-budget" value={intake.adBudget} onChange={(e) => update("adBudget", e.target.value)} className={inputClass}>
                  <option value="" className="bg-zinc-950">Selecciona una opción</option>
                  {BUDGET_OPTIONS.map((option) => (
                    <option key={option} value={option} className="bg-zinc-950">{option}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="smav-timeline" className={labelClass}>¿Para cuándo lo necesitas?</label>
                <select id="smav-timeline" value={intake.timeline} onChange={(e) => update("timeline", e.target.value)} className={inputClass}>
                  <option value="" className="bg-zinc-950">Selecciona una opción</option>
                  {TIMELINE_OPTIONS.map((option) => (
                    <option key={option} value={option} className="bg-zinc-950">{option}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="smav-contact-name" className={labelClass}>Persona de contacto</label>
                <input id="smav-contact-name" value={intake.contactName} onChange={(e) => update("contactName", e.target.value)} className={inputClass} placeholder="Nombre" />
              </div>
              <div>
                <label htmlFor="smav-contact-email" className={labelClass}>Correo de contacto</label>
                <input id="smav-contact-email" type="email" value={intake.contactEmail} onChange={(e) => update("contactEmail", e.target.value)} className={inputClass} placeholder="nombre@empresa.com" />
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-white/[0.07] bg-black/20 p-5">
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">Resumen</p>
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  {[
                    ["Marca", intake.brand || "—"],
                    ["Enfoque", VERTICAL_OPTIONS.find((option) => option.value === intake.vertical)?.label ?? intake.vertical],
                    ["Web", intake.website || "—"],
                    ["Ubicación", [intake.city, intake.country].filter(Boolean).join(", ") || "—"],
                    ["Objetivos", intake.goals.join(", ") || "—"],
                    ["Canales", intake.channels.join(", ") || "—"],
                    ["Instagram", intake.socialHandles.instagram || "—"],
                    ["Contacto", [intake.contactName, intake.contactEmail].filter(Boolean).join(" · ") || "—"],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">{label}</dt>
                      <dd className="mt-0.5 break-words text-zinc-200">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <label className="flex items-start gap-3 text-xs leading-relaxed text-zinc-400">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-white/20 bg-white/5"
                />
                <span>
                  Acepto que Pandora&apos;s use esta información para preparar mi diagnóstico y que me contacte por los canales indicados.
                </span>
              </label>
            </div>
          )}

          {error && (
            <p role="alert" className="mt-5 flex items-start gap-2 text-sm text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </p>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setError(null);
                if (step === 0) {
                  setScreen(state ? "status" : "welcome");
                } else {
                  setStep((value) => Math.max(0, value - 1));
                }
              }}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-3 text-sm font-medium text-zinc-300 transition hover:border-white/30 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              {step === 0 ? "Salir" : "Atrás"}
            </button>
            {step < STEP_TITLES.length - 1 ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  if (step === 1 && !intake.brand.trim()) {
                    setError("Escribe el nombre de tu marca u organización.");
                    return;
                  }
                  setStep((value) => value + 1);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-violet-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-violet-400"
              >
                Continuar
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void submitIntake()}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-violet-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                {saving ? "Enviando..." : "Enviar diagnóstico"}
              </button>
            )}
          </div>
        </section>
      )}

      {screen === "status" && state && (
        <div className="space-y-6">
          <StatusTimeline status={state.status} />

          <section className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-6 md:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium uppercase tracking-[0.16em] ${STATUS_META[state.status].tone}`}>
                  {STATUS_META[state.status].label}
                </span>
                <p className="mt-4 text-sm leading-relaxed text-zinc-300">
                  {STATUS_META[state.status].description}
                </p>
              </div>
              {state.status === "INTAKE_RECEIVED" && canWrite && (
                <button
                  type="button"
                  onClick={() => startWizard(true)}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/35 hover:text-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Editar respuestas
                </button>
              )}
            </div>

            {state.status === "WAITING_DATA" && (
              <div className="mt-8 space-y-5">
                {pendingRequests.length === 0 ? (
                  <p className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-zinc-400">
                    Estamos terminando de definir la solicitud. Te avisaremos por el portal.
                  </p>
                ) : (
                  pendingRequests.map((request) => (
                    <div key={request.id} className="rounded-2xl border border-amber-400/20 bg-amber-500/[0.04] p-5">
                      <h3 className="text-base font-semibold text-white">{request.title}</h3>
                      {request.description && (
                        <p className="mt-1 text-sm leading-relaxed text-zinc-400">{request.description}</p>
                      )}
                      {request.items.length > 0 && (
                        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-zinc-300 marker:text-amber-300/70">
                          {request.items.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      )}
                      <label htmlFor={`smav-response-${request.id}`} className={`${labelClass} mt-4`}>
                        Tu respuesta
                      </label>
                      <textarea
                        id={`smav-response-${request.id}`}
                        rows={4}
                        disabled={!canWrite || submittingData}
                        value={responses[request.id] ?? ""}
                        onChange={(event) => setResponses((prev) => ({ ...prev, [request.id]: event.target.value }))}
                        className={`${inputClass} resize-y`}
                        placeholder="Pega enlaces, cuentas, cifras aproximadas o notas. Si prefieres, indica dónde lo compartes."
                      />
                    </div>
                  ))
                )}
                {pendingRequests.length > 0 && canWrite && (
                  <>
                    <div>
                      <label htmlFor="smav-data-note" className={labelClass}>Nota general (opcional)</label>
                      <input
                        id="smav-data-note"
                        value={dataNote}
                        onChange={(event) => setDataNote(event.target.value)}
                        disabled={submittingData}
                        className={inputClass}
                        placeholder="Cualquier aclaración para el equipo."
                      />
                    </div>
                    {error && (
                      <p role="alert" className="flex items-start gap-2 text-sm text-rose-300">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{error}</span>
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => void submitData()}
                      disabled={submittingData}
                      className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-6 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-amber-300 disabled:opacity-60"
                    >
                      {submittingData ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                      {submittingData ? "Enviando..." : "Enviar datos"}
                    </button>
                  </>
                )}
              </div>
            )}

            {state.results && (
              <div className="mt-8 space-y-6">
                {state.results.summary && (
                  <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/[0.05] p-5">
                    <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-emerald-300">Resumen ejecutivo</p>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-200">
                      {state.results.summary}
                    </p>
                  </div>
                )}

                {state.results.sections.length > 0 && (
                  <div className="grid gap-4 md:grid-cols-2">
                    {state.results.sections.map((section) => (
                      <article key={section.id} className="rounded-2xl border border-white/[0.08] bg-black/20 p-5">
                        <h3 className="text-base font-semibold text-white">{section.title}</h3>
                        {section.summary && (
                          <p className="mt-2 text-sm leading-relaxed text-zinc-400">{section.summary}</p>
                        )}
                        {section.bullets && section.bullets.length > 0 && (
                          <ul className="mt-3 space-y-2">
                            {section.bullets.map((bullet) => (
                              <li key={bullet} className="flex items-start gap-2 text-sm leading-relaxed text-zinc-300">
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                                <span>{bullet}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </article>
                    ))}
                  </div>
                )}

                {state.results.nextSteps && state.results.nextSteps.length > 0 && (
                  <div className="rounded-2xl border border-violet-400/25 bg-violet-500/[0.06] p-5">
                    <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-violet-200">Siguientes pasos</p>
                    <ol className="mt-3 space-y-2">
                      {state.results.nextSteps.map((item, index) => (
                        <li key={`${index}-${item}`} className="flex items-start gap-3 text-sm leading-relaxed text-zinc-200">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-violet-400/30 bg-violet-500/15 text-[10px] font-semibold text-violet-200">
                            {index + 1}
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                <p className="text-[11px] text-zinc-500">
                  Actualizado: {new Date(state.results.generatedAt).toLocaleDateString("es-MX", { day: "2-digit", month: "long", year: "numeric" })}
                </p>
              </div>
            )}

            {state.status !== "CLOSED" && (
              <div className="mt-8 space-y-4 border-t border-white/[0.06] pt-6">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">
                    Mensajes con el equipo
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Aquí puedes responder preguntas o pedir aclaraciones sobre tu diagnóstico.
                  </p>
                </div>
                {state.messages.length > 0 ? (
                  <ul className="space-y-3">
                    {state.messages.map((message) => {
                      const isTeam = message.author === "team";
                      return (
                        <li
                          key={message.id}
                          className={`rounded-2xl border p-4 text-sm leading-relaxed ${
                            isTeam
                              ? "border-violet-400/20 bg-violet-500/[0.07] text-violet-50"
                              : "border-white/10 bg-black/25 text-zinc-200"
                          }`}
                        >
                          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-wider">
                            <span className={isTeam ? "text-violet-300" : "text-zinc-400"}>
                              {isTeam ? "Equipo Pandora's" : "Tu equipo"}
                            </span>
                            <span className="text-zinc-600">
                              {new Date(message.at).toLocaleString("es-MX", {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                          <p className="whitespace-pre-line break-words">{message.body}</p>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="rounded-2xl border border-white/10 bg-black/20 p-4 text-xs text-zinc-500">
                    Aún no hay mensajes. Si tienes dudas, escríbenos aquí.
                  </p>
                )}
                {canWrite && (
                  <div className="space-y-3">
                    <label htmlFor="smav-tenant-message" className={labelClass}>
                      Nuevo mensaje
                    </label>
                    <textarea
                      id="smav-tenant-message"
                      rows={3}
                      value={messageText}
                      disabled={sendingMessage}
                      onChange={(event) => setMessageText(event.target.value)}
                      className={`${inputClass} resize-y`}
                      placeholder="Escribe tu mensaje o responde las preguntas del equipo."
                    />
                    {error && (
                      <p role="alert" className="flex items-start gap-2 text-sm text-rose-300">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{error}</span>
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => void sendMessage()}
                      disabled={sendingMessage}
                      className="inline-flex items-center gap-2 rounded-full bg-violet-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:opacity-60"
                    >
                      {sendingMessage ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquare className="h-4 w-4" />}
                      {sendingMessage ? "Enviando..." : "Enviar mensaje"}
                    </button>
                  </div>
                )}
              </div>
            )}

            {state.intake && state.status !== "RESULTS_READY" && (
              <div className="mt-8 border-t border-white/[0.06] pt-6">
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">Tus respuestas</p>
                <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                  {[
                    ["Marca", state.intake.brand],
                    ["Enfoque", state.intake.vertical],
                    ["Web", state.intake.website],
                    ["Objetivos", state.intake.goals.join(", ")],
                    ["Canales", state.intake.channels.join(", ")],
                    ["Contacto", [state.intake.contactName, state.intake.contactEmail].filter(Boolean).join(" · ")],
                  ]
                    .filter(([, value]) => Boolean(value))
                    .map(([label, value]) => (
                      <div key={label}>
                        <dt className="font-mono uppercase tracking-wider text-zinc-500">{label}</dt>
                        <dd className="mt-0.5 break-words text-zinc-300">{value}</dd>
                      </div>
                    ))}
                </dl>
              </div>
            )}
          </section>

          {state.activity.length > 0 && (
            <section className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-6">
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500">Historial</p>
              <ul className="mt-4 space-y-3">
                {[...state.activity].reverse().slice(0, 8).map((item) => (
                  <li key={item.id} className="flex items-start gap-3 text-xs text-zinc-400">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-600" />
                    <span>
                      <span className="text-zinc-200">{item.label}</span>
                      <span className="ml-2 text-zinc-600">
                        {new Date(item.at).toLocaleString("es-MX", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <footer className="flex items-center gap-2 text-[11px] text-zinc-600">
        <ShieldCheck className="h-3.5 w-3.5" />
        Tu información sólo se usa para preparar este diagnóstico. Los resultados los revisa el equipo de Pandora&apos;s antes de publicarse.
      </footer>
    </div>
  );
}

function StatusTimeline({ status }: { status: SmavStatus }) {
  const stages = [
    { key: "intake", label: "Diagnóstico", icon: FileText },
    { key: "data", label: "Datos", icon: MessageSquare },
    { key: "results", label: "Resultados", icon: BarChart3 },
  ];
  const activeIndex =
    status === "INTAKE_RECEIVED"
      ? 0
      : status === "APPROVED" || status === "WAITING_DATA" || status === "DATA_RECEIVED" || status === "ANALYZING"
        ? 1
        : 2;
  return (
    <section className="grid gap-3 sm:grid-cols-3">
      {stages.map((stage, index) => {
        const Icon = stage.icon;
        const done = index < activeIndex || activeIndex === 2;
        const active = index === activeIndex && activeIndex !== 2;
        return (
          <div
            key={stage.key}
            className={`flex items-center gap-3 rounded-2xl border p-4 ${
              active
                ? "border-violet-400/40 bg-violet-500/10"
                : done
                  ? "border-emerald-400/25 bg-emerald-500/[0.04]"
                  : "border-white/[0.07] bg-white/[0.02]"
            }`}
          >
            <div className={`rounded-xl border p-2 ${done ? "border-emerald-400/30 text-emerald-300" : active ? "border-violet-400/30 text-violet-200" : "border-white/10 text-zinc-500"}`}>
              {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
            </div>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Paso {index + 1}</p>
              <p className={`text-sm font-medium ${done || active ? "text-white" : "text-zinc-500"}`}>{stage.label}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
}

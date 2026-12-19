"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
} from "lucide-react";
import type { SmavAdminEngagement, SmavStatus, SmavVertical } from "@/lib/smav/types";

const STATUS_OPTIONS: Array<{ value: SmavStatus; label: string }> = [
  { value: "INTAKE_RECEIVED", label: "Por aprobar" },
  { value: "APPROVED", label: "Aprobado" },
  { value: "WAITING_DATA", label: "Esperando datos" },
  { value: "DATA_RECEIVED", label: "Datos recibidos" },
  { value: "ANALYZING", label: "En análisis" },
  { value: "RESULTS_READY", label: "Resultados listos" },
  { value: "CLOSED", label: "Cerrado" },
];

const STATUS_BADGE: Record<SmavStatus, string> = {
  INTAKE_RECEIVED: "border-violet-400/30 bg-violet-500/10 text-violet-200",
  APPROVED: "border-sky-400/30 bg-sky-500/10 text-sky-200",
  WAITING_DATA: "border-amber-400/30 bg-amber-500/10 text-amber-200",
  DATA_RECEIVED: "border-sky-400/30 bg-sky-500/10 text-sky-200",
  ANALYZING: "border-sky-400/30 bg-sky-500/10 text-sky-200",
  RESULTS_READY: "border-emerald-400/30 bg-emerald-500/10 text-emerald-200",
  CLOSED: "border-white/15 bg-white/5 text-zinc-300",
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 outline-none transition focus:border-violet-400/60";
const labelClass = "mb-1.5 block text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-500";

function statusLabel(status: SmavStatus): string {
  return STATUS_OPTIONS.find((option) => option.value === status)?.label ?? status;
}

function splitLines(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);
}

function notifyText(notify?: { sent: boolean; reason?: string } | null): string | null {
  if (!notify) return null;
  if (notify.sent) return "Discord: aviso enviado.";
  return `Discord: no enviado (${notify.reason ?? "sin detalle"}).`;
}

export function SmavAdminClient({
  actorName,
  initialOrg,
}: {
  actorName: string;
  initialOrg: string;
}) {
  const [engagements, setEngagements] = useState<SmavAdminEngagement[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>(initialOrg);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Formularios
  const [newOrg, setNewOrg] = useState("");
  const [newVertical, setNewVertical] = useState<SmavVertical>("unsure");
  const [newNote, setNewNote] = useState("");
  const [requestTitle, setRequestTitle] = useState("");
  const [requestDescription, setRequestDescription] = useState("");
  const [requestItems, setRequestItems] = useState("");
  const [audienceNotes, setAudienceNotes] = useState("");
  const [parserNotes, setParserNotes] = useState("");
  const [manualTasks, setManualTasks] = useState("");
  const [notes, setNotes] = useState("");
  const [summary, setSummary] = useState("");
  const [sectionAudience, setSectionAudience] = useState("");
  const [sectionContent, setSectionContent] = useState("");
  const [sectionVisibility, setSectionVisibility] = useState("");
  const [sectionNext, setSectionNext] = useState("");
  const [nextSteps, setNextSteps] = useState("");
  const [teamMessage, setTeamMessage] = useState("");
  const [teamReply, setTeamReply] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/v1/internal/smav", { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; engagements?: SmavAdminEngagement[]; error?: string }
        | null;
      if (!res.ok || !data?.ok) {
        setLoadError(data?.error || "No se pudo cargar SMAV.");
        return;
      }
      const list = data.engagements ?? [];
      setEngagements(list);
      setSelectedSlug((current) => current || initialOrg || list[0]?.organizationSlug || "");
    } catch {
      setLoadError("Error de conexión al cargar SMAV.");
    } finally {
      setLoading(false);
    }
  }, [initialOrg]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = useMemo(
    () => engagements.find((item) => item.organizationSlug === selectedSlug) ?? null,
    [engagements, selectedSlug],
  );

  useEffect(() => {
    if (!selected) return;
    setAudienceNotes(selected.internalState.audienceNotes ?? "");
    setParserNotes(selected.internalState.parserNotes ?? "");
    setManualTasks((selected.internalState.manualTasks ?? []).join("\n"));
    setNotes(selected.internalState.notes ?? "");
    const results = selected.results;
    setSummary(results?.summary ?? "");
    const byTitle = (needle: string, index: number) => {
      const section =
        results?.sections.find((item) => item.title.toLowerCase().includes(needle)) ?? results?.sections[index];
      return section?.bullets?.join("\n") ?? "";
    };
    setSectionAudience(byTitle("audiencia", 0));
    setSectionContent(byTitle("contenido", 1));
    setSectionVisibility(byTitle("visibilidad", 2));
    setSectionNext(byTitle("pasos", 3));
    setNextSteps((results?.nextSteps ?? []).join("\n"));
    setRequestTitle("");
    setRequestDescription("");
    setRequestItems("");
    setTeamMessage("");
    setTeamReply("");
    setFeedback(null);
    setError(null);
  }, [selectedSlug, selected?.updatedAt]);

  async function runAction(
    payload: Record<string, unknown>,
    onSuccess?: (data: { engagement?: SmavAdminEngagement; notify?: { sent: boolean; reason?: string } | null }) => void,
  ) {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/internal/smav", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as
        | {
            ok?: boolean;
            engagement?: SmavAdminEngagement;
            notify?: { sent: boolean; reason?: string } | null;
            message?: string;
            error?: string;
          }
        | null;
      if (!res.ok || !data?.ok) {
        setError(data?.message || data?.error || "No se pudo completar la acción.");
        return;
      }
      if (data.engagement) {
        const next = data.engagement;
        setEngagements((prev) => {
          const exists = prev.some((item) => item.organizationSlug === next.organizationSlug);
          return exists
            ? prev.map((item) => (item.organizationSlug === next.organizationSlug ? next : item))
            : [next, ...prev];
        });
        setSelectedSlug(next.organizationSlug);
      }
      const discord = notifyText(data.notify);
      const message = discord ? `Guardado. ${discord}` : "Guardado.";
      setFeedback(message);
      onSuccess?.(data);
    } catch {
      setError("Error de conexión.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-zinc-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Cargando SMAV…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 md:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.06] pb-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-violet-300">Nexus · SMAV</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">SMAV Pandora&apos;s · Operación interna</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">
            Diagnósticos de tenants: solicita audiencias/datos, registra trabajo manual y publica resultados.
            El tenant sólo ve preguntas, solicitudes y resultados.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] font-mono text-zinc-400">
            {actorName}
          </span>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:border-white/30 hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Actualizar
          </button>
        </div>
      </header>

      {loadError && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-100">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {loadError}
        </div>
      )}

      <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
        <p className="mb-3 flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-400">
          <Plus className="h-3.5 w-3.5" /> Crear / abrir análisis interno
        </p>
        <div className="grid gap-3 md:grid-cols-[1fr_150px_1.4fr_auto]">
          <input value={newOrg} onChange={(e) => setNewOrg(e.target.value)} placeholder="Slug del tenant (ej. pandoras, snarai)" className={inputClass} />
          <select value={newVertical} onChange={(e) => setNewVertical(e.target.value as SmavVertical)} className={inputClass}>
            <option value="unsure" className="bg-zinc-950">Vertical</option>
            <option value="hermes" className="bg-zinc-950">Hermes</option>
            <option value="growth" className="bg-zinc-950">Growth</option>
            <option value="rwa" className="bg-zinc-950">RWA</option>
            <option value="nonprofit" className="bg-zinc-950">Nonprofit / Fundación</option>
            <option value="rescue" className="bg-zinc-950">Red de rescate</option>
          </select>
          <input value={newNote} onChange={(e) => setNewNote(e.target.value)} placeholder="Nota interna inicial (opcional)" className={inputClass} />
          <button
            type="button"
            disabled={busy || !newOrg.trim()}
            onClick={() => {
              const slug = newOrg.trim().toLowerCase();
              void runAction(
                { action: "create_internal", organizationSlug: slug, vertical: newVertical, note: newNote.trim() },
                () => {
                  setNewOrg("");
                  setNewNote("");
                },
              );
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-violet-400 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" /> Abrir
          </button>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-2">
          <p className="px-1 text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-500">
            Diagnósticos ({engagements.length})
          </p>
          {engagements.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-xs leading-relaxed text-zinc-500">
              Aún no hay diagnósticos. Los tenants los crean desde su portal o el equipo puede abrir uno arriba.
            </div>
          ) : (
            engagements.map((item) => {
              const active = item.organizationSlug === selectedSlug;
              return (
                <button
                  key={item.organizationSlug}
                  type="button"
                  onClick={() => setSelectedSlug(item.organizationSlug)}
                  className={`w-full rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? "border-violet-400/50 bg-violet-500/10"
                      : "border-white/[0.07] bg-white/[0.02] hover:border-white/20"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-white">{item.projectTitle || item.organizationSlug}</p>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-mono uppercase tracking-wider ${STATUS_BADGE[item.status]}`}>
                      {statusLabel(item.status)}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] font-mono text-zinc-500">{item.organizationSlug}</p>
                  <p className="mt-2 text-[10px] text-zinc-600">
                    {new Date(item.updatedAt).toLocaleString("es-MX", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </p>
                </button>
              );
            })
          )}
        </aside>

        <div className="min-w-0 space-y-5">
          {error && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-100">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </div>
          )}
          {feedback && (
            <div className="flex items-start gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-100">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {feedback}
            </div>
          )}

          {!selected ? (
            <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-8 text-center text-sm text-zinc-500">
              Selecciona un diagnóstico de la lista para operar.
            </div>
          ) : (
            <>
              <section className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-500">Tenant</p>
                    <h2 className="mt-1 text-xl font-bold text-white">{selected.projectTitle || selected.organizationSlug}</h2>
                    <p className="text-xs font-mono text-zinc-500">{selected.organizationSlug}</p>
                  </div>
                  <span className={`rounded-full border px-3 py-1 text-[10px] font-mono uppercase tracking-wider ${STATUS_BADGE[selected.status]}`}>
                    {statusLabel(selected.status)}
                  </span>
                </div>
                {selected.approvedAt && (
                  <p className="mt-2 text-[11px] text-zinc-500">
                    Aprobado el {new Date(selected.approvedAt).toLocaleString("es-MX", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                    {selected.approvedBy ? ` por ${selected.approvedBy}` : ""}
                  </p>
                )}
                {selected.status === "INTAKE_RECEIVED" && (
                  <div className="mt-4 rounded-2xl border border-violet-400/25 bg-violet-500/[0.06] p-4">
                    <p className="text-xs leading-relaxed text-violet-100">
                      Diagnóstico nuevo sin revisar. Apruébalo para habilitar solicitudes de datos, análisis y publicación de resultados.
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction({ action: "approve_intake", organizationSlug: selected.organizationSlug })}
                      className="mt-3 inline-flex items-center gap-2 rounded-full bg-violet-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-400 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Aprobar diagnóstico
                    </button>
                  </div>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || selected.status === "INTAKE_RECEIVED" || selected.status === "CLOSED"}
                    onClick={() => void runAction({ action: "mark_analyzing", organizationSlug: selected.organizationSlug })}
                    className="rounded-full border border-sky-400/30 bg-sky-500/10 px-3.5 py-2 text-xs font-medium text-sky-100 disabled:opacity-50"
                  >
                    Marcar en análisis
                  </button>
                  <button
                    type="button"
                    disabled={busy || !teamMessage.trim()}
                    onClick={() =>
                      void runAction(
                        { action: "notify_team", organizationSlug: selected.organizationSlug, message: teamMessage },
                        () => setTeamMessage(""),
                      )
                    }
                    className="rounded-full border border-white/15 px-3.5 py-2 text-xs font-medium text-zinc-200 disabled:opacity-50"
                  >
                    Avisar al equipo (Discord)
                  </button>
                  <input
                    value={teamMessage}
                    onChange={(e) => setTeamMessage(e.target.value)}
                    placeholder="Mensaje para el canal interno (opcional)"
                    className={`${inputClass} max-w-xs py-1.5 text-xs`}
                  />
                </div>
              </section>

              {selected.intake && (
                <details className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-5" open>
                  <summary className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold text-white">
                    <span className="flex items-center gap-2"><FileText className="h-4 w-4 text-violet-300" /> Respuestas del diagnóstico</span>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                      {selected.intake.source === "internal" ? "Interno" : "Portal"}
                    </span>
                  </summary>
                  <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
                    {[
                      ["Vertical", selected.intake.vertical],
                      ["Marca", selected.intake.brand],
                      ["Web", selected.intake.website],
                      ["Ubicación", [selected.intake.city, selected.intake.country].filter(Boolean).join(", ")],
                      ["Sector", selected.intake.industry],
                      ["Objetivos", selected.intake.goals.join(", ")],
                      ["Canales", selected.intake.channels.join(", ")],
                      ["Instagram", selected.intake.socialHandles.instagram],
                      ["TikTok", selected.intake.socialHandles.tiktok],
                      ["YouTube", selected.intake.socialHandles.youtube],
                      ["LinkedIn", selected.intake.socialHandles.linkedin],
                      ["Mejor contenido", selected.intake.bestContentLinks],
                      ["Leads/mes", selected.intake.monthlyLeads],
                      ["Presupuesto", selected.intake.adBudget],
                      ["Timeline", selected.intake.timeline],
                      ["Contacto", [selected.intake.contactName, selected.intake.contactEmail].filter(Boolean).join(" · ")],
                      ["Oferta", selected.intake.offer],
                      ["Cliente ideal", selected.intake.idealCustomer],
                      ["Notas", selected.intake.notes],
                    ]
                      .filter(([, value]) => Boolean(value))
                      .map(([label, value]) => (
                        <div key={label} className={label === "Oferta" || label === "Cliente ideal" || label === "Notas" ? "sm:col-span-2" : ""}>
                          <dt className="font-mono uppercase tracking-wider text-zinc-500">{label}</dt>
                          <dd className="mt-0.5 whitespace-pre-line break-words text-zinc-300">{value}</dd>
                        </div>
                      ))}
                  </dl>
                </details>
              )}

              <section className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-5">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <MessageSquare className="h-4 w-4 text-violet-300" /> Mensajes con el tenant
                </h3>
                <p className="mt-1 text-xs text-zinc-500">
                  Visible para el tenant en su portal. Úsalo para dar información o hacer más preguntas.
                </p>
                {selected.messages.length > 0 ? (
                  <ul className="mt-4 space-y-2.5">
                    {selected.messages.map((message) => {
                      const isTeam = message.author === "team";
                      return (
                        <li
                          key={message.id}
                          className={`rounded-2xl border p-3.5 text-xs ${
                            isTeam
                              ? "border-violet-400/20 bg-violet-500/[0.07] text-violet-50"
                              : "border-white/10 bg-black/20 text-zinc-200"
                          }`}
                        >
                          <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[9px] font-mono uppercase tracking-wider text-zinc-500">
                            <span className={isTeam ? "text-violet-300" : "text-zinc-400"}>
                              {isTeam ? "Equipo Pandora's" : "Tenant"}
                            </span>
                            <span>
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
                  <p className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-3.5 text-xs text-zinc-500">
                    Sin mensajes todavía.
                  </p>
                )}
                <div className="mt-4 border-t border-white/[0.06] pt-4">
                  <label className={labelClass}>Responder al tenant</label>
                  <textarea
                    value={teamReply}
                    onChange={(e) => setTeamReply(e.target.value)}
                    rows={3}
                    placeholder="Ej. Nos falta revisar tus cuentas; ¿puedes confirmar X? / Gracias, ya estamos analizando tus reels."
                    className={`${inputClass} resize-y`}
                  />
                  <button
                    type="button"
                    disabled={busy || !teamReply.trim() || selected.status === "CLOSED"}
                    onClick={() =>
                      void runAction(
                        {
                          action: "send_message",
                          organizationSlug: selected.organizationSlug,
                          message: teamReply.trim(),
                        },
                        () => setTeamReply(""),
                      )
                    }
                    className="mt-3 inline-flex items-center gap-2 rounded-full bg-violet-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-400 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" /> Enviar mensaje al tenant
                  </button>
                </div>
              </section>

              <section className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-5">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <MessageSquare className="h-4 w-4 text-amber-300" /> Solicitudes de datos
                </h3>
                {selected.status === "INTAKE_RECEIVED" && (
                  <p className="mt-2 rounded-xl border border-amber-400/20 bg-amber-500/[0.06] px-3 py-2 text-xs text-amber-100">
                    Primero aprueba el diagnóstico para poder solicitar datos al tenant.
                  </p>
                )}
                {selected.dataRequests.length > 0 && (
                  <ul className="mt-4 space-y-2">
                    {selected.dataRequests.map((request) => (
                      <li key={request.id} className="rounded-2xl border border-white/10 bg-black/20 p-3.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-white">{request.title}</span>
                          <span className={`rounded-full border px-2 py-0.5 text-[9px] font-mono uppercase ${request.status === "submitted" ? "border-emerald-400/30 text-emerald-200" : "border-amber-400/30 text-amber-200"}`}>
                            {request.status === "submitted" ? "respondida" : "pendiente"}
                          </span>
                        </div>
                        {request.description && <p className="mt-1 text-zinc-400">{request.description}</p>}
                        {request.items.length > 0 && (
                          <ul className="mt-2 list-disc pl-4 text-zinc-400">
                            {request.items.map((item) => <li key={item}>{item}</li>)}
                          </ul>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {selected.dataSubmissions.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-500">Respuestas del tenant</p>
                    {selected.dataSubmissions.map((submission) => (
                      <div key={submission.id} className="rounded-2xl border border-white/10 bg-black/20 p-3.5 text-xs">
                        <p className="whitespace-pre-line break-words text-zinc-200">{submission.response}</p>
                        {submission.note && <p className="mt-2 text-zinc-500">Nota: {submission.note}</p>}
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-4 border-t border-white/[0.06] pt-4">
                  <p className="mb-3 text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-500">Nueva solicitud</p>
                  <div className="grid gap-3 md:grid-cols-2">
                    <input value={requestTitle} onChange={(e) => setRequestTitle(e.target.value)} placeholder="Título (ej. Audiencias y cuentas de referencia)" className={inputClass} />
                    <input value={requestDescription} onChange={(e) => setRequestDescription(e.target.value)} placeholder="Descripción breve" className={inputClass} />
                    <textarea
                      value={requestItems}
                      onChange={(e) => setRequestItems(e.target.value)}
                      rows={3}
                      placeholder="Puntos solicitados (uno por línea)"
                      className={`${inputClass} resize-y md:col-span-2`}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy || !requestTitle.trim() || selected.status === "INTAKE_RECEIVED" || selected.status === "CLOSED"}
                    onClick={() =>
                      void runAction(
                        {
                          action: "request_data",
                          organizationSlug: selected.organizationSlug,
                          title: requestTitle.trim(),
                          description: requestDescription.trim(),
                          items: splitLines(requestItems),
                        },
                        () => {
                          setRequestTitle("");
                          setRequestDescription("");
                          setRequestItems("");
                        },
                      )
                    }
                    className="mt-3 inline-flex items-center gap-2 rounded-full bg-amber-400 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-amber-300 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" /> Solicitar datos al tenant
                  </button>
                </div>
              </section>

              <section className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-5">
                <h3 className="text-sm font-semibold text-white">Trabajo manual y notas internas</h3>
                <p className="mt-1 text-xs text-zinc-500">Privado del equipo: no se muestra al tenant.</p>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <div>
                    <label className={labelClass}>Audiencias / seguimiento</label>
                    <textarea value={audienceNotes} onChange={(e) => setAudienceNotes(e.target.value)} rows={3} className={`${inputClass} resize-y`} />
                  </div>
                  <div>
                    <label className={labelClass}>Investigación de cuentas (manual)</label>
                    <textarea value={parserNotes} onChange={(e) => setParserNotes(e.target.value)} rows={3} className={`${inputClass} resize-y`} />
                  </div>
                  <div>
                    <label className={labelClass}>Tareas manuales (una por línea)</label>
                    <textarea value={manualTasks} onChange={(e) => setManualTasks(e.target.value)} rows={3} className={`${inputClass} resize-y`} />
                  </div>
                  <div>
                    <label className={labelClass}>Notas generales</label>
                    <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className={`${inputClass} resize-y`} />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction({
                      action: "update_internal",
                      organizationSlug: selected.organizationSlug,
                      audienceNotes,
                      parserNotes,
                      manualTasks: splitLines(manualTasks),
                      notes,
                    })
                  }
                  className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/30 disabled:opacity-50"
                >
                  Guardar notas internas
                </button>
              </section>

              <section className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-5">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Megaphone className="h-4 w-4 text-emerald-300" /> Publicar resultados para el tenant
                </h3>
                <p className="mt-1 text-xs text-zinc-500">
                  Sólo este contenido verá el tenant en su portal. No incluyas notas internas ni metodología.
                </p>
                {(selected.status === "INTAKE_RECEIVED" || selected.status === "CLOSED") && (
                  <p className="mt-2 rounded-xl border border-amber-400/20 bg-amber-500/[0.06] px-3 py-2 text-xs text-amber-100">
                    {selected.status === "INTAKE_RECEIVED"
                      ? "Primero aprueba el diagnóstico para publicar resultados."
                      : "El diagnóstico está cerrado."}
                  </p>
                )}
                <div className="mt-4 space-y-3">
                  <div>
                    <label className={labelClass}>Resumen ejecutivo</label>
                    <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} className={`${inputClass} resize-y`} />
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <label className={labelClass}>Audiencia y oportunidad (una idea por línea)</label>
                      <textarea value={sectionAudience} onChange={(e) => setSectionAudience(e.target.value)} rows={3} className={`${inputClass} resize-y`} />
                    </div>
                    <div>
                      <label className={labelClass}>Contenido y reels (una idea por línea)</label>
                      <textarea value={sectionContent} onChange={(e) => setSectionContent(e.target.value)} rows={3} className={`${inputClass} resize-y`} />
                    </div>
                    <div>
                      <label className={labelClass}>Visibilidad y búsqueda (una idea por línea)</label>
                      <textarea value={sectionVisibility} onChange={(e) => setSectionVisibility(e.target.value)} rows={3} className={`${inputClass} resize-y`} />
                    </div>
                    <div>
                      <label className={labelClass}>Siguientes pasos (una idea por línea)</label>
                      <textarea value={sectionNext} onChange={(e) => setSectionNext(e.target.value)} rows={3} className={`${inputClass} resize-y`} />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Lista de próximos pasos (una por línea)</label>
                    <textarea value={nextSteps} onChange={(e) => setNextSteps(e.target.value)} rows={2} className={`${inputClass} resize-y`} />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || selected.status === "INTAKE_RECEIVED" || selected.status === "CLOSED"}
                  onClick={() =>
                    void runAction({
                      action: "publish_results",
                      organizationSlug: selected.organizationSlug,
                      summary,
                      sections: [
                        { id: "audience", title: "Audiencia y oportunidad", bullets: splitLines(sectionAudience) },
                        { id: "content", title: "Contenido y reels", bullets: splitLines(sectionContent) },
                        { id: "visibility", title: "Visibilidad y búsqueda", bullets: splitLines(sectionVisibility) },
                        { id: "next", title: "Siguientes pasos", bullets: splitLines(sectionNext) },
                      ].filter((section) => section.bullets.length > 0),
                      nextSteps: splitLines(nextSteps),
                    })
                  }
                  className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-400 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-300 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" /> Publicar resultados
                </button>
              </section>

              {selected.activity.length > 0 && (
                <section className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-5">
                  <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-500">Actividad</p>
                  <ul className="mt-3 space-y-2">
                    {[...selected.activity].reverse().slice(0, 10).map((item) => (
                      <li key={item.id} className="flex items-start gap-2 text-xs text-zinc-400">
                        <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-600" />
                        <span>{item.label} <span className="text-zinc-600">· {item.actor}</span></span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

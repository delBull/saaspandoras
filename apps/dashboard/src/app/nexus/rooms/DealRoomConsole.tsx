"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  Handshake,
  Plus,
  X,
  Check,
  PenLine,
  Activity,
  Clock,
  FileText,
  FileSignature,
  Link2,
  Mail,
  Trash2,
  Copy,
  ChevronRight,
  Eye,
  Scale,
  ChevronDown,
  Layout,
  ShieldCheck,
  XCircle,
  Ban,
  Download,
  GraduationCap,
  ExternalLink,
  Users,
  Share2,
  UserPlus,
  UserCheck,
  Building2,
  Wallet,
} from "lucide-react";
import { CognitiveProfileWidget } from "@/components/hermes/CognitiveProfileWidget";
import { getNexusClientHeaders } from "@/lib/nexus/client-auth-headers";
import { ConfigureAgendaButton } from "@/components/scheduler/ConfigureAgendaButton";

interface Section {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  content: string;
}

interface AuditEvent {
  id: string;
  at: string;
  actor: string;
  action: string;
  detail?: string | null;
}

interface Signer {
  id: string;
  email: string;
  status: "PENDING" | "MAGIC_SENT" | "VIEWED" | "SIGNED";
  signedAt?: string | null;
  signatureName?: string | null;
  wallet?: string | null;
  /** NDA firmado (registro global por correo + versión). */
  ndaSigned?: boolean;
}

export interface DealSharedCollaborator {
  email: string;
  name?: string;
  sharedAt: string;
  sharedBy: string;
}

interface Room {
  id: string;
  publicId: string;
  title: string;
  kind: "PROPOSAL" | "AGREEMENT" | "CONTRACT" | "AMENDMENT" | "CHARTER";
  counterparty: string;
  relation: string;
  company: string;
  status: "DRAFT" | "PUBLISHED" | "PROPOSAL_SENT" | "REVIEW" | "ACCEPTED" | "SIGNED" | "EXECUTING" | "EXECUTED" | "CANCELLED";
  /** `false` = documento de lectura (pitch): su lista de firmantes son accesos. */
  signatureRequired?: boolean | null;
  summary?: string | null;
  taskRef?: string | null;
  openSign?: boolean | null;
  nextRoomId?: string | null;
  enteredIntoForceAt?: string | null;
  createdBy?: string | null;
  sharedWith?: DealSharedCollaborator[];
  isMine?: boolean;
  isShared?: boolean;
  creatorDisplay?: string;
  createdAt: string;
  updatedAt: string;
  sections: Section[];
  audit: AuditEvent[];
  signers: Signer[];
  // NDA Engine
  ndaEnabled?: boolean | null;
  ndaPhase?: string | null;
  ndaVersion?: string | null;
  cognitiveSummary?: string[] | null;
}

const KINDS: Room["kind"][] = ["PROPOSAL", "AGREEMENT", "CONTRACT", "AMENDMENT", "CHARTER"];
const KIND_LABEL: Record<Room["kind"], string> = {
  PROPOSAL: "Propuesta de Colaboración",
  AGREEMENT: "Acuerdo",
  CONTRACT: "Contrato",
  AMENDMENT: "Enmienda",
  CHARTER: "Documento Fundacional",
};
const KIND_BADGE: Record<Room["kind"], string> = {
  PROPOSAL: "border-blue-500/30 bg-blue-500/10 text-blue-300",
  AGREEMENT: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  CONTRACT: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  AMENDMENT: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  CHARTER: "border-stone-500/30 bg-stone-500/10 text-stone-200",
};
const STATUS_LABEL: Record<Room["status"], string> = {
  DRAFT: "Borrador",
  PUBLISHED: "Publicada",
  PROPOSAL_SENT: "Propuesta Enviada",
  REVIEW: "En Revisión",
  ACCEPTED: "Aceptada",
  SIGNED: "Firmada",
  EXECUTING: "En Ejecución",
  EXECUTED: "Ejecutada",
  CANCELLED: "Cancelada",
};
const STATUS_ACCENT: Record<Room["status"], string> = {
  DRAFT: "border-zinc-500/20 bg-zinc-500/10 text-zinc-300",
  PUBLISHED: "border-sky-500/20 bg-sky-500/10 text-sky-300",
  PROPOSAL_SENT: "border-blue-500/20 bg-blue-500/10 text-blue-300",
  REVIEW: "border-amber-500/20 bg-amber-500/10 text-amber-300",
  ACCEPTED: "border-violet-500/20 bg-violet-500/10 text-violet-300",
  SIGNED: "border-emerald-500/20 bg-emerald-500/10 text-emerald-300",
  EXECUTING: "border-cyan-500/20 bg-cyan-500/10 text-cyan-300",
  EXECUTED: "border-amber-400/20 bg-amber-400/10 text-amber-200",
  CANCELLED: "border-red-500/20 bg-red-500/10 text-red-300",
};
const STATUS_ORDER: Room["status"][] = ["DRAFT", "PUBLISHED", "PROPOSAL_SENT", "REVIEW", "ACCEPTED", "SIGNED", "EXECUTING", "EXECUTED", "CANCELLED"];
const SIGNER_LABEL: Record<Signer["status"], string> = {
  PENDING: "Pendiente",
  MAGIC_SENT: "Magic link enviado",
  VIEWED: "Visto",
  SIGNED: "Firmado",
};

const shortAt = (iso: string) =>
  new Date(iso).toLocaleString("es-MX", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

function nextStep(room: Room): { label: string; status: Room["status"] } | null {
  if (room.nextRoomId) return null; // If already chained/converted, hide next local step

  switch (room.status) {
    case "DRAFT":
      return { label: "Enviar Propuesta", status: "PROPOSAL_SENT" };
    case "PROPOSAL_SENT":
      return { label: "Iniciar Revisión", status: "REVIEW" };
    case "REVIEW":
      return { label: "Aceptar Propuesta", status: "ACCEPTED" };
    case "ACCEPTED":
      return { label: "Solicitar Firma", status: "ACCEPTED" };
    case "SIGNED":
      return { label: "Iniciar Ejecución", status: "EXECUTING" };
    case "EXECUTING":
      return { label: "Marcar Ejecutado", status: "EXECUTED" };
    default:
      return null;
  }
}

/**
 * Resumen cognitivo de Hermes. Se usa en el rail (pantallas anchas) y al final del
 * detalle en laptops, para no perderlo cuando el rail no cabe.
 */
function CognitiveSummaryCard({ summary }: { summary?: string[] | null }) {
  if (!summary || summary.length === 0) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#0C0C10] p-4">
        <h4 className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
          Hermes Cognitive Summary
        </h4>
        <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
          Sin resumen cognitivo para este deal.
        </p>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/[0.04] p-4">
      <h4 className="mb-3 flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-indigo-300">
        Hermes Cognitive Summary
        <span className="rounded-md bg-indigo-500/20 px-1.5 py-0.5 text-[8px] leading-none text-indigo-200">
          AI GENERATED
        </span>
      </h4>
      <ul className="space-y-2">
        {summary.map((point, idx) => {
          const parts = point.split(/(\*\*.*?\*\*)/g);
          return (
            <li key={idx} className="flex items-start gap-2 text-[11px] leading-relaxed text-zinc-400">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
              <span>
                {parts.map((part, j) =>
                  part.startsWith("**") && part.endsWith("**") ? (
                    <strong key={j} className="font-semibold text-zinc-200">
                      {part.slice(2, -2)}
                    </strong>
                  ) : (
                    <span key={j}>{part}</span>
                  )
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function DealRoomConsole() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<"sections" | "signers" | "audit" | "team">("sections");
  const [sectionId, setSectionId] = useState("01");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftContent, setDraftContent] = useState("");
  const [showNewRoom, setShowNewRoom] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  // Multi-collaborator isolation & scope filters
  const [scopeFilter, setScopeFilter] = useState<"mine" | "shared" | "all">("all");
  const [isSuperAdminUser, setIsSuperAdminUser] = useState(false);
  const [currentUserIdent, setCurrentUserIdent] = useState<string | null>(null);

  // Collaborator sharing state
  const [availableCollabs, setAvailableCollabs] = useState<Array<{ id: number; name: string; email: string; role?: string }>>([]);
  const [selectedCollabEmail, setSelectedCollabEmail] = useState("");
  const [customCollabEmail, setCustomCollabEmail] = useState("");
  const [sharingWithCollab, setSharingWithCollab] = useState(false);
  const [isCreatorOfSelected, setIsCreatorOfSelected] = useState(false);

  const [nrTitle, setNrTitle] = useState("");
  const [nrKind, setNrKind] = useState<Room["kind"]>("PROPOSAL");
  /** Documento de lectura: se abre con NDA pero no se firma (pitch, memorándum). */
  const [nrSignatureRequired, setNrSignatureRequired] = useState(true);
  const [nrNdaEnabled, setNrNdaEnabled] = useState(true);
  const [nrNdaVersion, setNrNdaVersion] = useState("v2.2");
  const [nrCounterparty, setNrCounterparty] = useState("");
  const [nrRelation, setNrRelation] = useState("");
  const [nrCompany, setNrCompany] = useState("");
  const [nrSummary, setNrSummary] = useState("");
  const [nrNote, setNrNote] = useState("");
  const [nrSigners, setNrSigners] = useState("");
  const [nrTaskRef, setNrTaskRef] = useState("");
  const [linkedTasks, setLinkedTasks] = useState<Array<{ id: string; title: string }>>([]);
  const [nrOpenSign, setNrOpenSign] = useState(false);
  const [nrPofEnabled, setNrPofEnabled] = useState(false);

  const [signersInput, setSignersInput] = useState("");
  const [omSending, setOmSending] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const apiUrl = (path: string, extraParams?: Record<string, string>) => {
    const unlock = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("unlock") : null;
    const url = new URL(path, typeof window !== "undefined" ? window.location.origin : "http://localhost:3000");
    if (unlock) url.searchParams.set("unlock", unlock);
    if (extraParams) {
      for (const [k, v] of Object.entries(extraParams)) {
        if (v) url.searchParams.set(k, v);
      }
    }
    return url.pathname + url.search;
  };

  const load = useCallback(async (forcedScope?: "mine" | "shared" | "all") => {
    try {
      const activeScope = forcedScope || scopeFilter;
      const res = await fetch(apiUrl("/api/nexus/deals", { scope: activeScope }), { cache: "no-store" });
      if (!res.ok) throw new Error("No autorizado");
      const data = await res.json();
      setRooms(data.rooms ?? []);
      if (data.meta) {
        setIsSuperAdminUser(Boolean(data.meta.isSuperAdmin));
        setCurrentUserIdent(data.meta.email || data.meta.userIdentifier || null);
      }
      setSelectedId((cur) => (cur && data.rooms.some((r: Room) => r.id === cur) ? cur : data.rooms[0]?.id ?? null));
    } catch (e: any) {
      setFlash(`✗ ${e.message}`);
    } finally {
      setLoading(false);
    }
  }, [scopeFilter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/nexus/tasks", { credentials: "include", cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json() as { tasks?: Array<{ id?: string; title?: string }> };
        if (cancelled || !Array.isArray(data.tasks)) return;
        setLinkedTasks(
          data.tasks
            .filter((task) => typeof task?.id === "string" && typeof task?.title === "string")
            .map((task) => ({ id: task.id as string, title: task.title as string }))
        );
      } catch {
        // sin tareas: el selector queda vacío, nunca con datos inventados
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const taskLabel = (ref?: string | null) =>
    ref ? linkedTasks.find((task) => task.id === ref)?.title ?? null : null;

  const organizedRooms = useMemo(() => {
    const filteredRooms = showArchived ? rooms : rooms.filter(r => r.status !== "CANCELLED");
    const rootRooms = filteredRooms.filter(r => !filteredRooms.some(parent => parent.nextRoomId === r.id));
    const list: (Room & { depth: number })[] = [];
    const visited = new Set<string>();

    const addTree = (room: Room, depth: number) => {
      if (visited.has(room.id)) return;
      visited.add(room.id);
      list.push({ ...room, depth });
      const children = filteredRooms.filter(r => r.id === room.nextRoomId);
      for (const child of children) {
        addTree(child, depth + 1);
      }
    };

    for (const root of rootRooms) {
      addTree(root, 0);
    }

    for (const room of filteredRooms) {
      if (!visited.has(room.id)) {
        list.push({ ...room, depth: 0 });
      }
    }

    return list;
  }, [rooms, showArchived]);

  const selected = useMemo(() => rooms.find((r) => r.id === selectedId) ?? null, [rooms, selectedId]);
  const activeSection = useMemo(
    () => selected?.sections.find((s) => s.id === sectionId) ?? selected?.sections[0] ?? null,
    [selected, sectionId]
  );
  const progressIndex = selected ? STATUS_ORDER.indexOf(selected.status) : 0;

  // Notificación interna: última firma/aceptación registrada en el room (visible en consola).
  const lastSignEvent = useMemo(() => {
    if (!selected) return null;
    const signs = selected.audit.filter((ev) => ev.action === "Signed" || ev.action === "Accepted");
    return signs[0] ?? null;
  }, [selected]);

  const flashMsg = (msg: string) => {
    setFlash(msg);
    setTimeout(() => setFlash(null), 4000);
  };

  const patch = async (id: string, body: Record<string, unknown>) => {
    const res = await fetch(apiUrl(`/api/nexus/deals/${id}`), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(data?.error ?? "Error al actualizar");
    }
    const data = await res.json();
    setRooms((prev) => prev.map((r) => (r.id === data.room.id ? data.room : r)));
    return data.room as Room;
  };

  const provisionAcceptedClientFromRoom = async () => {
    if (!selected) return;
    try {
      const res = await fetch("/api/v1/internal/nexus/clients/provision", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...getNexusClientHeaders() },
        body: JSON.stringify({ dealPublicId: selected.publicId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        flashMsg(`✗ ${data.error ?? "No se pudo aprovisionar el cliente"}`);
        return;
      }
      flashMsg(
        data.alreadyProvisioned
          ? `✓ Acceso reenviado · /portal/${data.slug}`
          : `✓ Cliente aprovisionado · /portal/${data.slug}${data.hermesProvisioned ? " · Hermes listo" : " · Hermes pendiente"}`
      );
      if (data.portalUrl) {
        window.open(`${window.location.origin}${data.portalUrl}`, "_blank");
      }
    } catch {
      flashMsg("✗ Error de red al aprovisionar el cliente");
    }
  };

  const createSetupPaymentLinkFromRoom = async () => {
    if (!selected) return;
    try {
      const res = await fetch("/api/v1/internal/nexus/clients/payment-link", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...getNexusClientHeaders() },
        body: JSON.stringify({ dealPublicId: selected.publicId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        flashMsg(`✗ ${data.error ?? "No se pudo crear el enlace de pago"}`);
        return;
      }
      flashMsg(data.alreadyExisted ? `✓ Enlace de pago existente · ${data.url}` : `✓ Enlace de pago creado · ${data.url}`);
      if (data.url) window.open(`${window.location.origin}${data.url}`, "_blank");
    } catch {
      flashMsg("✗ Error de red al crear el enlace de pago");
    }
  };

  const startEdit = (sec: Section) => {
    setEditingId(sec.id);
    setDraftContent(sec.content);
  };

  const saveEdit = async () => {
    if (!selected || !editingId) return;
    try {
      await patch(selected.id, { sectionCode: editingId, content: draftContent });
      setEditingId(null);
      flashMsg("✓ Sección actualizada · audit event registrado");
    } catch (e: any) {
      flashMsg(`✗ ${e.message}`);
    }
  };

  const runAction = async () => {
    if (!selected) return;
    const step = nextStep(selected);
    if (!step) return;
    try {
      const sendingProposal = selected.status === "DRAFT" && step.status === "PROPOSAL_SENT";
      const updated = await patch(selected.id, { status: step.status });
      if (step.status === "ACCEPTED") setSectionId("09");

      if (sendingProposal) {
        const pending = (updated.signers ?? selected.signers ?? []).filter(
          (s) => s.status !== "SIGNED" && s.email,
        );
        if (pending.length > 0) {
          const shareRes = await fetch(apiUrl(`/api/nexus/deals/${selected.id}/share`), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ emails: pending.map((s) => s.email) }),
          });
          const shareData = await shareRes.json().catch(() => ({}));
          const okCount = Array.isArray(shareData.results)
            ? shareData.results.filter((r: { ok?: boolean }) => r.ok).length
            : 0;
          if (!shareRes.ok || okCount === 0) {
            flashMsg(
              `✓ ${step.label}, pero el magic link no se envió (${shareData.error ?? "error"}). Usa REENVIAR en FIRMANTES.`,
            );
            await load();
            return;
          }
          flashMsg(`✓ ${step.label} · magic link enviado a ${okCount}/${pending.length} firmante(s)`);
          await load();
          return;
        }
        flashMsg(`✓ ${step.label} · agrega un firmante para enviar el magic link`);
        return;
      }

      flashMsg(`✓ ${step.label}`);
    } catch (e: any) {
      flashMsg(`✗ ${e.message}`);
    }
  };

  const addSection = async () => {
    if (!selected) return;
    try {
      const room = await patch(selected.id, { addSection: true });
      const added = room?.sections[room.sections.length - 1];
      if (added) {
        setSectionId(added.code);
        setEditingId(added.id);
        setDraftContent("");
      }
      flashMsg("✓ Sección agregada · edítala para darle contenido");
    } catch (e: any) {
      flashMsg(`✗ ${e.message}`);
    }
  };

  const deleteSection = async (secId: string) => {
    if (!selected || !confirm("¿Eliminar sección permanentemente?")) return;
    try {
      await patch(selected.id, { deleteSection: secId });
      setSectionId("01");
      flashMsg("✓ Sección eliminada");
    } catch (e: any) {
      flashMsg(`✗ ${e.message}`);
    }
  };

  const convertToAgreement = async () => {
    if (!selected) return;
    try {
      await patch(selected.id, { convertAgreement: true });
      setSectionId("01");
      flashMsg("✓ Convertida en Acuerdo Legal · cláusulas legales anexadas (REVIEW)");
    } catch (e: any) {
      flashMsg(`✗ ${e.message}`);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nrTitle.trim() || !nrCounterparty.trim()) return;
    const signers = nrSigners
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.includes("@"));
    try {
      const res = await fetch(apiUrl("/api/nexus/deals"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: nrTitle,
          kind: nrKind,
          counterparty: nrCounterparty,
          relation: nrRelation,
          company: nrCompany,
          summary: nrSummary,
          note: nrNote,
          taskRef: nrTaskRef,
          openSign: nrOpenSign,
          pofEnabled: nrPofEnabled,
          signatureRequired: nrSignatureRequired,
          ndaEnabled: nrNdaEnabled,
          ndaVersion: nrNdaEnabled ? nrNdaVersion : undefined,
          signers: signers.map((email) => ({ email })),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "Error al crear");
      }
      const data = await res.json();
      setRooms((prev) => [data.room, ...prev]);
      setSelectedId(data.room.id);
      setSectionId("01");
      setShowNewRoom(false);
      setNrCounterparty("");
      setNrRelation("");
      setNrCompany("");
      setNrSummary("");
      setNrNote("");
      setNrSignatureRequired(true);
      setNrNdaEnabled(true);
      setNrNdaVersion("v2.2");
      setNrSigners("");
      setNrTaskRef("");
      setNrOpenSign(false);
      setNrPofEnabled(false);
      flashMsg(`✓ Deal Room ${data.room.publicId} creado · link público auto-generado`);
    } catch (e: any) {
      flashMsg(`✗ ${e.message}`);
    }
  };

  const addAndShare = async () => {
    if (!selected) return;
    const emails = signersInput.split(",").map((s) => s.trim()).filter((s) => s.includes("@"));
    if (emails.length === 0) return;
    setSharing(true);
    try {
      const res = await fetch(apiUrl(`/api/nexus/deals/${selected.id}/share`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emails }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al enviar");
      const okCount = data.results.filter((r: any) => r.ok).length;
      const added = data.addedCount ?? 0;
      flashMsg(`✓ ${okCount}/${emails.length} emails enviados${added ? ` · ${added} nuevo(s) agregado(s)` : ""}`);
      setSignersInput("");
      load();
    } catch (e: any) {
      flashMsg(`✗ ${e.message}`);
    } finally {
      setSharing(false);
    }
  };

  /** Entrega el OM a un firmante con NDA firmado y POF verificado (confirmación humana). */
  const sendOm = async (email: string) => {
    if (!selected) return;
    if (!window.confirm(`¿Confirmas que ${email} presentó prueba de fondos (POF)?\n\nSe enviará el enlace al OM y quedará registrado.`)) return;
    setOmSending(email);
    try {
      const res = await fetch(`/api/nexus/deals/${selected.id}/om`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getNexusClientHeaders() },
        credentials: "include",
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        flashMsg(
          data.code === "NDA_REQUIRED"
            ? "Ese correo aún no ha firmado el NDA."
            : data.error ?? "No se pudo enviar el OM."
        );
        return;
      }
      flashMsg(`✓ OM enviado a ${email}`);
    } catch {
      flashMsg("Error de red al enviar el OM.");
    } finally {
      setOmSending(null);
    }
  };

  const resendSigner = async (email: string) => {
    if (!selected) return;
    setSharing(true);
    try {
      const res = await fetch(apiUrl(`/api/nexus/deals/${selected.id}/share`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emails: [email] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al reenviar");
      flashMsg(`✓ Magic link reenviado a ${email}`);
      load();
    } catch (e: any) {
      flashMsg(`✗ ${e.message}`);
    } finally {
      setSharing(false);
    }
  };

  const removeSigner = async (signerId: string) => {
    if (!selected) return;
    try {
      await patch(selected.id, { removeSignerId: signerId });
      flashMsg("✓ Signer eliminado");
    } catch (e: any) {
      flashMsg(`✗ ${e.message}`);
    }
  };

  const fetchCollaboratorAccess = useCallback(async (roomId: string) => {
    try {
      const res = await fetch(apiUrl(`/api/nexus/deals/${roomId}/collaborators`), { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.ok) {
        setAvailableCollabs(data.availableCollaborators || []);
        setIsCreatorOfSelected(Boolean(data.isCreator));
      }
    } catch (e) {
      console.error("Error fetching collaborator access:", e);
    }
  }, []);

  useEffect(() => {
    if (selected?.id) {
      fetchCollaboratorAccess(selected.id);
    }
  }, [selected?.id, fetchCollaboratorAccess]);

  const handleShareWithCollab = async () => {
    if (!selected) return;
    const emailToShare = (selectedCollabEmail || customCollabEmail).trim().toLowerCase();
    if (!emailToShare || !emailToShare.includes("@")) {
      flashMsg("✗ Por favor selecciona o ingresa un email válido");
      return;
    }

    const matchedCollab = availableCollabs.find(c => c.email.toLowerCase() === emailToShare);
    const name = matchedCollab ? matchedCollab.name : undefined;

    setSharingWithCollab(true);
    try {
      const res = await fetch(apiUrl(`/api/nexus/deals/${selected.id}/collaborators`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailToShare, name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al compartir deal");

      flashMsg(`✓ Deal compartido con ${name ? `${name} (${emailToShare})` : emailToShare}`);
      setSelectedCollabEmail("");
      setCustomCollabEmail("");
      setRooms(prev => prev.map(r => r.id === data.room.id ? { ...r, ...data.room } : r));
      await fetchCollaboratorAccess(selected.id);
    } catch (e: any) {
      flashMsg(`✗ ${e.message}`);
    } finally {
      setSharingWithCollab(false);
    }
  };

  const handleRevokeCollab = async (email: string) => {
    if (!selected) return;
    setSharingWithCollab(true);
    try {
      const res = await fetch(apiUrl(`/api/nexus/deals/${selected.id}/collaborators`), {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al revocar acceso");

      flashMsg(`✓ Acceso revocado a ${email}`);
      setRooms(prev => prev.map(r => r.id === data.room.id ? { ...r, ...data.room } : r));
      await fetchCollaboratorAccess(selected.id);
    } catch (e: any) {
      flashMsg(`✗ ${e.message}`);
    } finally {
      setSharingWithCollab(false);
    }
  };

  const copyPublicLink = async () => {
    if (!selected) return;
    const url = `${window.location.origin}/deal/${selected.publicId}`;
    try {
      await navigator.clipboard.writeText(url);
      flashMsg(`✓ Link público copiado: ${selected.publicId}`);
    } catch {
      window.prompt("Copia el link:", url);
    }
  };

  const deleteRoom = async () => {
    if (!selected) return;
    setConfirmDelete(false);
    try {
      const res = await fetch(apiUrl(`/api/nexus/deals/${selected.id}`), { method: "DELETE" });
      if (!res.ok) throw new Error("Error al eliminar");
      setRooms((prev) => prev.filter((r) => r.id !== selected.id));
      setSelectedId(null);
      flashMsg("✓ Deal Room eliminado");
    } catch (e: any) {
      flashMsg(`✗ ${e.message}`);
    }
  };

  const cancelRoom = async (notify: boolean) => {
    if (!selected) return;
    setConfirmCancel(false);
    try {
      await patch(selected.id, { status: "CANCELLED", notifyCancel: notify });
      flashMsg("✓ Trato cancelado" + (notify ? " · notificaciones enviadas" : ""));
    } catch (e: any) {
      flashMsg(`✗ ${e.message}`);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[#08080A] flex items-center justify-center text-white font-sans">
        <div className="text-center">
          <div className="w-9 h-9 border-4 border-white/10 border-t-amber-500 rounded-full animate-spin mx-auto mb-4" />
          <div className="text-sm text-white/50">Cargando Deal Room...</div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#08080A] text-zinc-100 font-sans flex flex-col">
      {/* Header */}
      <header className="h-14 shrink-0 flex items-center justify-between px-4 md:px-6 bg-[#0C0C10] border-b border-white/10 font-mono">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex items-center justify-center w-8 h-8 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-300 shrink-0">
            <Handshake className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-zinc-100 tracking-tight truncate">PANDORAS NEXUS · DEAL ROOM</span>
              <span className="px-1.5 py-0.5 rounded border border-amber-500/30 bg-amber-500/10 text-amber-300 text-[9px] tracking-widest">NIVEL 2</span>
            </div>
            <p className="text-[10px] text-zinc-500 truncate">TRANSACTION ROOMS · ADMINISTRACIÓN</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/deal/sign"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 text-[10px] font-mono transition-colors shadow-sm shadow-amber-500/10"
            title="Abrir Portal Funcional de Firmas Soberanas"
            target="_blank"
          >
            <FileSignature className="w-3.5 h-3.5 text-amber-400" />
            <span>PORTAL DE FIRMAS</span>
          </Link>
          <Link
            href="/deal/sovereign-esign"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20 text-[10px] font-mono transition-colors"
            title="Sovereign On-Chain E-Sign & NOM-151 Protocol Specification"
            target="_blank"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>ESPECIFICACIÓN</span>
          </Link>

          <ConfigureAgendaButton tenantSlug="pandoras" vertical="PANDORAS_RWA" variant="compact" />

          <span className="hidden lg:flex items-center gap-1.5 text-[10px] text-zinc-500">
            <Activity className="w-3 h-3 text-amber-300" />
            {rooms.length} ROOM{rooms.length !== 1 ? "S" : ""}
          </span>
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        {/* Sidebar */}
        <aside className="hidden md:flex w-72 shrink-0 flex-col border-r border-white/10 bg-[#0C0C10]">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono tracking-widest text-zinc-400">PROPUESTAS & ACUERDOS</span>
              <button
                onClick={() => setShowArchived(!showArchived)}
                className={`text-[9px] font-mono px-1.5 py-0.5 rounded border transition-colors ${
                  showArchived 
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-300" 
                    : "border-white/10 text-zinc-500 hover:text-zinc-300"
                }`}
                title="Mostrar/Ocultar Archivados (Cancelados)"
              >
                {showArchived ? "OCULTAR ARCHIVO" : "VER ARCHIVO"}
              </button>
            </div>
            <button
              onClick={() => setShowNewRoom(true)}
              className="flex items-center gap-1 px-2 py-1 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-300 text-[9px] font-mono hover:bg-amber-500/20 transition-colors"
            >
              <Plus className="w-3 h-3" /> NUEVA ROOM
            </button>
          </div>

          {/* Scope Filter Tabs */}
          <div className="px-3 py-1.5 flex items-center gap-1 border-b border-white/10 bg-black/30">
            <button
              onClick={() => {
                setScopeFilter("mine");
                load("mine");
              }}
              className={`flex-1 text-[9px] font-mono py-1 px-1.5 rounded text-center transition-colors ${
                scopeFilter === "mine"
                  ? "bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/40"
                  : "text-zinc-500 hover:text-zinc-300 border border-transparent"
              }`}
            >
              MIS DEALS
            </button>
            <button
              onClick={() => {
                setScopeFilter("shared");
                load("shared");
              }}
              className={`flex-1 text-[9px] font-mono py-1 px-1.5 rounded text-center transition-colors ${
                scopeFilter === "shared"
                  ? "bg-purple-500/20 text-purple-300 font-semibold border border-purple-500/40"
                  : "text-zinc-500 hover:text-zinc-300 border border-transparent"
              }`}
            >
              COMPARTIDOS
            </button>
            {isSuperAdminUser && (
              <button
                onClick={() => {
                  setScopeFilter("all");
                  load("all");
                }}
                className={`text-[9px] font-mono py-1 px-2 rounded transition-colors ${
                  scopeFilter === "all"
                    ? "bg-blue-500/20 text-blue-300 font-semibold border border-blue-500/40"
                    : "text-zinc-500 hover:text-zinc-300 border border-transparent"
                }`}
                title="SuperAdmin: Ver todos los deals del ecosistema"
              >
                👑 TODOS
              </button>
            )}
          </div>

          {showNewRoom && (
            <form onSubmit={handleCreate} className="p-3 border-b border-white/10 space-y-2">
              <p className="text-[9px] font-mono uppercase tracking-wider text-amber-300">Nueva Transaction Room</p>
              <select
                value={nrKind}
                onChange={(e) => {
                  const next = e.target.value as Room["kind"];
                  setNrKind(next);
                  // Un contrato se firma: no puede quedar como lectura.
                  if (next !== "PROPOSAL") setNrSignatureRequired(true);
                }}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white focus:outline-none focus:border-amber-500/40"
              >
                {KINDS.map((k) => (
                  <option key={k} value={k}>{KIND_LABEL[k]}</option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Contraparte (ej. Eduardo Garza)"
                value={nrCounterparty}
                onChange={(e) => setNrCounterparty(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-500/40"
              />
              <input
                type="text"
                placeholder="Nombre del Trato / Acuerdo (ej. Inversión Serie A)"
                value={nrTitle}
                onChange={(e) => setNrTitle(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-500/40"
              />
              <input
                type="text"
                placeholder="Relación (ej. Strategic Partner)"
                value={nrRelation}
                onChange={(e) => setNrRelation(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-500/40"
              />
              <input
                type="text"
                placeholder="Compañía"
                value={nrCompany}
                onChange={(e) => setNrCompany(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-500/40"
              />
              <input
                type="text"
                placeholder="Resumen (se muestra al firmante)"
                value={nrSummary}
                onChange={(e) => setNrSummary(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-500/40"
              />
              <textarea
                placeholder="Nota inicial (Sección 01)..."
                value={nrNote}
                onChange={(e) => setNrNote(e.target.value)}
                rows={2}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-500/40"
              />
              <input
                type="text"
                placeholder="Emails de signers (separados por coma)"
                value={nrSigners}
                onChange={(e) => setNrSigners(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-500/40"
              />
              <label className="block">
                <span className="text-[9px] font-mono uppercase tracking-wider text-zinc-500">Tarea Operations vinculada · interno</span>
                <select
                  value={nrTaskRef}
                  onChange={(e) => setNrTaskRef(e.target.value)}
                  className="mt-1 w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white focus:outline-none focus:border-amber-500/40"
                >
                  <option value="">Sin tarea vinculada</option>
                  {linkedTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} · {t.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-white/10 bg-black/40 cursor-pointer">
                <span className="text-[10px] text-zinc-400">Firma online (openSign) · sin email</span>
                <input
                  type="checkbox"
                  checked={nrOpenSign}
                  onChange={(e) => {
                    setNrOpenSign(e.target.checked);
                    if (e.target.checked) setNrSignatureRequired(true);
                  }}
                  className="accent-amber-500"
                />
              </label>
              <label
                className={`flex items-start justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-white/10 bg-black/40 ${
                  nrKind === "PROPOSAL" && !nrOpenSign ? "cursor-pointer" : "opacity-50"
                }`}
                title={nrKind !== "PROPOSAL" ? "Sólo una Propuesta puede ser documento de lectura" : undefined}
              >
                <span className="text-[10px] text-zinc-400">
                  Documento de lectura · sin firma
                  <span className="block text-[9px] text-zinc-600">
                    Para pitch o memorándum: se abre con NDA, no se firma y la sala no pasa a SIGNED.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={nrSignatureRequired === false}
                  disabled={nrKind !== "PROPOSAL" || nrOpenSign}
                  onChange={(e) => setNrSignatureRequired(!e.target.checked)}
                  className="mt-0.5 accent-sky-500"
                />
              </label>

              <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-white/10 bg-black/40 cursor-pointer">
                <span className="text-[10px] text-zinc-400">Exigir NDA antes de leer</span>
                <input
                  type="checkbox"
                  checked={nrNdaEnabled}
                  onChange={(e) => setNrNdaEnabled(e.target.checked)}
                  className="accent-purple-500"
                />
              </label>
              {nrNdaEnabled && (
                <label className="block">
                  <span className="text-[9px] font-mono uppercase tracking-wider text-zinc-500">Versión del NDA</span>
                  <select
                    value={nrNdaVersion}
                    onChange={(e) => setNrNdaVersion(e.target.value)}
                    className="mt-1 w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white focus:outline-none focus:border-purple-500/40"
                  >
                    <option value="v2.2">v2.2 · Master institucional (unilateral)</option>
                    <option value="v1.0">v1.0 · Estándar (unilateral)</option>
                    <option value="v1.0-eld-hybrid">v1.0-eld-hybrid · Bilateral (2 firmas)</option>
                  </select>
                </label>
              )}

              <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-white/10 bg-black/40 cursor-pointer">
                <span className="text-[10px] text-zinc-400">Pedir prueba de fondos (POF)</span>
                <input
                  type="checkbox"
                  checked={nrPofEnabled}
                  onChange={(e) => setNrPofEnabled(e.target.checked)}
                  className="accent-amber-500"
                />
              </label>
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setShowNewRoom(false)} className="px-2 py-1 rounded-md border border-white/10 text-[10px] text-zinc-400 hover:text-white transition-colors">
                  Cancelar
                </button>
                <button type="submit" className="px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/30 text-amber-200 text-[10px] font-mono transition-colors">
                  Crear Room
                </button>
              </div>
            </form>
          )}

          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {organizedRooms.length === 0 && (
              <p className="text-[10px] font-mono text-zinc-600 p-2">Sin Transaction Rooms. Crea la primera.</p>
            )}
            {organizedRooms.map((room) => {
              const active = room.id === selectedId;
              const signed = room.signers.filter((s) => s.status === "SIGNED").length;
              return (
                <div key={room.id} className="relative" style={{ marginLeft: `${room.depth * 1.5}rem` }}>
                  {room.depth > 0 && (
                    <div className="absolute -left-4 top-1/2 -mt-4 w-4 h-6 border-l border-b border-white/20 rounded-bl-xl" />
                  )}
                  <button
                    onClick={() => {
                      setSelectedId(room.id);
                      setSectionId("01");
                      setView("sections");
                      setEditingId(null);
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      active ? "border-amber-500/40 bg-amber-500/[0.06]" : "border-white/10 bg-[#08080A] hover:border-white/25"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-zinc-100 truncate">{room.relation || room.counterparty}</span>
                      <ChevronRight className={`w-3 h-3 shrink-0 ${active ? "text-amber-300" : "text-zinc-600"}`} />
                    </div>
                    <p className="text-[9px] font-mono text-zinc-500 truncate mt-0.5">{room.counterparty} {room.company && `· ${room.company}`} · {room.publicId}</p>
                    <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                      <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono uppercase tracking-wider border ${KIND_BADGE[room.kind]}`}>
                        {room.kind}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono uppercase tracking-wider border ${STATUS_ACCENT[room.status]}`}>
                        {STATUS_LABEL[room.status]}
                      </span>
                      {room.isShared ? (
                        <span className="px-1.5 py-0.5 rounded text-[8px] font-mono uppercase tracking-wider border border-purple-500/30 bg-purple-500/10 text-purple-300">
                          COMPARTIDO
                        </span>
                      ) : room.isMine ? (
                        <span className="px-1.5 py-0.5 rounded text-[8px] font-mono uppercase tracking-wider border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
                          MÍO
                        </span>
                      ) : null}
                      {room.signatureRequired === false && (
                        <span className="px-1.5 py-0.5 rounded text-[8px] font-mono uppercase tracking-wider border border-sky-500/30 bg-sky-500/10 text-sky-300">
                          Lectura
                        </span>
                      )}
                      {room.signers.length > 0 && (
                        <span className="ml-auto text-[8px] font-mono text-zinc-600">
                          {room.signatureRequired === false
                            ? `${room.signers.length} accesos`
                            : `${signed}/${room.signers.length} firmas`}
                        </span>
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Institutional Sovereign Sign Links */}
          <div className="p-3 border-t border-white/10 bg-black/40 space-y-1.5 font-mono text-[10px]">
            <Link
              href="/deal/sign"
              target="_blank"
              className="flex items-center justify-between p-2 rounded-lg bg-amber-500/[0.08] hover:bg-amber-500/15 border border-amber-500/30 text-amber-300 transition-colors"
            >
              <span className="flex items-center gap-1.5 font-semibold">
                <FileSignature className="w-3.5 h-3.5 text-amber-400" />
                <span>Portal de Firmas</span>
              </span>
              <span className="text-[8px] bg-amber-500/20 px-1 py-0.5 rounded text-amber-200">v1.0</span>
            </Link>

            <Link
              href="/deal/sovereign-esign"
              target="_blank"
              className="flex items-center justify-between p-2 rounded-lg bg-white/[0.02] hover:bg-white/[0.05] border border-white/[0.06] text-zinc-400 hover:text-white transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
                <span>Protocolo & Whitepaper</span>
              </span>
              <ExternalLink className="w-3 h-3 text-zinc-600" />
            </Link>
          </div>
        </aside>

        {/* Detail */}
        <div className="flex-1 flex flex-col min-w-0">
          {!selected ? (
            <div className="flex-1 flex items-center justify-center text-[11px] font-mono text-zinc-500">
              Selecciona o crea una Transaction Room.
            </div>
          ) : (
            <>
              {/* Mobile select + new */}
              <div className="flex items-center gap-2 px-4 py-2 border-b border-white/10 md:hidden">
                <select
                  value={selected.id}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className="flex-1 bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-white focus:outline-none focus:border-amber-500/40"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>{r.counterparty}</option>
                  ))}
                </select>
                <button onClick={() => setShowNewRoom(true)} className="flex items-center gap-1 px-2 py-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-300 text-[10px] font-mono">
                  <Plus className="w-3 h-3" /> NUEVA
                </button>
              </div>

              {/* Room header */}
              <div className="px-4 md:px-5 py-3 border-b border-white/10 bg-[#0C0C10]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider border ${KIND_BADGE[selected.kind]}`}>
                        {KIND_LABEL[selected.kind]}
                      </span>
                      <h4 className="text-sm font-semibold text-zinc-100 truncate">{selected.relation || selected.counterparty}</h4>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider border ${STATUS_ACCENT[selected.status]}`}>
                        {STATUS_LABEL[selected.status]}
                      </span>
                    </div>
                    <p className="text-[10px] font-mono text-zinc-500 mt-1">
                      {selected.counterparty} {selected.company && `· ${selected.company}`} · ROOM <span className="text-amber-300">{selected.publicId}</span>
                      {selected.enteredIntoForceAt && (
                        <span className="text-emerald-400"> · EN VIGOR DESDE {shortAt(selected.enteredIntoForceAt)}</span>
                      )}
                    </p>
                    {selected.taskRef && (
                      <p className="flex items-center gap-1.5 mt-1 text-[9px] font-mono text-zinc-500">
                        <Link2 className="w-3 h-3 text-amber-300/70 shrink-0" />
                        TAREA OPERATIONS VINCULADA · <span className="text-amber-300">{selected.taskRef}</span>
                        {taskLabel(selected.taskRef) && <span className="text-zinc-400 truncate">· {taskLabel(selected.taskRef)}</span>}
                        <span className="text-zinc-600 whitespace-nowrap">(interno · no visible al firmante)</span>
                      </p>
                    )}
                    {selected.openSign && (
                      <p className="flex items-center gap-1.5 mt-1 text-[9px] font-mono text-zinc-500">
                        <FileSignature className="w-3 h-3 text-emerald-300/70" />
                        <span className="text-emerald-300">FIRMA ONLINE HABILITADA</span>
                        <span className="text-zinc-600">· cualquiera con el link puede firmar (nombre + wallet)</span>
                      </p>
                    )}
                    {selected.ndaEnabled && (
                      <p className="flex items-center gap-1.5 mt-1 text-[9px] font-mono text-zinc-500">
                        <ShieldCheck className="w-3 h-3 text-purple-300/70" />
                        <span className="text-purple-300">NDA {selected.ndaVersion ?? "v1.0"} ACTIVO</span>
                        <span className="text-zinc-600">· fase: {selected.ndaPhase ?? "after_proposal"} · bypass global por email</span>
                      </p>
                    )}
                    {lastSignEvent && (
                      <div className="mt-2 flex items-start gap-2 p-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.05]">
                        <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-[10px] font-mono text-emerald-300">
                            {lastSignEvent.actor} {lastSignEvent.action === "Accepted" ? "aceptó" : "firmó"} · {shortAt(lastSignEvent.at)}
                          </p>
                          {lastSignEvent.detail && <p className="text-[9px] text-zinc-500 mt-0.5">{lastSignEvent.detail}</p>}
                        </div>
                      </div>
                    )}
                    <div className="mt-4 2xl:hidden">
                      <CognitiveSummaryCard summary={selected.cognitiveSummary} />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => patch(selected.id, { openSign: !selected.openSign }).then(() => flashMsg(selected.openSign ? "Firma online desactivada" : "✓ Firma online habilitada · cualquier persona con el link puede firmar"))}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[10px] font-mono transition-colors ${
                        selected.openSign
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                          : "border-white/10 bg-black/40 text-zinc-500 hover:text-white hover:border-white/25"
                      }`}
                      title="Habilitar/deshabilitar firma online (openSign)"
                    >
                      <FileSignature className="w-3 h-3" /> ONLINE
                    </button>
                    <button
                      onClick={() => patch(selected.id, { ndaEnabled: !selected.ndaEnabled, ndaPhase: selected.ndaPhase ?? "after_proposal" }).then(() => flashMsg(selected.ndaEnabled ? "NDA desactivado" : "✓ NDA activado · firmantes deben aceptar NDA antes del deal"))}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[10px] font-mono transition-colors ${
                        selected.ndaEnabled
                          ? "border-purple-500/40 bg-purple-500/10 text-purple-300 hover:bg-purple-500/20"
                          : "border-white/10 bg-black/40 text-zinc-500 hover:text-white hover:border-white/25"
                      }`}
                      title="Habilitar/deshabilitar NDA (Acuerdo de Confidencialidad)"
                    >
                      <ShieldCheck className="w-3 h-3" /> NDA
                    </button>
                    <button
                      onClick={copyPublicLink}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 text-[9px] font-mono text-amber-200 hover:bg-amber-500/20 transition-colors"
                    >
                      <Copy className="w-3 h-3" /> LINK PÚBLICO
                    </button>
                    <button
                      onClick={() => {
                        window.open(`${window.location.origin}/deal/${selected.publicId}?preview=true`, '_blank');
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-indigo-500/30 bg-indigo-500/10 text-[9px] font-mono text-indigo-200 hover:bg-indigo-500/20 transition-colors"
                      title="Abrir como creador (sin Magic Link)"
                    >
                      <ExternalLink className="w-3 h-3" /> VER COMO CREADOR
                    </button>
                    {selected.kind === "PROPOSAL" && ["SIGNED", "ACCEPTED", "EXECUTING", "EXECUTED"].includes(selected.status) && (
                      <>
                        <button
                          onClick={() => void provisionAcceptedClientFromRoom()}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-[9px] font-mono text-emerald-200 hover:bg-emerald-500/20 transition-colors"
                          title="Aprovisionar tenant del cliente, Hermes y enviar acceso al portal"
                        >
                          <Building2 className="w-3 h-3" /> APROVISIONAR CLIENTE
                        </button>
                        <button
                          onClick={() => void createSetupPaymentLinkFromRoom()}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 text-[9px] font-mono text-amber-200 hover:bg-amber-500/20 transition-colors"
                          title="Crear enlace de pago de la configuración inicial (USD 2,500)"
                        >
                          <Wallet className="w-3 h-3" /> LINK PAGO USD 2,500
                        </button>
                      </>
                    )}
                    {selected.ndaEnabled && (
                      <button
                        onClick={() => {
                          const url = new URL(`${window.location.origin}/nexus/print/${selected.publicId}/nda`);
                          const unlock = new URLSearchParams(window.location.search).get('unlock');
                          if (unlock) url.searchParams.set('unlock', unlock);
                          window.open(url.toString(), '_blank');
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-purple-500/30 bg-purple-500/10 text-[9px] font-mono text-purple-200 hover:bg-purple-500/20 transition-colors"
                        title="Generar y descargar NDA (Firmado)"
                      >
                        <ShieldCheck className="w-3 h-3" /> DESCARGAR NDA
                      </button>
                    )}
                    {["SIGNED", "EXECUTING", "EXECUTED"].includes(selected.status) ? (
                      <button
                        onClick={() => {
                          const url = new URL(`${window.location.origin}/nexus/print/${selected.publicId}`);
                          const unlock = new URLSearchParams(window.location.search).get('unlock');
                          if (unlock) url.searchParams.set('unlock', unlock);
                          window.open(url.toString(), '_blank');
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-[9px] font-mono text-emerald-200 hover:bg-emerald-500/20 transition-colors"
                        title="Generar y descargar PDF (Firmado)"
                      >
                        <Download className="w-3 h-3" /> DESCARGAR PDF
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          const url = new URL(`${window.location.origin}/nexus/print/${selected.publicId}`);
                          const unlock = new URLSearchParams(window.location.search).get('unlock');
                          if (unlock) url.searchParams.set('unlock', unlock);
                          window.open(url.toString(), '_blank');
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 text-[9px] font-mono text-amber-200 hover:bg-amber-500/20 transition-colors"
                        title="Generar y descargar PDF (Borrador)"
                      >
                        <Download className="w-3 h-3" /> DESCARGAR BORRADOR
                      </button>
                    )}
                    <button
                      onClick={() => setConfirmCancel(true)}
                      className="p-2 text-zinc-500 hover:text-red-400 transition-colors rounded-md hover:bg-red-500/10"
                      title="Cancelar Negociación"
                    >
                      <Ban className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setConfirmDelete(true)}
                      className="p-2 text-zinc-500 hover:text-rose-400 transition-colors rounded-md hover:bg-rose-500/10"
                      title="Eliminar Trato"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Stepper */}
                <div className="flex items-center gap-1 mt-3 overflow-x-auto pb-0.5">
                  {(() => {
                    // Un documento de lectura no recorre el ciclo de un contrato:
                    // mostrarlo con las etapas de firma confunde y sugiere que
                    // "falta firmar" cuando no hay nada que firmar.
                    const steps =
                      selected.signatureRequired === false
                        ? (["DRAFT", "PUBLISHED"] as Room["status"][])
                        : selected.nextRoomId
                          ? [...STATUS_ORDER.slice(0, STATUS_ORDER.indexOf("SIGNED") + 1), "CONTINUADO_EN_ACUERDO"]
                          : STATUS_ORDER;

                    const activeIndex = steps.indexOf(selected.status);

                    return steps.map((s, i) => {
                      const isSpecial = s === "CONTINUADO_EN_ACUERDO";
                      const done = isSpecial ? true : i <= activeIndex;
                      const label = isSpecial ? "CONTINUADO" : STATUS_LABEL[s as Room["status"]];
                      
                      return (
                        <div key={s} className="flex items-center">
                          <div
                            className={`flex items-center gap-1 px-2 py-1 rounded-md border text-[8px] font-mono uppercase tracking-wider whitespace-nowrap ${
                              done
                                ? isSpecial
                                  ? "border-violet-500/40 bg-violet-500/10 text-violet-300"
                                  : i === activeIndex
                                    ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                                    : "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                                : "border-white/10 bg-black/40 text-zinc-600"
                            }`}
                          >
                            {done && i < activeIndex && !isSpecial && <Check className="w-2.5 h-2.5" />}
                            {isSpecial && <Scale className="w-2.5 h-2.5" />}
                            {label}
                          </div>
                          {i < steps.length - 1 && <span className="w-2 h-px bg-white/10" />}
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              {/* Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 md:px-5 py-2 border-b border-white/10">
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    onClick={() => setView("sections")}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[9px] font-mono tracking-wider whitespace-nowrap transition-colors ${
                      view === "sections" ? "bg-amber-500/15 border border-amber-500/40 text-amber-200" : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    <FileText className="w-3 h-3" /> SECCIONES
                  </button>
                  <button
                    onClick={() => setView("signers")}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[9px] font-mono tracking-wider whitespace-nowrap transition-colors ${
                      view === "signers" ? "bg-amber-500/15 border border-amber-500/40 text-amber-200" : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    <FileSignature className="w-3 h-3" /> {selected.signatureRequired === false ? "ACCESOS" : "FIRMANTES"} ({selected.signers.length})
                  </button>
                  <button
                    onClick={() => setView("audit")}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[9px] font-mono tracking-wider whitespace-nowrap transition-colors ${
                      view === "audit" ? "bg-amber-500/15 border border-amber-500/40 text-amber-200" : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    <Clock className="w-3 h-3" /> AUDIT ({selected.audit.length})
                  </button>
                  <button
                    onClick={() => setView("team")}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[9px] font-mono tracking-wider whitespace-nowrap transition-colors ${
                      view === "team" ? "bg-amber-500/15 border border-amber-500/40 text-amber-200" : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    <Users className="w-3 h-3" /> COMPARTIR EQUIPO ({selected.sharedWith?.length || 0})
                  </button>
                </div>
                {view === "sections" && (
                  <>
                    {selected.kind === "PROPOSAL" && !selected.nextRoomId && (
                      <button
                        onClick={convertToAgreement}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/40 text-violet-200 text-[10px] font-mono tracking-wider transition-colors"
                      >
                        <Scale className="w-3 h-3" /> CONVERTIR EN ACUERDO LEGAL
                      </button>
                    )}
                    {selected.kind === "PROPOSAL" && selected.nextRoomId && (
                      <button
                        disabled
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/40 border border-white/5 text-zinc-600 text-[10px] font-mono tracking-wider cursor-not-allowed"
                      >
                        <Scale className="w-3 h-3" /> CONVERTIDO A ACUERDO
                      </button>
                    )}
                    {!selected.nextRoomId && (
                      <button
                        onClick={addSection}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white text-[10px] font-mono tracking-wider transition-colors"
                      >
                        <Plus className="w-3 h-3" /> AGREGAR SECCIÓN
                      </button>
                    )}
                    {nextStep(selected) && (
                      <button
                        onClick={runAction}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-mono tracking-wider transition-colors bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200"
                      >
                        <Activity className="w-3 h-3" />
                        {nextStep(selected)!.label}
                      </button>
                    )}
                  </>
                )}
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto p-4 md:p-5">
                {view === "audit" && (
                  <div className="space-y-2">
                    {selected.audit.map((ev) => (
                      <div key={ev.id} className="flex items-start gap-3 p-3 rounded-xl border border-white/10 bg-[#0C0C10]">
                        <span className="flex items-center justify-center w-7 h-7 rounded-lg border border-amber-500/20 bg-amber-500/10 text-amber-300 shrink-0">
                          <Clock className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-zinc-100">{ev.action}</span>
                            <span className="text-[9px] font-mono text-zinc-600 whitespace-nowrap">{shortAt(ev.at)}</span>
                          </div>
                          {ev.detail && <p className="text-[10px] text-zinc-400 mt-0.5">{ev.detail}</p>}
                          <p className="text-[9px] font-mono text-amber-300/70 mt-1">actor: {ev.actor}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {view === "signers" && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-2xl border border-white/10 bg-[#0C0C10]">
                      <p className="text-[10px] font-mono text-amber-300 uppercase tracking-widest mb-2">AGREGAR Y COMPARTIR</p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="emails separados por coma"
                          value={signersInput}
                          onChange={(e) => setSignersInput(e.target.value)}
                          className="flex-1 bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-[11px] text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-500/40"
                        />
                        <button
                          onClick={addAndShare}
                          disabled={sharing || !signersInput.includes("@")}
                          className="flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-200 text-[10px] font-mono transition-colors disabled:opacity-50"
                        >
                          <Mail className="w-3 h-3" /> {sharing ? "ENVIANDO..." : "AGREGAR + ENVIAR"}
                        </button>
                      </div>
                      <p className="text-[9px] text-zinc-600 mt-1.5">
                        Al agregar un firmante se registra y se le envía su magic link automáticamente (Resend).
                        Solo estos emails pueden desbloquear el link público.
                      </p>
                    </div>

                    <div className="space-y-2">
                      {selected.signers.map((s) => (
                        <div key={s.id} className="flex items-center gap-3 p-3 rounded-xl border border-white/10 bg-[#0C0C10]">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${s.status === "SIGNED" ? "bg-emerald-400" : s.status === "VIEWED" ? "bg-amber-400" : s.status === "MAGIC_SENT" ? "bg-blue-400" : "bg-zinc-600"}`} />
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] text-zinc-100 truncate">{s.email}</p>
                            <p className="text-[9px] font-mono text-zinc-500">
                              {s.status}
                              {s.signatureName && ` · ${s.signatureName}`}
                              {s.wallet && ` · ${s.wallet.slice(0, 10)}…`}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded border px-1.5 py-0.5 text-[8px] font-mono uppercase tracking-wider ${
                              s.ndaSigned
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                                : "border-zinc-600/40 bg-zinc-800/40 text-zinc-500"
                            }`}
                            title={s.ndaSigned ? "NDA firmado" : "NDA pendiente"}
                          >
                            {s.ndaSigned ? "NDA ✓" : "NDA —"}
                          </span>
                          {s.status !== "SIGNED" && (
                            <button
                              onClick={() => resendSigner(s.email)}
                              disabled={sharing}
                              title="Reenviar magic link"
                              className="flex items-center gap-1 px-2 py-1 rounded-md border border-white/10 text-[9px] text-zinc-400 hover:text-amber-300 hover:border-amber-500/30 transition-colors disabled:opacity-50"
                            >
                              <Mail className="w-3 h-3" /> REENVIAR
                            </button>
                          )}
                          {s.status === "SIGNED" && selected.signatureRequired !== false && (
                            <a
                              href={`/api/nexus/deals/${selected.id}/pof?email=${encodeURIComponent(s.email)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Descargar la prueba de fondos (POF) subida por el firmante"
                              className="flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[9px] text-zinc-400 transition-colors hover:border-sky-500/30 hover:text-sky-300"
                            >
                              <Download className="w-3 h-3" /> POF
                            </a>
                          )}
                          {s.status === "SIGNED" && selected.signatureRequired !== false && (
                            <button
                              onClick={() => void sendOm(s.email)}
                              disabled={omSending === s.email}
                              title="Entregar el OM (NDA firmado + POF confirmado)"
                              className="flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[9px] text-emerald-200 transition-colors hover:bg-emerald-500/20 disabled:opacity-50"
                            >
                              <FileText className="w-3 h-3" /> {omSending === s.email ? "ENVIANDO…" : "OM"}
                            </button>
                          )}
                          {s.status === "MAGIC_SENT" && (
                            <button
                              onClick={() => window.open(`${window.location.origin}/deal/${selected.publicId}`, "_blank")}
                              className="flex items-center gap-1 px-2 py-1 rounded-md border border-white/10 text-[9px] text-zinc-400 hover:text-white transition-colors"
                            >
                              <Eye className="w-3 h-3" /> VER PÚBLICO
                            </button>
                          )}
                          <button onClick={() => removeSigner(s.id)} className="p-1 text-zinc-600 hover:text-rose-400 transition-colors">
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                      {selected.signers.length === 0 && (
                        <p className="text-[10px] font-mono text-zinc-600 p-2">
                          {selected.signatureRequired === false ? "Sin accesos registrados." : "Sin firmantes registrados."}
                        </p>
                      )}
                      {selected.signers.length > 0 && (
                        <p className="px-1 pt-1 text-[9px] leading-relaxed text-zinc-600">
                          Quitar un acceso no borra el NDA firmado: es un registro legal. Deja de poder abrir la sala, pero
                          la confidencialidad ya aceptada sigue vigente.
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {view === "team" && (
                  <div className="space-y-4">
                    {/* Header card explaining isolation & sharing */}
                    <div className="p-4 rounded-2xl border border-white/10 bg-[#0C0C10]">
                      <div className="flex items-center gap-2 mb-1">
                        <Users className="w-4 h-4 text-amber-300" />
                        <h3 className="text-xs font-semibold text-zinc-100">Gobernanza & Acceso Compartido entre Colaboradores</h3>
                      </div>
                      <p className="text-[10px] text-zinc-400">
                        Cada Deal Room en Nexus es privado e independiente por defecto. Solo el creador original y los colaboradores explícitamente autorizados aquí pueden ver y editar este documento.
                      </p>
                    </div>

                    {/* Creador del Deal */}
                    <div className="p-4 rounded-2xl border border-white/10 bg-[#0C0C10] space-y-2">
                      <p className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest">CREADOR ORIGINAL</p>
                      <div className="flex items-center justify-between p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5">
                        <div className="flex items-center gap-2.5">
                          <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-300">
                            <UserCheck className="w-4 h-4" />
                          </span>
                          <div>
                            <p className="text-[11px] font-semibold text-zinc-100">
                              {selected.creatorDisplay || selected.createdBy || "Nexus Ops"}
                            </p>
                            <p className="text-[9px] font-mono text-zinc-500">
                              Propietario / Autor del Deal {isCreatorOfSelected ? "· (Tú eres el creador)" : ""}
                            </p>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-[9px] font-mono font-bold">
                          CREADOR
                        </span>
                      </div>
                    </div>

                    {/* Formulario para compartir con colaborador */}
                    <div className="p-4 rounded-2xl border border-white/10 bg-[#0C0C10] space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-mono text-amber-300 uppercase tracking-widest">
                          COMPARTIR CON MIEMBRO DEL EQUIPO
                        </p>
                        <span className="text-[9px] font-mono text-zinc-500">Nexus Collaborators</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {/* Selector de colaboradores registrados */}
                        <div>
                          <label className="block text-[9px] font-mono text-zinc-400 mb-1">
                            Seleccionar colaborador de Nexus:
                          </label>
                          <select
                            value={selectedCollabEmail}
                            onChange={(e) => {
                              setSelectedCollabEmail(e.target.value);
                              if (e.target.value) setCustomCollabEmail("");
                            }}
                            className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-2 text-[11px] text-white focus:outline-none focus:border-amber-500/40"
                          >
                            <option value="">-- Elegir del equipo --</option>
                            {availableCollabs.map((c) => (
                              <option key={c.id} value={c.email}>
                                {c.name} ({c.email}) {c.role ? `· ${c.role}` : ""}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* O escribir email directamente */}
                        <div>
                          <label className="block text-[9px] font-mono text-zinc-400 mb-1">
                            O escribir email directo:
                          </label>
                          <input
                            type="email"
                            placeholder="colaborador@pandoras.finance"
                            value={customCollabEmail}
                            onChange={(e) => {
                              setCustomCollabEmail(e.target.value);
                              if (e.target.value) setSelectedCollabEmail("");
                            }}
                            className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-2 text-[11px] text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-500/40"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end pt-1">
                        <button
                          onClick={handleShareWithCollab}
                          disabled={sharingWithCollab || (!selectedCollabEmail && !customCollabEmail)}
                          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-[10px] font-mono transition-colors disabled:opacity-50"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          {sharingWithCollab ? "COMPARTIENDO..." : "COMPARTIR ACCESO AL DEAL"}
                        </button>
                      </div>
                    </div>

                    {/* Lista de Colaboradores Compartidos */}
                    <div className="p-4 rounded-2xl border border-white/10 bg-[#0C0C10] space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-mono text-zinc-300 uppercase tracking-widest">
                          COLABORADORES CON ACCESO ({selected.sharedWith?.length || 0})
                        </p>
                      </div>

                      {(!selected.sharedWith || selected.sharedWith.length === 0) ? (
                        <p className="text-[10px] text-zinc-500 italic py-2">
                          No has compartido este deal con ningún colaborador todavía.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {selected.sharedWith.map((sw) => (
                            <div
                              key={sw.email}
                              className="flex items-center justify-between p-3 rounded-xl border border-white/10 bg-black/40 hover:border-white/20 transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-300 shrink-0">
                                  <Users className="w-3.5 h-3.5" />
                                </span>
                                <div className="min-w-0">
                                  <p className="text-[11px] font-semibold text-zinc-100 truncate">
                                    {sw.name || sw.email}
                                  </p>
                                  <p className="text-[9px] font-mono text-zinc-500 truncate">
                                    {sw.email} · Compartido por {sw.sharedBy} el {shortAt(sw.sharedAt)}
                                  </p>
                                </div>
                              </div>

                              {(isCreatorOfSelected || isSuperAdminUser) && (
                                <button
                                  onClick={() => handleRevokeCollab(sw.email)}
                                  disabled={sharingWithCollab}
                                  className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 text-[9px] font-mono transition-colors disabled:opacity-50"
                                  title="Revocar acceso compartido a este colaborador"
                                >
                                  <Trash2 className="w-3 h-3" /> REVOCAR
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {view === "sections" && (
                  <>
                    <div className="flex gap-1 overflow-x-auto pb-2 mb-3">
                      {selected.sections.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => {
                            setSectionId(s.id);
                            setEditingId(null);
                          }}
                          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[9px] font-mono whitespace-nowrap transition-colors ${
                            sectionId === s.id
                              ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                              : "border-white/10 bg-black/40 text-zinc-400 hover:text-white"
                          }`}
                        >
                          <span className="text-zinc-600">{s.code}</span> {s.title}
                        </button>
                      ))}
                    </div>

                    {activeSection && (
                      <div className="rounded-2xl border border-white/10 bg-[#0C0C10] p-5">
                        <div className="flex items-center justify-between mb-3">
                          <div>
                            <p className="text-[9px] font-mono text-amber-300/80 uppercase tracking-widest">SECCIÓN {activeSection.code} / {selected.sections.length}</p>
                            <h5 className="text-sm font-semibold text-zinc-100 mt-0.5">{activeSection.title}</h5>
                          </div>
                          {editingId === activeSection.id ? (
                            <div className="flex items-center gap-2">
                              <button onClick={() => setEditingId(null)} className="px-2 py-1 rounded-md border border-white/10 text-[10px] text-zinc-400 hover:text-white transition-colors">
                                Cancelar
                              </button>
                              <button onClick={saveEdit} className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-200 text-[10px] font-mono transition-colors">
                                <Check className="w-3 h-3" /> Guardar
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => startEdit(activeSection)}
                              className="flex items-center gap-1 px-2 py-1 rounded-md border border-white/10 text-zinc-400 hover:text-amber-300 hover:border-amber-500/30 text-[10px] font-mono transition-colors"
                            >
                              <PenLine className="w-3 h-3" /> EDITAR
                            </button>
                          )}
                        </div>
                        {editingId === activeSection.id ? (
                          <textarea
                            value={draftContent}
                            onChange={(e) => setDraftContent(e.target.value)}
                            rows={Math.max(6, activeSection.content.split("\n").length + 1)}
                            className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-[11px] text-white leading-relaxed focus:outline-none focus:border-amber-500/40"
                          />
                        ) : (
                          <div className="space-y-1.5">
                            {(() => {
                              let inCodeBlock = false;
                              return activeSection.content.split("\n").map((line, i) => {
                                if (!line && !inCodeBlock) return null;

                                if (line.trim().startsWith("```")) {
                                  inCodeBlock = !inCodeBlock;
                                  return (
                                    <p key={i} className="text-[11px] text-zinc-500 font-mono leading-relaxed mb-1">
                                      <span className="text-zinc-600 font-mono mr-2">{String(i + 1).padStart(2, "0")}</span>
                                      {line}
                                    </p>
                                  );
                                }

                                if (inCodeBlock) {
                                  return (
                                    <p key={i} className="text-[11px] text-zinc-400 font-mono whitespace-pre leading-relaxed mb-1 overflow-x-auto">
                                      <span className="text-zinc-600 font-mono mr-2">{String(i + 1).padStart(2, "0")}</span>
                                      {line}
                                    </p>
                                  );
                                }

                                if (line.startsWith("## ")) {
                                  return <h2 key={i} className="text-[13px] font-bold text-white mt-4 mb-2">{line.slice(3)}</h2>;
                                }
                                if (line.startsWith("### ")) {
                                  return <h3 key={i} className="text-[12px] font-semibold text-amber-200 mt-3 mb-1">{line.slice(4)}</h3>;
                                }

                                const parts = line.split(/(\*\*.*?\*\*)/g);
                                return (
                                  <p key={i} className="text-[11px] text-zinc-300 leading-relaxed mb-2">
                                    <span className="text-zinc-600 font-mono mr-2">{String(i + 1).padStart(2, "0")}</span>
                                    {parts.map((p, j) => {
                                      if (p.startsWith("**") && p.endsWith("**")) {
                                        return <strong key={j} className="text-white font-semibold">{p.slice(2, -2)}</strong>;
                                      }
                                      return <span key={j}>{p}</span>;
                                    })}
                                  </p>
                                );
                              });
                            })()}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>

      {/* Inspector del deal (3ª columna) */}
      {selected && (
        <aside className="hidden 2xl:flex 2xl:w-[340px] shrink-0 flex-col gap-3 overflow-y-auto border-l border-white/10 bg-[#0A0A0E] p-4">
          <div className="flex items-center justify-between">
            <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-500">Inspector</p>
            <span className="text-[9px] font-mono text-zinc-600">{selected.publicId}</span>
          </div>

          <CognitiveSummaryCard summary={selected.cognitiveSummary} />

          <div className="rounded-xl border border-white/10 bg-[#0C0C10] p-4">
            <h4 className="mb-2 text-[10px] font-mono uppercase tracking-widest text-zinc-500">Ficha</h4>
            <dl className="space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-zinc-500">Tipo</dt>
                <dd className="text-right text-zinc-300">{KIND_LABEL[selected.kind]}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-zinc-500">Estado</dt>
                <dd className="text-right text-zinc-300">{STATUS_LABEL[selected.status]}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-zinc-500">Contraparte</dt>
                <dd className="max-w-[60%] truncate text-right text-zinc-300" title={selected.counterparty}>
                  {selected.counterparty}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-zinc-500">Empresa</dt>
                <dd className="max-w-[60%] truncate text-right text-zinc-300" title={selected.company}>
                  {selected.company}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-zinc-500">Creado por</dt>
                <dd className="max-w-[60%] truncate text-right text-zinc-300">
                  {selected.creatorDisplay ?? selected.createdBy ?? "sin dato"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-zinc-500">Creado</dt>
                <dd className="text-right text-zinc-400">
                  {new Date(selected.createdAt).toLocaleDateString("es-MX")}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-zinc-500">Vigencia</dt>
                <dd className="text-right text-zinc-400">
                  {selected.enteredIntoForceAt
                    ? new Date(selected.enteredIntoForceAt).toLocaleDateString("es-MX")
                    : "sin definir"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-zinc-500">Firmantes</dt>
                <dd className="text-right text-zinc-300">{selected.signers.length}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-zinc-500">Compartido con</dt>
                <dd className="text-right text-zinc-300">{selected.sharedWith?.length ?? 0}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-zinc-500">Tarea vinculada</dt>
                <dd
                  className="max-w-[60%] truncate text-right text-zinc-300"
                  title={taskLabel(selected.taskRef) ?? undefined}
                >
                  {taskLabel(selected.taskRef) ?? "ninguna"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0C0C10] p-4">
            <h4 className="mb-2 text-[10px] font-mono uppercase tracking-widest text-zinc-500">Controles</h4>
            <div className="space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">NDA</span>
                <span className={selected.ndaEnabled ? "text-purple-300" : "text-zinc-500"}>
                  {selected.ndaEnabled ? `activo · ${selected.ndaPhase ?? "after_proposal"}` : "inactivo"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Firma online</span>
                <span className={selected.openSign ? "text-emerald-300" : "text-zinc-500"}>
                  {selected.openSign ? "habilitada" : "requiere email"}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0C0C10] p-4">
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Última actividad</h4>
              <button
                type="button"
                onClick={() => setView("audit")}
                className="text-[9px] font-mono uppercase tracking-wider text-amber-300/80 hover:text-amber-200"
              >
                Ver todo →
              </button>
            </div>
            {selected.audit[0] ? (
              <div>
                <p className="text-[11px] text-zinc-300">{selected.audit[0].action}</p>
                <p className="mt-0.5 text-[10px] text-zinc-500">
                  {selected.audit[0].actor} · {shortAt(selected.audit[0].at)}
                </p>
                {selected.audit[0].detail && (
                  <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">{selected.audit[0].detail}</p>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-zinc-500">Sin actividad registrada.</p>
            )}
          </div>
        </aside>
      )}
      </div>

      {confirmDelete && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md rounded-2xl border border-rose-500/20 bg-[#0C0C10] overflow-hidden"
          >
            <div className="h-1 bg-gradient-to-r from-amber-500 to-rose-500" />
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <span className="flex items-center justify-center w-10 h-10 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300">
                  <Handshake className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-[9px] font-mono uppercase tracking-widest text-amber-300">Pandora's Nexus · Transaction Room</p>
                  <h3 className="text-base font-semibold text-white">¿Eliminar Deal Room?</h3>
                </div>
              </div>

              <p className="text-[12px] text-zinc-300 leading-relaxed">
                Se eliminará permanentemente la propuesta de{' '}
                <span className="text-white font-semibold">{selected.counterparty}</span> ({selected.publicId}),
                incluyendo sus secciones, firmantes y todo su historial de auditoría.
              </p>
              <p className="text-[11px] text-rose-300 mt-2">Esta acción no se puede deshacer.</p>

              <div className="flex items-center justify-end gap-2 mt-6">
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="px-4 py-2 rounded-lg border border-white/10 text-[11px] font-mono text-zinc-300 hover:text-white transition-colors"
                >
                  CANCELAR
                </button>
                <button
                  onClick={deleteRoom}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-[11px] font-mono transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  SÍ, ELIMINAR
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {confirmCancel && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md rounded-2xl border border-red-500/20 bg-[#0C0C10] overflow-hidden"
          >
            <div className="h-1 bg-gradient-to-r from-amber-500 to-red-500" />
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <span className="flex items-center justify-center w-10 h-10 rounded-xl border border-red-500/30 bg-red-500/10 text-red-300">
                  <Ban className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-[9px] font-mono uppercase tracking-widest text-amber-300">Pandora's Nexus · Transaction Room</p>
                  <h3 className="text-base font-semibold text-white">¿Cancelar Documento?</h3>
                </div>
              </div>

              <p className="text-[12px] text-zinc-300 leading-relaxed mb-4">
                Se cancelará el documento de{' '}
                <span className="text-white font-semibold">{selected.counterparty}</span> ({selected.publicId}).
                Esto invalidará cualquier enlace mágico activo.
              </p>

              <div className="flex flex-col gap-2">
                <button
                  onClick={() => cancelRoom(true)}
                  className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 text-[11px] font-mono transition-colors"
                >
                  <Ban className="w-3.5 h-3.5" />
                  CANCELAR Y NOTIFICAR FIRMANTES
                </button>
                <button
                  onClick={() => cancelRoom(false)}
                  className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-black/40 hover:bg-zinc-800/80 border border-white/10 text-zinc-400 hover:text-white text-[11px] font-mono transition-colors"
                >
                  <Ban className="w-3.5 h-3.5" />
                  CANCELAR SILENCIOSAMENTE
                </button>
                <button
                  onClick={() => setConfirmCancel(false)}
                  className="mt-2 text-[11px] font-mono text-zinc-500 hover:text-zinc-300 transition-colors"
                >
                  VOLVER
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {flash && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg border border-amber-500/30 bg-[#0C0C10] text-amber-200 text-[11px] font-mono shadow-[0_0_20px_rgba(245,158,11,0.15)]">
          {flash}
        </div>
      )}
    </main>
  );
}

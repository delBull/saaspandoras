"use client";

import { useState } from "react";

interface Props {
  dealPublicId: string;
  variant?: "compact" | "full";
}

export function AcceptProposalButton({ dealPublicId, variant = "full" }: Props) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  async function accept() {
    setState("loading");
    setMessage("");
    try {
      const res = await fetch("/api/public/proposals/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dealPublicId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        emailSent?: boolean;
        message?: string;
        warning?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setState("error");
        setMessage(data.error ?? "No se pudo registrar la aceptación. Intenta de nuevo.");
        return;
      }
      setState("done");
      setMessage(
        data.warning ??
          data.message ??
          "Aceptación registrada. Revisa tu correo: te enviamos el enlace para firmar tu acuerdo.",
      );
    } catch {
      setState("error");
      setMessage("Error de conexión. Intenta de nuevo.");
    }
  }

  if (variant === "compact") {
    return (
      <div className="flex flex-col items-end gap-1">
        <button
          type="button"
          onClick={() => void accept()}
          disabled={state === "loading" || state === "done"}
          className="rounded-lg border border-[#C99960]/50 bg-[#C99960]/10 px-4 py-2 text-sm font-semibold text-[#E9C58F] transition-colors hover:bg-[#C99960]/20 disabled:opacity-60"
        >
          {state === "loading"
            ? "Registrando aceptación…"
            : state === "done"
              ? "Aceptación registrada ✓"
              : "Aceptar propuesta →"}
        </button>
        {message && (
          <p className={`max-w-[280px] text-right text-[11px] leading-snug ${state === "error" ? "text-rose-300" : "text-emerald-300"}`}>
            {message}
          </p>
        )}
      </div>
    );
  }

  if (state === "done") {
    return (
      <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-4">
        <p className="text-sm font-semibold text-emerald-200">Aceptación registrada</p>
        <p className="mt-1 text-xs leading-relaxed text-zinc-300">{message}</p>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => void accept()}
        disabled={state === "loading"}
        className="inline-flex items-center justify-center rounded-xl border border-[#C99960]/50 bg-[#C99960]/10 px-5 py-3 text-sm font-semibold text-[#E9C58F] transition-colors hover:bg-[#C99960]/20 disabled:opacity-60"
      >
        {state === "loading" ? "Registrando aceptación…" : "Aceptar propuesta →"}
      </button>
      <p className="mt-2 text-xs leading-relaxed text-zinc-500">
        Al aceptar, registramos tu aceptación y te enviamos por correo la bienvenida con tu insignia y el enlace
        personal para firmar tu acuerdo en el Deal Room ({dealPublicId}).
      </p>
      {state === "error" && <p className="mt-2 text-xs text-rose-300">{message}</p>}
    </div>
  );
}

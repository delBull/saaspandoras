import type { Metadata } from "next";
import { db } from "@saasfly/db-core";
import { clients } from "@saasfly/db-core";
import { eq } from "@saasfly/db-core";
import { verifyClientOnboardingToken } from "@/lib/nexus/client-onboarding-token";
import { ClientOnboardingForm } from "./ClientOnboardingForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Alta de cliente — Pandora's",
  robots: { index: false, follow: false },
};

export default async function ClientOnboardingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const decoded = decodeURIComponent(token);
  const payload = verifyClientOnboardingToken(decoded);

  if (!payload) {
    return (
      <main className="min-h-screen bg-[#070B12] text-white flex items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-rose-500/30 bg-rose-500/[0.06] p-6 text-center">
          <p className="text-[10px] font-mono uppercase tracking-[0.25em] text-rose-300">Pandora&apos;s · Alta de cliente</p>
          <h1 className="mt-2 text-xl font-semibold">El enlace no es válido o expiró</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Solicita un nuevo enlace respondiendo al correo de onboarding o escribe a operaciones.
          </p>
        </div>
      </main>
    );
  }

  const [client] = await db
    .select({
      id: clients.id,
      email: clients.email,
      name: clients.name,
      metadata: clients.metadata,
    })
    .from(clients)
    .where(eq(clients.id, payload.clientId))
    .limit(1);

  const meta = (client?.metadata as Record<string, unknown> | null) ?? {};
  const acceptance = (meta.clientAcceptance as Record<string, unknown> | null) ?? {};
  const valid =
    Boolean(client) &&
    String(client!.email || "").toLowerCase() === payload.email &&
    acceptance.status === "ACCEPTED" &&
    acceptance.dealPublicId === payload.dealPublicId;

  if (!valid) {
    return (
      <main className="min-h-screen bg-[#070B12] text-white flex items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-amber-500/30 bg-amber-500/[0.05] p-6 text-center">
          <p className="text-[10px] font-mono uppercase tracking-[0.25em] text-amber-300">Pandora&apos;s · Alta de cliente</p>
          <h1 className="mt-2 text-xl font-semibold">No hay una propuesta aceptada activa</h1>
          <p className="mt-2 text-sm text-zinc-400">Si ya aceptaste, pide un enlace nuevo al equipo de Pandora&apos;s.</p>
        </div>
      </main>
    );
  }

  return (
    <ClientOnboardingForm
      token={decoded}
      company={client!.name || "Tu organización"}
      email={client!.email || payload.email}
      contactName={typeof acceptance.signerName === "string" ? acceptance.signerName : ""}
      alreadyProvisioned={typeof meta.tenantSlug === "string" ? meta.tenantSlug : null}
    />
  );
}

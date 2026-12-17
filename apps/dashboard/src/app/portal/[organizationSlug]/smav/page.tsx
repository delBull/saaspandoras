import { notFound } from "next/navigation";
import { tryResolvePortalContext } from "@/lib/portal/resolve-portal-context";
import { hasPortalPermission } from "@/lib/portal/permissions";
import { getSmavTenantState } from "@/lib/smav/service";
import type { SmavTenantState } from "@/lib/smav/types";
import { SmavPortalClient } from "./SmavPortalClient";

export const dynamic = "force-dynamic";

/**
 * `/portal/[organizationSlug]/smav` — SMAV Pandora's para el tenant.
 *
 * Flujo asistido: preguntas → solicitud de datos → resultados publicados por el
 * equipo. La metodología interna no se expone en esta superficie.
 */
export default async function SmavPortalPage({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}) {
  const { organizationSlug } = await params;
  const portal = await tryResolvePortalContext(organizationSlug);
  if (!portal) notFound();

  if (!hasPortalPermission(portal.tenant.permissions, "organization.read")) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6 md:p-8">
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-rose-300">Acceso restringido</p>
          <p className="mt-2 text-sm leading-relaxed text-rose-100">
            Tu sesión no tiene permiso para consultar este módulo.
          </p>
        </div>
      </div>
    );
  }

  let initialState: SmavTenantState | null = null;
  let loadError: string | null = null;
  try {
    initialState = await getSmavTenantState(portal.organization.slug);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "UNAVAILABLE";
    console.error("[portal/smav page]", loadError);
  }

  const canWrite = hasPortalPermission(portal.tenant.permissions, "organization.update");

  return (
    <SmavPortalClient
      organizationSlug={portal.organization.slug}
      organizationName={portal.organization.name}
      initialState={initialState}
      canWrite={canWrite}
      loadError={loadError}
    />
  );
}

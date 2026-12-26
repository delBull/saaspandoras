import { db } from "@saasfly/db";
import { projects } from "@saasfly/db/schema";
import { eq } from "@saasfly/db-core";
import { resolveGrowthActorFromRequest } from "@/lib/growth/tenant-actor";
import { getSmavTenantState } from "@/lib/smav/service";
import type { SmavTenantState } from "@/lib/smav/types";
import { SmavPortalClient } from "./SmavPortalClient";
import { resolvePortalLocale } from "@/lib/i18n/portal-locale.server";
import { pickPortalCopy } from "@/lib/i18n/portal";

export const dynamic = "force-dynamic";

/**
 * `/growth-os/organizations/[organizationSlug]/smav` — SMAV Pandora's.
 *
 * Vive en Growth OS (CRM, pipeline y crecimiento), no en el portal Hermes:
 * el diagnóstico alimenta la operación comercial del tenant.
 *
 * Autoridad: `resolveGrowthActorFromRequest` — staff de Pandora's con permiso
 * o persona del tenant con sesión de portal. El rol resuelve escritura; la
 * metodología interna no se expone en esta superficie.
 */
export default async function SmavGrowthPage({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}) {
  const { organizationSlug: rawSlug } = await params;
  const organizationSlug = String(rawSlug ?? "").trim().toLowerCase();
  const locale = await resolvePortalLocale(organizationSlug);
  const actor = await resolveGrowthActorFromRequest(organizationSlug);

  const canAccess = Boolean(
    actor &&
      (actor.kind === "staff"
        ? actor.canWrite || actor.orgSlug === organizationSlug
        : actor.orgSlug === organizationSlug),
  );

  if (!canAccess) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6 md:p-8">
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-rose-300">{pickPortalCopy(locale, "Acceso restringido", "Restricted access")}</p>
          <p className="mt-2 text-sm leading-relaxed text-rose-100">
            {pickPortalCopy(locale, "Tu sesión no tiene acceso a SMAV de esta organización.", "Your session does not have access to SMAV for this organization.")}
          </p>
        </div>
      </div>
    );
  }

  let organizationName: string | null = null;
  try {
    const [project] = await db
      .select({ title: projects.title })
      .from(projects)
      .where(eq(projects.slug, organizationSlug))
      .limit(1);
    organizationName = project?.title ?? null;
  } catch (error) {
    console.warn("[growth/smav page] project lookup failed:", error instanceof Error ? error.message : error);
  }

  let initialState: SmavTenantState | null = null;
  let loadError: string | null = null;
  try {
    initialState = await getSmavTenantState(organizationSlug);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "UNAVAILABLE";
    console.error("[growth/smav page]", loadError);
  }

  return (
    <SmavPortalClient
      organizationSlug={organizationSlug}
      organizationName={organizationName ?? organizationSlug}
      initialState={initialState}
      canWrite={Boolean(actor?.canWrite)}
      loadError={loadError}
    />
  );
}

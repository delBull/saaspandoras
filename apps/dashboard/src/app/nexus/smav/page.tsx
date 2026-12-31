import { redirect } from "next/navigation";
import { getNexusAuthContext } from "@saasfly/shared";
import { SmavAdminClient } from "./SmavAdminClient";
import { NexusPageFrame } from "@/components/nexus/NexusPageFrame";

export const dynamic = "force-dynamic";

const HOUSE_ROLES = new Set([
  "SUPER_ADMIN",
  "ADMIN",
  "ADMIN_OPERATIONS",
  "ADMIN_MARKETING",
  "MARKETING",
  "OPERATOR",
  "OWNER",
]);

export default async function NexusSmavPage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string }>;
}) {
  const hdrs = await import("next/headers").then((m) => m.headers());
  const auth = await getNexusAuthContext(hdrs);
  const role = String(auth.role ?? "").toUpperCase();
  const permissions = (auth.permissions ?? {}) as unknown as Record<string, boolean | undefined>;
  const allowed =
    auth.isAuthenticated &&
    (HOUSE_ROLES.has(role) || permissions["growth.manage"] === true || permissions["nexus.manage"] === true);

  if (!allowed) {
    redirect("/nexus");
  }

  const params = await searchParams;
  const initialOrg = typeof params?.org === "string" ? params.org.trim().toLowerCase() : "";

  return (
    <NexusPageFrame auth={auth}>
      <SmavAdminClient
        actorName={auth.name ?? auth.email ?? "Equipo Pandora's"}
        initialOrg={initialOrg}
      />
    </NexusPageFrame>
  );
}

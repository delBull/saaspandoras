import { getNexusAuthContext } from "@saasfly/shared";
import { NexusCommandCenter } from "./NexusCommandCenter";
import { NexusLoginGate } from "./NexusLoginGate";
import { NexusProvisioningPending } from "./NexusProvisioningPending";
import { generateAcademyToken } from "@saasfly/nexus-deals-sdk";
import { hasPortalSessionOnThisHost } from "@/lib/portal/portal-session-presence";

export const dynamic = "force-dynamic";

export default async function NexusRootPage({
  searchParams,
}: {
  searchParams: Promise<{ unlock?: string; token?: string; tour?: string; role?: string }>;
}) {
  const { token, tour, role } = await searchParams;
  const { headers } = await import('next/headers');
  const reqHeaders = await headers();

  const auth = await getNexusAuthContext(reqHeaders, token, 'NEXUS');

  if (auth.isAuthenticated) {
    // Provisioning gate: PENDING collaborators may complete their profile but
    // cannot enter the Command Center until an admin approves their access.
    if (auth.provisionStatus === "PENDING") {
      if (!auth.name) {
        return <NexusLoginGate requireCompletion={true} initialAuth={{ address: auth.wallet ?? null, email: auth.email ?? null, whatsappPhone: auth.whatsappPhone ?? null }} />;
      }
      return <NexusProvisioningPending email={auth.email} />;
    }
    
    // If authenticated operator has no name and no wallet, prompt completion
    if (!auth.name && !auth.wallet) {
      return <NexusLoginGate requireCompletion={true} initialAuth={{ address: auth.wallet ?? null, email: auth.email ?? null, whatsappPhone: auth.whatsappPhone ?? null }} />;
    }
    
    const iframeToken = await generateAcademyToken(auth.email || "admin@pandoras.finance", auth.role === "SUPER_ADMIN" ? "admin" : "manager");
    // Hermes conversacional depende del portal: sólo se ofrece si la cookie de
    // portal existe en ESTE host (es host-only entre subdominios).
    const hasPortalSession = await hasPortalSessionOnThisHost();
    return (
      <NexusCommandCenter
        auth={auth}
        initialTour={tour}
        initialRole={role}
        iframeToken={iframeToken}
        token={token}
        hasPortalSession={hasPortalSession}
      />
    );
  }

  return <NexusLoginGate requireCompletion={false} initialAuth={null} />;
}

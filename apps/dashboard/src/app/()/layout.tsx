
import { headers } from "next/headers";
import { getAuth, isAdmin } from "@saasfly/auth-sdk";
import { SUPER_ADMIN_WALLET } from "@saasfly/auth-sdk";
import { DashboardClientWrapper } from "./dashboard-client-wrapper";
import { ProjectModalProvider } from "@/contexts/ProjectModalContext";

// Force dynamic rendering - this layout uses cookies and should not be prerendered
// export const dynamic = 'force-dynamic'; // Optimization: Removed to allow caching where possible. Cookies() calls will trigger dynamic automatically.

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Identidad solo desde JWT verificado (getAuth lee cookies httpOnly de sesión).
  const { session, isVerified } = await getAuth();
  const verifiedAddress = isVerified ? session?.address : null;
  const userIsAdmin = verifiedAddress ? await isAdmin(verifiedAddress) : false;
  const userIsSuperAdmin = verifiedAddress?.toLowerCase() === SUPER_ADMIN_WALLET.toLowerCase();

  // Agora abre app.pandoras.finance al público: se retiró el gate legacy que
  // mandaba a pandoras.finance a todo no-admin. Las rutas privilegiadas siguen
  // protegidas por middleware (`/admin`, `/api/admin`) y por sus propias
  // comprobaciones de sesión/rol.
  const hdrs = await headers();
  const pathname = hdrs.get("x-pathname") || "";
  // La raíz es la puerta de entrada del marketplace/dashboard: `()/page.tsx`
  // decide entre /auth, onboarding, portal o consumer.
  const isRootEntry = pathname === "/" || pathname === "";

  // La raíz es sólo un resolvedor de tenant (`/` → `/ecosystem/<slug>` o
  // `/auth`): no debe montar el shell legacy (DashboardShell/Sidebar) ni su
  // fondo, que producía un flash al entrar.
  if (isRootEntry) {
    return <>{children}</>;
  }

  return (
    <ProjectModalProvider>
      <DashboardClientWrapper
        isAdmin={userIsAdmin}
        isSuperAdmin={userIsSuperAdmin}
        serverSession={session ? { address: session.address ?? undefined, hasSession: true } : null}
      >
        {children}
      </DashboardClientWrapper>
    </ProjectModalProvider>
  );
}

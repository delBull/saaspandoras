
import { headers } from "next/headers";
import { redirect } from "next/navigation";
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

  // El hub Web3 viejo (grupo `()`) queda reservado para admin hasta abrir
  // app.pandoras.finance al público. Clientes y prospectos van al sitio público.
  const hdrs = await headers();
  const pathname = hdrs.get("x-pathname") || "";
  const isAdminArea = pathname === "/admin" || pathname.startsWith("/admin/");
  // La raíz es la puerta de entrada del dashboard: `()/page.tsx` decide entre
  // /auth, onboarding, portal o consumer. No debe rebotar antes de autenticar.
  const isRootEntry = pathname === "/" || pathname === "";
  if (pathname && !isRootEntry && !isAdminArea && !userIsAdmin && !userIsSuperAdmin) {
    redirect("https://pandoras.finance");
  }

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

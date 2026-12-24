import { headers } from "next/headers";
import { getAuth, isAdmin } from "@saasfly/auth-sdk";
import { UnauthorizedAccess } from "@/components/admin/UnauthorizedAccess";
import { SUPER_ADMIN_WALLET } from "@saasfly/auth-sdk";

import { TooltipProvider } from "@/components/ui/tooltip";

export default async function AdminDashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    // 1. Server-side Authentication: solo un JWT verificado concede identidad de wallet.
    const hdrs = await headers();
    const host = hdrs.get('host') || "";
    const isStaging = host.includes('staging.dash.pandoras.finance');
    const envLabel = isStaging ? 'staging' : (process.env.NODE_ENV || 'development');

    const { session, isVerified } = await getAuth(hdrs);
    const userAddress = isVerified ? session?.address?.toLowerCase() : undefined;

    // 🔥 FIX: Explicit support for Marco's Admin Wallet on Staging (from env var)
    const MARCO_ADMIN = (process.env.MARCO_ADMIN_WALLET || "").toLowerCase();
    const userIsAdmin = Boolean(userAddress) && ((await isAdmin(userAddress)) || (isStaging && Boolean(MARCO_ADMIN) && userAddress === MARCO_ADMIN));

    // Check super admin fallback
    const userIsSuperAdmin = Boolean(userAddress) && (userAddress === SUPER_ADMIN_WALLET.toLowerCase() || (isStaging && Boolean(MARCO_ADMIN) && userAddress === MARCO_ADMIN));

    const isAuthorized = userIsAdmin || userIsSuperAdmin;

    console.log("🔒 [AdminLayout] Auth Status:");
    console.log(`   - Host: ${host}`);
    console.log(`   - Environment: ${envLabel}`);
    console.log(`   - Session verified: ${isVerified ? 'YES' : 'NO'}`);
    console.log(`   - User: ${userAddress ? userAddress.substring(0, 10) + '...' : 'NONE'} | Admin: ${userIsAdmin} | Super: ${userIsSuperAdmin}`);
    console.log(`   - Final Access: ${isAuthorized ? 'GRANTED' : 'DENIED'}`);

    // 3. Block unauthorized access
    if (!isAuthorized) {
        const errorMsg = userAddress
            ? `Tu cuenta no tiene permisos de administrador. [ENV: ${envLabel}]`
            : `No se detectó una sesión verificada. Inicia sesión con tu wallet. [ENV: ${envLabel}]`;

        return <UnauthorizedAccess authError={errorMsg} />;
    }

    // 4. Render dashboard if authorized
    return <TooltipProvider>{children}</TooltipProvider>;
}

import { getAuth } from '@saasfly/auth-sdk';
import { normalizePboxWallet } from '@/lib/pbox/config';
import { resolveCoreUser } from '@/lib/pbox/ledger';

/** Resuelve la identidad canónica de notificaciones desde la sesión verificada. */
export async function resolveNotificationAuth(request: Request) {
  const auth = await getAuth(request.headers);
  if (!auth.isVerified || !auth.session?.address) return null;
  const wallet = normalizePboxWallet(auth.session.address);
  if (!wallet) return null;
  const user = await resolveCoreUser({ walletAddress: wallet });
  if (!user) return null;
  return { wallet, userId: String(user.id), user };
}

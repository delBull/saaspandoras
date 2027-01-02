import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createThirdwebClient } from 'thirdweb';
import {
  AutoConnect,
  useActiveAccount,
  useActiveWallet,
  useConnect,
  useDisconnect,
} from 'thirdweb/react-native';
import { createWallet, inAppWallet, preAuthenticate, walletConnect } from 'thirdweb/wallets';
import type { Account } from 'thirdweb/wallets';
import {
  AGORA_API_BASE_URL,
  AGORA_CHAIN_ID,
  THIRDWEB_CLIENT_ID,
} from '@/src/config';

const AUTH_OPTIONS = ['email', 'google', 'apple'] as const;

const thirdwebClient = THIRDWEB_CLIENT_ID
  ? createThirdwebClient({ clientId: THIRDWEB_CLIENT_ID })
  : null;

function createAuthWallet() {
  return inAppWallet({ auth: { options: [...AUTH_OPTIONS] } });
}

export type ExternalWalletProvider = 'metamask' | 'walletconnect' | 'coinbase';

function createExternalWallet(provider: ExternalWalletProvider) {
  if (provider === 'metamask') return createWallet('io.metamask');
  if (provider === 'coinbase') return createWallet('com.coinbase.wallet');
  return walletConnect();
}

export type AuthStatus =
  | 'unauthenticated'
  | 'connecting'
  | 'signing'
  | 'authenticated'
  | 'error';

interface AuthContextValue {
  status: AuthStatus;
  address: string | null;
  error: string | null;
  clientConfigured: boolean;
  signInSocial: (strategy: 'google' | 'apple') => Promise<void>;
  signInExternal: (provider: ExternalWalletProvider) => Promise<void>;
  externalWalletsEnabled: boolean;
  sendEmailCode: (email: string) => Promise<void>;
  verifyEmailCode: (email: string, code: string) => Promise<void>;
  retryLogin: () => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    if (/cancel/i.test(error.message)) return 'Inicio de sesión cancelado.';
    if (/client|config/i.test(error.message) && /thirdweb/i.test(error.message)) {
      return 'Falta configurar thirdweb en la app.';
    }
    return error.message;
  }
  return 'No se pudo completar el inicio de sesión.';
}

/**
 * Sesión Core en un solo paso:
 * 1) thirdweb embedded wallet (email/Apple/Google) firma un mensaje SIWE;
 * 2) POST /api/auth/login crea la sesión HttpOnly en Core;
 * 3) /api/v1/me/pbox/* usa esa sesión (nunca una wallet enviada por el cliente).
 */
async function loginWithCore(account: Account): Promise<string> {
  const nonceRes = await fetch(
    `${AGORA_API_BASE_URL}/api/auth/nonce?address=${encodeURIComponent(account.address)}`,
    { method: 'GET', credentials: 'include', headers: { Accept: 'application/json' } },
  );
  const nonceData = (await nonceRes.json().catch(() => null)) as { nonce?: string } | null;
  if (!nonceRes.ok || !nonceData?.nonce) {
    throw new Error('No se pudo iniciar la sesión (nonce).');
  }

  const domain = new URL(AGORA_API_BASE_URL).hostname;
  const uri = AGORA_API_BASE_URL;
  const issuedAt = new Date().toISOString();
  const expirationTime = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const message = `${domain} wants you to sign in with your Ethereum account:\n${account.address}\n\nTo access Pandoras Dashboard\n\nURI: ${uri}\nVersion: 1\nChain ID: ${AGORA_CHAIN_ID}\nNonce: ${nonceData.nonce}\nIssued At: ${issuedAt}\nExpiration Time: ${expirationTime}`;

  const signature = await account.signMessage({ message });
  if (!signature) throw new Error('No se pudo firmar el inicio de sesión.');

  const loginRes = await fetch(`${AGORA_API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      payload: {
        domain,
        address: account.address,
        uri,
        chainId: AGORA_CHAIN_ID,
        nonce: nonceData.nonce,
        message,
        expirationTime,
      },
      signature,
    }),
  });
  const loginData = (await loginRes.json().catch(() => null)) as
    | { success?: boolean; error?: string; details?: string }
    | null;
  if (!loginRes.ok || !loginData?.success) {
    throw new Error(loginData?.details || loginData?.error || 'No se pudo verificar la sesión.');
  }
  return account.address;
}

export function AgoraAuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('unauthenticated');
  const [address, setAddress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeAccount = useActiveAccount();
  const activeWallet = useActiveWallet();
  const { connect } = useConnect();
  const { disconnect } = useDisconnect();
  const attemptedRef = useRef<string | null>(null);

  const runCoreLogin = useCallback(async (account: Account) => {
    setStatus('signing');
    setError(null);
    try {
      const verified = await loginWithCore(account);
      setAddress(verified);
      setStatus('authenticated');
    } catch (err) {
      setError(errorMessage(err));
      setStatus('error');
    }
  }, []);

  // Auto-login Core cuando thirdweb restaura/abre una wallet (una vez por address).
  useEffect(() => {
    const account = activeAccount;
    const addr = account?.address?.toLowerCase();
    if (!account || !addr) return;
    if (status === 'authenticated' && address?.toLowerCase() === addr) return;
    if (attemptedRef.current === addr) return;
    attemptedRef.current = addr;
    void runCoreLogin(account);
  }, [activeAccount, status, address, runCoreLogin]);

  // Si la wallet se desconecta, la sesión UI vuelve a invitado.
  useEffect(() => {
    if (!activeAccount && status === 'authenticated') {
      attemptedRef.current = null;
      setAddress(null);
      setStatus('unauthenticated');
    }
  }, [activeAccount, status]);

  const connectAndLogin = useCallback(
    async (connectFn: (wallet: ReturnType<typeof createAuthWallet>) => Promise<void>) => {
      if (!thirdwebClient) {
        setError('Falta configurar EXPO_PUBLIC_THIRDWEB_CLIENT_ID.');
        setStatus('error');
        return;
      }
      setStatus('connecting');
      setError(null);
      try {
        const wallet = await connect(async () => {
          const w = createAuthWallet();
          await connectFn(w);
          return w;
        });
        if (!wallet) throw new Error('Inicio de sesión cancelado.');
        const account = wallet.getAccount();
        if (!account) throw new Error('No se pudo inicializar la wallet.');
        attemptedRef.current = account.address.toLowerCase();
        await runCoreLogin(account);
      } catch (err) {
        const msg = errorMessage(err);
        setError(msg);
        setStatus(/cancel/i.test(msg) ? 'unauthenticated' : 'error');
      }
    },
    [connect, runCoreLogin],
  );

  const signInSocial = useCallback(
    async (strategy: 'google' | 'apple') => {
      await connectAndLogin(async (wallet) => {
        if (!thirdwebClient) throw new Error('thirdweb client missing');
        await wallet.connect({ client: thirdwebClient, strategy });
      });
    },
    [connectAndLogin],
  );

  const signInExternal = useCallback(
    async (provider: ExternalWalletProvider) => {
      if (!thirdwebClient) {
        setError('Falta configurar EXPO_PUBLIC_THIRDWEB_CLIENT_ID.');
        setStatus('error');
        return;
      }
      setStatus('connecting');
      setError(null);
      try {
        const wallet = await connect(async () => {
          const w = createExternalWallet(provider);
          await w.connect({ client: thirdwebClient });
          return w;
        });
        if (!wallet) throw new Error('Inicio de sesión cancelado.');
        const account = wallet.getAccount();
        if (!account) throw new Error('No se pudo inicializar la wallet.');
        attemptedRef.current = account.address.toLowerCase();
        await runCoreLogin(account);
      } catch (err) {
        const msg = errorMessage(err);
        setError(msg);
        setStatus(/cancel/i.test(msg) ? 'unauthenticated' : 'error');
      }
    },
    [connect, runCoreLogin],
  );

  const sendEmailCode = useCallback(async (email: string) => {
    if (!thirdwebClient) {
      throw new Error('Falta configurar EXPO_PUBLIC_THIRDWEB_CLIENT_ID.');
    }
    const clean = email.trim().toLowerCase();
    if (!clean) throw new Error('Escribe tu correo.');
    await preAuthenticate({ client: thirdwebClient, strategy: 'email', email: clean });
  }, []);

  const verifyEmailCode = useCallback(
    async (email: string, code: string) => {
      const cleanEmail = email.trim().toLowerCase();
      const cleanCode = code.trim();
      if (!cleanEmail || !cleanCode) throw new Error('Escribe el código que te enviamos.');
      await connectAndLogin(async (wallet) => {
        if (!thirdwebClient) throw new Error('thirdweb client missing');
        await wallet.connect({
          client: thirdwebClient,
          strategy: 'email',
          email: cleanEmail,
          verificationCode: cleanCode,
        });
      });
    },
    [connectAndLogin],
  );

  const retryLogin = useCallback(async () => {
    if (!activeAccount) {
      setStatus('unauthenticated');
      return;
    }
    attemptedRef.current = activeAccount.address.toLowerCase();
    await runCoreLogin(activeAccount);
  }, [activeAccount, runCoreLogin]);

  const signOut = useCallback(async () => {
    try {
      await fetch(`${AGORA_API_BASE_URL}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // La sesión local se limpia igual; el logout servidor es best-effort.
    }
    if (activeWallet) disconnect(activeWallet);
    attemptedRef.current = null;
    setAddress(null);
    setError(null);
    setStatus('unauthenticated');
  }, [activeWallet, disconnect]);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      address,
      error,
      clientConfigured: Boolean(thirdwebClient),
      signInSocial,
      signInExternal,
      externalWalletsEnabled: Boolean(thirdwebClient),
      sendEmailCode,
      verifyEmailCode,
      retryLogin,
      signOut,
      clearError,
    }),
    [
      status,
      address,
      error,
      signInSocial,
      signInExternal,
      sendEmailCode,
      verifyEmailCode,
      retryLogin,
      signOut,
      clearError,
    ],
  );

  return (
    <AuthContext.Provider value={value}>
      {thirdwebClient ? (
        <AutoConnect
          client={thirdwebClient}
          wallets={[
            createAuthWallet(),
            createExternalWallet('metamask'),
            createExternalWallet('coinbase'),
            createExternalWallet('walletconnect'),
          ]}
        />
      ) : null}
      {children}
    </AuthContext.Provider>
  );
}

export function useAgoraAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAgoraAuth debe usarse dentro de AgoraAuthProvider');
  return ctx;
}

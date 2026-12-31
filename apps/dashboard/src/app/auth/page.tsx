'use client';

import { useState, useEffect, Suspense } from 'react';
import { motion } from 'framer-motion';
import { useActiveAccount, ConnectButton, darkTheme } from "thirdweb/react";
import { client } from "@saasfly/shared/thirdweb-client";
import { wallets } from "@/lib/wallets";
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Loader2 } from 'lucide-react';
import { chainWithOwnRpc } from '@/lib/web3/rpc-chains';
import { useAuth } from '@/components/auth/AuthProvider';
import { PasskeyLoginButton } from '@/components/auth/PasskeyLoginButton';
import { PasskeyLinkCard } from '@/components/auth/PasskeyLinkCard';
import { getProjectForAuth } from './actions';

interface ProjectAuthData {
    title: string;
    chainId: number | string | null;
    logoUrl: string | null;
    themeColor: string | null;
}

function AuthContent() {
    const router = useRouter();
    const account = useActiveAccount();
    const searchParams = useSearchParams();
    const { runAuthFlow, status: authStatus } = useAuth();
    
    // Persist params to localStorage to survive OAuth redirects (Google/Apple drop query params)
    const [projectSlug, setProjectSlug] = useState('pandoras');
    const [origin, setOrigin] = useState('');

    useEffect(() => {
        const urlProject = searchParams.get('project');
        const urlOrigin = searchParams.get('origin');
        
        if (urlProject) {
            localStorage.setItem('auth_pending_project', urlProject);
            setProjectSlug(urlProject);
        } else {
            const stored = localStorage.getItem('auth_pending_project');
            if (stored) setProjectSlug(stored);
        }

        if (urlOrigin) {
            localStorage.setItem('auth_pending_origin', urlOrigin);
            setOrigin(urlOrigin);
        } else {
            const stored = localStorage.getItem('auth_pending_origin');
            if (stored) setOrigin(stored);
        }
    }, [searchParams]);
    
    const [project, setProject] = useState<ProjectAuthData | null>(null);
    const [loading, setLoading] = useState(true);

    // Chain detection (default to Sepolia for now or Base if project specifies)
    const chainId = project?.chainId ? Number(project.chainId) : 11155111;
    const chain = chainWithOwnRpc(chainId);
    const brandColor = project?.themeColor || '#7c3aed';

    useEffect(() => {
        let isMounted = true;
        async function fetchProject() {
            try {
                const projectData = await getProjectForAuth(projectSlug);
                if (isMounted && projectData) {
                    setProject(projectData);
                }
            } catch (e) {
                console.error("Failed to fetch project for auth", e);
            } finally {
                if (isMounted) setLoading(false);
            }
        }
        void fetchProject();
        return () => {
            isMounted = false;
        };
    }, [projectSlug]);

    // Handle Authentication Completion
    useEffect(() => {
        const isSuccess = authStatus === 'authenticated' || authStatus === 'has_access' || authStatus === 'no_access';
        console.log(`🛡️ [Auth] Current Status: ${authStatus}, Wallet: ${account?.address?.slice(0,6)}...`);
        let closeTimeout: NodeJS.Timeout | null = null;

        if (account?.address) {
            const targetOrigin = origin || '*';

            if (window.opener) {
                // DESKTOP: Send wallet info to parent window IMMEDIATELY to avoid getting stuck in SIWE
                console.log("🛡️ [Auth] Desktop popup: Sending immediate wallet sync:", account.address);
                const openerWin = window.opener as Window;
                openerWin.postMessage({ type: 'growth_os:auth_success', wallet: account.address }, targetOrigin);
                
                // Close window after a short delay so the user session is registered
                closeTimeout = setTimeout(() => {
                    try {
                        window.close();
                    } catch {
                        // ignore close failure
                    }
                }, 2000);
                
                if (isSuccess) {
                    if (closeTimeout) clearTimeout(closeTimeout);
                    window.close();
                }
            } else if (origin) {
                // MOBILE: Instant redirect! No SIWE wait. If we have the address, return immediately.
                console.log("🛡️ [Auth] Mobile flow: Instant redirect back to:", origin);
                try {
                    const returnUrl = new URL(origin);
                    returnUrl.searchParams.set('wallet', account.address);
                    returnUrl.searchParams.set('openPortal', 'true');
                    window.location.href = returnUrl.toString();
                } catch (e) {
                    console.error("Failed to construct return URL", e);
                }
            }
            // NOTA: antes aquí había un auto-redirect a '/' a los 1s. Como thirdweb
            // auto-conecta la wallet de la sesión anterior, la página saltaba sola
            // al onboarding sin dejar al usuario elegir. El avance ahora es explícito
            // (botón "Entrar al Dashboard →" cuando hay sesión).
        }

        return () => {
            if (closeTimeout) clearTimeout(closeTimeout);
        };
    }, [account?.address, authStatus, origin, router]);

    // Trigger SIWE if connected but not authenticated (Only really needed for desktop popup flow)
    useEffect(() => {
        // We trigger SIWE if we are unauthenticated OR if we've been stuck in idle/booting with an account connected
        const shouldTrigger = authStatus === 'unauthenticated' || authStatus === 'idle';
        
        if (account?.address && shouldTrigger) {
            console.log("🛡️ [Auth] Account connected but unauthenticated. Starting SIWE flow...");
            runAuthFlow().catch(err => {
                console.error("🛡️ [Auth] Auth flow failed:", err);
            });
        }
    }, [account?.address, authStatus, runAuthFlow]);

    if (loading) {
        return (
            <div className="min-h-screen bg-black flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
            </div>
        );
    }

    return (
        <div className="flex flex-col min-h-[100dvh] bg-[#050505] relative items-center justify-center p-6 overflow-hidden font-sans">
            <div className="fixed inset-0 pointer-events-none z-0" style={{
                background: `radial-gradient(ellipse at top, ${brandColor}30 0%, transparent 70%)`
            }}></div>
            
            <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="z-10 w-full max-w-[380px] flex flex-col items-center space-y-8 p-10 bg-zinc-950/50 backdrop-blur-3xl border border-zinc-800/50 rounded-[2.5rem] shadow-2xl"
            >
                <div className="w-20 h-20 rounded-[1.5rem] overflow-hidden border border-zinc-800 shadow-2xl flex items-center justify-center bg-zinc-900 group">
                    {project?.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img 
                            src={project.logoUrl} 
                            alt={project.title} 
                            className="w-full h-full object-cover transition-transform group-hover:scale-110" 
                        />
                    ) : (
                        <span className="text-2xl font-black text-white">{(project?.title || "PD").substring(0, 2).toUpperCase()}</span>
                    )}
                </div>
                
                <div className="text-center space-y-3">
                    <h2 className="text-2xl font-black text-white tracking-tight leading-tight">{project?.title || "Pandoras Growth"}</h2>
                    <p className="text-[11px] text-zinc-500 font-bold uppercase tracking-[0.2em]">Identificación Requerida</p>
                </div>

                <div className="w-full relative scale-[1.05] flex justify-center">
                    {['authenticated', 'has_access', 'no_access', 'ready_to_mint', 'minting'].includes(authStatus) ? (
                        <div className="flex flex-col items-center gap-4 py-4">
                            <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center">
                                <ShieldCheck className="text-emerald-500 w-6 h-6" />
                            </div>
                            <p className="text-sm font-bold text-white uppercase tracking-widest">Acceso Concedido</p>
                            <PasskeyLinkCard />
                        </div>
                    ) : (
                        <div className="flex w-full flex-col items-center gap-3">
                            <PasskeyLoginButton chain={chain} />
                            <div className="flex w-full items-center gap-3">
                                <div className="h-px flex-1 bg-zinc-800" />
                                <span className="text-[10px] uppercase tracking-[0.2em] text-zinc-600">o</span>
                                <div className="h-px flex-1 bg-zinc-800" />
                            </div>
                            <ConnectButton
                                client={client}
                                chain={chain}
                                wallets={wallets}
                                connectButton={{
                                    label: "Activa tu acceso",
                                }}
                                connectModal={{
                                    size: "compact",
                                    title: `Acceder a ${project?.title || "Pandoras"}`,
                                    showThirdwebBranding: false,
                                }}
                                theme={darkTheme({
                                    colors: {
                                        primaryButtonBg: brandColor,
                                        primaryButtonText: "#000",
                                    }
                                })}
                            />
                        </div>
                    )}
                </div>
                
                {/* Acceso de CLIENTES: sin billetera, por enlace mágico al email.
                    El hub/portal se resuelve por sesión; el cliente no necesita rutas. */}
                <div className="w-full space-y-3">
                    <div className="flex items-center gap-3">
                        <div className="h-px flex-1 bg-zinc-800" />
                        <span className="text-[10px] uppercase tracking-[0.2em] text-zinc-600">o</span>
                        <div className="h-px flex-1 bg-zinc-800" />
                    </div>
                    <Link
                        href="/portal/login"
                        className="flex w-full items-center justify-center gap-2 rounded-full border border-zinc-700 bg-zinc-900/60 px-5 py-3 text-[11px] font-black uppercase tracking-widest text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white"
                    >
                        Portal de clientes (email)
                    </Link>
                    <p className="text-[10px] leading-relaxed text-zinc-500 text-center">
                        Distinto del acceso con wallet/email de arriba: aquí entran los <strong>tenants</strong> con el
                        correo con el que fueron dados de alta (enlace mágico, sin billetera).
                    </p>
                </div>

                <p className="text-[10px] text-zinc-600 font-medium text-center leading-relaxed">
                    {['authenticated', 'has_access', 'no_access', 'ready_to_mint', 'minting'].includes(authStatus) 
                        ? "Sincronizando sesión con el protocolo. Esta ventana se cerrará automáticamente."
                        : "Conecta tu billetera o usa tu correo para validar tu acceso al protocolo de forma segura."}
                </p>

                {account?.address && !window.opener && origin && (
                    <button 
                        onClick={() => {
                            const returnUrl = new URL(origin);
                            returnUrl.searchParams.set('wallet', account?.address || '');
                            returnUrl.searchParams.set('openPortal', 'true');
                            window.location.href = returnUrl.toString();
                        }}
                        className="mt-4 px-6 py-3 bg-white text-black text-[11px] font-black uppercase tracking-widest rounded-full hover:scale-105 transition-transform"
                    >
                        Volver al Portal
                    </button>
                )}

                {account?.address && !window.opener && !origin && ['authenticated', 'has_access', 'no_access'].includes(authStatus) && (
                    <button 
                        onClick={() => {
                            router.replace('/');
                        }}
                        className="mt-4 px-6 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-black text-[11px] font-black uppercase tracking-widest rounded-full hover:scale-105 transition-transform shadow-lg shadow-emerald-500/20"
                    >
                        Entrar al Dashboard →
                    </button>
                )}
            </motion.div>

            <div className="fixed bottom-8 text-center opacity-30">
                 <p className="text-[9px] text-zinc-500 uppercase tracking-widest font-black">Pandoras Security Layer</p>
            </div>
        </div>
    );
}

export default function AuthPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-black" />}>
            <AuthContent />
        </Suspense>
    );
}

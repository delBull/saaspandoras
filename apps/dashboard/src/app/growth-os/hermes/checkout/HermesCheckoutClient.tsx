"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldCheck, ArrowRight, CheckCircle, Zap, Loader2, Landmark, Crown } from "lucide-react";
import { toast } from "sonner";
import { ConnectButton, darkTheme, useActiveAccount, TransactionButton } from "thirdweb/react";
import { client } from "@saasfly/shared/thirdweb-client";
import { wallets } from "@/lib/wallets";
import { defineChain, getContract, prepareContractCall } from "thirdweb";
import { useRouter } from "next/navigation";
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

// USDT Contract on Arbitrum as an example for $500 Web3 checkout, 
// or maybe standard USDC on Polygon. For MVP, we mock the transaction 
// or use a native transfer to treasury if needed. 
// Since user specified to focus on Fastlane for fiat, we will prioritize Fastlane UI.

export default function HermesCheckoutClient({ lead, project, plan: _plan = 'monthly' }: { lead?: any, project?: any, plan?: string }) {
    const { tr } = usePortalI18n();
    const router = useRouter();
    const account = useActiveAccount();
    const [method, setMethod] = useState<'fastlane' | 'web3'>('fastlane');

    // FastLane State
    const [fastLaneEmail, setFastLaneEmail] = useState(lead?.email || '');
    const [fastLaneName, setFastLaneName] = useState(lead?.name || '');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [stage, setStage] = useState<'selection' | 'form' | 'instructions' | 'success'>('selection');
    const [purchaseRef, setPurchaseRef] = useState<string | null>(null);

    const submitFastLane = async () => {
        if (!fastLaneEmail || !fastLaneEmail.includes('@') || !fastLaneName) {
            toast.error(tr("Por favor completa tu nombre y correo.", "Please complete your name and email."));
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await fetch('/api/v1/marketing/hermes/fast-lane', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: fastLaneEmail,
                    name: fastLaneName,
                    amount: 699,
                    tier: 'Hermes Growth Monthly',
                    leadId: lead?.id,
                    projectId: project?.id
                })
            });

            const data = await res.json();
            if (res.ok) {
                setPurchaseRef(data.purchaseRef);
                setStage('instructions');
                toast.success(tr("Referencia de pago generada.", "Payment reference generated."));
            } else {
                toast.error(data.error || tr("Error al procesar la solicitud", "Error processing request"));
            }
        } catch (e) {
            toast.error(tr("Error de conexión", "Connection error"));
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleWeb3Success = async (receipt: any) => {
        setStage('success');
        toast.success(tr("¡Pago Web3 Confirmado!", "Web3 Payment Confirmed!"));
        
        try {
            await fetch('/api/v1/marketing/hermes/crypto-verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    txHash: receipt.transactionHash,
                    wallet: account?.address,
                    leadId: lead?.id,
                    projectId: project?.id,
                    amount: 699,
                    tier: 'Hermes Growth Monthly'
                })
            });
        } catch (e) {
            console.error(e);
        }
    };

    return (
        <div className="w-full max-w-5xl mx-auto p-4 lg:p-8 flex items-center justify-center min-h-[90vh]">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 w-full items-center">
                
                {/* Left side: Value Prop */}
                <div className="space-y-8">
                    <div>
                        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mb-6">
                            <Crown className="w-8 h-8 text-amber-500" />
                        </div>
                        <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white mb-4">
                            Hermes <span className="text-amber-500">Growth</span>
                        </h1>
                        <p className="text-zinc-400 text-lg leading-relaxed">
                            {tr("Activa tu licencia corporativa y despliega tu Centro de Comando Operativo. Obtén acceso total al motor cognitivo, automatización de journeys y soporte premium.", "Activate your corporate license and deploy your Operational Command Center. Get full access to the cognitive engine, journey automation and premium support.")}
                        </p>
                    </div>

                    <div className="space-y-4">
                        <div className="flex items-center gap-4 bg-zinc-900/50 p-4 rounded-2xl border border-zinc-800">
                            <ShieldCheck className="w-6 h-6 text-emerald-400" />
                            <div>
                                <h3 className="font-bold text-white text-sm uppercase tracking-widest">{tr("Protocolo Inmutable", "Immutable Protocol")}</h3>
                                <p className="text-xs text-zinc-500">{tr("Tu infraestructura operativa registrada on-chain.", "Your operational infrastructure recorded on-chain.")}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-4 bg-zinc-900/50 p-4 rounded-2xl border border-zinc-800">
                            <Zap className="w-6 h-6 text-indigo-400" />
                            <div>
                                <h3 className="font-bold text-white text-sm uppercase tracking-widest">{tr("Setup Inmediato", "Immediate Setup")}</h3>
                                <p className="text-xs text-zinc-500">{tr("Activación automatizada de Smart Contracts.", "Automated Smart Contract activation.")}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right side: Checkout Block */}
                <div className="bg-zinc-950 border border-zinc-800 p-8 rounded-[2.5rem] shadow-2xl relative overflow-hidden">
                    {/* Background glow */}
                    <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/5 blur-[100px] pointer-events-none" />

                    <div className="flex justify-between items-center border-b border-zinc-800 pb-6 mb-6">
                        <div>
                            <h2 className="text-xl font-black text-white tracking-widest uppercase">{tr("Activación", "Activation")}</h2>
                            <p className="text-xs text-zinc-500 font-mono mt-1">{tr("Plan Mensual", "Monthly Plan")}</p>
                        </div>
                        <span className="text-2xl font-black text-amber-500">$699 <span className="text-sm text-zinc-500">USD</span></span>
                    </div>

                    <AnimatePresence mode="wait">
                        {stage === 'selection' && (
                            <motion.div key="selection" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
                                <p className="text-xs text-zinc-400 uppercase tracking-widest font-bold mb-4">{tr("Selecciona tu método de pago", "Select your payment method")}</p>
                                
                                <button
                                    onClick={() => setStage('form')}
                                    className="w-full flex items-center justify-between p-5 bg-gradient-to-r from-amber-500/10 to-transparent border border-amber-500/30 rounded-2xl hover:bg-amber-500/20 transition-all group"
                                >
                                    <div className="flex items-center gap-4">
                                        <Landmark className="w-6 h-6 text-amber-500" />
                                        <div className="text-left">
                                            <h4 className="font-bold text-white text-sm">FastLane (Fiat)</h4>
                                            <p className="text-xs text-zinc-400">{tr("Transferencia bancaria o tarjeta (Manual)", "Bank transfer or card (Manual)")}</p>
                                        </div>
                                    </div>
                                    <ArrowRight className="w-5 h-5 text-amber-500 group-hover:translate-x-1 transition-transform" />
                                </button>

                                <div className="p-5 bg-zinc-900/50 border border-zinc-800 rounded-2xl space-y-4">
                                    <div className="flex items-center gap-4">
                                        <Zap className="w-6 h-6 text-emerald-400" />
                                        <div className="text-left">
                                            <h4 className="font-bold text-white text-sm">{tr("Web3 (Cripto)", "Web3 (Crypto)")}</h4>
                                            <p className="text-xs text-zinc-400">{tr("Conecta tu wallet (USDC/USDT)", "Connect your wallet (USDC/USDT)")}</p>
                                        </div>
                                    </div>
                                    <div className="pt-2">
                                        <ConnectButton connectModal={{ showThirdwebBranding: false }}  
                                            client={client} 
                                            wallets={wallets}
                                            theme={darkTheme({ colors: { primaryButtonBg: "#10b981", primaryButtonText: "#000" } })}
                                        />
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {stage === 'form' && (
                            <motion.div key="form" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
                                <button onClick={() => setStage('selection')} className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold hover:text-white transition-colors mb-2 block">
                                    ← {tr("Volver", "Back")}
                                </button>
                                
                                <div className="space-y-4">
                                    <div>
                                        <label className="text-[10px] uppercase font-bold text-zinc-400 tracking-widest">{tr("Nombre Completo", "Full Name")}</label>
                                        <input 
                                            type="text" 
                                            value={fastLaneName} 
                                            onChange={e => setFastLaneName(e.target.value)}
                                            className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm mt-1 outline-none focus:border-amber-500/50"
                                            placeholder={tr("Tu nombre", "Your name")}
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] uppercase font-bold text-zinc-400 tracking-widest">{tr("Correo Electrónico", "Email Address")}</label>
                                        <input 
                                            type="email" 
                                            value={fastLaneEmail} 
                                            onChange={e => setFastLaneEmail(e.target.value)}
                                            className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm mt-1 outline-none focus:border-amber-500/50"
                                            placeholder={tr("tu@correo.com", "you@email.com")}
                                        />
                                    </div>
                                </div>

                                <button
                                    onClick={submitFastLane}
                                    disabled={isSubmitting}
                                    className="w-full py-4 mt-4 bg-amber-500 hover:bg-amber-400 text-black font-black uppercase tracking-widest text-xs rounded-xl flex justify-center items-center gap-2 transition-all"
                                >
                                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : tr("Generar Instrucciones", "Generate Instructions")}
                                </button>
                            </motion.div>
                        )}

                        {stage === 'instructions' && (
                            <motion.div key="instructions" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6">
                                <div className="text-center">
                                    <div className="w-12 h-12 bg-emerald-500/20 border border-emerald-500/30 rounded-full flex items-center justify-center mx-auto mb-4 text-emerald-400">
                                        <CheckCircle className="w-6 h-6" />
                                    </div>
                                    <h3 className="text-lg font-black text-white">{tr("Solicitud Recibida", "Request Received")}</h3>
                                    <p className="text-xs text-zinc-400 mt-2">{tr("Usa los siguientes datos para realizar tu transferencia bancaria y activar tu licencia de Hermes.", "Use the following details to make your bank transfer and activate your Hermes license.")}</p>
                                </div>

                                <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3 font-mono text-sm">
                                    <div className="flex justify-between items-center">
                                        <span className="text-zinc-500">{tr("Banco", "Bank")}</span>
                                        <span className="text-white">BBVA México</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-zinc-500">{tr("Beneficiario", "Beneficiary")}</span>
                                        <span className="text-white">Pandoras Finance S.A.</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-zinc-500">CLABE</span>
                                        <span className="text-white">012180015509999999</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-zinc-500">{tr("Monto", "Amount")}</span>
                                        <span className="text-emerald-400 font-bold">$699 USD (Eq. MXN)</span>
                                    </div>
                                    <div className="flex justify-between items-center pt-2 border-t border-zinc-800">
                                        <span className="text-zinc-500">{tr("Referencia", "Reference")}</span>
                                        <span className="text-amber-500 font-bold">{purchaseRef || "HRMS-2026"}</span>
                                    </div>
                                </div>

                                <button
                                    onClick={() => setStage('success')}
                                    className="w-full py-4 bg-zinc-800 hover:bg-zinc-700 text-white font-bold uppercase tracking-widest text-xs rounded-xl transition-all"
                                >
                                    {tr("Ya realicé el pago", "I have made the payment")}
                                </button>
                            </motion.div>
                        )}

                        {stage === 'success' && (
                            <motion.div key="success" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-4 py-8">
                                <div className="w-20 h-20 bg-emerald-500/20 border border-emerald-500/30 rounded-full flex items-center justify-center mx-auto mb-6 text-emerald-400">
                                    <CheckCircle className="w-10 h-10" />
                                </div>
                                <h3 className="text-2xl font-black text-white">{tr("¡Gracias por tu confianza!", "Thank you for your trust!")}</h3>
                                <p className="text-sm text-zinc-400 max-w-xs mx-auto">
                                    {tr("Hemos registrado tu intención. Nuestro equipo validará el pago en las próximas horas y tu Centro Operativo será activado automáticamente.", "We have registered your intent. Our team will validate the payment in the coming hours and your Operational Center will be activated automatically.")}
                                </p>
                                <button
                                    onClick={() => router.push('/portal')}
                                    className="mt-6 px-8 py-3 bg-white text-black font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-zinc-200 transition-colors"
                                >
                                    {tr("Ir al Portal", "Go to Portal")}
                                </button>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
}

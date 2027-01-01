'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Ticket, ShieldCheck, ArrowRight } from 'lucide-react';
import { useActiveAccount, useSendTransaction, useReadContract, ConnectButton } from "thirdweb/react";
import { wallets } from "@/lib/wallets";
import { prepareContractCall, ContractOptions, getContract, defineChain, waitForReceipt } from "thirdweb";
import { client } from "@saasfly/shared/thirdweb-client";
import { toast } from "sonner";
interface AccessCardPurchaseModalProps {
    isOpen: boolean;
    onClose: () => void;
    project: any;
    licenseContract: any;
}

export default function AccessCardPurchaseModal({ isOpen, onClose, project, licenseContract }: AccessCardPurchaseModalProps) {
    const account = useActiveAccount();
    const [step, setStep] = useState<'review' | 'processing' | 'success'>('review');

    // Fallback contract to prevent hook crash when licenseContract is undefined
    const dummyContract = getContract({
        client,
        chain: defineChain(11155111),
        address: "0x0000000000000000000000000000000000000000"
    });

    // Read Price from Contract to ensure accuracy
    const { data: mintPrice } = useReadContract({
        contract: licenseContract || dummyContract,
        method: "function licensePrice() view returns (uint256)",
        params: [],
        queryOptions: { enabled: !!licenseContract }
    });

    const { data: hasCardData } = useReadContract({
        contract: licenseContract || dummyContract,
        method: "function hasCard(address) view returns (bool)",
        params: [account?.address || "0x0000000000000000000000000000000000000000"],
        queryOptions: { enabled: !!licenseContract && !!account?.address }
    });
    const { data: publicClaimOpenData } = useReadContract({
        contract: licenseContract || dummyContract,
        method: "function publicClaimOpen() view returns (bool)",
        params: [],
        queryOptions: { enabled: !!licenseContract }
    });
    const isNewAccessCard = hasCardData !== undefined || publicClaimOpenData !== undefined;
    const hasCard = Boolean(hasCardData);
    const publicClaimOpen = Boolean(publicClaimOpenData);

    const { mutate: sendTransaction } = useSendTransaction();

    const handleSuccess = () => {
        setStep('success');
        toast.success("¡Access Card obtenida exitosamente!");
        // Removed auto-close timeout to allow user to read next steps
    };

    const handlePurchase = () => {
        if (!licenseContract || !account) return;
        
        setStep('processing');
        
        try {
            const transaction = prepareContractCall({
                contract: licenseContract as any,
                method: "function mintWithPayment(uint256 quantity) payable",
                params: [BigInt(1)],
                value: mintPrice ? BigInt(mintPrice) : BigInt(0),
            });

            sendTransaction(transaction, {
                onSuccess: async (txResult) => {
                    try {
                        await waitForReceipt({
                            client,
                            chain: licenseContract.chain,
                            transactionHash: txResult.transactionHash
                        });
                        handleSuccess();
                    } catch (err: any) {
                        toast.error(`Error de confirmación: ${err.message}`);
                        setStep('review');
                    }
                },
                onError: (error) => {
                    toast.error(`Error: ${error.message}`);
                    setStep('review');
                }
            });
        } catch (error: any) {
            toast.error(`Error preparando transacción: ${error.message}`);
            setStep('review');
        }
    };

    const handleClaim = () => {
        if (!licenseContract || !account) return;
        setStep('processing');
        try {
            const transaction = prepareContractCall({
                contract: licenseContract as any,
                method: "function claim()",
                params: [],
            });
            sendTransaction(transaction, {
                onSuccess: async (txResult) => {
                    try {
                        await waitForReceipt({
                            client,
                            chain: licenseContract.chain,
                            transactionHash: txResult.transactionHash
                        });
                        handleSuccess();
                    } catch (err: any) {
                        toast.error(`Error de confirmación: ${err.message}`);
                        setStep('review');
                    }
                },
                onError: (error) => {
                    toast.error(`Error: ${error.message}`);
                    setStep('review');
                }
            });
        } catch (error: any) {
            toast.error(`Error preparando transacción: ${error.message}`);
            setStep('review');
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                    />

                    <motion.div
                        initial={{ scale: 0.95, opacity: 0, y: 20 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.95, opacity: 0, y: 20 }}
                        className="relative w-full max-w-md bg-zinc-900 border border-lime-500/30 rounded-2xl shadow-[0_0_30px_rgba(163,230,53,0.1)] overflow-hidden"
                    >
                        {/* Header */}
                        <div className="relative h-32 bg-zinc-800 overflow-hidden">
                            <div className="absolute inset-0 bg-gradient-to-b from-transparent to-zinc-900 z-10" />
                            {project.w2eConfig?.accessCardImage ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={project.w2eConfig.accessCardImage} alt="" className="w-full h-full object-cover opacity-50" />
                            ) : (
                                <div className="w-full h-full bg-gradient-to-br from-lime-900/40 to-black" />
                            )}
                            <div className="absolute top-4 right-4 z-20">
                                <button onClick={onClose} className="p-2 bg-black/40 hover:bg-black/60 rounded-full text-white transition-colors">
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                            <div className="absolute bottom-4 left-6 z-20 flex items-center gap-3">
                                <div className="w-12 h-12 bg-lime-400 rounded-xl flex items-center justify-center shadow-lg shadow-lime-900/50">
                                    <Ticket className="w-6 h-6 text-black" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-xl font-bold text-white">Access Card</h2>
                                        <span className="bg-lime-500/20 text-lime-400 text-xs font-bold px-2 py-0.5 rounded-full border border-lime-500/30">
                                            {mintPrice && Number(mintPrice) > 0 ? `${Number(mintPrice) / 1e18} ETH` : 'GRATIS'}
                                        </span>
                                    </div>
                                    <p className="text-lime-400 text-xs font-medium uppercase tracking-wider">{project.title}</p>
                                </div>
                            </div>
                        </div>

                        {/* Content */}
                        <div className="p-6">
                            {step === 'review' && (
                                <div className="space-y-6">
                                    <div className="space-y-4">
                                        {/* Type Row */}
                                        <div className="flex justify-between items-center py-3 border-b border-zinc-800">
                                            <span className="text-gray-400">Tipo</span>
                                            <span className="text-white flex items-center gap-2">
                                                <ShieldCheck className="w-4 h-4 text-lime-400" />
                                                Licencia de Por Vida
                                            </span>
                                        </div>

                                        {/* Info Box */}
                                        <div className="bg-lime-500/5 border border-lime-500/20 rounded-lg p-3">
                                            <p className="text-xs text-lime-200/80 leading-relaxed text-center">
                                                Esta tarjeta te otorga acceso exclusivo a votaciones, utilidades y recompensas dentro del protocolo {project.title}.
                                            </p>
                                        </div>
                                    </div>

                                    {/* Action Button */}
                                    {licenseContract && account ? (
                                        isNewAccessCard ? (
                                            hasCard ? (
                                                <div className="w-full rounded-xl border border-lime-500/30 bg-lime-500/10 px-4 py-4 text-center text-sm font-bold text-lime-300">
                                                    Ya tienes tu Access Card (máximo 1 por wallet)
                                                </div>
                                            ) : publicClaimOpen ? (
                                                <button
                                                    onClick={handleClaim}
                                                    className="w-full flex justify-center items-center bg-lime-400 hover:bg-lime-500 text-black font-bold py-4 rounded-xl shadow-lg shadow-lime-500/20 transition-colors"
                                                >
                                                    <span className="flex items-center gap-2 text-base">
                                                        Obtener Access Card
                                                        <ArrowRight className="w-4 h-4" />
                                                    </span>
                                                </button>
                                            ) : (
                                                <div className="w-full rounded-xl border border-lime-500/30 bg-lime-500/10 px-4 py-4 text-center text-xs leading-relaxed text-lime-200">
                                                    Tu Access Card se emite desde Pandora&apos;s al completar tu proceso de acceso. Conecta tu wallet y el equipo la activará para tu cuenta.
                                                </div>
                                            )
                                        ) : (
                                        <button
                                            onClick={handlePurchase}
                                            className="w-full flex justify-center items-center bg-lime-400 hover:bg-lime-500 text-black font-bold py-4 rounded-xl shadow-lg shadow-lime-500/20 transition-colors"
                                        >
                                            <span className="flex items-center gap-2 text-base">
                                                {mintPrice && Number(mintPrice) > 0
                                                    ? `Pagar ${Number(mintPrice) / 1e18} ETH`
                                                    : "Obtener Gratis"}
                                                <ArrowRight className="w-4 h-4" />
                                            </span>
                                        </button>
                                        )
                                    ) : licenseContract ? (
                                        <ConnectButton
                                            client={client}
                                            wallets={wallets}
                                            theme="dark"
                                            connectModal={{ showThirdwebBranding: false }}
                                            connectButton={{
                                                label: "Conectar wallet",
                                                style: { width: "100%", borderRadius: 16, fontWeight: 800, background: "#5B5BFF", color: "#FFFFFF" },
                                            }}
                                        />
                                    ) : (
                                        <button disabled className="w-full bg-zinc-700 text-gray-400 font-bold py-4 rounded-xl cursor-not-allowed">
                                            Contrato No Disponible
                                        </button>
                                    )}
                                </div>
                            )}

                            {step === 'processing' && (
                                <div className="text-center py-8">
                                    <div className="relative w-20 h-20 mx-auto mb-6">
                                        <motion.div
                                            animate={{ rotate: 360 }}
                                            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                                            className="w-full h-full border-4 border-zinc-800 border-t-lime-400 rounded-full"
                                        />
                                        <div className="absolute inset-0 flex items-center justify-center">
                                            <ShieldCheck className="w-8 h-8 text-lime-400 animate-pulse" />
                                        </div>
                                    </div>
                                    <h3 className="text-xl font-bold text-white mb-2">Procesando Transacción</h3>
                                    <p className="text-lime-400 font-medium animate-pulse">
                                        Espera, estamos construyendo tu acceso en la blockchain...
                                    </p>
                                    <p className="text-zinc-500 text-xs mt-4 max-w-[200px] mx-auto">
                                        Por favor confirma la transacción en tu wallet y espera la confirmación.
                                    </p>
                                </div>
                            )}

                            {step === 'success' && (
                                <div className="text-center py-8">
                                    <motion.div
                                        initial={{ scale: 0 }}
                                        animate={{ scale: 1 }}
                                        className="w-20 h-20 bg-lime-400 rounded-full flex items-center justify-center mx-auto mb-6"
                                    >
                                        <Ticket className="w-10 h-10 text-black" />
                                    </motion.div>
                                    <h3 className="text-2xl font-bold text-white mb-2">¡Bienvenido a Bordo!</h3>
                                    <p className="text-gray-400 mb-6">Tu Access Card ha sido emitida exitosamente.</p>
                                    <div className="bg-zinc-800/50 rounded-xl p-4 mb-6 text-left space-y-3 border border-zinc-700/50">
                                        <h4 className="text-sm font-bold text-white uppercase tracking-wider">Próximos Pasos:</h4>
                                        <ul className="space-y-2 text-sm text-gray-300">
                                            <li className="flex items-start gap-2">
                                                <span className="text-lime-400 font-bold">1.</span>
                                                <span>Adquiere <strong>Artefactos (Tokens)</strong> en las Fases de Venta para tener poder de voto.</span>
                                            </li>
                                            <li className="flex items-start gap-2">
                                                <span className="text-lime-400 font-bold">2.</span>
                                                <span>Accede a tu <strong>Panel de Control</strong> para gestionar tus activos.</span>
                                            </li>
                                        </ul>
                                    </div>

                                    <button
                                        onClick={onClose}
                                        className="w-full bg-lime-400 hover:bg-lime-500 text-black font-bold py-3 rounded-xl transition-colors"
                                    >
                                        Continuar
                                    </button>
                                </div>
                            )}
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}

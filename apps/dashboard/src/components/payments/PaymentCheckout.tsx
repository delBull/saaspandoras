"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, CheckCircle, Wallet, Landmark } from "lucide-react";
import { client } from "@saasfly/shared/thirdweb-client";
import { baseMainnet as base, baseSepoliaTestnet as sepolia } from "@/lib/web3/rpc-chains";
import { getContract } from "thirdweb";
import { transfer } from "thirdweb/extensions/erc20";
import { TransactionButton, useActiveAccount } from "thirdweb/react";

// Using shared client

// Token Addresses (Native USDC)
const USDC_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const USDC_SEPOLIA = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";

const IS_PROD = process.env.NEXT_PUBLIC_VERCEL_ENV === 'production';
const ACTIVE_CHAIN = IS_PROD ? base : sepolia;
const ACTIVE_TOKEN = IS_PROD ? USDC_BASE : USDC_SEPOLIA;
const MERCHANT_WALLET = process.env.NEXT_PUBLIC_PANDORAS_ADMIN_WALLET || "0xc52BB6f53C91ff7134e7508B102E5A22BA415954";

export function PaymentCheckout({ link, client: clientData }: { link: any, client: any }) {
    // Default to 'crypto' if available, then 'wire'
    const enabledMethods = (link.methods as string[]) || ["crypto", "wire"];
    const [method, setMethod] = useState(enabledMethods.includes("crypto") ? "crypto" : "wire");
    const [loading, setLoading] = useState(false);
    const [wireSent, setWireSent] = useState(false);
    const [wireReference, setWireReference] = useState<string | null>(null);
    const [bankInstructions, setBankInstructions] = useState<{
        clabe: string;
        beneficiary: string;
        bank?: string | null;
        reference: string;
        amount: number;
        currency: string;
    } | null>(null);
    const [bankLoading, setBankLoading] = useState(false);
    const [bankError, setBankError] = useState<string | null>(null);

    // Los datos bancarios se solicitan SÓLO cuando el cliente elige transferencia.
    useEffect(() => {
        if (method !== "wire") return;
        let cancelled = false;
        setBankLoading(true);
        setBankError(null);
        fetch(`/api/payments/bank-instructions?linkId=${encodeURIComponent(link.id)}`, { cache: "no-store" })
            .then(async (res) => {
                const data = (await res.json().catch(() => ({}))) as {
                    ok?: boolean;
                    error?: string;
                    instructions?: typeof bankInstructions;
                };
                if (cancelled) return;
                if (!res.ok || !data.ok || !data.instructions) {
                    setBankInstructions(null);
                    setBankError(data.error ?? "No se pudieron cargar los datos bancarios.");
                    return;
                }
                setBankInstructions(data.instructions);
            })
            .catch(() => {
                if (!cancelled) {
                    setBankInstructions(null);
                    setBankError("Error de red al cargar los datos bancarios.");
                }
            })
            .finally(() => {
                if (!cancelled) setBankLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [method, link.id]);

    const handleWireConfirm = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/payments/verify-wire', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ linkId: link.id }),
            });
            const data = (await res.json().catch(() => ({}))) as {
                success?: boolean;
                error?: string;
                alreadyPaid?: boolean;
                reference?: string;
            };
            if (!res.ok || !data.success) {
                throw new Error(data.error ?? "No se pudo registrar la transferencia.");
            }
            setWireReference(data.reference ?? link.id.substring(0, 8).toUpperCase());
            setWireSent(true);
            toast.success(
                data.alreadyPaid
                    ? "Este pago ya está confirmado."
                    : "Transferencia reportada. Queda esperando confirmación.",
            );
        } catch (e: any) {
            toast.error(e?.message ?? "Error enviando notificación. Intenta de nuevo.");
        } finally {
            setLoading(false);
        }
    };

    const handleCryptoSuccess = async (txInfo: any) => {
        setLoading(true);
        try {
            const res = await fetch('/api/payments/verify-crypto', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    linkId: link.id,
                    txHash: txInfo?.transactionHash || "unknown",
                    chainId: ACTIVE_CHAIN.id,
                }),
            });
            const data = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
            if (!res.ok || !data.success) {
                throw new Error(data.error ?? "No se pudo verificar el pago en cadena.");
            }
            toast.success("Pago Crypto confirmado con éxito!");
            window.location.reload();
        } catch (e: any) {
            console.error("Crypto Verify Error", e);
            toast.error(e?.message ?? "Error registrando pago. Contacta soporte.");
        } finally {
            setLoading(false);
        }
    };

    // Prepare Contract
    const usdcContract = getContract({
        client,
        chain: ACTIVE_CHAIN,
        address: ACTIVE_TOKEN
    });

    if (wireSent) {
        return (
            <Card className="w-full max-w-lg bg-zinc-900 border-amber-500/50">
                <CardContent className="pt-6 text-center space-y-4">
                    <CheckCircle className="w-16 h-16 text-amber-400 mx-auto" />
                    <h2 className="text-2xl font-bold text-white">Transferencia reportada</h2>
                    <p className="text-amber-200 font-medium">Pago esperando confirmación</p>
                    <p className="text-zinc-400">
                        Recibimos tu aviso de transferencia. Validaremos la recepción y te avisaremos en cuanto quede confirmada;
                        tu proceso de bienvenida y onboarding sigue activo.
                    </p>
                    {wireReference && (
                        <p className="text-xs font-mono text-zinc-400">
                            Referencia: <span className="text-white select-all">{wireReference}</span>
                        </p>
                    )}
                    <div className="pt-4">
                        <Button onClick={() => window.location.href = '/'} variant="outline" className="border-amber-500 text-amber-400 hover:bg-amber-500 hover:text-black">
                            Continuar a la Plataforma
                        </Button>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="w-full max-w-4xl bg-zinc-900 border-zinc-800 shadow-2xl overflow-hidden grid md:grid-cols-2">
            {/* Left: Summary */}
            <div className="p-8 bg-zinc-950 flex flex-col justify-between border-r border-zinc-800">
                <div>
                    <div className="mb-8">
                        {/* Valid Logo */}
                        <Image src="/apple-touch-icon.png" alt="Pandora's Finance" width={48} height={48} className="mb-4 rounded-lg bg-zinc-900 p-1" />
                        <h1 className="text-xl font-bold text-zinc-500 uppercase tracking-widest">Pandora's Finance</h1>
                    </div>

                    <div className="space-y-6">
                        <div>
                            <div className="text-sm text-zinc-500 mb-1">Concepto</div>
                            <h2 className="text-2xl font-bold text-white leading-tight">{link.title}</h2>
                            {link.description && <p className="text-zinc-400 text-sm mt-2">{link.description}</p>}

                            <div className="mt-4 p-3 bg-red-950/30 border border-red-900/50 rounded-md">
                                <p className="text-xs text-red-200/80 font-medium">
                                    ⚠️ Disclaimer: Este pago corresponde a una fase de análisis y definición técnica. No implica garantía de despliegue ni retornos futuros.
                                </p>
                            </div>
                        </div>

                        <div className="pt-6 border-t border-zinc-900">
                            <div className="flex justify-between items-end">
                                <span className="text-zinc-500">Total a Pagar</span>
                                <span className="text-4xl font-bold text-lime-400">${Number(link.amount).toLocaleString()} <span className="text-lg text-zinc-500">USD</span></span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mt-12 text-xs text-zinc-600">
                    Cliente: {clientData?.name} ({clientData?.email}) <br />
                    ID Referencia: {link.id.substring(0, 8)}...
                </div>
            </div>

            {/* Right: Payment Methods */}
            <div className="p-8 bg-black">
                <Tabs value={method} onValueChange={setMethod} className="w-full">
                    <TabsList className="grid w-full grid-cols-2 bg-zinc-900 mb-6">
                        {enabledMethods.includes('crypto') && (
                            <TabsTrigger value="crypto" className="data-[state=active]:bg-zinc-800">
                                <Wallet className="w-4 h-4 mr-2" /> Crypto
                            </TabsTrigger>
                        )}
                        {enabledMethods.includes('wire') && (
                            <TabsTrigger value="wire" className="data-[state=active]:bg-zinc-800">
                                <Landmark className="w-4 h-4 mr-2" /> Transferencia
                            </TabsTrigger>
                        )}
                    </TabsList>

                    <TabsContent value="crypto" className="space-y-4">
                        <div className="text-center mb-4">
                            <h3 className="text-white font-medium">Pago Seguro Web3</h3>
                            <p className="text-xs text-zinc-500">
                                {IS_PROD ? 'Base Mainnet' : 'Sepolia Testnet'} • USDC (Prioridad)
                            </p>
                        </div>
                        <div className="flex flex-col items-center justify-center theme-dark py-8 space-y-4">
                            {!IS_PROD && <div className="text-amber-500 text-xs bg-amber-950/30 p-2 rounded">TESTNET MODE (Sepolia)</div>}

                            <TransactionButton
                                transaction={() => {
                                    // Amount is string string, e.g. "500.00"

                                    const destWallet = link.destinationWallet || MERCHANT_WALLET;

                                    return transfer({
                                        contract: usdcContract,
                                        to: destWallet,
                                        amount: link.amount // e.g., "500"
                                    });
                                }}
                                onTransactionConfirmed={(tx) => handleCryptoSuccess(tx)}
                                onError={(error) => {
                                    console.error("Tx Failed", error);
                                    toast.error("Error en la transacción");
                                }}
                                theme={"dark"}
                                className="w-full !bg-blue-600 hover:!bg-blue-500 text-white font-bold py-4 rounded-xl"
                            >
                                Pagar ${link.amount} USDC
                            </TransactionButton>

                            <p className="text-xs text-zinc-500 max-w-xs text-center">
                                Se abrirá tu wallet para confirmar. Si no tienes USDC en Base, podrás intercambiar otros tokens automáticamente.
                            </p>
                        </div>
                    </TabsContent>

                    <TabsContent value="wire" className="space-y-6">
                        <div className="bg-zinc-900 p-4 rounded-lg border border-zinc-800 space-y-4">
                            <h3 className="text-white font-bold flex items-center"><Landmark className="w-4 h-4 mr-2 text-lime-500" /> Datos para transferencia bancaria</h3>
                            {bankLoading && (
                                <p className="flex items-center gap-2 text-xs text-zinc-400">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Cargando datos bancarios…
                                </p>
                            )}
                            {bankError && (
                                <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                                    {bankError}
                                </p>
                            )}
                            {bankInstructions && (
                                <div className="space-y-2 text-sm">
                                    <div className="flex justify-between gap-3 border-b border-zinc-800 pb-2">
                                        <span className="text-zinc-500">Beneficiario</span>
                                        <span className="text-right text-white font-mono select-all">{bankInstructions.beneficiary}</span>
                                    </div>
                                    <div className="flex justify-between gap-3 border-b border-zinc-800 pb-2">
                                        <span className="text-zinc-500">CLABE</span>
                                        <span className="text-right text-white font-mono select-all">{bankInstructions.clabe}</span>
                                    </div>
                                    {bankInstructions.bank && (
                                        <div className="flex justify-between gap-3 border-b border-zinc-800 pb-2">
                                            <span className="text-zinc-500">Banco</span>
                                            <span className="text-right text-white font-mono">{bankInstructions.bank}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between gap-3 border-b border-zinc-800 pb-2">
                                        <span className="text-zinc-500">Monto</span>
                                        <span className="text-right text-white font-mono">{bankInstructions.currency} {bankInstructions.amount.toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between gap-3">
                                        <span className="text-zinc-500">Referencia</span>
                                        <span className="text-lime-500 font-mono select-all">{bankInstructions.reference}</span>
                                    </div>
                                    <p className="pt-2 text-[11px] leading-relaxed text-zinc-500">
                                        Incluye la referencia en tu transferencia para identificarla. Al reportarla, el pago queda como
                                        <strong className="text-amber-300"> esperando confirmación</strong>.
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="space-y-4">
                            <Label className="text-white">Subir Comprobante (Opcional)</Label>
                            <Input type="file" className="bg-zinc-900 border-zinc-800" />
                            <Button
                                onClick={handleWireConfirm}
                                disabled={loading || bankLoading || !bankInstructions}
                                className="w-full bg-lime-500 text-black hover:bg-lime-400 font-bold"
                            >
                                {loading ? <Loader2 className="animate-spin mr-2" /> : "Ya realicé la transferencia"}
                            </Button>
                        </div>
                    </TabsContent>
                </Tabs>
            </div>
        </Card>
    );
}

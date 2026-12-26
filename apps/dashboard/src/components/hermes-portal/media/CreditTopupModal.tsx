'use client';

import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { CreditCheckout } from '@/components/payments/CreditCheckout';
import {
  Coins,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  FlaskConical,
  Cpu,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

interface CreditTopupModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId: string;
  defaultSandbox?: boolean;
  onSuccess?: () => void;
}

const PRESET_AMOUNTS = [10, 25, 50, 100, 250];

export function CreditTopupModal({
  isOpen,
  onClose,
  tenantId,
  defaultSandbox = true,
  onSuccess,
}: CreditTopupModalProps) {
  const { tr } = usePortalI18n();
  const [selectedAmount, setSelectedAmount] = useState<number>(10);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [isSandbox, setIsSandbox] = useState<boolean>(defaultSandbox);
  const [processing, setProcessing] = useState<boolean>(false);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [txHash, setTxHash] = useState<string>('');
  // 'card' = thirdweb Checkout (tarjeta/Apple Pay/crypto gestionado), 'crypto' = transferencia manual + txHash
  const [method, setMethod] = useState<'card' | 'crypto'>('card');
  const [chainId, setChainId] = useState<number>(8453);
  const [treasury, setTreasury] = useState<{ treasury: string | null; usdc: string; chainId: number; minTopupUsd: number } | null>(null);

  const activeAmount = customAmount ? parseFloat(customAmount) : selectedAmount;
  // El mínimo lo manda el servidor (HERMES_MIN_TOPUP_USD); no se duplica aquí.
  const minTopupUsd = treasury?.minTopupUsd ?? 10;
  const isValidAmount = !isNaN(activeAmount) && activeAmount >= minTopupUsd;

  useEffect(() => {
    if (!isOpen || isSandbox) return;
    let cancelled = false;
    fetch(`/api/v1/hermes/billing/deposit?tenantId=${encodeURIComponent(tenantId)}`)
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.ok) return;
        setTreasury({ treasury: data.treasury, usdc: data.usdc, chainId: data.chainId, minTopupUsd: data.minTopupUsd });
        setChainId(data.chainId ?? 8453);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [isOpen, isSandbox, tenantId]);

  const submitDeposit = async (opts?: { txHash?: string; rail?: 'card' | 'crypto'; note?: string }) => {
    if (!isValidAmount) return;
    const hash = (opts?.txHash ?? txHash).trim();
    if (!isSandbox && !/^0x[a-fA-F0-9]{64}$/.test(hash)) {
      setStatus({ ok: false, message: tr('Falta el txHash (0x + 64 caracteres) del pago on-chain.', 'Missing the txHash (0x + 64 characters) of the on-chain payment.') });
      return;
    }
    setProcessing(true);
    setStatus(null);

    try {
      const res = await fetch('/api/v1/hermes/billing/deposit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          amountUsd: activeAmount,
          isSandbox,
          txHash: isSandbox ? undefined : hash,
          chainId,
          rail: opts?.rail ?? (method === 'card' ? 'card' : 'crypto'),
          note: opts?.note,
        }),
      });

      const data = await res.json();

      if (res.ok && data.ok && data.status === 'PENDING_REVIEW') {
        // Verificado on-chain pero NO acreditado: requiere aprobación de un admin.
        setStatus({
          ok: true,
          message: tr(
            `⏳ Pago de $${Number(data.amountUsd ?? activeAmount).toFixed(2)} verificado on-chain. Queda pendiente de aprobación; el saldo se acredita al autorizarse.`,
            `⏳ Payment of $${Number(data.amountUsd ?? activeAmount).toFixed(2)} verified on-chain. It is pending approval; the balance is credited once authorized.`
          ),
        });
      } else if (res.ok && data.ok) {
        setStatus({
          ok: true,
          message: tr(
            `✅ Recarga de $${activeAmount.toFixed(2)} USD acreditada exitosamente.`,
            `✅ Top-up of $${activeAmount.toFixed(2)} USD credited successfully.`
          ),
        });
        if (onSuccess) {
          onSuccess();
        }
        setTimeout(() => {
          onClose();
          setStatus(null);
        }, 1800);
      } else {
        setStatus({
          ok: false,
          message: data.error || tr('Error al procesar la recarga con Thirdweb Pay.', 'Error processing the top-up with Thirdweb Pay.'),
        });
      }
    } catch (err: any) {
      setStatus({
        ok: false,
        message: err?.message || tr('Error de conexión con el servicio de facturación.', 'Connection error with the billing service.'),
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-w-md bg-zinc-950 border border-zinc-800 text-zinc-100 p-6 rounded-2xl shadow-2xl">
        <DialogHeader className="space-y-2 pb-3 border-b border-zinc-900">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
              <Coins className="w-5 h-5" />
            </div>
            <DialogTitle className="text-lg font-bold text-white">
              {tr('Recargar Créditos de Cómputo', 'Top Up Compute Credits')}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-zinc-400">
            {tr(
              "Transferencia USDC en Base a la treasury de Pandora's. El saldo se acredita al verificarse el pago.",
              "USDC transfer on Base to Pandora's treasury. The balance is credited once the payment is verified."
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 pt-2">
          {/* Selector de Destino: Sandbox vs Producción */}
          <div className="space-y-2">
            <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
              {tr('Destino de los Créditos', 'Credits Destination')}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsSandbox(true)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  isSandbox
                    ? 'bg-amber-500/15 border-amber-500/40 text-white shadow-sm'
                    : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <FlaskConical className="w-4 h-4 text-amber-400" />
                  <span>{tr('Sandbox (Pruebas)', 'Sandbox (Testing)')}</span>
                </div>
                <p className="text-[10px] text-zinc-400 mt-1">{tr('Aislado de producción y métricas oficiales', 'Isolated from production and official metrics')}</p>
              </button>

              <button
                type="button"
                onClick={() => setIsSandbox(false)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  !isSandbox
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-white shadow-sm'
                    : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <Cpu className="w-4 h-4 text-emerald-400" />
                  <span>{tr('Producción', 'Production')}</span>
                </div>
                <p className="text-[10px] text-zinc-400 mt-1">{tr('Para campañas vivas y media oficial', 'For live campaigns and official media')}</p>
              </button>
            </div>
          </div>

          {/* Selector de Monto */}
          <div className="space-y-2">
            <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
              {tr(
                `Monto a Recargar (Mínimo $${minTopupUsd.toFixed(2)} USD)`,
                `Top-up Amount (Minimum $${minTopupUsd.toFixed(2)} USD)`
              )}
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {PRESET_AMOUNTS.map(amt => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    setSelectedAmount(amt);
                    setCustomAmount('');
                  }}
                  className={`py-2 text-xs font-bold font-mono rounded-lg border transition-all ${
                    !customAmount && selectedAmount === amt
                      ? 'border-purple-500 bg-purple-500/20 text-purple-200'
                      : 'border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  ${amt}
                </button>
              ))}
            </div>

            <div className="pt-1.5">
              <input
                type="number"
                min="5"
                step="1"
                placeholder={tr('O ingresa un monto personalizado (ej. $15)', 'Or enter a custom amount (e.g. $15)')}
                value={customAmount}
                onChange={e => setCustomAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800 text-xs font-mono text-white placeholder-zinc-500 focus:outline-none focus:border-purple-500"
              />
            </div>
          </div>

          {/* Método de pago (sólo producción) */}
          {!isSandbox && (
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/50 p-1">
              <button
                type="button"
                onClick={() => setMethod('card')}
                className={`py-2 rounded-lg text-xs font-semibold transition-all ${
                  method === 'card' ? 'bg-purple-500/20 text-purple-200 border border-purple-500/40' : 'text-zinc-400'
                }`}
              >
                {tr('Tarjeta / Apple Pay', 'Card / Apple Pay')}
              </button>
              <button
                type="button"
                onClick={() => setMethod('crypto')}
                className={`py-2 rounded-lg text-xs font-semibold transition-all ${
                  method === 'crypto' ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40' : 'text-zinc-400'
                }`}
              >
                {tr('USDC (transferencia)', 'USDC (transfer)')}
              </button>
            </div>
          )}

          {/* Tarjeta: thirdweb Checkout (convierte a USDC en Base a la treasury) */}
          {!isSandbox && method === 'card' && (
            <div className="space-y-2">
              {treasury?.treasury ? (
                <CreditCheckout
                  amountUsd={isValidAmount ? activeAmount : minTopupUsd}
                  treasury={treasury.treasury}
                  onTransaction={(hash, paymentId) => {
                    setTxHash(hash);
                    void submitDeposit({
                      txHash: hash,
                      rail: 'card',
                      note: paymentId ? `thirdweb:${paymentId}` : undefined,
                    });
                  }}
                  onError={(message) => setStatus({ ok: false, message })}
                />
              ) : (
                <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                  {tr(
                    'Tesorería no configurada en el servidor: la recarga con tarjeta está deshabilitada.',
                    'Treasury not configured on the server: card top-up is disabled.'
                  )}
                </p>
              )}
              <p className="text-[10px] leading-relaxed text-zinc-500">
                {tr('El pago se convierte a', 'The payment is converted to')} <strong>{tr('USDC en Base', 'USDC on Base')}</strong>{' '}
                {tr(
                  'y llega a la treasury. Acreditamos el importe que se verifica on-chain; un administrador lo autoriza.',
                  'and reaches the treasury. We credit the amount verified on-chain; an administrator authorizes it.'
                )}
              </p>
            </div>
          )}

          {/* Cripto: transferencia manual + txHash */}
          {!isSandbox && method === 'crypto' && (
            <div className="space-y-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
              <p className="text-[11px] leading-relaxed text-emerald-200">
                {tr('Transfiere', 'Transfer')}{' '}
                <strong>${isValidAmount ? activeAmount.toFixed(2) : '0.00'} USDC</strong>{' '}
                {tr('en Base a la wallet de tesorería y pega el hash:', 'on Base to the treasury wallet and paste the hash:')}
              </p>
              <p className="break-all rounded-lg bg-zinc-950/70 border border-emerald-500/20 px-2 py-1.5 font-mono text-[10px] text-emerald-100">
                {treasury?.treasury ?? tr('Tesorería no configurada — contacta a soporte', 'Treasury not configured — contact support')}
              </p>
              <input
                value={txHash}
                onChange={(e) => setTxHash(e.target.value)}
                placeholder={tr('0x… (txHash del pago)', '0x… (payment txHash)')}
                spellCheck={false}
                className={`w-full px-3 py-2 rounded-lg bg-zinc-950/80 border font-mono text-[11px] text-white placeholder-zinc-600 focus:outline-none ${
                  txHash && !/^0x[a-fA-F0-9]{64}$/.test(txHash.trim())
                    ? 'border-rose-500/60'
                    : 'border-zinc-800 focus:border-emerald-500/60'
                }`}
              />
              <p className="text-[10px] leading-relaxed text-emerald-200/60">
                {tr(
                  'El saldo se acredita cuando el pago se verifica on-chain. Un txHash sólo puede usarse una vez.',
                  'The balance is credited when the payment is verified on-chain. A txHash can only be used once.'
                )}
              </p>
            </div>
          )}

          {/* Resumen de Cómputo Estimado */}
          <div className="p-3.5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">{tr('Total a Pagar:', 'Total to Pay:')}</span>
              <strong className="text-white font-mono text-sm">${isValidAmount ? activeAmount.toFixed(2) : '0.00'} USD</strong>
            </div>
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>{tr('Capacidad Estimada (~$0.027/img):', 'Estimated Capacity (~$0.027/img):')}</span>
              <span className="font-mono text-purple-300 font-medium">
                ~{isValidAmount ? Math.floor(activeAmount / 0.027) : 0} {tr('imágenes', 'images')}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-zinc-500 font-mono">
              <span>{tr('Garantía Serverless:', 'Serverless Guarantee:')}</span>
              <span className="text-emerald-400">{tr('Scale-to-Zero Activo', 'Scale-to-Zero Active')}</span>
            </div>
          </div>

          {/* Feedback Status */}
          {status && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                status.ok
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                  : 'bg-red-500/10 border-red-500/20 text-red-300'
              }`}
            >
              {status.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              )}
              <span>{status.message}</span>
            </div>
          )}

          {/* Action Button */}
          <Button
            disabled={!isValidAmount || processing}
            onClick={() => void submitDeposit()}
            className="w-full py-5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-medium rounded-xl shadow-lg shadow-purple-900/20 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {processing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                {tr('Procesando con Thirdweb Pay...', 'Processing with Thirdweb Pay...')}
              </>
            ) : (
              <>
                <CreditCard className="w-4 h-4" />
                {isSandbox
                  ? tr(
                      `Acreditar saldo de prueba ($${isValidAmount ? activeAmount.toFixed(2) : '0.00'})`,
                      `Credit test balance ($${isValidAmount ? activeAmount.toFixed(2) : '0.00'})`
                    )
                  : tr(
                      `Verificar pago y acreditar ($${isValidAmount ? activeAmount.toFixed(2) : '0.00'})`,
                      `Verify payment and credit ($${isValidAmount ? activeAmount.toFixed(2) : '0.00'})`
                    )}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CreditCheckout } from '@/components/payments/CreditCheckout';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

/**
 * Pago del PLAN mensual (acceso a los productos). Separado de los créditos.
 * Reutiliza el mismo checkout (thirdweb → USDC a treasury); el servidor
 * verifica on-chain y extiende 30 días.
 */
export function SubscriptionCheckout({
  tenantId,
  amountUsd,
  treasury,
}: {
  tenantId: string;
  amountUsd: number;
  treasury: string | null;
}) {
  const router = useRouter();
  const { tr } = usePortalI18n();
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [processing, setProcessing] = useState(false);

  if (!amountUsd || amountUsd <= 0) {
    return (
      <p className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs text-zinc-400">
        {tr(
          'Tu plan no tiene importe configurado. Contacta a soporte para fijar el precio de tus productos.',
          'Your plan has no configured amount. Contact support to set the price of your products.'
        )}
      </p>
    );
  }

  if (!treasury) {
    return (
      <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
        {tr(
          'El servidor no tiene wallet de tesorería configurada; el pago del plan está deshabilitado.',
          'The server has no treasury wallet configured; plan payment is disabled.'
        )}
      </p>
    );
  }

  const submit = async (txHash: string) => {
    setProcessing(true);
    setStatus(null);
    try {
      const res = await fetch('/api/v1/hermes/billing/subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId, txHash, chainId: 8453 }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setStatus({
          ok: true,
          message: data.alreadyPaid
            ? tr('Ese pago ya estaba registrado. Tu plan sigue activo.', 'That payment was already recorded. Your plan remains active.')
            : data.activatedPlan
              ? tr(
                  `Plan pagado y plan ${String(data.activatedPlan)} activado. Activo hasta ${new Date(data.plan.currentPeriodEnd).toLocaleDateString('es')}.`,
                  `Plan paid and ${String(data.activatedPlan)} plan activated. Active until ${new Date(data.plan.currentPeriodEnd).toLocaleDateString('en-US')}.`
                )
              : tr(
                  `Plan pagado. Activo hasta ${new Date(data.plan.currentPeriodEnd).toLocaleDateString('es')}.`,
                  `Plan paid. Active until ${new Date(data.plan.currentPeriodEnd).toLocaleDateString('en-US')}.`
                ),
        });
        router.refresh();
      } else {
        setStatus({ ok: false, message: data.error ?? tr('No se pudo registrar el pago del plan.', 'The plan payment could not be recorded.') });
      }
    } catch (error: unknown) {
      setStatus({ ok: false, message: error instanceof Error ? error.message : tr('Error de conexión.', 'Connection error.') });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-3">
      <CreditCheckout
        amountUsd={amountUsd}
        treasury={treasury}
        title={tr("Pandora's — Plan mensual", "Pandora's — Monthly plan")}
        description={tr(
          `Plan mensual (${amountUsd.toFixed(2)} USD): acceso a tus productos instalados`,
          `Monthly plan (${amountUsd.toFixed(2)} USD): access to your installed products`
        )}
        onTransaction={(hash) => void submit(hash)}
        onError={(message) => setStatus({ ok: false, message })}
      />
      {processing && <p className="text-xs text-zinc-400">{tr('Verificando el pago on-chain…', 'Verifying the on-chain payment…')}</p>}
      {status && (
        <p
          className={`rounded-xl border p-3 text-xs ${
            status.ok
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
          }`}
        >
          {status.message}
        </p>
      )}
      <p className="text-[10px] text-zinc-500">
        {tr(
          'El pago del plan es independiente del saldo de créditos de media.',
          'Plan payment is independent of your media credits balance.'
        )}
      </p>
    </div>
  );
}

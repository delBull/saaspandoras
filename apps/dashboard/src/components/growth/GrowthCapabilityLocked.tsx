import React from 'react';
import Link from 'next/link';
import { Lock, ArrowRight, ShieldCheck } from 'lucide-react';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';

interface GrowthCapabilityLockedProps {
  organizationSlug: string;
  capabilityLabel: string;
  planTier: string;
}

export async function GrowthCapabilityLocked({
  organizationSlug,
  capabilityLabel,
  planTier,
}: GrowthCapabilityLockedProps) {
  const locale = await resolvePortalLocale(organizationSlug);

  return (
    <div className="w-full max-w-2xl mx-auto p-4 sm:p-6 md:p-10">
      <div className="rounded-3xl border border-amber-500/20 bg-[#0C0C12] p-6 sm:p-10 text-center space-y-5 shadow-2xl">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-300">
          <Lock className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <p className="text-[10px] font-mono uppercase tracking-widest text-amber-300/80">
            {pickPortalCopy(locale, 'Módulo bloqueado por plan', 'Module locked by plan')}
          </p>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            {capabilityLabel}
          </h1>
          <p className="text-sm text-zinc-400 max-w-lg mx-auto leading-relaxed">
            {pickPortalCopy(
              locale,
              `El módulo "${capabilityLabel}" no está habilitado en el plan actual (${planTier}). La ruta directa también está protegida por el servidor; no se cargó ningún dato del tenant.`,
              `The "${capabilityLabel}" module is not enabled in the current plan (${planTier}). The direct URL is protected server-side too; no tenant data was loaded.`,
            )}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href={`/portal/${organizationSlug}/billing`}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-black hover:bg-amber-400 transition-colors"
          >
            {pickPortalCopy(locale, 'Ver planes y facturación', 'View plans & billing')}
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href={`/growth-os/organizations/${organizationSlug}`}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-5 py-2.5 text-sm font-semibold text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            {pickPortalCopy(locale, 'Volver al Growth OS', 'Back to Growth OS')}
          </Link>
        </div>
      </div>
    </div>
  );
}

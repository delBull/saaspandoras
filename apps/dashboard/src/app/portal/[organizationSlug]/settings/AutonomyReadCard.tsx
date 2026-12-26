import { Mail, ShieldCheck } from 'lucide-react';
import { resolveAutonomy } from '@/lib/governance/autonomy';
import { resolveEmailIdentity } from '@/lib/email/identity';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';

/**
 * Resumen de autonomía y remitente del tenant en su portal.
 *
 * Es **sólo lectura** a propósito: cambiar la autonomía es una mutación de
 * gobernanza que autoriza el operador (SUPER_ADMIN) desde el Governance Center.
 * El tenant la ve para saber qué puede hacer su Hermes y desde qué dirección
 * le escribe.
 */

const PRESET_LABEL: Record<string, { es: string; en: string }> = {
  strict: {
    es: 'Estricto · todo lo externo pide aprobación',
    en: 'Strict · everything external requires approval',
  },
  balanced: {
    es: 'Equilibrado · lo externo pide aprobación',
    en: 'Balanced · external actions require approval',
  },
  auto_low_risk: {
    es: 'Bajo riesgo · sólo lo irreversible pide aprobación',
    en: 'Low risk · only irreversible actions require approval',
  },
};

export default async function AutonomyReadCard({
  organizationSlug,
}: {
  organizationSlug: string;
}) {
  const [autonomy, emailIdentity] = await Promise.all([
    resolveAutonomy(organizationSlug),
    resolveEmailIdentity(organizationSlug),
  ]);
  const locale = await resolvePortalLocale(organizationSlug);
  const copy = (es: string, en: string) => pickPortalCopy(locale, es, en);

  const preset = PRESET_LABEL[autonomy.preset];
  const presetLabel = preset ? copy(preset.es, preset.en) : autonomy.preset;
  const isDefault = autonomy.source !== 'tenant';

  return (
    <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.02] p-6 space-y-4">
      <div>
        <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-amber-400" />
          {copy('Autonomía de Hermes', 'Hermes Autonomy')}
        </h2>
        <p className="text-xs text-zinc-400 mt-1">
          {copy(
            'Qué puede hacer tu agente sin pedir aprobación. La cambia el operador; tu portal sólo la muestra.',
            'What your agent can do without asking for approval. The operator changes it; your portal only displays it.',
          )}
        </p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-black/30 p-4 font-mono space-y-1">
        <p className="text-[10px] font-bold tracking-wider text-zinc-500 uppercase">{copy('Nivel actual', 'Current level')}</p>
        <p className="text-sm text-zinc-100">{presetLabel}</p>
        <p className="text-[11px] text-zinc-500">
          {isDefault
            ? copy('aplicado por omisión (sin preset declarado)', 'applied by default (no declared preset)')
            : copy('declarado por el operador', 'declared by the operator')}
        </p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-black/30 p-4 font-mono space-y-1">
        <p className="text-[10px] font-bold tracking-wider text-zinc-500 uppercase flex items-center gap-2">
          <Mail className="w-3.5 h-3.5" />
          {copy('Remitente de correo', 'Email sender')}
        </p>
        <p className="text-xs text-zinc-200 break-all">{emailIdentity.from}</p>
        <p className="text-[11px] text-zinc-500">
          {emailIdentity.status === 'VERIFIED'
            ? copy('verificado sobre un dominio autorizado', 'verified on an authorized domain')
            : copy(
                `no configurado · ${emailIdentity.note ?? 'sin detalle'}`,
                `not configured · ${emailIdentity.note ?? 'no detail'}`,
              )}
        </p>
      </div>
    </section>
  );
}

import { Mail, ShieldCheck } from 'lucide-react';
import { resolveAutonomy } from '@/lib/governance/autonomy';
import { resolveEmailIdentity } from '@/lib/email/identity';

/**
 * Resumen de autonomía y remitente del tenant en su portal.
 *
 * Es **sólo lectura** a propósito: cambiar la autonomía es una mutación de
 * gobernanza que autoriza el operador (SUPER_ADMIN) desde el Governance Center.
 * El tenant la ve para saber qué puede hacer su Hermes y desde qué dirección
 * le escribe.
 */

const PRESET_LABEL: Record<string, string> = {
  strict: 'Estricto · todo lo externo pide aprobación',
  balanced: 'Equilibrado · lo externo pide aprobación',
  auto_low_risk: 'Bajo riesgo · sólo lo irreversible pide aprobación',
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

  const presetLabel = PRESET_LABEL[autonomy.preset] ?? autonomy.preset;
  const isDefault = autonomy.source !== 'tenant';

  return (
    <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.02] p-6 space-y-4">
      <div>
        <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-amber-400" />
          Autonomía de Hermes
        </h2>
        <p className="text-xs text-zinc-400 mt-1">
          Qué puede hacer tu agente sin pedir aprobación. La cambia el operador; tu portal
          sólo la muestra.
        </p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-black/30 p-4 font-mono space-y-1">
        <p className="text-[10px] font-bold tracking-wider text-zinc-500 uppercase">Nivel actual</p>
        <p className="text-sm text-zinc-100">{presetLabel}</p>
        <p className="text-[11px] text-zinc-500">
          {isDefault
            ? 'aplicado por omisión (sin preset declarado)'
            : 'declarado por el operador'}
        </p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-black/30 p-4 font-mono space-y-1">
        <p className="text-[10px] font-bold tracking-wider text-zinc-500 uppercase flex items-center gap-2">
          <Mail className="w-3.5 h-3.5" />
          Remitente de correo
        </p>
        <p className="text-xs text-zinc-200 break-all">{emailIdentity.from}</p>
        <p className="text-[11px] text-zinc-500">
          {emailIdentity.status === 'VERIFIED'
            ? 'verificado sobre un dominio autorizado'
            : `no configurado · ${emailIdentity.note ?? 'sin detalle'}`}
        </p>
      </div>
    </section>
  );
}

import Link from 'next/link';
import { redirect } from 'next/navigation';
import { resolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { checkGrowthPageAccess } from '@/lib/growth/page-gate';
import { GrowthCapabilityLocked } from '@/components/growth/GrowthCapabilityLocked';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';

export const dynamic = 'force-dynamic';

/**
 * Growth · Campañas (vista del tenant).
 *
 * Antes montaba `MarketingDashboard`, que es el panel del **operador de
 * plataforma**: su server action exige wallet admin (`isAdmin(session.address)`),
 * y además `marketing_campaigns` no está separado por organización. En el portal
 * de un tenant eso no puede funcionar —de hecho lanzaba una excepción de servidor—
 * y, si se autorizara, mostraría datos de la plataforma.
 *
 * Así que aquí se ofrece lo que sí es del tenant: su email marketing y su
 * pipeline. La vista de campañas globales sigue viviendo en /admin/marketing.
 */
export default async function TenantMarketingPage({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}) {
  const { organizationSlug } = await params;
  const locale = await resolvePortalLocale(organizationSlug);

  try {
    await resolvePortalContext(organizationSlug);
  } catch (err: any) {
    const code = err?.code;
    if (code === 'NO_SESSION' || code === 'INVALID_SESSION') {
      redirect(`/portal/login?return=/growth-os/organizations/${organizationSlug}/growth/marketing`);
    }
    redirect(`/portal/unauthorized?reason=${encodeURIComponent(code ?? 'UNKNOWN')}`);
  }

  const gate = await checkGrowthPageAccess(organizationSlug, 'growth.email');
  if (gate.status === 'locked') {
    return <GrowthCapabilityLocked organizationSlug={organizationSlug} capabilityLabel={gate.capabilityLabel} planTier={gate.planTier} />;
  }
  if (gate.status !== 'allowed') {
    return (
      <div className="mx-auto max-w-xl p-10 text-center">
        <h1 className="text-lg font-bold text-white">{pickPortalCopy(locale, 'Sin acceso a esta organización', 'No access to this organization')}</h1>
        <p className="mt-2 text-sm text-zinc-400">{pickPortalCopy(locale, 'Tu sesión no tiene acceso a', 'Your session does not have access to')} <span className="font-mono">{organizationSlug}</span>.</p>
      </div>
    );
  }

  const sections = [
    {
      href: `/growth-os/organizations/${organizationSlug}/smav`,
      title: pickPortalCopy(locale, 'SMAV · Diagnóstico', 'SMAV · Diagnosis'),
      description: pickPortalCopy(locale, 'Cuéntanos de tu negocio, responde solicitudes de datos y recibe resultados de crecimiento y visibilidad.', 'Tell us about your business, answer data requests and receive growth and visibility results.'),
    },
    {
      href: `/growth-os/organizations/${organizationSlug}/email`,
      title: pickPortalCopy(locale, 'Email Marketing', 'Email Marketing'),
      description: pickPortalCopy(locale, 'Campañas de email del tenant: crear, revisar y programar (requiere aprobación).', 'Tenant email campaigns: create, review and schedule (requires approval).'),
    },
    {
      href: `/growth-os/organizations/${organizationSlug}/pipeline`,
      title: pickPortalCopy(locale, 'Pipeline & CRM', 'Pipeline & CRM'),
      description: pickPortalCopy(locale, 'Prospectos, etapa y valor estimado. Ahí se registra un lead manual.', 'Prospects, stage and estimated value. Register a manual lead there.'),
    },
    {
      href: `/growth-os/organizations/${organizationSlug}/approvals`,
      title: pickPortalCopy(locale, 'Aprobaciones', 'Approvals'),
      description: pickPortalCopy(locale, 'Lo que el equipo propone y espera tu autorización para publicarse.', 'What the team proposes and awaits your authorization to publish.'),
    },
  ];

  return (
    <div className="p-6 md:p-8 space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl md:text-4xl font-black tracking-tighter text-white">{pickPortalCopy(locale, 'Growth · Campañas', 'Growth · Campaigns')}</h1>
        <p className="text-zinc-400 text-lg max-w-2xl">
          {pickPortalCopy(locale, 'Tu espacio de crecimiento: campañas de email, prospectos y lo que espera aprobación.', 'Your growth workspace: email campaigns, prospects and what awaits approval.')}
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {sections.map((section) => (
          <Link
            key={section.href}
            href={section.href}
            className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 transition-colors hover:border-white/20 hover:bg-white/[0.04]"
          >
            <p className="text-sm font-semibold text-white">{section.title}</p>
            <p className="mt-2 text-[12px] leading-relaxed text-zinc-400">{section.description}</p>
          </Link>
        ))}
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
        <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">{pickPortalCopy(locale, 'Nota operativa', 'Operational note')}</p>
        <p className="mt-2 max-w-3xl text-[12px] leading-relaxed text-zinc-400">
          {pickPortalCopy(locale, 'El panel de campañas globales (ejecuciones, disparadores y métricas de plataforma) es del operador y vive en el área de administración. En tu espacio no se muestra: sus datos no están separados por organización y verlos aquí mezclaría información de otros tenants.', 'The global campaigns panel (executions, triggers and platform metrics) belongs to the operator and lives in the admin area. It is not shown in your workspace: its data is not separated by organization and viewing it here would mix information from other tenants.')}
        </p>
      </div>
    </div>
  );
}

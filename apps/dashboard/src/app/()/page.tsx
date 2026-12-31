import React from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ConsumerHomePage } from '@/components/consumer-home/ConsumerHomePage';
import { tryResolvePortalContext, getTenantOnboardingStage } from '@/lib/portal/resolve-portal-context';
import { db } from '@saasfly/db-core';
import { projects, daoMembers } from '@saasfly/db-core';
import { eq, ilike } from "@saasfly/db-core";

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams?: Promise<{ view?: string; slug?: string }>;
}

async function getDefaultTenantForWallet(wallet: string): Promise<string | null> {
  if (!wallet) return null;
  try {
    // Check if wallet is owner
    const owned = await db.select({ slug: projects.slug })
      .from(projects)
      .where(ilike(projects.applicantWalletAddress, wallet))
      .limit(1);
    if (owned[0]) return owned[0].slug;

    // Check if wallet is DAO member
    const member = await db.select({ slug: projects.slug })
      .from(daoMembers)
      .innerJoin(projects, eq(daoMembers.projectId, projects.id))
      .where(ilike(daoMembers.wallet, wallet))
      .limit(1);
    if (member[0]) return member[0].slug;
  } catch (err) {
    console.warn('[getDefaultTenantForWallet] Error:', err);
  }
  return null;
}

export default async function RootDashboardPage({ searchParams }: PageProps) {
  const [params, headerList] = await Promise.all([
    searchParams ? searchParams : Promise.resolve({} as { view?: string; slug?: string }),
    headers(),
  ]);

  const host = headerList.get('x-forwarded-host') || headerList.get('host') || '';
  const isDashHost = host.startsWith('dash.') || host.startsWith('staging.dash.');

  // 2. Fetch auth state (necesario antes de resolver el tenant: la wallet
  //    verificada manda sobre cookies viejas de otro tenant).
  const { getAuth, isAdmin } = await import('@saasfly/auth-sdk');
  const authResult = await getAuth(headerList).catch(() => ({ session: null }));

  // 🛡️ Fail-closed: callerWallet SOLO de sesión criptográficamente verificada
  const callerWallet =
    (authResult as any).session?.address?.toLowerCase() || null;

  const userIsAdmin = callerWallet ? await isAdmin(callerWallet) : false;

  // 1. Resolve explicit slug from URL, owned tenant, portal session or cookies
  const explicitParam = typeof params.slug === 'string' ? params.slug.trim() : '';
  let portalSessionSlug: string | undefined;
  let cookieSlug: string | undefined;

  try {
    const cookieStore = await cookies();
    // `snarai_project_slug` era una cookie legacy de S'Narai: no debe decidir
    // el tenant por defecto del dashboard.
    cookieSlug =
      cookieStore.get('pd_current_tenant')?.value ||
      cookieStore.get('portal_slug')?.value ||
      undefined;

    // Check if user has an active portal session cookie (Hermes/Magic Link user)
    const portalSession = cookieStore.get('pandoras_portal_session')?.value;
    if (portalSession) {
      const { validatePortalSession } = await import('@saasfly/shared');
      const session = await validatePortalSession(portalSession);
      if (session?.projectId) {
        const { OrganizationSDK } = await import('@saasfly/shared');
        const org = await OrganizationSDK.resolve(session.projectId, session.product as any).catch(() => null);
        if (org?.slug) {
          portalSessionSlug = org.slug;
        }
      }
    }
  } catch (err) { }

  const ownedTenant =
    callerWallet ? (await getDefaultTenantForWallet(callerWallet)) || undefined : undefined;

  // 3. Resolve final target slug dynamically:
  //    URL explícita > tenant propia de la wallet verificada > sesión de portal > cookie.
  const resolvedSlug = explicitParam || ownedTenant || portalSessionSlug || cookieSlug;

  // 4. Si se accede vía app.pandoras.finance o vista consumidor:
  //    Si hay tenant resuelto -> canalizar al Tenant Passport B2C
  //    Si no hay tenant resuelto -> renderizar ConsumerHomePage
  if (host.startsWith('app.') || params.view === 'consumer') {
    // app.pandoras.finance es el marketplace público de Agora. Sólo un slug
    // explícito en la URL navega al portal de ese tenant.
    if (explicitParam) {
      redirect(`/portal/${explicitParam}/overview`);
    }
    return <ConsumerHomePage />;
  }

  // 5. If absolutely no slug can be resolved, they have no tenant.
  if (!resolvedSlug) {
    if (callerWallet) {
      // Authenticated but no tenant -> send to onboarding
      redirect('/onboarding');
    } else {
      // Not authenticated -> dash.* uses its own auth gate; other hosts keep /accessv2 protection
      redirect(isDashHost ? '/auth' : '/accessv2');
    }
  }

  // 5. Try to resolve the portal context for the resolved slug
  const context = await tryResolvePortalContext(resolvedSlug);

  if (!context) {
    redirect(isDashHost ? '/auth' : `/accessv2?return=/ecosystem/${resolvedSlug}`);
  }

  try {
    const stage = await getTenantOnboardingStage(context, resolvedSlug);
    if (stage && stage !== 'completed' && !userIsAdmin) {
      redirect('/onboarding');
    }
  } catch (err) {
    console.warn('[RootDashboardPage] Onboarding check failed:', err);
  }

  redirect(`/ecosystem/${resolvedSlug}`);
}

import { NextResponse } from 'next/server';
import { validatePortalSession } from '@saasfly/shared';
import { OrganizationSDK } from '@saasfly/shared';
import { CognitiveContextBuilder } from '@saasfly/hermes-core';

export async function GET(request: Request) {
  try {
    // 1. Token desde cookie httpOnly (fuente canónica) o Authorization Bearer.
    const cookieHeader = request.headers.get('cookie') || '';
    const cookieMatch = cookieHeader.match(/(?:^|;\s*)pandoras_portal_session=([^;]+)/);
    const cookieToken = cookieMatch?.[1] ? decodeURIComponent(cookieMatch[1]) : '';
    const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim() || '';
    const sessionToken = cookieToken || bearerToken;

    let session: any = null;
    const fallbackProduct = 'HERMES';

    if (sessionToken && sessionToken !== 'null' && sessionToken !== 'undefined') {
      session = await validatePortalSession(sessionToken);
    }

    if (!session) {
      // 2. Fallback: wallet SOLO desde JWT verificado (nunca header/cookie wallet).
      try {
        const { getAuth } = await import('@saasfly/auth-sdk');
        const auth = await getAuth(request.headers);
        const wallet = auth.isVerified ? auth.session?.address?.toLowerCase() : null;
        if (wallet) {
          const { getTenantsForWallet } = await import('@saasfly/hermes-core');
          const tenants = await getTenantsForWallet(wallet);
          const firstTenant = tenants[0];
          if (firstTenant) {
            session = {
              projectId: firstTenant.organizationId,
              product: fallbackProduct,
              isTrial: false,
            };
          }
        }
      } catch {}
    }

    if (!session) {
      return NextResponse.json({ error: 'Invalid or expired session and no authorized wallet found' }, { status: 401 });
    }

    const organization = await OrganizationSDK.resolve(session.projectId, session.product as any);
    const intelligenceScores = await CognitiveContextBuilder.getIntelligenceScores(session.projectId.toString());

    // Check if tenant has active facts in hermes_knowledge (e.g. newly provisioned tenant without injected info)
    let activeFactsCount = 0;
    try {
      const { db } = await import('@/db');
      const { hermesKnowledge } = await import('@/db/schema');
      const { eq, or } = await import('drizzle-orm');
      
      const orgId = organization?.organizationId || session.projectId.toString();
      const orgSlug = organization?.slug || '';
      
      const facts = await db
        .select()
        .from(hermesKnowledge)
        .where(
          or(
            eq(hermesKnowledge.organizationId, orgId),
            eq(hermesKnowledge.organizationId, orgSlug)
          )
        );
      activeFactsCount = facts.length;
    } catch {
      // Fallback
    }

    const needsOnboarding = activeFactsCount === 0;

    return NextResponse.json({ 
      organization, 
      intelligenceScores,
      activeFactsCount,
      needsOnboarding 
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to fetch session' }, { status: 500 });
  }
}

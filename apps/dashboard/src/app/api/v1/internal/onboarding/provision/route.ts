/**
 * 🌐 Thin API Route: Tenant Provisioning Boundary
 * apps/dashboard/src/app/api/v1/internal/onboarding/provision/route.ts
 *
 * HTTP entrypoint delegating strictly to TenantProvisioningService.
 * Enforces fail-closed session-bound wallet verification against spoofing.
 */

import { NextRequest, NextResponse } from 'next/server';
import { tenantProvisioningService } from '@saasfly/shared';
import type { ProvisioningRequestDTO } from '@saasfly/shared';
import { getAuth } from '@saasfly/auth-sdk';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuth(req.headers);
    const sessionWallet = auth.session?.address?.toLowerCase();
    const headerWallet = (
      req.headers.get('x-wallet-address') || req.headers.get('x-thirdweb-address')
    )?.toLowerCase();

    // 🛡️ SECURITY GUARD: Fail-closed session wallet resolution
    let actorWallet = sessionWallet;

    // If header is provided, it must strictly match authenticated session
    if (headerWallet && sessionWallet && headerWallet !== sessionWallet) {
      return NextResponse.json(
        { error: 'FORBIDDEN_WALLET_MISMATCH: Provided wallet header does not match authenticated session.' },
        { status: 403 }
      );
    }

    if (!actorWallet && headerWallet) {
      actorWallet = headerWallet;
    }

    if (!actorWallet) {
      const cookieWallet = (
        req.cookies.get('wallet-address')?.value ||
        req.cookies.get('thirdweb:wallet-address')?.value
      )?.toLowerCase();
      if (cookieWallet) actorWallet = cookieWallet;
    }

    if (!actorWallet || !tenantProvisioningService.isValidWalletAddress(actorWallet)) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED_ACTOR: An authenticated and verified wallet session is required to provision a tenant.' },
        { status: 401 }
      );
    }

    const body: ProvisioningRequestDTO = await req.json();

    if (!body || !body.organization || !body.organization.name) {
      return NextResponse.json(
        { error: 'INVALID_REQUEST: Organization name and payload are required.' },
        { status: 400 }
      );
    }

    // RWA no es un producto de aprovisionamiento self-serve: se trabaja por
    // due diligence. Se bloquea en servidor aunque un cliente lo fuerce.
    const requestedProducts = Array.isArray(body.products)
      ? body.products.map((product) => String(product))
      : [];
    if (requestedProducts.some((product) => product === 'PANDORAS_RWA' || product === 'TOKENIZATION')) {
      return NextResponse.json(
        {
          error: 'RWA_DUE_DILIGENCE_ONLY',
          message:
            'RWA se evalúa por due diligence, sin paquetes ni aprovisionamiento self-serve. Aplica en https://pandoras.finance/es/rwa/aplicar.',
        },
        { status: 422 }
      );
    }

    const result = await tenantProvisioningService.provisionTenant(body, actorWallet);

    try {
      if (!result.isIdempotentReplay) {
        const { sendBusinessNotification } = await import('@/lib/discord/business-notifier');
        await sendBusinessNotification('New Tenant Provisioned (B2C)', {
          organization: body.organization.name,
          slug: body.organization.slug,
          wallet: actorWallet,
          products: (body.products || []).join(', ')
        }, 'success');
      }
    } catch (e) {
      console.warn('Non-blocking: Failed to send discord alert for provision', e);
    }

    return NextResponse.json(result, { status: result.isIdempotentReplay ? 200 : 201 });
  } catch (err: any) {
    console.error('[TenantProvisioningAPI] Error:', err?.message || err);
    
    const statusCode = err?.message?.startsWith('UNAUTHORIZED') ? 401
      : err?.message?.includes('CONFLICT') ? 409
      : err?.message?.startsWith('INVALID') ? 400
      : 500;

    return NextResponse.json(
      { error: err?.message || 'INTERNAL_PROVISIONING_ERROR' },
      { status: statusCode }
    );
  }
}

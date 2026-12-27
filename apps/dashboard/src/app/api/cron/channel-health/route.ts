import { NextResponse } from 'next/server';
import { tenantChannelService } from '@saasfly/hermes-core';
import {
  migrateLegacyChannelsFromEnv,
  provisionPlatformNewsletterChannels,
  verifyTenantChannel,
} from '@/lib/platform/tenant-channels';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * GET /api/cron/channel-health
 *
 * Verificación periódica de canales sociales cifrados (CONNECTED):
 * - credencial válida → CONNECTED + lastVerifiedAt,
 * - proveedor la rechaza (401/190) → NEEDS_REAUTH visible en Developer Hub,
 * - proveedor caído → no degrada el estado (se cuenta como UNAVAILABLE).
 *
 * Auth fail-closed con `Authorization: Bearer $CRON_SECRET`. `?dry=1` lista
 * los canales que se revisarían sin llamar al proveedor.
 */
export async function GET(req: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return NextResponse.json({ ok: false, error: 'CRON_SECRET_NOT_CONFIGURED' }, { status: 503 });
  }
  if (req.headers.get('authorization') !== `Bearer ${expected}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const url = new URL(req.url);
    const dryRun = url.searchParams.get('dry') === '1';
    const rawLimit = Number(url.searchParams.get('limit'));
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(50, Math.floor(rawLimit)) : 20;

    let legacy: Array<{
      integrationId: string;
      channel: string;
      tenantSlug: string;
      migrated: boolean;
      reason?: string;
    }> = [];
    if (dryRun) {
      const legacyRows = await tenantChannelService.listLegacyChannelsForMigration(limit);
      legacy = legacyRows.map((row) => ({
        integrationId: row.id,
        channel: row.channel,
        tenantSlug: '',
        migrated: false,
        reason: 'DRY_RUN',
      }));
    } else {
      legacy = await migrateLegacyChannelsFromEnv(limit);
    }

    let newsletterChannels: Array<{ slug: string; created: boolean; integrationId?: string; reason?: string }> = [];
    if (!dryRun) {
      try {
        newsletterChannels = await provisionPlatformNewsletterChannels();
      } catch (error) {
        console.error(
          '[cron/channel-health] No se pudieron provisionar canales Newsletter:',
          error instanceof Error ? error.message : error,
        );
      }
    }

    const channels = await tenantChannelService.listVerifiableChannels(limit);
    let verified = 0;
    let needsReauth = 0;
    let unavailable = 0;
    const results: Array<{ id: string; channel: string; result: string }> = [];

    if (dryRun) {
      for (const item of channels) {
        results.push({ id: item.id, channel: item.channel, result: 'SKIPPED_DRY' });
      }
    } else {
      for (const item of channels) {
        try {
          const outcome = await verifyTenantChannel({
            canonicalOrgId: item.tenantId,
            integrationId: item.id,
          });
          if (outcome.ok) {
            verified += 1;
            results.push({ id: item.id, channel: item.channel, result: 'CONNECTED' });
          } else {
            needsReauth += 1;
            results.push({ id: item.id, channel: item.channel, result: 'NEEDS_REAUTH' });
          }
        } catch (error) {
          unavailable += 1;
          results.push({ id: item.id, channel: item.channel, result: 'UNAVAILABLE' });
          console.error(
            '[cron/channel-health] verificación falló:',
            error instanceof Error ? error.message : error,
          );
        }
      }
    }

    const legacyMigrated = legacy.filter((item) => item.migrated).length;
    const newsletterProvisioned = newsletterChannels.filter((item) => item.created).length;
    console.log(
      '[cron/channel-health]',
      JSON.stringify({
        dryRun,
        checked: channels.length,
        verified,
        needsReauth,
        unavailable,
        legacyMigrated,
        newsletterProvisioned,
        legacy: legacy.map((item) => ({
          integrationId: item.integrationId,
          channel: item.channel,
          tenantSlug: item.tenantSlug,
          migrated: item.migrated,
          reason: item.reason,
        })),
        newsletterChannels,
      }),
    );

    return NextResponse.json({
      ok: true,
      dryRun,
      checked: channels.length,
      verified,
      needsReauth,
      unavailable,
      legacyMigrated,
      newsletterProvisioned,
      legacy,
      newsletterChannels,
      results,
    });
  } catch (error) {
    console.error('[cron/channel-health] error:', error instanceof Error ? error.message : error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : 'error' },
      { status: 500 },
    );
  }
}

/**
 * Tenant Passport — Data Resolver (Fase 2: Real Sovereign Vault Wiring)
 *
 * Consulta autorizada server-side de activos, compras, membresías DAO,
 * utilidades y balances de recompensas reales desde Neon DB.
 *
 * Sigue FC-001, FC-006, FC-011:
 * - No inventa CIDs ni balances.
 * - Estados honestos ('available' | 'empty' | 'unavailable').
 */

import { db } from '@saasfly/db-core';
import {
  projects as projectsSchema,
  purchases as purchasesSchema,
  daoMembers as daoMembersSchema,
  userBalances as userBalancesSchema,
  marketingIdentities,
} from '@saasfly/db-core';
import { eq, and, desc, or, ilike } from '@saasfly/db-core';
import { ProgressionEngine, type Tier } from '../protocol-engine/progression';
import { pickPortalCopy, type PortalLocale } from '@/lib/i18n/portal';
import type {
  AssetBlock,
  PassportAsset,
  PerksBlock,
  PerkItem,
  RewardsBlock,
} from '@/components/tenant-passport/passport-view';

export interface TenantPassportData {
  assetBlock: AssetBlock;
  rewardsBlock: RewardsBlock;
  perksBlock: PerksBlock;
  userWallet: string | null;
}

export async function getTenantPassportData(
  organizationSlug: string,
  walletAddress?: string | null,
  locale: PortalLocale = 'es'
): Promise<TenantPassportData> {
  const normalizedWallet = walletAddress?.trim().toLowerCase() || null;
  const t = (es: string, en: string) => pickPortalCopy(locale, es, en);

  try {
    // 1. Obtener proyecto canónico por slug
    const [project] = await db
      .select()
      .from(projectsSchema)
      .where(
        or(
          eq(projectsSchema.slug, organizationSlug),
          ilike(projectsSchema.slug, organizationSlug)
        )
      )
      .limit(1);

    if (!project) {
      return {
        assetBlock: {
          state: 'unavailable',
          message: t('No pudimos localizar la información del proyecto para este tenant.', 'We could not locate the project information for this tenant.'),
        },
        rewardsBlock: {
          state: 'unavailable',
          message: t('Balance de recompensas no disponible.', 'Rewards balance is unavailable.'),
        },
        perksBlock: {
          state: 'unavailable',
          message: t('Catálogo de beneficios no disponible.', 'Benefits catalog is unavailable.'),
        },
        userWallet: normalizedWallet,
      };
    }

    // Si el usuario no tiene wallet conectada
    if (!normalizedWallet || !normalizedWallet.startsWith('0x')) {
      return {
        assetBlock: {
          state: 'empty',
          assets: [],
          message: t('Conecta tu wallet para consultar tus certificados y títulos de propiedad.', 'Connect your wallet to view your certificates and ownership titles.'),
        },
        rewardsBlock: {
          state: 'available',
          rewardsDisplay: '0.00 USDC',
          rewardsValue: 0,
          canClaim: false,
          votingPower: 0,
          message: t('Conecta tu wallet para consultar recompensas acumuladas.', 'Connect your wallet to view accumulated rewards.'),
        },
        perksBlock: resolvePerksFromConfig(project.w2eConfig, 0, locale),
        userWallet: null,
      };
    }

    // 2. Resolver identidad en purchases (dual lookup: marketingIdentities o wallet directa)
    let linkedUserId: string | null = null;
    try {
      const identity = await db.query.marketingIdentities.findFirst({
        where: eq(marketingIdentities.walletAddress, normalizedWallet),
      });
      linkedUserId = (identity as any)?.userId || (identity as any)?.linkedCoreUserId || null;
    } catch {
      // Ignorar error de marketingIdentities si no aplica
    }

    // 3. Consultas en paralelo para rendimiento
    const [userPurchases, daoMember, userBalance] = await Promise.all([
      db.query.purchases
        .findMany({
          where: and(
            eq(purchasesSchema.projectId, project.id),
            linkedUserId
              ? or(
                  eq(purchasesSchema.userId, linkedUserId),
                  eq(purchasesSchema.userId, normalizedWallet)
                )
              : eq(purchasesSchema.userId, normalizedWallet)
          ),
          orderBy: desc(purchasesSchema.createdAt),
        })
        .catch(() => []),

      db.query.daoMembers
        .findFirst({
          where: and(
            eq(daoMembersSchema.projectId, project.id),
            eq(daoMembersSchema.wallet, normalizedWallet)
          ),
        })
        .catch(() => null),

      db.query.userBalances
        .findFirst({
          where: eq(userBalancesSchema.walletAddress, normalizedWallet),
        })
        .catch(() => null),
    ]);

    // 4. Mapear activos
    const assets: PassportAsset[] = [];
    const tokenPrice = Number(project.tokenPriceUsd || 50) || 50;
    let totalUnits = 0;
    let totalValueUsd = 0;

    for (const p of userPurchases) {
      const amount = Number(p.amount) || 0;
      const units = Math.max(1, Math.floor(amount / tokenPrice));
      // Notarizado K25 SOLO con hash real del acuerdo — nunca un pseudo-hash derivado del id.
      const isCertified = p.status === 'completed' && Boolean(p.agreementHash);
      const isPending = p.status === 'on_hold' || p.status === 'processing';

      totalUnits += units;
      totalValueUsd += amount;

      const agreementId = p.agreementId || p.id;
      const agreementHash = p.agreementHash || null;
      const legalUrl = isCertified
        ? p.legalPortalUrl || `/legal/certificate/${agreementId}?project=${project.slug}&units=${units}`
        : null;

      assets.push({
        id: `purchase-${p.id}`,
        title: t(`Certificado de Adquisición #${agreementId.slice(0, 8)}`, `Acquisition Certificate #${agreementId.slice(0, 8)}`),
        kind: 'certificate',
        status: isCertified ? 'active' : isPending ? 'pending' : 'active',
        detail: t(`${units} ${units === 1 ? 'unidad' : 'unidades'} · $${amount.toLocaleString('es-MX')} USD`, `${units} ${units === 1 ? 'unit' : 'units'} · $${amount.toLocaleString('en-US')} USD`),
        cid: agreementHash,
        explorerUrl: legalUrl,
        units,
        amountUsd: amount,
        date: p.createdAt,
        agreementHash,
        legalPortalUrl: legalUrl,
        badge: isCertified ? t('Notarizado K25', 'Notarized K25') : isPending ? t('En Proceso', 'In Progress') : t('Confirmado', 'Confirmed'),
      });
    }

    // Membresía DAO si tiene voting power
    const votingPower = Number(daoMember?.votingPower || 0);
    if (daoMember && votingPower > 0) {
      assets.push({
        id: `dao-${project.id}-${normalizedWallet.slice(2, 8)}`,
        title: t('Membresía DAO & Poder de Voto', 'DAO Membership & Voting Power'),
        kind: 'membership',
        status: 'active',
        detail: t(`${votingPower.toLocaleString('es-MX')} Votos de Gobernanza Activos`, `${votingPower.toLocaleString('en-US')} Active Governance Votes`),
        votingPower,
        badge: t('Gobernanza', 'Governance'),
      });
    }

    // Título global consolidado si posee 2 o más certificados
    if (assets.filter((a) => a.kind === 'certificate').length > 1 && totalUnits > 0) {
      assets.unshift({
        id: `global-${project.id}-${normalizedWallet.slice(2, 8)}`,
        title: t('Título Global Consolidado', 'Consolidated Global Title'),
        kind: 'ownership',
        status: 'active',
        detail: t(`${totalUnits} unidades totales · $${totalValueUsd.toLocaleString('es-MX')} USD`, `${totalUnits} total units · $${totalValueUsd.toLocaleString('en-US')} USD`),
        units: totalUnits,
        amountUsd: totalValueUsd,
        legalPortalUrl: `/legal/certificate/global-${normalizedWallet}?project=${project.slug}&units=${totalUnits}`,
        explorerUrl: `/legal/certificate/global-${normalizedWallet}?project=${project.slug}&units=${totalUnits}`,
        badge: t('Consolidado', 'Consolidated'),
      });
    }

    const assetBlock: AssetBlock = {
      state: assets.length > 0 ? 'available' : 'empty',
      assets,
      totalUnits,
      totalValueUsd,
      message:
        assets.length === 0
          ? t('No se encontraron certificados ni participaciones activas para esta wallet en este tenant.', 'No active certificates or participations were found for this wallet in this tenant.')
          : undefined,
    };

    // 5. Recompensas (userBalances — balance GLOBAL de la cuenta, sin scope de tenant
    //    en el modelo actual; se etiqueta explícitamente en la UI para no engañar).
    const usdc = Number(userBalance?.usdcBalance || 0);
    const pbox = Number(userBalance?.pboxBalance || 0);
    const rewardsDisplay = `${usdc.toFixed(2)} USDC`;
    const rewardsValue = usdc;
    const canClaim = rewardsValue > 0;

    const rewardsBlock: RewardsBlock = {
      state: 'available',
      rewardsDisplay,
      rewardsValue,
      canClaim,
      claimWired: false,
      currency: 'USDC',
      scopeNote: t('Balance global de tu cuenta en la plataforma (incluye todos los tenants).', 'Global platform account balance (includes all tenants).'),
      votingPower,
    };

    // 6. Defense-in-depth (P0): si la wallet no tiene NINGUNA relación verificable con
    //    este tenant (ni compras, ni membresía DAO, ni autorización explícita),
    //    clasificamos como 'restricted' — no data de terceros.
    let hasTenantRelationship = userPurchases.length > 0 || Boolean(daoMember);
    if (!hasTenantRelationship) {
      try {
        const { isWalletAuthorizedForTenant } = await import('@saasfly/hermes-core');
        hasTenantRelationship = await isWalletAuthorizedForTenant(normalizedWallet, project.slug);
      } catch {
        hasTenantRelationship = false;
      }
    }

    if (!hasTenantRelationship) {
      return {
        assetBlock: {
          state: 'restricted',
          assets: [],
          message: t('Esta wallet no tiene relación activa con este tenant. Si crees que es un error, contacta al equipo del proyecto.', 'This wallet has no active relationship with this tenant. If you believe this is a mistake, contact the project team.'),
        },
        rewardsBlock: {
          state: 'restricted',
          message: t('Recompensas no visibles para esta wallet en este tenant.', 'Rewards are not visible for this wallet in this tenant.'),
        },
        perksBlock: {
          state: 'restricted',
          message: t('Beneficios no visibles para esta wallet en este tenant.', 'Benefits are not visible for this wallet in this tenant.'),
        },
        userWallet: normalizedWallet,
      };
    }

    // 6. Beneficios y Perks según unidades adquiridas
    const perksBlock = resolvePerksFromConfig(project.w2eConfig, totalUnits, locale);

    return {
      assetBlock,
      rewardsBlock,
      perksBlock,
      userWallet: normalizedWallet,
    };
  } catch (error) {
    console.error('[getTenantPassportData] Error al consultar datos del passport:', error);
    return {
      assetBlock: {
        state: 'unavailable',
        message: t('Ocurrió un error al cargar tus activos. Inténtalo de nuevo más tarde.', 'An error occurred while loading your assets. Please try again later.'),
      },
      rewardsBlock: {
        state: 'unavailable',
        message: t('No pudimos consultar tus recompensas en este momento.', 'We could not load your rewards right now.'),
      },
      perksBlock: {
        state: 'unavailable',
        message: t('No pudimos consultar tus beneficios en este momento.', 'We could not load your benefits right now.'),
      },
      userWallet: normalizedWallet,
    };
  }
}

function resolvePerksFromConfig(w2eConfig: any, userUnits: number, locale: PortalLocale = 'es'): PerksBlock {
  const trCopy = (es: string, en: string) => pickPortalCopy(locale, es, en);
  const t = trCopy;
  const rawTiers = (w2eConfig?.tiers || w2eConfig?.packages || []) as any[];

  if (!rawTiers.length) {
    // Si el proyecto no tiene tiers configurados, presentamos los beneficios base de la membresía
    return {
      state: 'available',
      currentTier: userUnits > 0 ? t('Holder Titular', 'Title Holder') : t('Visitante', 'Visitor'),
      perks: [
        {
          id: 'perk-notarized-cert',
          title: t('Certificado Digital Notarizado (K25)', 'Notarized Digital Certificate (K25)'),
          description: t('Acreditación legal descentralizada registrada en IPFS.', 'Decentralized legal accreditation registered on IPFS.'),
          unlocked: userUnits > 0,
          minUnits: 1,
        },
        {
          id: 'perk-dao-governance',
          title: t('Acceso a Votación y Gobernanza', 'Voting & Governance Access'),
          description: t('Poder de decisión en propuestas clave del tenant.', 'Decision power on key tenant proposals.'),
          unlocked: userUnits > 0,
          minUnits: 1,
        },
        {
          id: 'perk-usdc-yields',
          title: t('Distribución Pro-Rata de Rendimientos', 'Pro-Rata Yield Distribution'),
          description: t('Recepción directa de utilidades generadas en USDC.', 'Direct receipt of USDC-generated earnings.'),
          unlocked: userUnits > 0,
          minUnits: 1,
        },
        {
          id: 'perk-concierge-priority',
          title: t('Asistencia Prioritaria Concierge AI', 'Priority Concierge AI Assistance'),
          description: t('Canal directo de resolución e inteligencia operativa.', 'Direct resolution and operational intelligence channel.'),
          unlocked: userUnits >= 5,
          minUnits: 5,
        },
      ],
      progressPercentage: userUnits > 0 ? 100 : 0,
    };
  }

  const normalizedTiers: Tier[] = rawTiers.map((t: any) => ({
    id: String(t.id || t.name),
    name: t.name || 'Tier',
    artifactCountThreshold: Number(t.artifactCountThreshold ?? t.minArtifacts ?? 0),
    perks: Array.isArray(t.perks) ? t.perks : [],
    description: t.description,
  }));

  const progression = ProgressionEngine.calculate(userUnits, normalizedTiers);

  const perksList: PerkItem[] = [];
  normalizedTiers.forEach((t) => {
    t.perks.forEach((pText, idx) => {
      perksList.push({
        id: `perk-${t.id}-${idx}`,
        title: pText,
        description: trCopy(`Beneficio nivel ${t.name}`, `Tier benefit: ${t.name}`),
        unlocked: userUnits >= t.artifactCountThreshold,
        minUnits: t.artifactCountThreshold,
        badge: t.name,
      });
    });
  });

  return {
    state: 'available',
    currentTier: progression.currentTier?.name || trCopy('Comunidad', 'Community'),
    nextTier: progression.nextTier?.name || undefined,
    progressPercentage: progression.progressPercentage,
    perks: perksList,
  };
}

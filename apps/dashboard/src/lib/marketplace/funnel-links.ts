/**
 * Re-export del helper compartido (web/TMA/app nativa) para no duplicar la
 * construcción de URLs de embudos ni los UTMs.
 */
export {
  AGORA_WEB_URL,
  MARKETING_SITE_URL,
  MARKETPLACE_UTM_SOURCE,
  marketplaceAttributionUrl,
  rwaApplicationUrl,
  tenantAcquisitionUrl,
  type FunnelLinkOptions,
} from '@saasfly/shared/marketplace';

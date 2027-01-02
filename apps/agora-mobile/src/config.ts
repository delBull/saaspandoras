/**
 * Configuración de Agora mobile.
 * Por defecto consume el Core de Agora (misma API v1 que web/TMA).
 */
export const AGORA_API_BASE_URL =
  process.env.EXPO_PUBLIC_AGORA_API_URL?.replace(/\/$/, '') || 'https://app.pandoras.finance';

/** Client ID público de thirdweb (embedded wallet / social login). */
export const THIRDWEB_CLIENT_ID = process.env.EXPO_PUBLIC_THIRDWEB_CLIENT_ID || '';

/** Red de la sesión Core (Base mainnet). */
export const AGORA_CHAIN_ID = 8453;

/** Comunidad de Pandora's (discusiones de DAOs/tenants). */
export const PANDORAS_DISCORD_URL =
  process.env.EXPO_PUBLIC_PANDORAS_DISCORD_URL || 'https://discord.gg/mAhnd7pXZW';

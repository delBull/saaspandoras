/**
 * Configuración de Agora mobile.
 * Por defecto consume el Core de Agora (misma API v1 que web/TMA).
 */
export const AGORA_API_BASE_URL =
  process.env.EXPO_PUBLIC_AGORA_API_URL?.replace(/\/$/, '') || 'https://app.pandoras.finance';

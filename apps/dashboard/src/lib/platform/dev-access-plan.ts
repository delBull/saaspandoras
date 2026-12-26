/**
 * Reglas puras de plan DEV_ACCESS (sin DB ni registry) para poder usarlas en
 * rutas y tests sin arrastrar dependencias de servidor.
 */
export type ComparableDevAccessPlan = 'sandbox' | 'starter' | 'growth' | 'enterprise' | 'none';

/** Normaliza el plan comercial; `pro` legado equivale a `growth`. */
export function normalizeDevAccessPlanName(
  plan: string | null | undefined,
  installed = true,
): ComparableDevAccessPlan {
  const p = (plan ?? '').toLowerCase().trim();
  if (p === 'enterprise') return 'enterprise';
  if (p === 'growth' || p === 'pro') return 'growth';
  if (p === 'starter') return 'starter';
  if (p === 'sandbox' || p === 'trial' || p === 'free' || p === '') {
    return installed ? 'sandbox' : 'none';
  }
  // Plan desconocido: se trata como sandbox para no conceder live por accidente.
  return installed ? 'sandbox' : 'none';
}

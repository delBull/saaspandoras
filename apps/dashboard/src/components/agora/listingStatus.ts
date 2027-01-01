export function isComingSoonCta(cta: { label?: string | null; mode?: string | null } | null | undefined): boolean {
  if (!cta) return false;
  return cta.mode === 'REQUEST_ACCESS' && /pr[oó]ximamente|coming soon/i.test(String(cta.label || ''));
}

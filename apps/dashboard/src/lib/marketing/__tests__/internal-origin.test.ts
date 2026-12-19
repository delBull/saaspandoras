import { describe, expect, it } from 'vitest';
import { isTrustedInternalOrigin } from '../internal-origin';

describe('isTrustedInternalOrigin', () => {
  it('acepta dominios propios exactos y subdominios reales', () => {
    expect(isTrustedInternalOrigin('https://pandoras.finance')).toBe(true);
    expect(isTrustedInternalOrigin('https://dash.pandoras.finance/es/rwa/aplicar')).toBe(true);
    expect(isTrustedInternalOrigin('https://www.pbox.dev')).toBe(true);
    expect(isTrustedInternalOrigin('http://localhost:3000')).toBe(true);
  });

  it('rechaza orígenes ajenos que contienen la cadena pandoras.finance', () => {
    expect(isTrustedInternalOrigin('https://pandoras.finance.attacker.com')).toBe(false);
    expect(isTrustedInternalOrigin('https://evilpandoras.finance')).toBe(false);
    expect(isTrustedInternalOrigin('https://evil.com/?pandoras.finance')).toBe(false);
    expect(isTrustedInternalOrigin('https://saaspandoras-attacker.vercel.app')).toBe(false);
    expect(isTrustedInternalOrigin('not-a-url pandoras.finance')).toBe(false);
    expect(isTrustedInternalOrigin(null)).toBe(false);
  });
});

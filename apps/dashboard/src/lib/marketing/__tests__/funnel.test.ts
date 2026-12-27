import { describe, expect, it } from 'vitest';
import { buildTrackedUrl, normalizeFunnelKeyword, normalizeFunnelOrg } from '../funnel';

describe('Embudo de marketing · utilidades', () => {
  it('normaliza organización y rechaza scheme no http', () => {
    expect(normalizeFunnelOrg('org_SNarai')).toBe('snarai');
    expect(normalizeFunnelOrg('Pandora\'s!')).toBe('pandoras');
    expect(buildTrackedUrl('javascript:alert(1)', { utm_source: 'x' })).toBeNull();
  });

  it('normaliza keywords del DM y de la landing por igual (AÑO → ANO)', () => {
    expect(normalizeFunnelKeyword('AÑO')).toBe('ANO');
    expect(normalizeFunnelKeyword(' ano ')).toBe('ANO');
    expect(normalizeFunnelKeyword('  ')).toBeNull();
  });

  it('añade UTMs y conserva query existente', () => {
    const url = buildTrackedUrl('https://dash.pandoras.finance/r/snarai/expediente?src=old', {
      utm_source: 'instagram_dm',
      utm_medium: 'dm',
      utm_campaign: 'keyword_expediente',
      utm_content: 'comment-123',
    });
    expect(url).toContain('https://dash.pandoras.finance/r/snarai/expediente?');
    expect(url).toContain('utm_source=instagram_dm');
    expect(url).toContain('utm_campaign=keyword_expediente');
    expect(url).toContain('utm_content=comment-123');
  });
});

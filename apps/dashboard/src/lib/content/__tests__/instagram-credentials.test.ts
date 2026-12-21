import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import {
  clearInstagramDerivedCache,
  instagramPublisherCredentials,
  instagramMetricsToken,
  instagramMissingCredentialNames,
  resolveInstagramPublisherCredentials,
} from '../instagram-credentials';

const KEYS = [
  'META_IG_ACCESS_TOKEN_SNARAI',
  'META_IG_USER_ID_SNARAI',
  'IG_USER_ID',
  'INSTAGRAM_ACCESS_TOKEN',
  'META_IG_ACCESS_TOKEN_PANDORAS',
  'META_IG_USER_ID_PANDORAS',
  'META_IG_ACCESS_TOKEN',
  'META_IG_USER_ID',
  'META_IG_API_BASE',
  'PANDORAS_META_SYSTEM_ACCESS_TOKEN',
  'PANDORAS_META_PAGE_ID',
];

describe('Instagram credentials por organización', () => {
  let saved: Record<string, string | undefined>;

  beforeEach(() => {
    saved = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));
    for (const key of KEYS) delete process.env[key];
  });

  afterEach(() => {
    clearInstagramDerivedCache();
    for (const key of KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  it("S'Narai usa sus nombres históricos", () => {
    process.env.META_IG_ACCESS_TOKEN_SNARAI = 'token-snarai';
    process.env.META_IG_USER_ID_SNARAI = '178400001';
    expect(instagramPublisherCredentials('snarai')).toEqual({
      token: 'token-snarai',
      igUserId: '178400001',
    });
  });

  it("Pandora's no hereda el token de S'Narai", () => {
    process.env.META_IG_ACCESS_TOKEN_SNARAI = 'token-snarai';
    process.env.META_IG_USER_ID_SNARAI = '178400001';
    expect(instagramPublisherCredentials('pandoras')).toBeNull();
    expect(instagramMetricsToken('pandoras')).toBeNull();
    expect(instagramMissingCredentialNames('pandoras').join(' ')).toContain('META_IG_ACCESS_TOKEN_PANDORAS');
  });

  it("Pandora's usa sus credenciales propias o las de plataforma", () => {
    process.env.META_IG_ACCESS_TOKEN_PANDORAS = 'token-pandoras';
    process.env.META_IG_USER_ID_PANDORAS = '178400002';
    expect(instagramPublisherCredentials('pandoras')).toEqual({
      token: 'token-pandoras',
      igUserId: '178400002',
    });

    delete process.env.META_IG_ACCESS_TOKEN_PANDORAS;
    delete process.env.META_IG_USER_ID_PANDORAS;
    process.env.META_IG_ACCESS_TOKEN = 'token-platform';
    process.env.META_IG_USER_ID = '178400099';
    expect(instagramPublisherCredentials('pandoras')).toEqual({
      token: 'token-platform',
      igUserId: '178400099',
    });
  });

  it("Pandora's deriva page token e IG vinculado desde el token de sistema", async () => {
    process.env.PANDORAS_META_SYSTEM_ACCESS_TOKEN = 'system-token';
    process.env.PANDORAS_META_PAGE_ID = '1423913487481809';
    const fetchMock = vi.fn(async (url: string) => {
      expect(url).toContain('graph.facebook.com/v21.0/1423913487481809');
      expect(url).toContain('fields=access_token,instagram_business_account,connected_instagram_account');
      return new Response(
        JSON.stringify({
          access_token: 'page-token',
          instagram_business_account: { id: '17841451292642980' },
        }),
        { status: 200 },
      );
    });

    const resolved = await resolveInstagramPublisherCredentials('pandoras', fetchMock as unknown as typeof fetch);
    expect(resolved).toEqual({
      token: 'page-token',
      igUserId: '17841451292642980',
      apiBase: 'https://graph.facebook.com/v21.0',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("Pandora's no inventa credenciales si Meta falla o falta la página", async () => {
    process.env.PANDORAS_META_SYSTEM_ACCESS_TOKEN = 'system-token';
    process.env.PANDORAS_META_PAGE_ID = '1423913487481809';
    const failing = vi.fn(async () => new Response(JSON.stringify({ error: { message: 'bad' } }), { status: 400 }));
    await expect(
      resolveInstagramPublisherCredentials('pandoras', failing as unknown as typeof fetch),
    ).rejects.toThrow(/Meta page 400/);

    delete process.env.PANDORAS_META_PAGE_ID;
    expect(await resolveInstagramPublisherCredentials('pandoras', failing as unknown as typeof fetch)).toBeNull();
  });
});

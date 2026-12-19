import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import {
  instagramPublisherCredentials,
  instagramMetricsToken,
  instagramMissingCredentialNames,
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
];

describe('Instagram credentials por organización', () => {
  let saved: Record<string, string | undefined>;

  beforeEach(() => {
    saved = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));
    for (const key of KEYS) delete process.env[key];
  });

  afterEach(() => {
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
});

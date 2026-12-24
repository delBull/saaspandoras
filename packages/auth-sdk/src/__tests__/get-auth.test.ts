import { describe, it, expect, beforeEach, vi } from 'vitest';
import jwt from 'jsonwebtoken';

vi.mock('@saasfly/db-core', () => ({
  db: {},
  administrators: {},
  users: {},
  eq: vi.fn(),
  sql: vi.fn(),
}));

import { getAuth } from '../index';

const WALLET = '0x1111111111111111111111111111111111111111';
const OTHER = '0x2222222222222222222222222222222222222222';

function reqWithCookie(cookie: string) {
  return new Headers({ cookie });
}

describe('getAuth — wallet authority only from verified JWT', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'test-secret-for-unit-tests';
    delete process.env.JWT_PUBLIC_KEY;
    delete process.env.JWT_PRIVATE_KEY;
  });

  it('does not treat a wallet cookie or userAddress hint as verified', async () => {
    const result = await getAuth(reqWithCookie(`wallet-address=${WALLET}`), WALLET);
    expect(result.isVerified).toBe(false);
    expect(result.session?.address).toBeNull();
  });

  it('does not elevate an unverified userAddress without a JWT', async () => {
    const result = await getAuth(reqWithCookie(''), WALLET);
    expect(result.isVerified).toBe(false);
    expect(result.session?.address).toBeNull();
  });

  it('uses the JWT address and ignores a spoofed userAddress hint', async () => {
    const token = jwt.sign({ sub: 'user-1', sid: 'sid-1', address: WALLET, scope: 'web' }, process.env.JWT_SECRET!, {
      algorithm: 'HS256',
      expiresIn: '1h',
    });
    const result = await getAuth(reqWithCookie(`__pbox_sid=${token}`), OTHER);
    expect(result.isVerified).toBe(true);
    expect(result.session?.address).toBe(WALLET);
  });
});

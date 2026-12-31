import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { POST } from '../route';

const originalKey = process.env.PANDORA_CORE_KEY;

describe('POST /api/v1/internal/pbox/claim · contrato seguro', () => {
  beforeEach(() => {
    process.env.PANDORA_CORE_KEY = 'test-core-key';
  });
  afterEach(() => {
    if (originalKey === undefined) delete process.env.PANDORA_CORE_KEY;
    else process.env.PANDORA_CORE_KEY = originalKey;
  });

  it('rechaza sin Bearer válido (401) sin tocar DB', async () => {
    const res = await POST(
      new Request('http://localhost/api/v1/internal/pbox/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: 'u1', walletAddress: '0x1111111111111111111111111111111111111111' }),
      }),
    );
    expect(res.status).toBe(401);
  });

  it('rechaza body sin identidad con 400', async () => {
    const res = await POST(
      new Request('http://localhost/api/v1/internal/pbox/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-core-key' },
        body: JSON.stringify({}),
      }),
    );
    expect(res.status).toBe(400);
  });
});

import { describe, expect, it } from 'vitest';
import {
  availablePbox,
  computeClaimAmount,
  getPboxDailyEarnCapPerWallet,
  getPboxMaxClaimPerTx,
  getPboxStaleClaimMinutes,
  normalizePboxWallet,
  parseDailyCap,
  remainingDailyCap,
  resolvePboxConfig,
} from '../config';

const goodEnv = {
  PBOX_TOKEN_ADDRESS: '0x1111111111111111111111111111111111111111',
  PBOX_MINTER_PRIVATE_KEY: `0x${'a'.repeat(64)}`,
  PBOX_RPC_URL: 'https://mainnet.base.org',
  PBOX_CHAIN_ID: '8453',
};

describe('PBOX · configuración fail-closed', () => {
  it('sin llaves/contrato/red NO está configurado y reporta sólo nombres faltantes', () => {
    const result = resolvePboxConfig({});
    expect(result.configured).toBe(false);
    if (!result.configured) {
      expect(result.missing).toEqual(
        expect.arrayContaining([
          'PBOX_TOKEN_ADDRESS',
          'PBOX_MINTER_PRIVATE_KEY',
          'PBOX_RPC_URL',
          'PBOX_CHAIN_ID',
        ]),
      );
      // Nunca debe filtrar valores
      expect(JSON.stringify(result)).not.toContain('0x');
    }
  });

  it('rechaza llave/contrato mal formados y chainId inválido', () => {
    const result = resolvePboxConfig({
      PBOX_TOKEN_ADDRESS: 'no-es-address',
      PBOX_MINTER_PRIVATE_KEY: '0x123',
      PBOX_RPC_URL: 'http://inseguro.example',
      PBOX_CHAIN_ID: 'abc',
    });
    expect(result.configured).toBe(false);
  });

  it('acepta configuración completa con alias compatibles', () => {
    const result = resolvePboxConfig({
      PBOX_CONTRACT_ADDRESS: goodEnv.PBOX_TOKEN_ADDRESS,
      MINTER_PRIVATE_KEY: goodEnv.PBOX_MINTER_PRIVATE_KEY,
      RPC_URL: goodEnv.PBOX_RPC_URL,
      CHAIN_ID: goodEnv.PBOX_CHAIN_ID,
    });
    expect(result.configured).toBe(true);
    if (result.configured) {
      expect(result.chainId).toBe(8453);
      expect(result.tokenAddress).toBe(goodEnv.PBOX_TOKEN_ADDRESS);
    }
  });

  it('normaliza wallets válidos y rechaza inválidos', () => {
    expect(normalizePboxWallet('0xABCDEFabcdefABCDEFabcdefABCDEFabcdefABCD')).toBe(
      '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd',
    );
    expect(normalizePboxWallet('0x123')).toBeNull();
    expect(normalizePboxWallet('not-a-wallet')).toBeNull();
  });

  it('calcula disponible y monto de claim acotado por tope sin negativos', () => {
    expect(availablePbox({ totalEarned: 100, reserved: 30, claimed: 20 })).toBe(50);
    expect(availablePbox({ totalEarned: 10, reserved: 20, claimed: 0 })).toBe(0);
    expect(computeClaimAmount(50, 10_000)).toBe(50);
    expect(computeClaimAmount(20_000, 10_000)).toBe(10_000);
    expect(computeClaimAmount(0, 10_000)).toBe(0);
    expect(computeClaimAmount(-5, 10_000)).toBe(0);
    expect(computeClaimAmount(100, 0)).toBe(0);
  });

  it('calcula tope diario por wallet (0 = ilimitado) y remanente', () => {
    expect(remainingDailyCap(0, 100)).toBeNull();
    expect(remainingDailyCap(100, 30)).toBe(70);
    expect(remainingDailyCap(100, 130)).toBe(0);
    expect(parseDailyCap('250')).toBe(250);
    expect(parseDailyCap('0')).toBe(0);
    expect(parseDailyCap('abc')).toBe(0);
  });

  it('lee el tope diario de ganancia desde entorno (0/ausente = ilimitado)', () => {
    expect(getPboxDailyEarnCapPerWallet({})).toBe(0);
    expect(getPboxDailyEarnCapPerWallet({ PBOX_DAILY_EARN_CAP_PER_WALLET: '1000' })).toBe(1000);
    expect(getPboxDailyEarnCapPerWallet({ PBOX_DAILY_EARN_CAP_PER_WALLET: '0' })).toBe(0);
    expect(getPboxDailyEarnCapPerWallet({ PBOX_DAILY_EARN_CAP_PER_WALLET: 'abc' })).toBe(0);
  });

  it('lee topes y stale-minutes con saneamiento de entorno', () => {
    expect(getPboxMaxClaimPerTx({})).toBe(10_000);
    expect(getPboxMaxClaimPerTx({ PBOX_MAX_CLAIM_PER_TX: '2500' })).toBe(2500);
    expect(getPboxMaxClaimPerTx({ PBOX_MAX_CLAIM_PER_TX: '-1' })).toBe(10_000);
    expect(getPboxStaleClaimMinutes({})).toBe(30);
    expect(getPboxStaleClaimMinutes({ PBOX_STALE_CLAIM_MINUTES: '5' })).toBe(5);
  });
});

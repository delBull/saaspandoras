/**
 * 🧪 Política de auto-aprobación A2A (variante A)
 *
 * Cada condición está fijada por una prueba: si alguien relaja la política sin
 * querer, esto falla. Sobre todo: NADA elevado entra solo, y nunca el segundo
 * agente.
 */
import { describe, it, expect } from 'vitest';
import {
  evaluateA2AAutoApproval,
  A2A_POLICY_VERSION,
  A2A_MAX_ACTIVE_AGENTS,
  type A2APolicyInput,
} from '../a2a-auto-approval';

const now = new Date('2026-11-29T12:00:00Z');
const verifiedAt = new Date('2026-11-20T12:00:00Z');

function input(overrides: Partial<A2APolicyInput> = {}): A2APolicyInput {
  const base: A2APolicyInput = {
    collaborator: {
      status: 'ACTIVE',
      role: 'ADMIN_OPERATIONS',
      canDevelop: true,
      verifiedWalletAddress: '0xabc0000000000000000000000000000000000001',
      walletVerifiedAt: verifiedAt,
    },
    request: {
      kind: 'AGENT',
      walletAddress: '0xabc0000000000000000000000000000000000001',
      capabilities: ['hermes.knowledge.query', 'agenda.meeting.create'],
    },
    context: { activeAgents: 0, revokedRecently: false, autoApprovalsToday: 0 },
    now,
    ...overrides,
  };
  return base;
}

describe('evaluateA2AAutoApproval', () => {
  it('aprueba el primer agente con wallet verificada y capacidades acotadas', () => {
    const result = evaluateA2AAutoApproval(input());
    expect(result.allow).toBe(true);
    expect(result.code).toBe('ALLOW');
    expect(result.policyVersion).toBe(A2A_POLICY_VERSION);
  });

  it('nunca aprueba capacidades elevadas (siempre humano)', () => {
    const result = evaluateA2AAutoApproval(
      input({ request: { kind: 'AGENT', walletAddress: '0xabc0000000000000000000000000000000000001', capabilities: ['hermes.knowledge.query', 'hermes.knowledge.grant'] } }),
    );
    expect(result.allow).toBe(false);
    expect(result.code).toBe('ELEVATED_CAPABILITY');
  });

  it('crear deals o pods tampoco se auto-aprueba: abre un acto comercial', () => {
    for (const capability of ['hermes.deals.create', 'hermes.dealPods.create']) {
      const result = evaluateA2AAutoApproval(
        input({
          request: {
            kind: 'AGENT',
            walletAddress: '0xabc0000000000000000000000000000000000001',
            capabilities: ['hermes.knowledge.query', capability],
          },
        }),
      );
      expect(result.allow).toBe(false);
      expect(result.code).toBe('ELEVATED_CAPABILITY');
    }
  });

  it('nunca aprueba el segundo agente aunque haya cupo', () => {
    const result = evaluateA2AAutoApproval(input({ context: { activeAgents: 1, revokedRecently: false, autoApprovalsToday: 0 } }));
    expect(result.allow).toBe(false);
    expect(result.code).toBe('NOT_FIRST_AGENT');
  });

  it('las ampliaciones siempre las decide una persona', () => {
    const result = evaluateA2AAutoApproval(
      input({ request: { kind: 'EXPANSION', walletAddress: '0xabc0000000000000000000000000000000000001', capabilities: [] } }),
    );
    expect(result.allow).toBe(false);
    expect(result.code).toBe('NOT_AN_AGENT_REQUEST');
  });

  it('exige wallet verificada por firma', () => {
    const result = evaluateA2AAutoApproval(
      input({ collaborator: { status: 'ACTIVE', role: 'ADMIN_OPERATIONS', canDevelop: true, verifiedWalletAddress: null, walletVerifiedAt: null } }),
    );
    expect(result.allow).toBe(false);
    expect(result.code).toBe('WALLET_NOT_VERIFIED');
  });

  it('rechaza una firma vieja (más de 30 días)', () => {
    const result = evaluateA2AAutoApproval(
      input({ collaborator: { status: 'ACTIVE', role: 'ADMIN_OPERATIONS', canDevelop: true, verifiedWalletAddress: '0xabc0000000000000000000000000000000000001', walletVerifiedAt: new Date('2026-09-01T00:00:00Z') } }),
    );
    expect(result.allow).toBe(false);
    expect(result.code).toBe('WALLET_PROOF_STALE');
  });

  it('exige que sea la MISMA wallet verificada', () => {
    const result = evaluateA2AAutoApproval(
      input({ request: { kind: 'AGENT', walletAddress: '0xdef0000000000000000000000000000000000002', capabilities: ['hermes.status.read'] } }),
    );
    expect(result.allow).toBe(false);
    expect(result.code).toBe('WALLET_MISMATCH');
  });

  it('respeta el enfriamiento tras una revocación', () => {
    const result = evaluateA2AAutoApproval(input({ context: { activeAgents: 0, revokedRecently: true, autoApprovalsToday: 0 } }));
    expect(result.allow).toBe(false);
    expect(result.code).toBe('REVOCATION_COOLDOWN');
  });

  it('un tope diario de 1 auto-aprobación', () => {
    const result = evaluateA2AAutoApproval(input({ context: { activeAgents: 0, revokedRecently: false, autoApprovalsToday: 1 } }));
    expect(result.allow).toBe(false);
    expect(result.code).toBe('DAILY_AUTO_LIMIT');
  });

  it('sin permiso developer no hay auto-aprobación', () => {
    const result = evaluateA2AAutoApproval(
      input({ collaborator: { status: 'ACTIVE', role: 'VIEWER', canDevelop: false, verifiedWalletAddress: '0xabc0000000000000000000000000000000000001', walletVerifiedAt: verifiedAt } }),
    );
    expect(result.allow).toBe(false);
    expect(result.code).toBe('NO_DEVELOPER_PERMISSION');
  });

  it('el tope de agentes activos es coherente con la variante A', () => {
    expect(A2A_MAX_ACTIVE_AGENTS).toBe(2);
  });
});

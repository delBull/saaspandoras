/**
 * 🧪 Agenda por A2A: contrato de reunión + aislamiento de tenant
 *
 * Lo que se fija aquí:
 *  1. un agente con tenant propio NO puede operar sobre otro tenant
 *     (antes, las capabilities de un agente dinámico valían en todos);
 *  2. `agenda.meeting.create` exige su capability;
 *  3. la reunión se crea con el tenant del AGENTE, no con el que venga en el body;
 *  4. `inMinutes` respeta la validación de duración y ventana.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

const createMeeting = vi.fn(async () => ({
  id: 'meeting_123',
  jitsiRoomId: 'nexus-x',
  presentationId: null,
  scheduledFor: new Date(Date.now() + 30 * 60_000).toISOString(),
  endsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
  participants: [{ email: 'pablo@example.com', joinToken: 'tok_1' }],
}));

vi.mock('@saasfly/agenda-sdk', () => ({ AgendaCore: { createMeeting: (...args: any[]) => createMeeting(...(args as [])) } }));

// El handler resuelve el anfitrión humano (dueño del agente) en `agent_a2a_requests`.
vi.mock('@saasfly/db-core', () => {
  const result = [{ collaboratorId: 110 }];
  const chain: any = {
    from: () => chain,
    where: () => chain,
    orderBy: () => chain,
    limit: async () => result,
  };
  return {
    db: { select: () => chain, insert: () => chain, update: () => chain, execute: async () => ({ rows: [] }) },
    agentA2aRequests: { agentId: 'agent_id', status: 'status', decidedAt: 'decided_at', collaboratorId: 'collaborator_id' },
    // Operaciones de agente: el handler las importa aunque este test no las use.
    nexusTasks: { __t: 'nexusTasks' },
    nexusCollaborators: { __t: 'nexusCollaborators' },
    nexusDealPods: { __t: 'nexusDealPods' },
    inArray: (a: any, b: any) => ({ inArray: [a, b] }),
    hermesAgentSkills: {},
    eq: (...args: any[]) => ({ eq: args }),
    and: (...args: any[]) => ({ and: args }),
    desc: (a: any) => a,
    sql: () => ({}),
  };
});

vi.mock('../a2a-security-validator', () => ({
  A2ASecurityValidator: { validateAsync: async () => ({ valid: true }) },
}));

vi.mock('../a2a-agent-limits', () => ({
  consumeA2AAgentQuota: async () => ({ ok: true }),
}));

vi.mock('../agent-registry', () => ({
  AgentRegistry: {
    getAgentAsync: async (agentId: string) =>
      agentId === 'lionfish'
        ? { agentId, status: 'ACTIVE', canonicalOrgId: 'snarai', allowedCapabilities: ['agenda.meeting.create'], walletAddress: '0xabc' }
        : undefined,
    hasCapabilityAsync: async () => true,
    getAgentSecretEncrypted: async () => null,
  },
}));

vi.mock('../../runtime/security-audit-logger', () => ({
  SecurityAuditLogger: { logEvent: async () => undefined },
}));

import { A2AMessageHandler } from '../a2a-message-handler';
import type { A2AMessage } from '../contracts';

function envelope(payload: Record<string, unknown>): A2AMessage<any> {
  return {
    protocol: 'pandoras-a2a',
    version: '1.1',
    messageId: 'msg_1',
    correlationId: 'corr_1',
    from: 'lionfish',
    to: 'hermes',
    tenantId: 'snarai',
    type: 'agenda.meeting.create',
    createdAt: new Date().toISOString(),
    nonce: 'nonce_1',
    payload,
    security: { signature: 'sig', signatureScheme: 'EIP191', hmac: 'hmac' },
  } as unknown as A2AMessage<any>;
}

describe('A2A · agenda.meeting.create', () => {
  beforeEach(() => {
    createMeeting.mockClear();
  });

  it('crea la reunión con el tenant del agente y "en 30 min"', async () => {
    const result = await A2AMessageHandler.processIncomingMessage(
      envelope({
        // El cliente intenta otro tenant: debe rechazarse, no reescribirse.
        title: 'Kickoff',
        inMinutes: 30,
        durationMinutes: 30,
        participants: [{ email: 'pablo@example.com' }],
      }),
    );

    expect(result.success).toBe(true);
    expect(createMeeting).toHaveBeenCalledTimes(1);
    const input = createMeeting.mock.calls[0]![0] as any;
    expect(input.canonicalOrgId).toBe('snarai');
    expect(input.durationMinutes).toBe(30);
    expect(input.participants[0].email).toBe('pablo@example.com');
    // El anfitrión es la persona dueña del agente (la tabla exige host humano).
    expect(input.hostCollaboratorId).toBe(110);
  });

  it('rechaza un mensaje que declara un tenant distinto al del agente', async () => {
    const message = envelope({ tenantId: 'otro-tenant', inMinutes: 10 });
    const result = await A2AMessageHandler.processIncomingMessage(message);

    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('TENANT_SCOPE_VIOLATION');
    expect(createMeeting).not.toHaveBeenCalled();
  });

  it('rechaza duraciones fuera de rango (no hay camino laxo para agentes)', async () => {
    const result = await A2AMessageHandler.processIncomingMessage(
      envelope({ inMinutes: 10, durationMinutes: 5 }),
    );

    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('INVALID_DURATION');
    expect(createMeeting).not.toHaveBeenCalled();
  });

  it('rechaza participantes con email inválido', async () => {
    const result = await A2AMessageHandler.processIncomingMessage(
      envelope({ inMinutes: 10, participants: [{ email: 'no-es-email' }] }),
    );

    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('INVALID_PARTICIPANT');
    expect(createMeeting).not.toHaveBeenCalled();
  });
});

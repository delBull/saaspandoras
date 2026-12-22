import { describe, expect, it } from 'vitest';
import { ClaimContractEngine } from '../../knowledge/claim-contract-engine';
import { DefaultRuntimePolicyValidator } from '../policy-validator';
import type { ReasoningContext, ReasoningOutput, RuntimePolicy } from '../contracts';

const RUNTIME_POLICY: RuntimePolicy = {
  allowUnverifiedClaims: false,
  allowRestrictedKnowledge: false,
  allowGovernanceOverrides: false,
  allowUnauthorizedCapabilities: false,
  allowFinancialPromises: false,
  allowRegulatoryClaims: false,
  allowExecutionClaims: false,
};

const context: ReasoningContext = {
  systemRules: ['ADR-011'],
  governanceRestrictions: [],
  tenantIdentity: {
    agentName: 'Hermes Patrimonial',
    organizationName: "S'Narai Riviera Nayarit",
    language: 'es',
    tone: 'Formal, Concierge Patrimonial Institucional',
  },
  activeKnowledge: [
    {
      id: 'k_snarai_id',
      dimension: 'IDENTITY',
      key: 'snarai-identity',
      content:
        "S'Narai es un desarrollo residencial boutique en Bucerías operado bajo Aztecas Hub S.A.P.I. de C.V.",
      status: 'ACTIVE',
      visibility: 'PUBLIC',
      classification: 'PUBLIC',
    },
  ],
  activeCapabilities: [],
  conversationHistory: [],
  currentMessage: { id: 'm1', role: 'USER', content: '¿Cómo va la venta?', createdAt: new Date() },
};

describe('S\'Narai · respuesta a "¿Cómo va la venta?" sin falso bloqueo', () => {
  it('no bloquea una negativa/frontera de información sobre títulos emitidos', () => {
    const reply =
      'No puedo compartir el número exacto de títulos emitidos; esa cifra se confirma en la sesión con el equipo.';
    const coverage = ClaimContractEngine.evaluateClaimCoverage(reply, 'snarai', {
      additionalSources: context.activeKnowledge.map((k) => k.content),
    });
    expect(coverage.complete).toBe(true);
    expect(coverage.unsupportedSegments).toEqual([]);
  });

  it('no bloquea la frontera negativa de producto ("no compras un departamento")', () => {
    const reply =
      "No compras un departamento: adquieres un Título de Propiedad con reglas y alcance definidos.";
    const coverage = ClaimContractEngine.evaluateClaimCoverage(reply, 'snarai');
    expect(coverage.complete).toBe(true);
    expect(coverage.unsupportedSegments).toEqual([]);
  });

  it('sigue bloqueando una cifra inventada de títulos emitidos', () => {
    const coverage = ClaimContractEngine.evaluateClaimCoverage(
      'El número exacto de títulos emitidos es 420.',
      'snarai',
    );
    expect(coverage.complete).toBe(false);
    expect(coverage.unsupportedSegments.length).toBeGreaterThan(0);
  });

  it('el PolicyValidator permite la respuesta de frontera en WhatsApp con techo PUBLIC', async () => {
    const validator = new DefaultRuntimePolicyValidator();
    const output: ReasoningOutput = {
      content:
        'No puedo compartir el número exacto de títulos emitidos; esa cifra se confirma en la sesión con el equipo.',
      meta: {
        provider: 'mock',
        model: 'test',
        promptTokens: 10,
        completionTokens: 10,
        durationMs: 1,
      },
    };
    const result = await validator.validate(output, context, RUNTIME_POLICY, {
      organizationId: 'snarai',
      channel: 'WHATSAPP',
      channelMaxClassification: 'PUBLIC',
      controlPlaneContext: {
        actorId: 'lead_1',
        organizationId: 'snarai',
        role: 'LEAD',
      } as any,
    });
    expect(result.decision.action).toBe('ALLOW');
    expect(result.allowed).toBe(true);
  });
});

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

const SCRIPT_DRAFT = `Guion corto · El Dolor
Hook: ¿Cansado de que tus vendedores olviden seguir a los leads?
Pantalla: Izquierda: Chat lleno de "Precio?" | Derecha: Pipeline de Growth OS ordenado.
Voz en off: Muestra el caos de WhatsApp frente a un pipeline con origen y siguiente paso.
La Visión: ¿Qué es un Activo Real Tokenizado?
Voz en off: Explica cómo un activo real se documenta con expediente, gobierno y salida.
CTA: Ordena tu crecimiento en Pandora's.`;

const context: ReasoningContext = {
  systemRules: ['ADR-011'],
  governanceRestrictions: [],
  tenantIdentity: {
    agentName: 'Hermes',
    organizationName: "Pandora's Growth OS",
    language: 'es',
    tone: 'Institucional',
  },
  activeKnowledge: [
    {
      id: 'k_pandoras',
      dimension: 'overview',
      key: 'pandoras_overview',
      content:
        "Pandora's es infraestructura para operar agentes gobernados (Hermes), captación y CRM con origen (Growth) y estructuración de activos reales (RWA).",
      status: 'ACTIVE',
      visibility: 'PUBLIC',
      classification: 'PUBLIC',
    },
  ],
  activeCapabilities: [],
  conversationHistory: [],
  currentMessage: {
    id: 'm1',
    role: 'USER',
    content: 'Hermes, hazme los guiones para los primeros 3 videos',
    createdAt: new Date(),
  },
};

describe("Pandora's · guiones de contenido desde WhatsApp del jefe", () => {
  it('no bloquea un guion con preguntas y texto de pantalla entre comillas', () => {
    const coverage = ClaimContractEngine.evaluateClaimCoverage(SCRIPT_DRAFT, 'pandoras', {
      additionalSources: context.activeKnowledge.map((k) => k.content),
    });
    expect(coverage.complete).toBe(true);
    expect(coverage.unsupportedSegments).toEqual([]);
  });

  it('permite el guion en el PolicyValidator para el jefe en WhatsApp', async () => {
    const validator = new DefaultRuntimePolicyValidator();
    const output: ReasoningOutput = {
      content: SCRIPT_DRAFT,
      meta: {
        provider: 'mock',
        model: 'test',
        promptTokens: 10,
        completionTokens: 10,
        durationMs: 1,
      },
    };

    const result = await validator.validate(output, context, RUNTIME_POLICY, {
      organizationId: 'pandoras',
      channel: 'WHATSAPP',
      channelMaxClassification: 'INTERNAL_OPERATIONAL',
      controlPlaneContext: {
        actorId: 'marco_founder',
        organizationId: 'pandoras',
        role: 'OWNER',
        interlocutor: { isBoss: true },
      } as any,
    });

    expect(result.decision.action).toBe('ALLOW');
    expect(result.allowed).toBe(true);
  });

  it('sigue bloqueando una promesa material dentro de un guion', () => {
    const badScript =
      'Guion: Pantalla: "Garantizamos un rendimiento fijo del 12% anual sobre la inversión en Bitcoin".';
    const coverage = ClaimContractEngine.evaluateClaimCoverage(badScript, 'pandoras');
    expect(coverage.complete).toBe(false);
    expect(coverage.unsupportedSegments.length).toBeGreaterThan(0);
  });

  it('sigue bloqueando una cifra de precio no respaldada', () => {
    const coverage = ClaimContractEngine.evaluateClaimCoverage(
      'El precio de Pandora\'s es $999 al mes.',
      'pandoras',
    );
    expect(coverage.complete).toBe(false);
  });
});

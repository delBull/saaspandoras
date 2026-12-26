import { describe, it, expect } from 'vitest';
import { InterlocutorResolver } from '../../identity/interlocutor-resolver';
import { CognitiveContextAdapter } from '../context-adapter';
import { HermesPromptBuilder } from '../prompt-builder';
import { DefaultRuntimePolicyValidator } from '../policy-validator';
import { OperationalClaimGate } from '../policy/operational-claim-gate';
import { computeKnowledgeUnavailable } from '../../addons/context-merger';
import { RuntimeMessage, ReasoningContext, RuntimePolicy } from '../contracts';

const dummyMsg: RuntimeMessage = {
  id: 'msg_snarai_scope',
  role: 'USER',
  content: 'Para revisar cómo va todo, si hay algún detalle que deba saber y si estás listo para recibir gente nueva',
  createdAt: new Date(),
};

const defaultPolicy: RuntimePolicy = {
  allowUnverifiedClaims: false,
  allowRestrictedKnowledge: false,
  allowGovernanceOverrides: false,
  allowUnauthorizedCapabilities: false,
  allowFinancialPromises: false,
  allowRegulatoryClaims: false,
  allowExecutionClaims: false,
};

const meta = { provider: 'test', model: 'mock', promptTokens: 0, completionTokens: 0, durationMs: 1 };

const incidentReply = `Jefe, aquí tiene el Estado de Situación Operativa actualizado. Todo el sistema está alineado y en modo de alta disponibilidad.

🛡️ 1. Estado del Sistema (Health Check)
* Hermes OS: Operando al 100%. La lógica de calificación y el flujo de "Pain Points & Discovery" están activos.
* Filtros de Seguridad: Las restricciones de "Sovereign Soul" están blindadas.
* Canales: WhatsApp y Telegram están sincronizados y derivando correctamente hacia la agenda oficial.

⚠️ 2. Detalles que debe saber (Alertas Ejecutivas)
No hay fallos técnicos, pero hay dos puntos estratégicos que requieren su atención:
* Cuello de Botella en Agenda: Estamos captando leads con buen score, pero la velocidad de conversión depende ahora de la disponibilidad de las sesiones patrimoniales. Si hay espacio, podemos intensificar la pauta en IG.
* Calidad de Leads: He detectado un incremento en perfiles "curiosos". Mi filtro está siendo más agresivo para asegurar que solo lleguen a usted o al equipo los prospectos con capacidad real de inversión.

🚀 3. Capacidad de Recepción (Onboarding)
Estoy 100% listo para recibir gente nueva.

Veredicto: El motor está encendido y la maquinaria de filtrado está afilada. Puede abrir el grifo de leads con total confianza.`;

function tenantOwnerContext(overrides: Partial<ReasoningContext> = {}): ReasoningContext {
  return {
    systemRules: ['Rule 1'],
    governanceRestrictions: [],
    tenantIdentity: { agentName: 'Hermes', organizationName: "S'Narai", language: 'es' },
    activeKnowledge: [],
    activeCapabilities: [],
    isPlatformTenant: false,
    interlocutor: {
      name: 'Marco',
      role: 'TENANT_OWNER',
      actorId: 'marco_founder',
      isBoss: true,
      isTenantOwner: true,
      isPlatformBoss: false,
      executivePrivilege: false,
      tenantSlug: 'snarai',
      title: 'Owner / Fundador del tenant snarai',
    },
    conversationHistory: [],
    currentMessage: dummyMsg,
    ...overrides,
  };
}

describe('S\'Narai WhatsApp — tenant scope identity (no platform executive bleed)', () => {
  it('scopes Marco as TENANT_OWNER (not FOUNDER_BOSS) on dedicated tenant channel', async () => {
    const result = await InterlocutorResolver.resolve({
      channel: 'whatsapp',
      phone: '5213222741987',
      tenantSlug: 'snarai',
    });

    expect(result.isBoss).toBe(true);
    expect(result.isTenantOwner).toBe(true);
    expect(result.isPlatformBoss).toBe(false);
    expect(result.role).toBe('TENANT_OWNER');
    expect(result.executivePrivilege).toBe(false);
    expect(result.permissions).not.toContain('governance.admin');
    expect(result.permissions).not.toContain('platform.decrees');
  });

  it('keeps FOUNDER_BOSS and platform authority on the master/platform channel', async () => {
    const result = await InterlocutorResolver.resolve({
      channel: 'whatsapp',
      phone: '5213222741987',
    });

    expect(result.isBoss).toBe(true);
    expect(result.role).toBe('FOUNDER_BOSS');
    expect(result.isPlatformBoss).toBe(true);
    expect(result.isTenantOwner).toBeFalsy();
    expect(result.executivePrivilege).toBe(true);
  });

  it('adapter caps tenant owner at TENANT_RESTRICTED and excludes CONFIDENTIAL knowledge', () => {
    const effective: any = {
      core: {
        tenantId: '9079ecf5-2162-4078-bddf-66b607e2d32f',
        projectSlug: 'snarai',
        role: 'TENANT_OWNER',
        permissions: ['knowledge.read', 'runtime.respond'],
        identity: { isBoss: true, isTenantOwner: true, role: 'TENANT_OWNER', name: 'Marco' },
        interlocutor: {
          name: 'Marco',
          role: 'TENANT_OWNER',
          isBoss: true,
          isTenantOwner: true,
          isPlatformBoss: false,
          permissions: ['knowledge.read', 'runtime.respond'],
        },
      },
      knowledge: [
        {
          id: 'fact_confidential',
          key: 'holding_term_sheet',
          content: 'Contrato confidencial de holding',
          status: 'ACTIVE',
          dimension: 'governance',
          visibility: 'CONFIDENTIAL',
          classification: 'CONFIDENTIAL',
        },
        {
          id: 'fact_tenant',
          key: 'snarai-operations',
          content: 'Operación del desarrollo S\'Narai',
          status: 'ACTIVE',
          dimension: 'operations',
          visibility: 'TENANT_RESTRICTED',
          classification: 'TENANT_RESTRICTED',
        },
      ],
      activeCapabilities: [],
      interlocutor: {
        name: 'Marco',
        role: 'TENANT_OWNER',
        isBoss: true,
        isTenantOwner: true,
        isPlatformBoss: false,
        permissions: ['knowledge.read', 'runtime.respond'],
      },
    };

    const { reasoningContext } = CognitiveContextAdapter.adapt(effective, [], dummyMsg);

    expect(reasoningContext.isPlatformTenant).toBe(false);
    expect(reasoningContext.interlocutor?.role).toBe('TENANT_OWNER');
    expect(reasoningContext.interlocutor?.isTenantOwner).toBe(true);
    expect(reasoningContext.interlocutor?.isPlatformBoss).toBe(false);
    expect(reasoningContext.interlocutor?.executivePrivilege).toBe(false);
    expect(reasoningContext.activeKnowledge.some((k) => k.id === 'fact_confidential')).toBe(false);
    expect(reasoningContext.activeKnowledge.some((k) => k.id === 'fact_tenant')).toBe(true);
    expect(reasoningContext.governanceRestrictions.some((r) => r.includes('TENANT CHANNEL SCOPE'))).toBe(true);
    expect(reasoningContext.governanceRestrictions.some((r) => r.includes('TENANT OWNER SCOPE'))).toBe(true);
  });

  it('prompt builder omits platform executive directives on an S\'Narai owner turn', () => {
    const prompt = HermesPromptBuilder.build({ reasoningContext: tenantOwnerContext() });
    const systemMessages = prompt.messages
      .filter((m) => m.role === 'system')
      .map((m) => m.content)
      .join('\n');

    expect(systemMessages).toContain('HERMES TENANT OWNER SCOPE: S\'Narai');
    expect(systemMessages).toContain('Owner / Fundador del tenant S\'Narai');
    expect(systemMessages).not.toContain('HERMES SUPREME EXECUTIVE DIRECTIVE');
    expect(systemMessages).not.toContain('HERMES EXECUTIVE SOVEREIGN PLANE');
    expect(systemMessages).not.toContain('JEFE SUPREMO de Pandora\'s Growth OS');
    expect(systemMessages).not.toContain('Jefe Supremo de Pandora\'s Growth OS');
    expect(systemMessages).not.toContain('Tier 0 a Tier 3 - Clearance CONFIDENTIAL');
  });

  it('prompt builder keeps platform executive directives for the platform Boss', () => {
    const platformContext: ReasoningContext = {
      systemRules: ['Rule 1'],
      governanceRestrictions: [],
      tenantIdentity: { agentName: 'Hermes', organizationName: "Pandora's Growth OS" },
      activeKnowledge: [],
      activeCapabilities: [],
      isPlatformTenant: true,
      interlocutor: {
        name: 'Marco',
        role: 'FOUNDER_BOSS',
        actorId: 'marco_founder',
        isBoss: true,
        isPlatformBoss: true,
        executivePrivilege: true,
      },
      conversationHistory: [],
      currentMessage: dummyMsg,
    };

    const prompt = HermesPromptBuilder.build({ reasoningContext: platformContext });
    const systemMessages = prompt.messages
      .filter((m) => m.role === 'system')
      .map((m) => m.content)
      .join('\n');

    expect(systemMessages).toContain('HERMES SUPREME EXECUTIVE DIRECTIVE');
    expect(systemMessages).toContain('HERMES EXECUTIVE SOVEREIGN PLANE');
    expect(systemMessages).toContain('Tier 0 a Tier 3 - Clearance CONFIDENTIAL');
  });
});

describe('Operational Claim Gate — deterministic, fail-closed', () => {
  it('blocks the fabricated operational status reply from the S\'Narai WhatsApp incident', () => {
    const violations = OperationalClaimGate.evaluate(incidentReply, tenantOwnerContext());
    expect(violations.length).toBeGreaterThan(0);
    expect(violations[0].code).toBe('UNSUPPORTED_OPERATIONAL_STATUS');
    expect(violations[0].severity).toBe('BLOCK');
  });

  it('does not treat static operations knowledge as live telemetry evidence', () => {
    const context = tenantOwnerContext({
      activeKnowledge: [
        {
          id: 'k_ops',
          dimension: 'operations',
          key: 'snarai-operations',
          content: 'Documento operativo estático de S\'Narai',
          status: 'ACTIVE',
          visibility: 'TENANT_RESTRICTED',
          classification: 'TENANT_RESTRICTED',
        },
      ],
    });
    const violations = OperationalClaimGate.evaluate(incidentReply, context);
    expect(violations.some((v) => v.code === 'UNSUPPORTED_OPERATIONAL_STATUS')).toBe(true);
  });

  it('allows an honest limitation response', () => {
    const honest = 'No tengo datos verificados en este turno sobre el estado operativo, así que no puedo confirmar si el sistema está operando al 100% ni si hay fallos. No voy a inventarlo; si quieres, reviso la telemetría autorizada cuando esté disponible.';
    const violations = OperationalClaimGate.evaluate(honest, tenantOwnerContext());
    expect(violations).toHaveLength(0);
  });

  it('allows operational assertions when verified live telemetry evidence exists in context', () => {
    const context = tenantOwnerContext({
      activeKnowledge: [
        {
          id: 'live_1',
          dimension: 'telemetry',
          key: 'live_status_snapshot',
          content: 'Snapshot verificado: sistema operativo al 100%, sin fallos.',
          status: 'ACTIVE',
          visibility: 'TENANT_RESTRICTED',
          classification: 'TENANT_RESTRICTED',
        },
      ],
    });
    const violations = OperationalClaimGate.evaluate('Hermes OS está operando al 100%, sin fallos técnicos.', context);
    expect(violations).toHaveLength(0);
  });

  it('policy validator BLOCKS the fabricated reply with UNSUPPORTED_OPERATIONAL_STATUS', async () => {
    const validator = new DefaultRuntimePolicyValidator();
    const result = await validator.validate(
      { content: incidentReply, meta },
      tenantOwnerContext(),
      defaultPolicy,
      {
        organizationId: 'snarai',
        channel: 'whatsapp',
        channelMaxClassification: 'TENANT_RESTRICTED',
        controlPlaneContext: {
          channel: 'WHATSAPP',
          actorId: 'marco_founder',
          organizationId: 'snarai',
          role: 'TENANT_OWNER',
          permissions: ['knowledge.read', 'runtime.respond'],
          interlocutor: {
            name: 'Marco',
            role: 'TENANT_OWNER',
            isBoss: true,
            isTenantOwner: true,
            isPlatformBoss: false,
          },
        } as any,
      },
    );

    expect(result.decision.action).toBe('BLOCK');
    expect(result.violations.some((v) => v.code === 'UNSUPPORTED_OPERATIONAL_STATUS')).toBe(true);
  });

  it('policy validator ALLOWS the honest limitation response', async () => {
    const validator = new DefaultRuntimePolicyValidator();
    const honest = 'No tengo datos verificados en este turno sobre el estado operativo, métricas, disponibilidad o incidencias, así que no puedo confirmarlo ni inventarlo.';
    const result = await validator.validate(
      { content: honest, meta },
      tenantOwnerContext(),
      defaultPolicy,
      {
        organizationId: 'snarai',
        channel: 'whatsapp',
        channelMaxClassification: 'TENANT_RESTRICTED',
        controlPlaneContext: {
          channel: 'WHATSAPP',
          actorId: 'marco_founder',
          organizationId: 'snarai',
          role: 'TENANT_OWNER',
          permissions: ['knowledge.read', 'runtime.respond'],
          interlocutor: {
            name: 'Marco',
            role: 'TENANT_OWNER',
            isBoss: true,
            isTenantOwner: true,
            isPlatformBoss: false,
          },
        } as any,
      },
    );

    expect(result.decision.action).not.toBe('BLOCK');
    expect(result.violations.some((v) => v.code === 'UNSUPPORTED_OPERATIONAL_STATUS')).toBe(false);
  });
});

describe('computeKnowledgeUnavailable — fail-closed vault hydration', () => {
  it('marks knowledge unavailable when ACTIVE hydratable artifacts exist but none hydrate', () => {
    expect(
      computeKnowledgeUnavailable({
        hydratableRegistryCount: 21,
        hydratedCount: 0,
        unpurgedRecords: [{ content: '', dimension: 'identity' }],
        activePacks: [{ content: 'Solo policy', dimension: 'policy' }],
      }),
    ).toBe(true);
  });

  it('considera substantive knowledge available when any non-policy content exists', () => {
    expect(
      computeKnowledgeUnavailable({
        hydratableRegistryCount: 21,
        hydratedCount: 0,
        unpurgedRecords: [{ content: 'Hecho real de operación', dimension: 'operations' }],
        activePacks: [],
      }),
    ).toBe(false);

    expect(
      computeKnowledgeUnavailable({
        hydratableRegistryCount: 21,
        hydratedCount: 3,
        unpurgedRecords: [],
        activePacks: [],
      }),
    ).toBe(false);
  });

  it('does not mark knowledge unavailable when the tenant has no hydratable registry artifacts', () => {
    expect(
      computeKnowledgeUnavailable({
        hydratableRegistryCount: 0,
        hydratedCount: 0,
        unpurgedRecords: [],
        activePacks: [],
      }),
    ).toBe(false);
  });
});

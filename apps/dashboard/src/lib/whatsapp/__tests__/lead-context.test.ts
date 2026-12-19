import { describe, expect, it, vi, beforeEach } from 'vitest';

const state: { rows: any[] } = { rows: [] };

vi.mock('@saasfly/db-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/db-core')>();
  return {
    ...actual,
    db: {
      select: () => ({
        from: () => ({
          where: () => ({
            orderBy: () => ({
              limit: async () => state.rows,
            }),
          }),
        }),
      }),
    },
  };
});

vi.mock('@/lib/marketing/platform-project', () => ({
  resolvePlatformProject: vi.fn(async () => ({
    id: 148,
    slug: 'pandoras',
    title: "Pandora's Growth OS",
    discordWebhookUrl: null,
  })),
}));

const { LeadContextResolver, buildLeadContextBlock, extractEmailFromMessage } = await import(
  '../lead-context'
);

function leadRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'lead-rwa-1',
    name: 'Ana RWA',
    email: 'ana@example.com',
    phoneNumber: '5213221374392',
    source: 'landing_rwa',
    crmStage: 'LEAD',
    consent: true,
    metadata: {
      vertical: 'rwa',
      company: 'Activo Real SA',
      assetType: 'Inmueble en operación',
      assetLocation: 'Bucerías, Nayarit',
      interest: 'Ordenar estructura',
      message: 'Tengo rentas activas.',
      tags: ['B2B_RWA', 'DUE_DILIGENCE'],
    },
    nextStep: 'Revisar aplicación',
    lastAction: null,
    isDeleted: false,
    createdAt: new Date('2026-12-18T10:00:00Z'),
    updatedAt: new Date('2026-12-18T10:00:00Z'),
    ...overrides,
  };
}

describe('WhatsApp · contexto de lead del CRM', () => {
  beforeEach(() => {
    state.rows = [];
  });

  it('LC-01: resuelve el lead por teléfono normalizado y arma el bloque de contexto', async () => {
    state.rows = [leadRow()];

    const resolved = await LeadContextResolver.resolve({ phone: '+52 1 322 137 4392' });
    expect(resolved).not.toBeNull();
    expect(resolved?.id).toBe('lead-rwa-1');
    expect(resolved?.vertical).toBe('rwa');
    expect(resolved?.company).toBe('Activo Real SA');
    expect(resolved?.assetType).toBe('Inmueble en operación');

    const block = buildLeadContextBlock(resolved!);
    expect(block).toContain('CONTEXTO DEL LEAD');
    expect(block).toContain('Ana RWA');
    expect(block).toContain('Tipo de activo: Inmueble en operación');
    expect(block).toContain('Vertical: RWA');
    expect(block).toContain('sin paquetes ni precios públicos');
    expect(block).not.toContain('undefined');
  });

  it('LC-02: un teléfono con otro país que comparte los últimos 10 dígitos no hereda el lead', async () => {
    state.rows = [leadRow()];

    const resolved = await LeadContextResolver.resolve({ phone: '+1 322 137 4392' });
    expect(resolved).toBeNull();
  });

  it('LC-03: extrae el correo del mensaje si el teléfono no coincide', async () => {
    state.rows = [leadRow({ phoneNumber: null })];

    expect(extractEmailFromMessage('Hola, soy ana@example.com y quiero seguimiento')).toBe(
      'ana@example.com',
    );
    const resolved = await LeadContextResolver.resolve({
      phone: '5219999999999',
      email: 'ana@example.com',
    });
    expect(resolved?.id).toBe('lead-rwa-1');
  });
});

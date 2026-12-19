import { describe, it, expect, vi, beforeEach } from 'vitest';

const promoteContactFromBoss = vi.fn();
const registerContactFromBoss = vi.fn();
const createMeeting = vi.fn();

vi.mock('@saasfly/db-core', () => ({
  db: {},
  and: vi.fn(),
  desc: vi.fn(),
  eq: vi.fn(),
  gte: vi.fn(),
  isNull: vi.fn(),
  or: vi.fn(),
  sql: vi.fn(),
}));
vi.mock('@saasfly/db-core/schema', () => ({
  meetings: {},
  nexusDealPods: {},
  nexusPodContacts: {},
}));
vi.mock('@saasfly/agenda-sdk', () => ({
  AgendaCore: { createMeeting: (...args: unknown[]) => createMeeting(...args) },
}));
vi.mock('../../identity/interlocutor-resolver', () => ({
  InterlocutorResolver: {
    promoteContactFromBoss: (...args: unknown[]) => promoteContactFromBoss(...args),
    registerContactFromBoss: (...args: unknown[]) => registerContactFromBoss(...args),
  },
}));

import {
  FounderActionsService,
  parseContactSpec,
  parseMexicoDateTime,
} from '../founder-actions';

describe("FounderActionsService — acciones reales del jefe", () => {
  beforeEach(() => {
    promoteContactFromBoss.mockReset();
    registerContactFromBoss.mockReset();
    createMeeting.mockReset();
  });

  it('parsea un contacto con nombre, teléfono, correo y nota', () => {
    const parsed = parseContactSpec(
      'Ana López | +52 322 123 4567 | ana@example.com | interesada en due diligence',
    );
    expect(parsed).toEqual({
      name: 'Ana López',
      phone: '+523221234567',
      email: 'ana@example.com',
      notes: 'interesada en due diligence',
    });
    expect(parseContactSpec('   ')).toBeNull();
  });

  it('interpreta fecha/hora local de México como CDMX (UTC-6)', () => {
    const date = parseMexicoDateTime('2026-12-20 15:00');
    expect(date?.toISOString()).toBe('2026-12-20T21:00:00.000Z');
    expect(parseMexicoDateTime('no-es-fecha')).toBeNull();
  });

  it('rechaza roles no permitidos sin tocar la base ni el resolver', async () => {
    await expect(
      FounderActionsService.promoteContact({
        targetIdentifier: 'ana@example.com',
        targetRole: 'DIOS_EMPERADOR',
      }),
    ).rejects.toThrow(/Rol no permitido/);
    expect(promoteContactFromBoss).not.toHaveBeenCalled();
  });

  it('promueve un contacto con rol válido vía InterlocutorResolver', async () => {
    promoteContactFromBoss.mockResolvedValue({
      success: true,
      contactName: 'Ana López',
      assignedRole: 'ADMIN_MARKETING',
      message: 'Contacto promovido',
    });

    const result = await FounderActionsService.promoteContact({
      targetIdentifier: 'ana@example.com',
      targetRole: 'admin_marketing',
      notes: 'aprueba campañas',
    });

    expect(promoteContactFromBoss).toHaveBeenCalledWith({
      targetIdentifier: 'ana@example.com',
      targetRole: 'ADMIN_MARKETING',
      notes: 'aprueba campañas',
      tenantSlug: 'pandoras',
    });
    expect(result.assignedRole).toBe('ADMIN_MARKETING');
  });

  it('agenda una reunión real en pandoras usando AgendaCore', async () => {
    createMeeting.mockResolvedValue({
      id: 'meeting-1',
      scheduledFor: '2026-12-21T16:00:00.000Z',
      endsAt: '2026-12-21T16:30:00.000Z',
      jitsiRoomId: 'room-1',
    });

    const result = await FounderActionsService.scheduleMeeting({
      title: 'Sesión patrimonial',
      scheduledFor: new Date('2026-12-21T16:00:00.000Z'),
      durationMinutes: 5,
      participantEmails: ['ana@example.com', 'invalido'],
    });

    expect(createMeeting).toHaveBeenCalledWith({
      canonicalOrgId: 'pandoras',
      title: 'Sesión patrimonial',
      scheduledFor: new Date('2026-12-21T16:00:00.000Z'),
      durationMinutes: 15,
      participants: [{ email: 'ana@example.com' }],
    });
    expect(result.id).toBe('meeting-1');
    expect(result.joinRoomId).toBe('room-1');
  });
});

/**
 * 🧪 Operaciones de agente (tasks / deals / pods)
 *
 * Lo que se fija aquí, y que debe fallar si alguien afloja el contrato:
 *  1. por defecto la tarea se asigna al DUEÑO humano del agente y la crea él;
 *  2. no se puede asignar a alguien de otro tenant ni a un colaborador inactivo;
 *  3. no se puede cerrar una tarea de otro tenant;
 *  4. deals y pods sólo se crean para `pandoras`, y siempre en DRAFT;
 *  5. un pod con código repetido devuelve un error de contrato, no un 500.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

const state = vi.hoisted(() => ({
  owner: [{ collaboratorId: 110 }] as any[],
  collaborator: [{ id: 205, status: 'ACTIVE' }] as any[],
  tasks: [] as any[],
  inserted: null as any,
  insertedTable: '' as string,
  updated: null as any,
  createRoomArgs: null as any,
  podInsertError: null as string | null,
  filters: [] as any[],
}));

vi.mock('@saasfly/db-core', () => {
  const tables = {
    agentA2aRequests: { __t: 'requests' },
    nexusCollaborators: { __t: 'collaborators' },
    nexusTasks: { __t: 'tasks' },
    nexusDealPods: { __t: 'pods' },
  } as any;

  const selectChain = () => {
    let table: any = null;
    const chain: any = {
      from: (t: any) => {
        table = t;
        return chain;
      },
      leftJoin: () => chain,
      where: (clause: any) => {
        state.filters.push(clause);
        return chain;
      },
      orderBy: () => chain,
      limit: async () => {
        if (table === tables.agentA2aRequests) return state.owner;
        if (table === tables.nexusCollaborators) return state.collaborator;
        if (table === tables.nexusTasks) return state.tasks;
        return [];
      },
    };
    return chain;
  };

  const insertChain = (table: any) => {
    const chain: any = {
      values: (values: any) => {
        state.insertedTable = table.__t;
        state.inserted = values;
        return chain;
      },
      returning: async () => {
        if (state.podInsertError) throw new Error(state.podInsertError);
        return [{ id: 'task-1', status: 'OPEN', ...state.inserted }];
      },
    };
    return chain;
  };

  const updateChain = () => {
    const chain: any = {
      set: (patch: any) => {
        state.updated = patch;
        return chain;
      },
      where: () => chain,
      returning: async () => [{ id: 'task-1', ...state.updated }],
    };
    return chain;
  };

  return {
    db: { select: () => selectChain(), insert: insertChain, update: updateChain },
    nexusTasks: tables.nexusTasks,
    nexusCollaborators: tables.nexusCollaborators,
    nexusDealPods: tables.nexusDealPods,
    agentA2aRequests: tables.agentA2aRequests,
    eq: (field: any, value: any) => ({ op: 'eq', field, value }),
    and: (...args: any[]) => ({ op: 'and', args: args.filter(Boolean) }),
    inArray: (field: any, values: any[]) => ({ op: 'inArray', field, values }),
    desc: (a: any) => a,
  };
});

vi.mock('../runtime/security-audit-logger', () => ({
  SecurityAuditLogger: { logEvent: async () => undefined },
}));

vi.mock('@saasfly/nexus-deals-sdk', () => ({
  createRoom: async (input: any) => {
    state.createRoomArgs = input;
    return {
      publicId: 'PDR-NUEVO',
      status: 'DRAFT',
      ndaEnabled: input.ndaEnabled !== false,
    };
  },
}));

import {
  handleTasksQuery,
  handleTaskCreate,
  handleTaskUpdate,
  handleDealCreate,
  handleDealPodCreate,
} from '../agent-operations';
import type { A2AMessage } from '../contracts';

function envelope(type: string, payload: Record<string, unknown>): A2AMessage<any> {
  return {
    protocol: 'pandoras-a2a',
    version: '1.1',
    messageId: 'msg_1',
    correlationId: 'corr_1',
    from: 'lionfish-2',
    to: 'hermes',
    tenantId: 'pandoras',
    type,
    createdAt: new Date().toISOString(),
    nonce: 'nonce_1',
    payload,
    security: { signature: 'sig', signatureScheme: 'EIP191', hmac: 'hmac' },
  } as unknown as A2AMessage<any>;
}

/** Busca un `eq` con un valor concreto dentro del árbol de filtros. */
function hasEqValue(clause: any, value: unknown): boolean {
  if (!clause) return false;
  if (clause.op === 'eq') return clause.value === value;
  if (clause.op === 'and') return clause.args.some((arg: any) => hasEqValue(arg, value));
  return false;
}

beforeEach(() => {
  state.owner = [{ collaboratorId: 110 }];
  state.collaborator = [{ id: 205, status: 'ACTIVE' }];
  state.tasks = [];
  state.inserted = null;
  state.insertedTable = '';
  state.updated = null;
  state.createRoomArgs = null;
  state.podInsertError = null;
  state.filters = [];
});

describe('tasks.create', () => {
  it('crea la tarea a nombre del dueño del agente y la asigna a él por defecto', async () => {
    const result = await handleTaskCreate(
      envelope('tasks.create', { tenantId: 'pandoras', title: 'Revisar deck', category: 'MARKETING' }),
    );

    expect(result.success).toBe(true);
    expect(state.insertedTable).toBe('tasks');
    expect(state.inserted.createdBy).toBe(110);
    expect(state.inserted.assigneeCollaboratorId).toBe(110);
    expect(state.inserted.canonicalOrgId).toBe('pandoras');
    expect(state.inserted.category).toBe('MARKETING');
  });

  it('rechaza un título vacío sin escribir nada', async () => {
    const result = await handleTaskCreate(envelope('tasks.create', { tenantId: 'pandoras', title: '  ' }));
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('INVALID_TITLE');
    expect(state.inserted).toBeNull();
  });

  it('no deja asignar a un colaborador de otro tenant', async () => {
    state.collaborator = []; // la búsqueda scoped por tenant no encuentra a nadie
    const result = await handleTaskCreate(
      envelope('tasks.create', {
        tenantId: 'pandoras',
        title: 'Tarea',
        assignee: { collaboratorId: 999 },
      }),
    );
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('ASSIGNEE_NOT_IN_TENANT');
    expect(state.inserted).toBeNull();
  });

  it('no deja asignar a un colaborador inactivo', async () => {
    state.collaborator = [{ id: 205, status: 'SUSPENDED' }];
    const result = await handleTaskCreate(
      envelope('tasks.create', { tenantId: 'pandoras', title: 'Tarea', assignee: 205 }),
    );
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('ASSIGNEE_INACTIVE');
  });
});

describe('tasks.query', () => {
  it('filtra por el dueño del agente cuando no se pide assignee', async () => {
    state.tasks = [{ id: 't1', title: 'Hacer algo' }];
    const result = await handleTasksQuery(envelope('tasks.query', { tenantId: 'pandoras' }));

    expect(result.success).toBe(true);
    expect((result.payload as any).count).toBe(1);
    expect(state.filters.some((clause) => hasEqValue(clause, 110))).toBe(true);
  });

  it('acepta un assignee explícito del mismo tenant', async () => {
    const result = await handleTasksQuery(
      envelope('tasks.query', { tenantId: 'pandoras', assignee: 205 }),
    );
    expect(result.success).toBe(true);
    expect(state.filters.some((clause) => hasEqValue(clause, 205))).toBe(true);
  });

  it('rechaza un estado que no existe en vez de devolver basura', async () => {
    const result = await handleTasksQuery(
      envelope('tasks.query', { tenantId: 'pandoras', status: 'INVENTADO' }),
    );
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('INVALID_STATUS');
  });
});

describe('tasks.update', () => {
  it('no toca una tarea que no está en el tenant del agente', async () => {
    state.tasks = []; // la búsqueda por id + tenant no encuentra nada
    const result = await handleTaskUpdate(
      envelope('tasks.update', {
        tenantId: 'pandoras',
        id: '11111111-1111-4111-8111-111111111111',
        action: 'COMPLETE',
      }),
    );
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('TASK_NOT_FOUND');
    expect(state.updated).toBeNull();
  });

  it('cerrar una tarea propia marca DONE y completedAt', async () => {
    state.tasks = [{ id: '11111111-1111-4111-8111-111111111111', status: 'OPEN' }];
    const result = await handleTaskUpdate(
      envelope('tasks.update', {
        tenantId: 'pandoras',
        id: '11111111-1111-4111-8111-111111111111',
        action: 'COMPLETE',
      }),
    );
    expect(result.success).toBe(true);
    expect(state.updated.status).toBe('DONE');
    expect(state.updated.completedAt).toBeInstanceOf(Date);
  });

  it('exige una acción válida', async () => {
    state.tasks = [{ id: '11111111-1111-4111-8111-111111111111' }];
    const result = await handleTaskUpdate(
      envelope('tasks.update', {
        tenantId: 'pandoras',
        id: '11111111-1111-4111-8111-111111111111',
        action: 'BORRAR',
      }),
    );
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('INVALID_ACTION');
  });
});

describe('deals.create', () => {
  it('falla cerrado si el agente no es del tenant pandoras', async () => {
    const result = await handleDealCreate(
      envelope('deals.create', { tenantId: 'snarai', counterparty: 'X', kind: 'PROPOSAL' }),
    );
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('DEALS_SCOPE_PANDORAS_ONLY');
    expect(state.createRoomArgs).toBeNull();
  });

  it('crea la sala con NDA activo, actor del agente y estado DRAFT', async () => {
    const result = await handleDealCreate(
      envelope('deals.create', {
        tenantId: 'pandoras',
        counterparty: 'Fondo X',
        kind: 'PROPOSAL',
        title: 'Ronda',
      }),
    );

    expect(result.success).toBe(true);
    expect(state.createRoomArgs.actor).toBe('agent:lionfish-2');
    expect(state.createRoomArgs.ndaEnabled).toBe(true);
    expect((result.payload as any).roomStatus).toBe('DRAFT');
    expect((result.payload as any).publicId).toBe('PDR-NUEVO');
  });
});

describe('dealPods.create', () => {
  it('crea el pod en PAUSA y con el tenant del agente', async () => {
    const result = await handleDealPodCreate(
      envelope('dealPods.create', { tenantId: 'pandoras', code: 'PDR-X', displayName: 'Pod X' }),
    );
    expect(result.success).toBe(true);
    expect(state.inserted.status).toBe('PAUSED');
    expect(state.inserted.canonicalOrgId).toBe('pandoras');
    expect(state.inserted.createdBy).toBe('agent:lionfish-2');
  });

  it('devuelve POD_CODE_TAKEN cuando el código ya existe', async () => {
    state.podInsertError = 'duplicate key value violates unique constraint "nexus_deal_pods_code_unique"';
    const result = await handleDealPodCreate(
      envelope('dealPods.create', { tenantId: 'pandoras', code: 'PDR-X', displayName: 'Pod X' }),
    );
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('POD_CODE_TAKEN');
  });

  it('no crea pods para otros tenants', async () => {
    const result = await handleDealPodCreate(
      envelope('dealPods.create', { tenantId: 'snarai', code: 'PDR-Y', displayName: 'Pod Y' }),
    );
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('PODS_SCOPE_PANDORAS_ONLY');
  });
});

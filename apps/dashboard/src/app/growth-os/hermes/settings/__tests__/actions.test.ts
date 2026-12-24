import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/portal/resolve-portal-context', () => ({
  resolvePortalContext: vi.fn(),
}));
vi.mock('@/lib/domain/project-repository', () => ({
  ProjectRepository: {
    findBySlug: vi.fn(),
    updateTenantRuntimeConfig: vi.fn(),
  },
}));

import { getHermesConfig, saveHermesConfig } from '../actions';
import { resolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { ProjectRepository } from '@/lib/domain/project-repository';

const ctxWith = (permissions: string[]) => ({
  tenant: { permissions, organizationSlug: 'acme', actorId: 'collaborator:1' },
  organization: { slug: 'acme', id: 'org_1' },
});

describe('growth-os hermes settings actions — autoridad de portal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rechaza lectura sin sesión de portal', async () => {
    (resolvePortalContext as any).mockRejectedValue(new Error('NO_SESSION'));
    await expect(getHermesConfig('acme')).rejects.toThrow('UNAUTHORIZED');
    expect(ProjectRepository.findBySlug).not.toHaveBeenCalled();
  });

  it('rechaza lectura a un rol sin permiso de contenido', async () => {
    (resolvePortalContext as any).mockResolvedValue(ctxWith(['organization.read']));
    await expect(getHermesConfig('acme')).rejects.toThrow('FORBIDDEN_PERMISSION');
  });

  it('rechaza escritura sin sesión', async () => {
    (resolvePortalContext as any).mockRejectedValue(new Error('NO_SESSION'));
    await expect(saveHermesConfig('acme', { companyName: 'x' })).rejects.toThrow('UNAUTHORIZED');
    expect(ProjectRepository.updateTenantRuntimeConfig).not.toHaveBeenCalled();
  });

  it('guarda usando el slug canónico del contexto, no el del cliente', async () => {
    (resolvePortalContext as any).mockResolvedValue(ctxWith(['growth.content']));
    (ProjectRepository.findBySlug as any).mockResolvedValue({
      id: 1,
      slug: 'acme',
      tenantRuntimeConfig: {},
    });
    const result = await saveHermesConfig('acme', {
      companyName: 'Acme',
      industry: 'tech',
      agentName: 'Hermes',
      systemInstructions: 'instrucciones',
      salesPitch: 'pitch',
      evidenceLayer: [],
    });
    expect(result).toEqual({ success: true });
    expect(ProjectRepository.updateTenantRuntimeConfig).toHaveBeenCalledWith('acme', expect.objectContaining({
      domainPack: expect.objectContaining({ id: 'acme_domain_pack' }),
    }));
  });
});

'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { resolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { ProjectRepository } from '@/lib/domain/project-repository';

const SaveHermesConfigSchema = z.object({
  companyName: z.string().max(200).optional().default(''),
  industry: z.string().max(120).optional().default(''),
  systemInstructions: z.string().max(8000).optional().default(''),
  salesPitch: z.string().max(8000).optional().default(''),
  agentName: z.string().max(200).optional().default('Hermes'),
  evidenceLayer: z.array(z.any()).max(200).optional(),
});

async function requireSettingsActor(requestedSlug: string) {
  let ctx;
  try {
    ctx = await resolvePortalContext(requestedSlug);
  } catch {
    throw new Error('UNAUTHORIZED');
  }
  const canEdit =
    ctx.tenant.permissions.includes('growth.content') ||
    ctx.tenant.permissions.includes('settings.write');
  if (!canEdit) {
    throw new Error('FORBIDDEN_PERMISSION');
  }
  return ctx;
}

export async function getHermesConfig(projectSlug: string) {
  const ctx = await requireSettingsActor(projectSlug);
  const projectRecord = await ProjectRepository.findBySlug(ctx.organization.slug);

  if (!projectRecord) {
    throw new Error('Project not found');
  }

  const config = (projectRecord.tenantRuntimeConfig as Record<string, any>) || {};
  return config.domainPack || config.knowledgePack || null;
}

export async function saveHermesConfig(projectSlug: string, formData: unknown) {
  const ctx = await requireSettingsActor(projectSlug);
  const parsed = SaveHermesConfigSchema.safeParse(formData);
  if (!parsed.success) {
    throw new Error('INVALID_INPUT');
  }
  const data = parsed.data;
  if (data.evidenceLayer && JSON.stringify(data.evidenceLayer).length > 40_000) {
    throw new Error('PAYLOAD_TOO_LARGE');
  }

  const canonicalSlug = ctx.organization.slug;
  const projectRecord = await ProjectRepository.findBySlug(canonicalSlug);

  if (!projectRecord) {
    throw new Error('Project not found');
  }

  const currentConfig = (projectRecord.tenantRuntimeConfig as Record<string, any>) || {};
  const currentDomainPack = currentConfig.domainPack || {};
  
  const updatedDomainPack = {
    ...currentDomainPack,
    id: `${canonicalSlug}_domain_pack`,
    name: `${data.companyName} Domain Pack`,
    version: currentDomainPack.version || '1.0.0',
    soul: {
      ...(currentDomainPack.soul || {}),
      agentName: data.agentName || 'Hermes',
      proactivity: {
        ...(currentDomainPack.soul?.proactivity || {})
      }
    },
    knowledgeDef: {
      ...(currentDomainPack.knowledgeDef || {}),
      companyName: data.companyName,
      industry: data.industry,
      systemInstructions: data.systemInstructions,
      salesPitch: data.salesPitch
    },
    evidenceLayer: data.evidenceLayer || currentDomainPack.evidenceLayer || []
  };

  const updatedConfig = {
    ...currentConfig,
    domainPack: updatedDomainPack
  };

  await ProjectRepository.updateTenantRuntimeConfig(canonicalSlug, updatedConfig);

  revalidatePath(`/growth-os/hermes/settings`);
  revalidatePath(`/portal/${canonicalSlug}/overview`);
  return { success: true };
}

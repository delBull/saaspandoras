'use server';

import { revalidatePath } from 'next/cache';
import { resolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { assertPortalPermission } from '@/lib/portal/permissions';
import { getOrganizationForProject, updateOrganization, ensureOrganizationForProject } from '@/lib/portal/organizations';

export type SaveOrganizationResult =
  | { success: true; org: { id: string; name: string; slug: string } }
  | { success: false; error: string };

export async function saveOrganizationAction(
  projectSlug: string,
  input: { name: string; slug?: string | null },
): Promise<SaveOrganizationResult> {
  try {
    const ctx = await resolvePortalContext(projectSlug);
    assertPortalPermission(ctx.tenant.permissions, 'organization.update');
    const org =
      (await getOrganizationForProject(ctx.organization.projectId)) ??
      (await ensureOrganizationForProject({
        projectId: ctx.organization.projectId,
        projectTitle: ctx.organization.name,
        ownerEmail: null,
      }));
    const updated = await updateOrganization({ organizationId: org.id, name: input.name, slug: input.slug });
    revalidatePath(`/portal/${ctx.organization.slug}/organization`);
    revalidatePath(`/portal/${ctx.organization.slug}/agora`);
    return { success: true, org: { id: updated.id, name: updated.name, slug: updated.slug } };
  } catch (error) {
    console.error('[portal/organization] save failed:', error);
    return {
      success: false,
      error: error instanceof Error && error.message ? error.message : 'No se pudo guardar la organización.',
    };
  }
}

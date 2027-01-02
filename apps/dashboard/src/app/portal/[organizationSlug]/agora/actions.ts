'use server';

import { revalidatePath } from 'next/cache';
import { resolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { assertPortalPermission } from '@/lib/portal/permissions';
import { updateTenantAgoraProfile } from '@/lib/agora/tenant-profile';
import type { AgoraReadiness, TenantAgoraProfile } from '@/lib/agora/tenant-profile';

export type SaveAgoraProfileResult =
  | { success: true; profile: TenantAgoraProfile; readiness: AgoraReadiness }
  | { success: false; error: string };

export async function saveAgoraProfileAction(
  organizationSlug: string,
  input: unknown,
): Promise<SaveAgoraProfileResult> {
  try {
    const ctx = await resolvePortalContext(organizationSlug);
    assertPortalPermission(ctx.tenant.permissions, 'agora.profile.write');
    const result = await updateTenantAgoraProfile(ctx.organization.slug, input);
    revalidatePath(`/portal/${ctx.organization.slug}/agora`);
    revalidatePath(`/marketplace/${ctx.organization.slug}`);
    revalidatePath('/marketplace');
    revalidatePath('/marketplace/catalog');
    return { success: true, ...result };
  } catch (error) {
    console.error('[portal/agora] save failed:', error);
    return {
      success: false,
      error: error instanceof Error && error.message ? error.message : 'No se pudo guardar el perfil Agora.',
    };
  }
}

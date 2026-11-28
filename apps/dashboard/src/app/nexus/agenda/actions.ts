"use server";

import { revalidatePath } from "next/cache";
import { getNexusAuthContext } from '@saasfly/shared';
import { getNexusAuth } from '@/lib/nexus/server-auth';
import { CancelMeetingHandler } from "@/lib/nexus/meeting-domain";

export async function cancelMeetingAction(meetingId: string) {
  try {
    const authCtx = await getNexusAuth('NEXUS'); // Note: Server actions handle auth via cookies typically. Wait, getNexusAuthContext in Server Components requires `null, token` or `headers()`.
    
    // In Server Actions, we can just pass null for headers since we don't have them easily accessible as Request headers, or we can use next/headers
    const { headers } = await import("next/headers");
    const reqHeaders = await headers();
    const authCtxFromHeaders = await getNexusAuthContext(reqHeaders);

    const result = await CancelMeetingHandler.execute(meetingId, authCtxFromHeaders);

    if (!result.success) {
      return { success: false, error: result.error };
    }

    revalidatePath("/nexus/agenda");
    return { success: true };
  } catch (error: any) {
    console.error("[CancelMeetingAction] Error:", error);
    return { success: false, error: "Internal Server Error" };
  }
}
export async function archiveMeetingAction(meetingId: string) {
  try {
    const { headers } = await import("next/headers");
    const reqHeaders = await headers();
    const authCtx = await getNexusAuthContext(reqHeaders);

    const { ArchiveMeetingHandler } = await import("@/lib/nexus/meeting-domain");
    const result = await ArchiveMeetingHandler.execute(meetingId, authCtx);

    if (!result.success) {
      return { success: false, error: result.error };
    }

    revalidatePath("/nexus/agenda");
    return { success: true };
  } catch (error: any) {
    console.error("[ArchiveMeetingAction] Error:", error);
    return { success: false, error: "Internal Server Error" };
  }
}

export async function launchImmediateMeetingAction() {
  try {
    const { headers } = await import("next/headers");
    const reqHeaders = await headers();
    const authCtx = await getNexusAuthContext(reqHeaders);

    const { LaunchImmediateMeetingHandler } = await import("@/lib/nexus/meeting-domain");
    const result = await LaunchImmediateMeetingHandler.execute(authCtx);

    if (!result.success) {
      return { success: false, error: result.error };
    }

    revalidatePath("/nexus/agenda");
    return { success: true, meetingId: result.meetingId, meetingLink: result.meetingLink };
  } catch (error: any) {
    console.error("[LaunchMeetingAction] Error:", error);
    return { success: false, error: "Internal Server Error" };
  }
}

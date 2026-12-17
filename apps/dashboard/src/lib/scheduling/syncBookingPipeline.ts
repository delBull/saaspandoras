/**
 * 🔄 SYNC BOOKING TO PIPELINE
 * src/lib/scheduling/syncBookingPipeline.ts
 *
 * Canonical unified pipeline synchronization for Pandora's Sovereign Agenda.
 * Used by both Server Actions (bookSlot) and REST API (POST /api/v1/scheduling/book).
 *
 * Guarantees:
 * 1. Single source of truth (zero duplicate logic).
 * 2. Idempotent scoring (+50 score only if not already scheduled).
 * 3. Client CRM integration with lastBooking metadata.
 * 4. Multi-channel notifications:
 *    - Branded Email (Tenant identity + subtle Pandora's footer, OR 100% Pandoras) with .ics invite.
 *    - WhatsApp / SMS dispatch if preferred.
 *    - Telegram alert with strict tenant vs pandoras separation (and Founder vs Ops role separation).
 *    - Discord Webhook integration.
 */

import { shortMeetingUrl } from '@/lib/meet/meeting-links';
import { db } from '@saasfly/db';
import { marketingLeads, clients, projects, nexusCollaborators, users } from '@saasfly/db/schema';
import { eq, sql, normalizeLeadSource, recordMissingLeadSource } from "@saasfly/db-core";
import { sendBookingConfirmedEmail } from '@/lib/email/scheduler-mailer';
import { sendSchedulerTelegramAlert } from '@/lib/scheduling/scheduler-telegram-notifier';
import { sendSchedulerNotification } from '@/lib/discord/scheduler-notifier';
import { SignalWireService } from '@saasfly/shared';

export interface SyncBookingPipelineParams {
  bookingId: string;
  slotStartTime: Date;
  slotEndTime: Date;
  leadData: {
    name: string;
    email: string;
    phone?: string;
    preference?: 'email' | 'whatsapp' | 'both';
    notes?: string;
    fingerprint?: string;
  };
  meetingLink?: string;
  projectId?: number;
  tenantSlug?: string;
  hostUserId?: string;
  hostRole?: 'FOUNDER' | 'OPERATIONS' | 'MEMBER';
}

/**
 * Resuelve el colaborador de Nexus que funge como HOST de la reunión.
 * Sin esto la reunión se creaba con host_collaborator_id NULL y por eso NO aparecía
 * en la Agenda del operador (la agenda filtra por host o participante).
 */
export async function resolveHostCollaboratorId(hostUserId?: string, canonicalOrgId?: string): Promise<number | null> {
  try {
    if (hostUserId) {
      // 1. Vínculo explícito users.id ↔ nexus_collaborators.user_id (funciona
      //    incluso cuando el usuario es sólo wallet y no tiene correo).
      const [byUserId] = await db
        .select({ id: nexusCollaborators.id })
        .from(nexusCollaborators)
        .where(
          sql`${nexusCollaborators.userId} = ${hostUserId} AND ${nexusCollaborators.status} = 'ACTIVE'`,
        )
        .limit(1);
      if (byUserId) return byUserId.id;

      // 2. Fallback histórico por correo.
      const [host] = await db
        .select({ email: users.email })
        .from(users)
        .where(eq(users.id, hostUserId))
        .limit(1);
      if (host?.email) {
        const [byEmail] = await db
          .select({ id: nexusCollaborators.id })
          .from(nexusCollaborators)
          .where(
            sql`lower(${nexusCollaborators.email}) = ${host.email.toLowerCase()} AND ${nexusCollaborators.status} = 'ACTIVE'`,
          )
          .limit(1);
        if (byEmail) return byEmail.id;
      }
    }

    // 3. Fallback por tenant: el calendario público (/schedule/pandoras) puede
    //    resolver un usuario de plataforma sin vínculo; el anfitrión canónico es
    //    un operador activo de esa organización. Sin esto la reunión nace con
    //    host NULL y desaparece de /nexus/agenda.
    if (canonicalOrgId) {
      const candidates = await db
        .select({ id: nexusCollaborators.id, role: nexusCollaborators.role })
        .from(nexusCollaborators)
        .where(
          sql`${nexusCollaborators.canonicalOrgId} = ${canonicalOrgId} AND ${nexusCollaborators.status} = 'ACTIVE'`,
        );
      const priority: Record<string, number> = {
        SUPER_ADMIN: 0,
        OWNER: 1,
        ADMIN: 2,
        ADMIN_OPERATIONS: 3,
        ADMIN_MARKETING: 4,
        OPERATOR: 5,
        MARKETING: 6,
        COLLABORATOR: 7,
      };
      const chosen = candidates.sort(
        (a, b) =>
          (priority[String(a.role || '').toUpperCase()] ?? 99) -
          (priority[String(b.role || '').toUpperCase()] ?? 99),
      )[0];
      if (chosen) return chosen.id;
    }
  } catch (error) {
    console.error('[SyncBookingPipeline] No se pudo resolver el host:', error);
  }
  return null;
}

export async function syncBookingToPipeline(params: SyncBookingPipelineParams): Promise<{
  success: boolean;
  bookingId: string;
  projectId: number;
  brandName: string;
  meetingId: string | null;
  meetingLink: string | null;
}> {
  const {
    bookingId,
    slotStartTime,
    slotEndTime,
    leadData,
    meetingLink = 'https://meet.google.com/pdr-sovereign-call',
    projectId,
    tenantSlug,
    hostUserId,
    hostRole,
  } = params;

  const normalizedEmail = leadData.email.toLowerCase().trim();
  const now = new Date();

  // 1. Resolve Project for Tenant Awareness
  let targetProject: any = null;
  try {
    if (projectId) {
      targetProject = await db.query.projects.findFirst({
        where: eq(projects.id, projectId),
      });
    } else if (tenantSlug) {
      targetProject = await db.query.projects.findFirst({
        where: eq(projects.slug, tenantSlug),
      });
    }

    // Default to pandoras project if not found or empty
    if (!targetProject) {
      targetProject = await db.query.projects.findFirst({
        where: eq(projects.slug, 'pandoras'),
      });
    }
  } catch (err) {
    console.warn('[SyncBookingPipeline] Project resolution warning:', err);
  }

  const effectiveProjectId = targetProject?.id || 1;
  const isPandoras =
    !targetProject ||
    targetProject.slug === 'pandoras' ||
    targetProject.slug === 'saaspandoras' ||
    tenantSlug === 'pandoras';

  const brandName = isPandoras ? "Pandora's" : (targetProject?.title || tenantSlug || 'Tenant');
  // La Agenda de Nexus y los colaboradores usan el slug canónico ('pandoras',
  // 'snarai'), no el UUID de `projects.organization_id`.
  const canonicalOrgId = targetProject?.slug || tenantSlug || 'pandoras';

  // 1.5. Create Sovereign Meeting Entity (host + participante con token de asistencia)
  const appBaseUrl =
    process.env.NEXT_PUBLIC_APP_URL ??
    (process.env.NODE_ENV === 'production' ? 'https://dash.pandoras.finance' : 'http://localhost:3000');

  let finalMeetingLink = meetingLink;
  let sovereignMeetingId: string | null = null;
  try {
    const { AgendaCore } = await import('@saasfly/agenda-sdk');
    const hostCollaboratorId = await resolveHostCollaboratorId(hostUserId, canonicalOrgId);
    const durationMinutes = Math.max(
      15,
      Math.round((slotEndTime.getTime() - slotStartTime.getTime()) / 60000)
    );

    const meeting = await AgendaCore.createMeeting({
      canonicalOrgId,
      hostCollaboratorId,
      scheduledFor: slotStartTime,
      durationMinutes,
      appointmentId: bookingId,
      participants: [{ email: normalizedEmail }],
    });

    sovereignMeetingId = meeting.id;
    const leadToken = meeting.participants?.[0]?.joinToken;
    finalMeetingLink = shortMeetingUrl(appBaseUrl, meeting.id, leadToken ?? null);

    if (!hostCollaboratorId) {
      console.warn(
        '[SyncBookingPipeline] Reunión sin host de Nexus (hostUserId sin colaborador). No aparecerá en la agenda del operador.'
      );
    }
  } catch (meetErr) {
    console.error('[SyncBookingPipeline] Failed to create Sovereign Meeting:', meetErr);
  }

  // 2. Marketing Lead Upsert with Idempotent Scoring (+50)
  try {
    const { IdentityService } = await import('@/lib/marketing/identity-service');
    const identityHash = IdentityService.getIdentityHash(normalizedEmail, null, leadData.fingerprint);

    const [bookingLead] = await db
      .insert(marketingLeads)
      .values({
        projectId: effectiveProjectId,
        email: normalizedEmail,
        name: leadData.name,
        phoneNumber: leadData.phone || null,
        status: 'scheduled',
        intent: 'other',
        quality: 'high',
        score: 50,
        scope: 'b2b',
        fingerprint: leadData.fingerprint || null,
        identityHash: identityHash as string,
        // Una cita no declara canal comercial. Si el lead ya existía con origen,
        // el `set` de abajo no lo toca; si es nuevo, queda marcado como tal.
        source: normalizeLeadSource(null),
      })
      .onConflictDoUpdate({
        target: [marketingLeads.projectId, marketingLeads.identityHash],
        set: {
          status: 'scheduled',
          quality: 'high',
          score: sql`
            CASE 
              WHEN ${marketingLeads.status} != 'scheduled' 
              THEN ${marketingLeads.score} + 50 
              ELSE ${marketingLeads.score} 
            END`,
          updatedAt: new Date(),
          name: leadData.name,
          phoneNumber: leadData.phone || null,
        },
      })
      .returning({ id: marketingLeads.id, source: marketingLeads.source });

    await recordMissingLeadSource(db, {
      leadId: bookingLead?.id,
      source: bookingLead?.source,
      projectId: effectiveProjectId,
      origin: 'agenda',
    });
  } catch (leadErr) {
    console.error('[SyncBookingPipeline] Marketing lead sync error (non-blocking):', leadErr);
  }

  // 3. Sync to CRM (Clients)
  try {
    await db
      .insert(clients)
      .values({
        email: normalizedEmail,
        name: leadData.name,
        whatsapp: leadData.phone || null,
        status: 'negotiating',
        source: 'scheduling',
        metadata: {
          bookingId,
          bookedAt: now.toISOString(),
          tenantSlug: targetProject?.slug || tenantSlug || 'pandoras',
          notes: leadData.notes,
        },
      })
      .onConflictDoUpdate({
        target: [clients.email],
        set: {
          status: 'negotiating',
          name: leadData.name,
          whatsapp: leadData.phone || null,
          metadata: sql`jsonb_set(
            COALESCE(${clients.metadata}, '{}'::jsonb), 
            '{lastBooking}', 
            ${JSON.stringify({
              bookingId,
              bookedAt: now.toISOString(),
              tenantSlug: targetProject?.slug || tenantSlug || 'pandoras',
            })}::jsonb
          )`,
        },
      });
  } catch (crmErr) {
    console.error('[SyncBookingPipeline] CRM clients sync error (non-blocking):', crmErr);
  }

  // 4. Multi-Channel Notifications Dispatch
  const notificationTasks: Promise<any>[] = [];

  // 4.1 Email with Brand Identity & .ics attachment
  notificationTasks.push(
    sendBookingConfirmedEmail(normalizedEmail, {
      name: leadData.name,
      start: slotStartTime,
      end: slotEndTime,
      meetingLink: finalMeetingLink,
      brand: {
        name: brandName,
        isPandoras,
        logoUrl: targetProject?.logoUrl || undefined,
      },
    }).catch((err) => console.error('[SyncBookingPipeline] Email confirmation error:', err))
  );

  // 4.2 Telegram Notification (Strict Tenant vs Pandoras & Role Separation)
  notificationTasks.push(
    sendSchedulerTelegramAlert({
      bookingId,
      startTime: slotStartTime,
      lead: {
        name: leadData.name,
        email: normalizedEmail,
        phone: leadData.phone,
        notes: leadData.notes,
      },
      meetingLink: finalMeetingLink,
      tenantSlug: targetProject?.slug || tenantSlug,
      project: targetProject,
      hostUserId,
      hostRole,
    }).catch((err) => console.error('[SyncBookingPipeline] Telegram notification error:', err))
  );

  // 4.3 Discord Webhook
  const projectWebhookUrl = targetProject?.discordWebhookUrl || null;
  notificationTasks.push(
    sendSchedulerNotification(
      bookingId,
      slotStartTime,
      {
        name: leadData.name,
        email: normalizedEmail,
        notes: leadData.notes,
        phone: leadData.phone,
        projectTitle: brandName,
      },
      false, // already confirmed
      projectWebhookUrl,
      finalMeetingLink
    ).catch((err) => console.error('[SyncBookingPipeline] Discord notification error:', err))
  );

  // 4.4 WhatsApp / SMS Dispatch if requested
  const preference = leadData.preference || 'email';
  if ((preference === 'whatsapp' || preference === 'both') && leadData.phone) {
    const formattedPhone = leadData.phone.replace(/[^+\d]/g, '');
    const dateReadable = slotStartTime.toLocaleDateString('es-MX', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    const timeReadable = slotStartTime.toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const smsText = isPandoras
      ? `Hola ${leadData.name}, tu sesión con Pandora's está confirmada para el ${dateReadable} a las ${timeReadable}. Acceso: ${finalMeetingLink}`
      : `Hola ${leadData.name}, tu sesión con ${brandName} está confirmada para el ${dateReadable} a las ${timeReadable}. Acceso: ${finalMeetingLink}`;

    notificationTasks.push(
      SignalWireService.sendSMS({
        to: formattedPhone,
        body: smsText,
      }).catch((err) => console.error('[SyncBookingPipeline] SMS/WhatsApp dispatch error:', err))
    );
  }

  // Execute non-blocking notification dispatches
  await Promise.allSettled(notificationTasks);

  return {
    success: true,
    bookingId,
    projectId: effectiveProjectId,
    brandName,
    meetingId: sovereignMeetingId,
    meetingLink: finalMeetingLink,
  };
}

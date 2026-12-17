import { NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { eq, or, and, inArray, isNull, sql } from "@saasfly/db-core";
import {
  meetings,
  meetingParticipants,
  schedulingBookings,
  nexusCollaborators
} from '@saasfly/db/schema';
import { getNexusAuthContext } from '@saasfly/shared';
import jwt from 'jsonwebtoken';
import { reapStaleLiveMeetings } from '@/lib/nexus/meeting-reaper';

const MEET_JOIN_SECRET = process.env.MEET_JOIN_SECRET;

export async function GET(req: Request) {
  try {
    const authCtx = await getNexusAuthContext(new Headers(req.headers));

    if (!authCtx.isAuthenticated || !authCtx.collaboratorId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { canonicalOrgId, collaboratorId } = authCtx;
    const orgId = canonicalOrgId ?? 'pandoras';

    // Higiene: sesiones terminadas/vacías se marcan `ended` antes de listar.
    try {
      await reapStaleLiveMeetings(new Date(), { orgId, emptyGraceMs: 0 });
    } catch (reaperError) {
      console.error('[NexusTMA_Agenda] Reaper error:', reaperError);
    }

    // 1. Fetch meetings where the collaborator is either the host OR a participant
    // Since we are optimizing for "Upcoming", we want meetings that end in the future or are active.
    
    // Find meetings where user is participant
    const email = authCtx.email?.toLowerCase().trim() || null;
    const participantRows = await db
      .select({ meetingId: meetingParticipants.meetingId })
      .from(meetingParticipants)
      .where(
        email
          ? or(
              eq(meetingParticipants.identityId, collaboratorId.toString()),
              sql`lower(${meetingParticipants.identityId}) = ${email}`,
            )
          : eq(meetingParticipants.identityId, collaboratorId.toString()),
      );

    const participantMeetingIds = participantRows.map((r) => r.meetingId);

    let whereClause;
    if (participantMeetingIds.length > 0) {
      whereClause = and(
        eq(meetings.canonicalOrgId, orgId),
        isNull(meetings.archivedAt),
        inArray(meetings.status, ['scheduled', 'live']),
        or(
          eq(meetings.hostCollaboratorId, Number(collaboratorId)),
          inArray(meetings.id, participantMeetingIds)
        )
      );
    } else {
      whereClause = and(
        eq(meetings.canonicalOrgId, orgId),
        isNull(meetings.archivedAt),
        inArray(meetings.status, ['scheduled', 'live']),
        eq(meetings.hostCollaboratorId, Number(collaboratorId))
      );
    }

    // Build the query
    const agendaRows = await db
      .select({
        meeting: meetings,
        booking: schedulingBookings,
        host: nexusCollaborators
      })
      .from(meetings)
      .leftJoin(schedulingBookings, eq(meetings.appointmentId, schedulingBookings.id))
      .leftJoin(nexusCollaborators, eq(meetings.hostCollaboratorId, nexusCollaborators.id))
      .where(whereClause)
      .orderBy(meetings.startsAt);

    const now = new Date();

    const formattedMeetings = agendaRows.map((row) => {
      const isHost = row.meeting.hostCollaboratorId?.toString() === collaboratorId.toString();
      const startsAt = row.meeting.startsAt ? new Date(row.meeting.startsAt) : now;
      const endsAt = row.meeting.endsAt ? new Date(row.meeting.endsAt) : new Date(startsAt.getTime() + 30 * 60000);
      
      const minutesUntilStart = (startsAt.getTime() - now.getTime()) / 60000;
      
      // Server-side policy:
      // Can join if it's active, or if it's scheduled and starts in less than 15 minutes.
      const canJoin = row.meeting.status === 'live' || 
                      (row.meeting.status === 'scheduled' && minutesUntilStart <= 15 && minutesUntilStart > -60);
                      
      // Only host or authorized collaborator can cancel
      const canCancel = isHost && row.meeting.status === 'scheduled';
      
      // Title derivation (Fallback to "Sovereign Meet" if not tied to a booking)
      const title = row.booking ? `Reunión con ${row.booking.leadName}` : 'Sovereign Meet';

      // --- SECURE JOIN URL ---
      // We never expose the raw meetingId in the URL.
      // We issue a short-lived (15min) HMAC-signed reference token that embeds
      // meetingId + collaboratorId + orgId. The /meet/token endpoint verifies it.
      let joinUrl: string | null = null;
      if (canJoin) {
        if (!MEET_JOIN_SECRET) {
          // Fail-closed: misconfiguration → no join available
          console.warn('[NexusTMA_Agenda] MEET_JOIN_SECRET not configured — joinUrl disabled');
        } else {
          const joinRef = jwt.sign(
            { meetingId: row.meeting.id, collaboratorId: collaboratorId.toString(), orgId },
            MEET_JOIN_SECRET,
            { algorithm: 'HS256', expiresIn: '15m' }
          );
          joinUrl = `https://dash.pandoras.finance/meet?ref=${joinRef}`;
        }
      }

      return {
        id: row.meeting.id,
        title,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        status: row.meeting.status,
        hostName: row.host?.name ?? 'Administrador',
        actions: {
          canJoin,
          canStart: isHost && canJoin,
          canCancel,
        },
        joinUrl
      };
    });

    return NextResponse.json({
      agenda: formattedMeetings,
      generatedAt: new Date().toISOString()
    });

  } catch (error: any) {
    console.error('[NexusTMA_Agenda] Error:', error.message);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

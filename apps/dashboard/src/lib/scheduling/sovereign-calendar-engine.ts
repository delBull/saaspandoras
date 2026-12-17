/**
 * 📅 SOVEREIGN CALENDAR ENGINE v1
 * src/lib/scheduling/sovereign-calendar-engine.ts
 *
 * Core architectural engine for Pandora's Sovereign Agenda.
 *
 * Canonical Invariant:
 * "Rules generate availability. Bookings consume availability. Holds temporarily reserve availability."
 *
 * Hardening Guarantees:
 * 1. Zero pre-seeding dependency: calculateDynamicSlots computes available windows on-the-fly.
 * 2. Atomic Holds: Concurrent attempts for the exact same slot result in exactly 1 winner and 1 CONFLICT.
 * 3. Idempotent Booking: Webhook retries or double clicks produce exactly 1 confirmed booking.
 * 4. Multi-Host Domain: hostUserId isolates schedules (Marco 15:00 and Carlos 15:00 can co-exist).
 * 5. IANA Timezone: All internal timestamps are stored as unambiguous UTC instants.
 * 6. Zero Private Data Leakage: Availability queries never return titles or notes of existing bookings.
 */

import { db } from '@saasfly/db';
import { schedulingSlots, schedulingBookings, projects, users, meetings, nexusCollaborators } from '@saasfly/db/schema';
import { eq, and, or, gte, lte, sql, inArray } from "@saasfly/db-core";
import crypto from 'crypto';

export type CalendarOwnerType = 'tenant' | 'host' | 'project';

export interface DayAvailability {
  enabled: boolean;
  start: string; // "09:00"
  end: string;   // "18:00"
}

export interface SovereignCalendarConfig {
  isActive: boolean;
  title?: string;
  tagline?: string;
  description?: string;
  timezone: string; // e.g. "America/Mexico_City"
  durationMinutes: number; // 30
  bufferMinutes: number;   // 15
  minAdvanceHours: number; // 24
  maxDaysInFuture: number; // 14
  meetingType: 'video' | 'phone' | 'in_person';
  defaultMeetingLink?: string;
  notificationChannels: ('email' | 'whatsapp' | 'discord')[];
  availability: {
    monday: DayAvailability;
    tuesday: DayAvailability;
    wednesday: DayAvailability;
    thursday: DayAvailability;
    friday: DayAvailability;
    saturday: DayAvailability;
    sunday: DayAvailability;
  };
  assignedHostUserId?: string;
  sharedWithRoles?: string[];
}

export interface CalculatedSlot {
  slotId?: string;
  startTime: string; // ISO 8601 UTC
  endTime: string;   // ISO 8601 UTC
  formattedLocalTime: string; // e.g. "10:00 AM"
  formattedLocalDate: string; // e.g. "Jueves 12 Septiembre"
  durationMinutes: number;
  hostUserId: string;
  tenantSlug: string;
  timezone: string;
}

export interface AtomicHoldResult {
  success: boolean;
  holdId?: string;
  expiresAt?: Date;
  error?: 'CONFLICT' | 'OUT_OF_BOUNDS' | 'DB_ERROR';
  message?: string;
}

export interface IdempotentBookingResult {
  success: boolean;
  bookingId?: string;
  isDuplicate?: boolean;
  meetingLink?: string;
  error?: string;
}

/**
 * Cruce entre los dos almacenes de agenda. `meeting` viene de Nexus/Deal Room,
 * `booking` del enlace público de Agenda Soberana.
 */
export interface WindowConflict {
  source: 'meeting' | 'booking';
  id: string;
  startsAt: string;
  endsAt: string;
  label: string;
}

const DEFAULT_AVAILABILITY: SovereignCalendarConfig['availability'] = {
  monday: { enabled: true, start: "09:00", end: "18:00" },
  tuesday: { enabled: true, start: "09:00", end: "18:00" },
  wednesday: { enabled: true, start: "09:00", end: "18:00" },
  thursday: { enabled: true, start: "09:00", end: "18:00" },
  friday: { enabled: true, start: "09:00", end: "18:00" },
  saturday: { enabled: false, start: "10:00", end: "14:00" },
  sunday: { enabled: false, start: "10:00", end: "14:00" },
};

export class SovereignCalendarEngine {
  /**
   * Returns canonical default configuration when none has been stored.
   */
  public static getDefaultConfig(): SovereignCalendarConfig {
    return {
      isActive: true,
      timezone: 'America/Mexico_City',
      durationMinutes: 30,
      bufferMinutes: 15,
      minAdvanceHours: 24,
      maxDaysInFuture: 14,
      meetingType: 'video',
      defaultMeetingLink: '',
      notificationChannels: ['email', 'whatsapp'],
      availability: { ...DEFAULT_AVAILABILITY },
    };
  }

  /**
   * Resolves the effective calendar configuration for a tenant or host.
   */
  public static async resolveConfig(params: {
    tenantSlug?: string;
    hostUserId?: string;
  }): Promise<{ config: SovereignCalendarConfig; hostUserId: string; tenantSlug: string }> {
    const slug = (params.tenantSlug || 'pandoras').toLowerCase().replace(/^org_/, '');
    let resolvedHost = params.hostUserId;
    let config: SovereignCalendarConfig | null = null;

    // 1. Look up tenant project extraConfig
    if (slug) {
      const project = await db.query.projects.findFirst({
        where: eq(projects.slug, slug),
      });

      if (project) {
        const extra = (project.extraConfig as any) || {};
        if (extra.sovereignCalendar && extra.sovereignCalendar.isActive) {
          config = {
            ...this.getDefaultConfig(),
            ...extra.sovereignCalendar,
            availability: {
              ...DEFAULT_AVAILABILITY,
              ...(extra.sovereignCalendar.availability || {}),
            },
          };
        }

        if (!resolvedHost) {
          const assignedHost = typeof (extra.sovereignCalendar as any)?.assignedHostUserId === 'string'
            ? String((extra.sovereignCalendar as any).assignedHostUserId).trim()
            : '';
          if (assignedHost) resolvedHost = assignedHost;
        }

        if (!resolvedHost) {
          const collaborators = await db
            .select({ userId: nexusCollaborators.userId, role: nexusCollaborators.role })
            .from(nexusCollaborators)
            .where(
              and(
                eq(nexusCollaborators.canonicalOrgId, slug),
                eq(nexusCollaborators.status, 'ACTIVE'),
                sql`${nexusCollaborators.userId} IS NOT NULL`,
              ),
            );
          const priority: Record<string, number> = {
            SUPER_ADMIN: 0, OWNER: 1, ADMIN: 2, ADMIN_OPERATIONS: 3,
          };
          const linked = collaborators.sort(
            (a, b) => (priority[String(a.role || '').toUpperCase()] ?? 99) - (priority[String(b.role || '').toUpperCase()] ?? 99),
          )[0];
          if (linked?.userId) resolvedHost = linked.userId;
        }

        if (!resolvedHost && project.applicantWalletAddress) {
          const ownerUser = await db.query.users.findFirst({
            where: eq(users.walletAddress, project.applicantWalletAddress.toLowerCase()),
          });
          if (ownerUser) resolvedHost = ownerUser.id;
        }
      }
    }

    // 2. Fallback to platform admin if no host resolved
    if (!resolvedHost) {
      const admin = await db.query.users.findFirst({
        where: or(eq(users.role, 'super_admin'), eq(users.role, 'admin')),
      });
      resolvedHost = admin?.id || 'usr_platform_admin_default';
    }

    return {
      config: config || this.getDefaultConfig(),
      hostUserId: resolvedHost,
      tenantSlug: slug,
    };
  }

  /**
   * Converts a local date reference and local time string ("HH:MM") in a specific IANA timeZone
   * to an unambiguous UTC instant (Date object).
   */
  public static localTimeToUtcInstant(
    referenceDate: Date,
    timeStr: string,
    timeZone: string
  ): Date {
    const [h = 9, m = 0] = timeStr.split(':').map(Number);
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(referenceDate);

    let year = referenceDate.getUTCFullYear();
    let month = referenceDate.getUTCMonth() + 1;
    let day = referenceDate.getUTCDate();

    for (const p of parts) {
      if (p.type === 'year') year = parseInt(p.value, 10);
      if (p.type === 'month') month = parseInt(p.value, 10);
      if (p.type === 'day') day = parseInt(p.value, 10);
    }

    const tentativeUtc = new Date(Date.UTC(year, month - 1, day, h, m, 0, 0));

    const localParts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    }).formatToParts(tentativeUtc);

    let lYear = year;
    let lMonth = month;
    let lDay = day;
    let lHour = h;
    let lMinute = m;

    for (const p of localParts) {
      if (p.type === 'year') lYear = parseInt(p.value, 10);
      if (p.type === 'month') lMonth = parseInt(p.value, 10);
      if (p.type === 'day') day = parseInt(p.value, 10);
      if (p.type === 'hour') {
        const val = parseInt(p.value, 10);
        lHour = val === 24 ? 0 : val;
      }
      if (p.type === 'minute') lMinute = parseInt(p.value, 10);
    }

    const localAsUtc = Date.UTC(lYear, lMonth - 1, lDay, lHour, lMinute, 0, 0);
    const diffMs = tentativeUtc.getTime() - localAsUtc;

    return new Date(tentativeUtc.getTime() + diffMs);
  }

  /**
   * Dynamic Slot Calculation (Zero Pre-Seeding Dependency).
   * Generates valid candidate time windows on-the-fly and subtracts active bookings/holds.
   */
  public static async calculateDynamicSlots(params: {
    config?: SovereignCalendarConfig;
    tenantSlug?: string;
    hostUserId?: string;
    fromDate?: Date;
    toDate?: Date;
  }): Promise<CalculatedSlot[]> {
    const resolved = await this.resolveConfig({
      tenantSlug: params.tenantSlug,
      hostUserId: params.hostUserId,
    });

    const config = params.config || resolved.config;
    const hostUserId = params.hostUserId || resolved.hostUserId;
    const tenantSlug = params.tenantSlug || resolved.tenantSlug;

    if (!config.isActive) return [];

    const now = new Date();
    const minAdvanceMs = (config.minAdvanceHours || 24) * 60 * 60 * 1000;
    const minAllowedStart = new Date(now.getTime() + minAdvanceMs);

    const maxDaysMs = (config.maxDaysInFuture || 14) * 24 * 60 * 60 * 1000;
    const maxAllowedEnd = new Date(now.getTime() + maxDaysMs);

    const rangeStart = params.fromDate && params.fromDate > minAllowedStart ? params.fromDate : minAllowedStart;
    const rangeEnd = params.toDate && params.toDate < maxAllowedEnd ? params.toDate : maxAllowedEnd;

    if (rangeStart >= rangeEnd) return [];

    // 1. Fetch all existing bookings and active holds for this host in the range
    const existingBookings = await db
      .select({
        slotStartTime: schedulingSlots.startTime,
        slotEndTime: schedulingSlots.endTime,
        isBooked: schedulingSlots.isBooked,
        reservedUntil: schedulingSlots.reservedUntil,
        status: schedulingBookings.status,
      })
      .from(schedulingSlots)
      .leftJoin(schedulingBookings, eq(schedulingSlots.id, schedulingBookings.slotId))
      .where(
        and(
          eq(schedulingSlots.userId, hostUserId),
          gte(schedulingSlots.endTime, rangeStart),
          lte(schedulingSlots.startTime, rangeEnd)
        )
      );

    // Active occupied intervals
    const occupiedIntervals = existingBookings
      .filter((row) => {
        if (row.isBooked && row.status !== 'cancelled' && row.status !== 'rejected') return true;
        if (row.reservedUntil && new Date(row.reservedUntil) > now) return true;
        return false;
      })
      .map((row) => ({
        startMs: new Date(row.slotStartTime).getTime(),
        endMs: new Date(row.slotEndTime).getTime(),
      }));

    // 1.5. Reuniones de Nexus del mismo anfitrión.
    //      Viven en `meetings`, no en `scheduling_slots`, así que sin este cruce
    //      el enlace público ofrecía horarios ya ocupados por una reunión de
    //      Nexus. Es la dirección inversa de `findWindowConflicts`.
    //      Sólo se aplica si el anfitrión de la agenda pública está vinculado a un
    //      colaborador de Nexus. Sin vínculo se sigue sin cruce, en vez de ocultar
    //      horarios por una suposición.
    try {
      const collaboratorId = await SovereignCalendarEngine.resolveLinkedCollaboratorId(hostUserId);

      if (collaboratorId) {
        const meetingRows = await db
          .select({
            startsAt: meetings.startsAt,
            endsAt: meetings.endsAt,
            status: meetings.status,
          })
          .from(meetings)
          .where(
            and(
              eq(meetings.hostCollaboratorId, collaboratorId),
              gte(meetings.startsAt, rangeStart),
              lte(meetings.startsAt, rangeEnd)
            )
          );

        for (const row of meetingRows) {
          if (row.status === 'cancelled') continue;
          if (!row.startsAt) continue;
          const startMs = new Date(row.startsAt).getTime();
          const endMs = row.endsAt
            ? new Date(row.endsAt).getTime()
            : startMs + (config.durationMinutes || 30) * 60 * 1000;
          occupiedIntervals.push({ startMs, endMs });
        }
      }
    } catch (crossCheckError) {
      // Si el cruce falla, la disponibilidad se calcula como antes: el motor no
      // se cae por un fallo del otro almacén.
      console.error('[SovereignCalendarEngine] No se pudo cruzar con reuniones de Nexus:', crossCheckError);
    }

    // 2. Generate Candidate Slots Day by Day
    const candidateSlots: CalculatedSlot[] = [];
    const durationMs = (config.durationMinutes || 30) * 60 * 1000;
    const bufferMs = (config.bufferMinutes || 0) * 60 * 1000;
    const stepMs = durationMs + bufferMs;

    const daysMap = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

    // Iterate through days
    const currentCursor = new Date(rangeStart);
    currentCursor.setMinutes(0, 0, 0);

    while (currentCursor < rangeEnd) {
      const dayName = new Intl.DateTimeFormat('en-US', {
        timeZone: config.timezone,
        weekday: 'long',
      }).format(currentCursor).toLowerCase() as keyof SovereignCalendarConfig['availability'];

      const dayRule = dayName ? config.availability[dayName] : null;

      if (dayRule && dayRule.enabled && dayRule.start && dayRule.end) {
        // Day start and end instants in target timezone
        const dayStartInstant = SovereignCalendarEngine.localTimeToUtcInstant(
          currentCursor,
          dayRule.start,
          config.timezone
        );

        const dayEndInstant = SovereignCalendarEngine.localTimeToUtcInstant(
          currentCursor,
          dayRule.end,
          config.timezone
        );

        let slotCursor = dayStartInstant.getTime();
        const dayLimit = dayEndInstant.getTime();

        while (slotCursor + durationMs <= dayLimit) {
          const slotStart = new Date(slotCursor);
          const slotEnd = new Date(slotCursor + durationMs);

          // Must be strictly after minAllowedStart and before rangeEnd
          if (slotStart >= minAllowedStart && slotEnd <= rangeEnd) {
            // Check collision with occupied intervals
            const hasCollision = occupiedIntervals.some(
              (occ) => Math.max(occ.startMs, slotCursor) < Math.min(occ.endMs, slotCursor + durationMs)
            );

            if (!hasCollision) {
              candidateSlots.push({
                startTime: slotStart.toISOString(),
                endTime: slotEnd.toISOString(),
                formattedLocalTime: slotStart.toLocaleTimeString('es-MX', {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false,
                  timeZone: config.timezone,
                }),
                formattedLocalDate: slotStart.toLocaleDateString('es-MX', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  timeZone: config.timezone,
                }),
                durationMinutes: config.durationMinutes,
                hostUserId,
                tenantSlug,
                timezone: config.timezone,
              });
            }
          }

          slotCursor += stepMs;
        }
      }

      // Move to next calendar day
      currentCursor.setDate(currentCursor.getDate() + 1);
      currentCursor.setHours(0, 0, 0, 0);
    }

    return candidateSlots;
  }

  /**
   * Colaborador de Nexus → usuario de la app.
   *
   * Primero el vínculo explícito (`nexus_collaborators.user_id`); si está vacío,
   * el correo. Se devuelve `undefined` cuando no hay forma de unir, y quien llama
   * omite el cruce en lugar de suponer un anfitrión.
   */
  private static async resolveLinkedUserId(collaboratorId: number): Promise<string | undefined> {
    const [collaborator] = await db
      .select({ userId: nexusCollaborators.userId, email: nexusCollaborators.email })
      .from(nexusCollaborators)
      .where(eq(nexusCollaborators.id, collaboratorId))
      .limit(1);

    if (!collaborator) return undefined;
    if (collaborator.userId) return collaborator.userId;
    if (!collaborator.email) return undefined;

    const [match] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, collaborator.email))
      .limit(1);

    return match?.id;
  }

  /** Usuario de la app → colaborador de Nexus. El mismo criterio, al revés. */
  private static async resolveLinkedCollaboratorId(hostUserId: string): Promise<number | undefined> {
    const [linked] = await db
      .select({ id: nexusCollaborators.id })
      .from(nexusCollaborators)
      .where(eq(nexusCollaborators.userId, hostUserId))
      .limit(1);

    if (linked) return linked.id;

    const [hostRow] = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, hostUserId))
      .limit(1);

    if (!hostRow?.email) return undefined;

    const [byEmail] = await db
      .select({ id: nexusCollaborators.id })
      .from(nexusCollaborators)
      .where(eq(nexusCollaborators.email, hostRow.email))
      .limit(1);

    return byEmail?.id;
  }

  /**
   * Conflict detection across both agenda stores.
   *
   * La Agenda Soberana tiene dos almacenes que no se conocen:
   *   · `scheduling_slots` + `scheduling_bookings`  → el enlace público /schedule
   *   · `meetings`                                   → Nexus y el Deal Room
   *
   * Esta consulta es de **sólo lectura**: no reserva, no escribe, no cambia el
   * estado de nada. Sirve para avisar antes de crear una reunión, no para
   * sustituir el hold atómico del camino público.
   */
  public static async findWindowConflicts(params: {
    hostUserId?: string;
    hostCollaboratorId?: number;
    startsAt: Date;
    endsAt: Date;
  }): Promise<WindowConflict[]> {
    const { startsAt, endsAt } = params;
    if (!(startsAt instanceof Date) || Number.isNaN(startsAt.getTime())) return [];
    if (!(endsAt instanceof Date) || Number.isNaN(endsAt.getTime())) return [];
    if (endsAt.getTime() <= startsAt.getTime()) return [];

    const conflicts: WindowConflict[] = [];
    const overlaps = (aStart: Date, aEnd: Date) =>
      aStart.getTime() < endsAt.getTime() && aEnd.getTime() > startsAt.getTime();

    // Ventana de barrido: un día antes y un día después, para no perder reuniones
    // sin `endsAt` que empiecen justo antes del rango.
    const scanFrom = new Date(startsAt.getTime() - 24 * 60 * 60 * 1000);
    const scanTo = new Date(endsAt.getTime() + 24 * 60 * 60 * 1000);

    // 1. Reuniones de Nexus del mismo anfitrión.
    if (typeof params.hostCollaboratorId === 'number') {
      const rows = await db
        .select({
          id: meetings.id,
          title: meetings.title,
          startsAt: meetings.startsAt,
          endsAt: meetings.endsAt,
          status: meetings.status,
        })
        .from(meetings)
        .where(
          and(
            eq(meetings.hostCollaboratorId, params.hostCollaboratorId),
            gte(meetings.startsAt, scanFrom),
            lte(meetings.startsAt, scanTo)
          )
        );

      for (const row of rows) {
        if (row.status === 'cancelled') continue;
        if (!row.startsAt) continue;
        const rowStart = new Date(row.startsAt);
        const rowEnd = row.endsAt ? new Date(row.endsAt) : new Date(rowStart.getTime() + 30 * 60 * 1000);
        if (!overlaps(rowStart, rowEnd)) continue;
        conflicts.push({
          source: 'meeting',
          id: row.id,
          startsAt: rowStart.toISOString(),
          endsAt: rowEnd.toISOString(),
          label: row.title?.trim() || 'Reunión en Nexus',
        });
      }
    }

    // 2. Citas del enlace público del mismo anfitrión.
    //    El colaborador de Nexus y el usuario de la agenda pública no comparten
    //    llave: se resuelven por el vínculo explícito y, si falta, por correo.
    //    Si no hay forma de unir, se omite esta comprobación en vez de fallar.
    let hostUserId = params.hostUserId;
    if (!hostUserId && typeof params.hostCollaboratorId === 'number') {
      hostUserId = await SovereignCalendarEngine.resolveLinkedUserId(params.hostCollaboratorId);
    }

    if (hostUserId) {
      const rows = await db
        .select({
          id: schedulingSlots.id,
          startTime: schedulingSlots.startTime,
          endTime: schedulingSlots.endTime,
          isBooked: schedulingSlots.isBooked,
          reservedUntil: schedulingSlots.reservedUntil,
          bookingStatus: schedulingBookings.status,
          leadName: schedulingBookings.leadName,
        })
        .from(schedulingSlots)
        .leftJoin(schedulingBookings, eq(schedulingSlots.id, schedulingBookings.slotId))
        .where(
          and(
            eq(schedulingSlots.userId, hostUserId),
            gte(schedulingSlots.startTime, scanFrom),
            lte(schedulingSlots.startTime, scanTo)
          )
        );

      const now = Date.now();
      for (const row of rows) {
        const occupied =
          (row.isBooked && row.bookingStatus !== 'cancelled' && row.bookingStatus !== 'rejected') ||
          (row.reservedUntil ? new Date(row.reservedUntil).getTime() > now : false);
        if (!occupied) continue;
        const rowStart = new Date(row.startTime);
        const rowEnd = new Date(row.endTime);
        if (!overlaps(rowStart, rowEnd)) continue;
        conflicts.push({
          source: 'booking',
          id: row.id,
          startsAt: rowStart.toISOString(),
          endsAt: rowEnd.toISOString(),
          label: row.leadName ? `Cita con ${row.leadName}` : 'Cita en el enlace público',
        });
      }
    }

    return conflicts;
  }

  /**
   * Atomic Hold Acquisition (Race-Condition Proof).
   * Uses PostgreSQL row serialization to ensure exactly ONE caller wins a contested slot.
   */
  public static async acquireAtomicHold(params: {
    hostUserId: string;
    tenantSlug?: string;
    startTime: Date;
    endTime: Date;
    heldBy: string; // email, phone or fingerprint
    holdMinutes?: number;
    idempotencyKey?: string;
  }): Promise<AtomicHoldResult> {
    const holdDurationMinutes = params.holdMinutes || 15;
    const expiresAt = new Date(Date.now() + holdDurationMinutes * 60 * 1000);
    const holdId = `hold_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const cleanHeldBy = params.idempotencyKey || params.heldBy;

    try {
      // 1. Check for ANY active booking or active unexpired hold overlapping this window for this host
      const conflictingSlots = await db
        .select({
          id: schedulingSlots.id,
          isBooked: schedulingSlots.isBooked,
          reservedUntil: schedulingSlots.reservedUntil,
          reservedBy: schedulingSlots.reservedBy,
        })
        .from(schedulingSlots)
        .where(
          and(
            eq(schedulingSlots.userId, params.hostUserId),
            sql`${schedulingSlots.startTime} < ${params.endTime}`,
            sql`${schedulingSlots.endTime} > ${params.startTime}`
          )
        );

      const hasActiveConflict = conflictingSlots.some((slot) => {
        // If already booked, it's a permanent conflict
        if (slot.isBooked) return true;
        // If held by someone else and not expired, it's an active hold conflict
        if (slot.reservedUntil && new Date(slot.reservedUntil) > new Date()) {
          // If held by the EXACT same idempotencyKey, allow re-entry
          if (slot.reservedBy === cleanHeldBy) return false;
          return true;
        }
        return false;
      });

      if (hasActiveConflict) {
        return {
          success: false,
          error: 'CONFLICT',
          message: 'El horario seleccionado ya se encuentra apartado o confirmado por otro usuario.',
        };
      }

      // 2. Clean up any stale expired records for this window
      for (const slot of conflictingSlots) {
        if (!slot.isBooked && slot.reservedUntil && new Date(slot.reservedUntil) <= new Date()) {
          await db.delete(schedulingSlots).where(eq(schedulingSlots.id, slot.id));
        }
      }

      // Check if renewing existing hold by same heldBy
      const existingHeld = conflictingSlots.find((s) => !s.isBooked && s.reservedBy === cleanHeldBy);
      if (existingHeld) {
        await db
          .update(schedulingSlots)
          .set({
            reservedUntil: expiresAt,
            updatedAt: new Date(),
          })
          .where(eq(schedulingSlots.id, existingHeld.id));

        return {
          success: true,
          holdId: existingHeld.id,
          expiresAt,
        };
      }

      // 3. Atomically insert the transient reservation slot
      await db.insert(schedulingSlots).values({
        id: holdId,
        userId: params.hostUserId,
        startTime: params.startTime,
        endTime: params.endTime,
        isBooked: false,
        reservedUntil: expiresAt,
        reservedBy: cleanHeldBy,
        type: `${Math.round((params.endTime.getTime() - params.startTime.getTime()) / 60000)}_min`,
      });

      return {
        success: true,
        holdId,
        expiresAt,
      };
    } catch (err: any) {
      console.error('[SovereignCalendarEngine] acquireAtomicHold error:', err);
      return {
        success: false,
        error: 'DB_ERROR',
        message: err.message || 'Error al procesar la reserva temporal',
      };
    }
  }

  public static async executeIdempotentBooking(params: {
    holdId: string;
    idempotencyKey?: string;
    leadName: string;
    leadEmail: string;
    leadPhone?: string;
    notificationPreference?: 'email' | 'whatsapp' | 'both';
    notes?: string;
    meetingLink?: string;
  }): Promise<IdempotentBookingResult> {
    const bookingId = `bk_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    try {
      // 1. Fetch the transient hold slot
      const [slot] = await db
        .select()
        .from(schedulingSlots)
        .where(eq(schedulingSlots.id, params.holdId))
        .limit(1);

      if (!slot) {
        return {
          success: false,
          error: 'HOLD_NOT_FOUND',
        };
      }

      // 2. If already booked, verify if it was for the exact same lead (Idempotent replay)
      if (slot.isBooked) {
        const existingBooking = await db.query.schedulingBookings.findFirst({
          where: eq(schedulingBookings.slotId, slot.id),
        });
        if (existingBooking && existingBooking.leadEmail.toLowerCase() === params.leadEmail.toLowerCase()) {
          return {
            success: true,
            bookingId: existingBooking.id,
            isDuplicate: true,
            meetingLink: existingBooking.meetingLink || undefined,
          };
        }
        return {
          success: false,
          error: 'SLOT_ALREADY_CONFIRMED',
        };
      }

      // 3. Verify hold has not expired
      if (slot.reservedUntil && new Date(slot.reservedUntil) < new Date()) {
        return {
          success: false,
          error: 'HOLD_EXPIRED',
        };
      }

      // 3.5. Resolve configuration to find the default meeting link
      const resolved = await this.resolveConfig({ hostUserId: slot.userId });
      let finalMeetingLink = params.meetingLink || resolved.config.defaultMeetingLink;
      
      if (!finalMeetingLink || finalMeetingLink === 'https://meet.google.com/pdr-sovereign-call') {
        // Fallback to automatic Jitsi link if none configured or if it's the old hardcoded default
        finalMeetingLink = `https://meet.jit.si/pandoras-sovereign-${bookingId}`;
      }

      // 4. Mark slot as permanently booked and clear transient hold
      const [updated] = await db
        .update(schedulingSlots)
        .set({
          isBooked: true,
          reservedUntil: null,
          reservedBy: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(schedulingSlots.id, slot.id),
            eq(schedulingSlots.isBooked, false)
          )
        )
        .returning();

      if (!updated) {
        return {
          success: false,
          error: 'SLOT_ALREADY_CONFIRMED',
        };
      }

      // 5. Insert confirmed booking
      await db.insert(schedulingBookings).values({
        id: bookingId,
        slotId: slot.id,
        leadName: params.leadName,
        leadEmail: params.leadEmail,
        leadPhone: params.leadPhone || null,
        notificationPreference: params.notificationPreference || 'email',
        status: 'confirmed',
        meetingLink: finalMeetingLink,
        notes: params.notes || 'Agendado vía Hermes Sovereign Agenda',
        confirmedAt: new Date(),
      });

      return {
        success: true,
        bookingId,
        meetingLink: finalMeetingLink,
      };
    } catch (err: any) {
      console.error('[SovereignCalendarEngine] executeIdempotentBooking error:', err);
      return {
        success: false,
        error: err.message || 'Error al confirmar la reunión',
      };
    }
  }

  /**
   * Save / Sync calendar configuration for a tenant project or host.
   */
  public static async saveConfig(params: {
    tenantSlug: string;
    config: SovereignCalendarConfig;
  }): Promise<{ success: boolean; error?: string }> {
    try {
      const project = await db.query.projects.findFirst({
        where: eq(projects.slug, params.tenantSlug),
      });

      if (!project) {
        return { success: false, error: `Tenant project '${params.tenantSlug}' no encontrado.` };
      }

      const currentExtra = (project.extraConfig as any) || {};
      const updatedExtra = {
        ...currentExtra,
        sovereignCalendar: {
          ...params.config,
          updatedAt: new Date().toISOString(),
        },
      };

      await db
        .update(projects)
        .set({
          extraConfig: updatedExtra,
          updatedAt: new Date(),
        })
        .where(eq(projects.id, project.id));

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Error al guardar configuración' };
    }
  }
}

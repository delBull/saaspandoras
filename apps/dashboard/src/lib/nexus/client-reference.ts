import { db, sql } from "@saasfly/db-core";
import { clients, nexusDealRooms } from "@saasfly/db-core";
import { eq } from "@saasfly/db-core";

export interface ClientReferenceInput {
  clientId?: string | null;
  email?: string | null;
  dealPublicId?: string | null;
}

/**
 * Resuelve el cliente de una acción de operador/onboarding sin confiar en ids
 * del cliente final:
 *  1. `clientId` explícito (acción de operador o token de onboarding).
 *  2. `email` normalizado.
 *  3. `dealPublicId` de una aceptación registrada en `clients.metadata` o del
 *     Deal Room (`nexus_deal_rooms.client_id`).
 *
 * El botón del Deal Room sólo conoce el `dealPublicId`; este resolver es el
 * que lo traduce a un cliente aceptado real.
 */
export async function resolveClientByReference(
  input: ClientReferenceInput,
): Promise<typeof clients.$inferSelect | undefined> {
  const clientId = String(input.clientId ?? "").trim();
  if (clientId) {
    const [byId] = await db.select().from(clients).where(eq(clients.id, clientId)).limit(1);
    if (byId) return byId;
  }

  const email = String(input.email ?? "").trim().toLowerCase();
  if (email) {
    const [byEmail] = await db
      .select()
      .from(clients)
      .where(sql`lower(${clients.email}) = ${email}`)
      .limit(1);
    if (byEmail) return byEmail;
  }

  const dealPublicId = String(input.dealPublicId ?? "").trim();
  if (!dealPublicId) return undefined;

  const [byAcceptance] = await db
    .select()
    .from(clients)
    .where(sql`${clients.metadata}->'clientAcceptance'->>'dealPublicId' = ${dealPublicId}`)
    .limit(1);
  if (byAcceptance) return byAcceptance;

  const [room] = await db
    .select({ clientId: nexusDealRooms.clientId })
    .from(nexusDealRooms)
    .where(eq(nexusDealRooms.publicId, dealPublicId))
    .limit(1);
  if (!room?.clientId) return undefined;

  const [byRoom] = await db
    .select()
    .from(clients)
    .where(eq(clients.id, room.clientId))
    .limit(1);
  return byRoom;
}

/**
 * Nombre de la sala a partir del enlace configurado.
 *
 * El motor (`SovereignCalendarEngine.executeIdempotentBooking`) genera un enlace
 * de Jitsi cuando no hay uno configurado o cuando el configurado es el marcador
 * heredado de Google Meet. La interfaz nunca debe afirmar un proveedor que el
 * motor no va a usar, así que el rótulo se deriva del enlace y no se escribe.
 */

/** Marcador heredado: el motor lo sustituye por una sala de Jitsi. */
export const LEGACY_PLACEHOLDER_MEETING_LINK = "https://meet.google.com/pdr-sovereign-call";

/** Nombre canónico del producto cuando la sala es la propia. */
export const SOVEREIGN_MEET_LABEL = "Sovereign Meet";

export function meetingProviderFromLink(link?: string | null): string {
  const raw = (link ?? "").trim();
  if (!raw || raw === LEGACY_PLACEHOLDER_MEETING_LINK) return SOVEREIGN_MEET_LABEL;

  const url = raw.toLowerCase();
  if (url.includes("meet.google.com")) return "Google Meet";
  if (url.includes("zoom.us")) return "Zoom";
  if (url.includes("teams.microsoft.com")) return "Microsoft Teams";
  if (url.includes("meet.jit.si") || url.includes("jitsi")) return SOVEREIGN_MEET_LABEL;
  return SOVEREIGN_MEET_LABEL;
}

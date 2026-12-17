/**
 * Regla única del lobby de Sovereign Meet.
 *
 * Se separa del componente para que la decisión sea testeable y para que
 * `?lobby=1` (vista previa del host) no se confunda con el rol real:
 *
 *   - El host NUNCA espera, salvo que pida explícitamente la vista previa.
 *   - El invitado espera en el portal hasta que el host lo admite (`admitted`).
 *   - Una vez admitido (o si decidió entrar de todos modos), el lobby no vuelve.
 *
 * `previewLobby` es puramente visual; no cambia el rol ni la autorización, que
 * vienen firmados en el token del servidor.
 */
export interface LobbyGateInput {
  hasMeeting: boolean;
  isHost: boolean;
  entered: boolean;
  /** El host ya admitió al invitado desde la sala. */
  admitted?: boolean;
  previewLobby?: boolean;
}

export function shouldShowLobby({
  hasMeeting,
  isHost,
  entered,
  admitted = false,
  previewLobby = false,
}: LobbyGateInput): boolean {
  if (!hasMeeting || entered) return false;
  if (isHost) return previewLobby;
  return !admitted;
}

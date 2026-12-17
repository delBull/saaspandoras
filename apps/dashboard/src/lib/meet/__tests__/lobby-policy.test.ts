import { describe, it, expect } from "vitest";
import { shouldShowLobby } from "../lobby-policy";

describe("🚪 Lobby — regla de visibilidad", () => {
  it("LB-01: el host nunca espera", () => {
    expect(shouldShowLobby({ hasMeeting: true, isHost: true, entered: false })).toBe(false);
  });

  it("LB-02: el host ve el lobby solo con ?lobby=1 (vista previa)", () => {
    expect(
      shouldShowLobby({
        hasMeeting: true,
        isHost: true,
        entered: false,
        previewLobby: true,
      })
    ).toBe(true);
  });

  it("LB-03: el invitado espera en el portal hasta ser admitido", () => {
    expect(shouldShowLobby({ hasMeeting: true, isHost: false, entered: false })).toBe(true);
  });

  it("LB-04: una vez admitido por el host, el invitado entra a la sala", () => {
    expect(
      shouldShowLobby({ hasMeeting: true, isHost: false, entered: false, admitted: true })
    ).toBe(false);
  });

  it("LB-05: si el invitado decidió entrar, el lobby no se vuelve a mostrar", () => {
    expect(
      shouldShowLobby({ hasMeeting: true, isHost: false, entered: true, admitted: false })
    ).toBe(false);
  });

  it("LB-06: una vez dentro, el lobby no vuelve a montarse", () => {
    expect(
      shouldShowLobby({ hasMeeting: true, isHost: true, entered: true, previewLobby: true })
    ).toBe(false);
    expect(
      shouldShowLobby({ hasMeeting: true, isHost: false, entered: true })
    ).toBe(false);
  });

  it("LB-07: sin meetingId todavía no hay lobby (aún cargando)", () => {
    expect(
      shouldShowLobby({ hasMeeting: false, isHost: false, entered: false })
    ).toBe(false);
  });
});

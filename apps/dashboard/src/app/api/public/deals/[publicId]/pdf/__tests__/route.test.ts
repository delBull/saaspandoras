import { describe, it, expect, beforeEach, vi } from "vitest";

/**
 * El PDF de una sala con NDA no puede entregarse con sólo conocer el `publicId`.
 * Estas pruebas existen porque el agujero ya ocurrió: la ruta servía el documento
 * completo a cualquiera, y el `publicId` de una sala es adivinable
 * (`PDR-PANDORAS-CAPITAL`).
 */

const state = vi.hoisted(() => ({
  room: null as any,
  token: null as any,
  preview: null as any,
  auth: { isAuthenticated: false, role: null as string | null, email: null as string | null },
  buildCalls: 0,
}));

vi.mock("@saasfly/nexus-deals-sdk", () => ({
  getRoomByPublicId: async () => state.room,
  verifyDealToken: () => state.token,
  verifyDealPreviewToken: () => state.preview,
}));

vi.mock("@saasfly/shared", () => ({
  getNexusAuthContext: async () => state.auth,
}));

vi.mock("@/lib/nexus/room-pdf", () => ({
  buildRoomPdf: async () => {
    state.buildCalls += 1;
    return new Uint8Array([0x25, 0x50, 0x44, 0x46]); // "%PDF"
  },
}));

import { GET } from "../route";

const ROOM = {
  publicId: "PDR-PANDORAS-CAPITAL",
  title: "Pandora's — Ronda de inversión",
  kind: "PROPOSAL",
  company: "Pandora's",
  counterparty: "Inversionista",
  createdBy: "marco.munoz9@gmail.com",
  ndaEnabled: true,
  sections: [{ code: "01", title: "Resumen", content: "contenido confidencial" }],
  signers: [],
};

const call = (url: string) =>
  GET(new Request(url), { params: Promise.resolve({ publicId: ROOM.publicId }) });

beforeEach(() => {
  state.room = { ...ROOM };
  state.token = null;
  state.preview = null;
  state.auth = { isAuthenticated: false, role: null, email: null };
  state.buildCalls = 0;
});

describe("PDF de sala con NDA", () => {
  it("rechaza la descarga sin token aunque el publicId sea correcto", async () => {
    const res = await call("https://dash.pandoras.finance/api/public/deals/PDR-PANDORAS-CAPITAL/pdf");
    expect(res.status).toBe(403);
    // Lo importante no es el código: el documento no se compone.
    expect(state.buildCalls).toBe(0);
  });

  it("entrega el PDF con un token de acceso válido para esta sala", async () => {
    state.token = { sub: ROOM.publicId, type: "deal_access", email: "inversionista@fondo.com" };
    const res = await call(
      "https://dash.pandoras.finance/api/public/deals/PDR-PANDORAS-CAPITAL/pdf?token=abc"
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(state.buildCalls).toBe(1);
  });

  it("rechaza un token de otra sala", async () => {
    state.token = { sub: "OTRA-SALA", type: "deal_access" };
    const res = await call(
      "https://dash.pandoras.finance/api/public/deals/PDR-PANDORAS-CAPITAL/pdf?token=abc"
    );
    expect(res.status).toBe(403);
    expect(state.buildCalls).toBe(0);
  });

  it("acepta la vista de operador (pv) de la misma sala", async () => {
    state.preview = { sub: ROOM.publicId, actor: "operador" };
    const res = await call(
      "https://dash.pandoras.finance/api/public/deals/PDR-PANDORAS-CAPITAL/pdf?pv=xyz"
    );
    expect(res.status).toBe(200);
    expect(state.buildCalls).toBe(1);
  });

  it("acepta a un administrador autenticado en Nexus", async () => {
    state.auth = { isAuthenticated: true, role: "ADMIN", email: "ops@pandoras.finance" };
    const res = await call("https://dash.pandoras.finance/api/public/deals/PDR-PANDORAS-CAPITAL/pdf");
    expect(res.status).toBe(200);
    expect(state.buildCalls).toBe(1);
  });

  it("no autoriza a cualquiera con sesión: un rol sin permiso sigue en 403", async () => {
    state.auth = { isAuthenticated: true, role: "VIEWER", email: "alguien@example.com" };
    const res = await call("https://dash.pandoras.finance/api/public/deals/PDR-PANDORAS-CAPITAL/pdf");
    expect(res.status).toBe(403);
    expect(state.buildCalls).toBe(0);
  });

  it("una sala sin NDA sigue siendo descargable sin token", async () => {
    state.room = { ...ROOM, ndaEnabled: false };
    const res = await call("https://dash.pandoras.finance/api/public/deals/PDR-PANDORAS-CAPITAL/pdf");
    expect(res.status).toBe(200);
    expect(state.buildCalls).toBe(1);
  });
});

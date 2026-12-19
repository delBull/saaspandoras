import { describe, expect, it, vi, beforeEach } from "vitest";

let paymentLink: any = null;
let clientRow: any = null;

vi.mock("@saasfly/db-core", () => {
  const db = {
    select: () => ({
      from: (table: any) => ({
        where: () => ({
          limit: async () => {
            if (table?.__t === "paymentLinks") return paymentLink ? [paymentLink] : [];
            if (table?.__t === "clients") return clientRow ? [clientRow] : [];
            return [];
          },
        }),
      }),
    }),
  };
  return {
    db,
    clients: { __t: "clients" },
    paymentLinks: { __t: "paymentLinks" },
    eq: (...args: any[]) => args,
  };
});

import { GET } from "../route";

function req(linkId = "link-1") {
  return new Request(`http://localhost/api/payments/bank-instructions?linkId=${linkId}`);
}

describe("GET /api/payments/bank-instructions", () => {
  beforeEach(() => {
    paymentLink = {
      id: "link-12345678",
      clientId: "client-1",
      isActive: true,
      methods: ["crypto", "wire"],
      amount: "2500.00",
      currency: "USD",
    };
    clientRow = {
      metadata: {
        bankTransferInstructions: {
          clabe: "699180000010322546",
          beneficiary: "MARCO ARTURO MUÑOZ DEL TORO",
        },
      },
    };
  });

  it("BANK-01: devuelve CLABE y beneficiario cuando se elige transferencia", async () => {
    const res = await GET(req());
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toMatchObject({
      ok: true,
      instructions: {
        clabe: "699180000010322546",
        beneficiary: "MARCO ARTURO MUÑOZ DEL TORO",
        reference: "LINK-123",
        amount: 2500,
        currency: "USD",
      },
    });
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("BANK-02: no expone datos si el enlace no tiene transferencia habilitada", async () => {
    paymentLink.methods = ["crypto"];
    const res = await GET(req());
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body).toMatchObject({ ok: false });
  });

  it("BANK-03: no inventa datos si el cliente no tiene instrucciones configuradas", async () => {
    clientRow = { metadata: {} };
    const res = await GET(req());
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toContain("no están configurados");
  });
});

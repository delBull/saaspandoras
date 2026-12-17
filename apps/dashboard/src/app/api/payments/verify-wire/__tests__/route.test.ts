import { describe, expect, it, vi, beforeEach } from "vitest";

let selectResults: any[][] = [];
let insertedRow: any[] = [];
let lifecycleResult: any = { ok: true };
const lifecycle = vi.fn(async (..._args: any[]) => lifecycleResult);

vi.mock("@saasfly/db-core", () => {
  const db = {
    select: () => {
      const result = selectResults.shift() ?? [];
      const chain: any = {
        from: () => chain,
        where: () => chain,
        limit: async () => result,
      };
      return chain;
    },
    insert: () => ({
      values: () => ({
        onConflictDoNothing: () => ({
          returning: async () => insertedRow,
        }),
      }),
    }),
  };
  return {
    db,
    paymentLinks: { __t: "paymentLinks" },
    transactions: { __t: "transactions", linkId: "link_id", status: "status" },
    and: (...args: any[]) => args,
    eq: (...args: any[]) => args,
  };
});

vi.mock("@/lib/payments/payment-lifecycle", () => ({
  markPaymentPendingConfirmation: (...args: any[]) => lifecycle(...args),
}));

import { POST } from "../route";

const LINK = {
  id: "link-12345678",
  clientId: "client-1",
  amount: "2500.00",
  currency: "USD",
  methods: ["crypto", "wire"],
  isActive: true,
};

function req(body: any = { linkId: LINK.id }) {
  return new Request("http://localhost/api/payments/verify-wire", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/payments/verify-wire", () => {
  beforeEach(() => {
    selectResults = [];
    insertedRow = [{ id: "tx-1" }];
    lifecycleResult = { ok: true, clientId: "client-1" };
    lifecycle.mockClear();
  });

  it("WIRE-01: registra transferencia pending y marca esperando confirmación sin aprobar el pago", async () => {
    selectResults = [[LINK], [], [], [{ id: "tx-1" }]];
    // route does select link, completed, pending, insert -> 3 selects
    selectResults = [[LINK], [], []];
    const res = await POST(req());
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({
      success: true,
      status: "pending_confirmation",
      reference: "LINK-123",
    });
    expect(lifecycle).toHaveBeenCalledWith({ linkId: LINK.id, method: "wire", actor: "client_wire_report" });
  });

  it("WIRE-02: es idempotente si ya existe una transferencia pendiente", async () => {
    selectResults = [[LINK], [], [{ id: "tx-existing" }]];
    const res = await POST(req());
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ success: true, idempotent: true, status: "pending_confirmation" });
    expect(lifecycle).not.toHaveBeenCalled();
  });

  it("WIRE-03: rechaza transferencia si el enlace no tiene wire habilitado", async () => {
    selectResults = [[{ ...LINK, methods: ["crypto"] }]];
    const res = await POST(req());
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toContain("no está habilitada");
    expect(lifecycle).not.toHaveBeenCalled();
  });
});

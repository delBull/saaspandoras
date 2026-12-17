import { describe, expect, it, vi, beforeEach } from "vitest";

let results: any[][] = [];

vi.mock("@saasfly/db-core", () => {
  const db = {
    select: () => {
      const result = results.shift() ?? [];
      const chain: any = {
        from: () => chain,
        where: () => chain,
        limit: async () => result,
      };
      return chain;
    },
  };
  return {
    db,
    clients: { id: "id", email: "email", metadata: "metadata" },
    nexusDealRooms: { clientId: "clientId", publicId: "publicId" },
    eq: (...args: any[]) => args,
    sql: (...args: any[]) => args,
  };
});

import { resolveClientByReference } from "../client-reference";

const CLIENT = { id: "client-1", email: "qa@example.com" };

describe("resolveClientByReference", () => {
  beforeEach(() => {
    results = [];
  });

  it("REF-01: resuelve por clientId sin consultar otras referencias", async () => {
    results = [[CLIENT]];
    const client = await resolveClientByReference({ clientId: "client-1" });
    expect(client).toEqual(CLIENT);
    expect(results).toHaveLength(0);
  });

  it("REF-02: resuelve por dealPublicId usando la aceptación del cliente", async () => {
    results = [[CLIENT]];
    const client = await resolveClientByReference({ dealPublicId: "PDR-QA-20261217" });
    expect(client).toEqual(CLIENT);
    expect(results).toHaveLength(0);
  });

  it("REF-03: cae al clientId del Deal Room si la metadata aún no lo tiene", async () => {
    results = [[], [{ clientId: "client-1" }], [CLIENT]];
    const client = await resolveClientByReference({ dealPublicId: "PDR-QA-20261217" });
    expect(client).toEqual(CLIENT);
    expect(results).toHaveLength(0);
  });

  it("REF-04: devuelve undefined si ninguna referencia coincide", async () => {
    results = [[], []];
    const client = await resolveClientByReference({ dealPublicId: "PDR-NO-EXISTE" });
    expect(client).toBeUndefined();
  });
});

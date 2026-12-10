import { describe, expect, it, vi } from "vitest";
import { parseDailyFormIndex, stateInTargets, targetStates, type FormDFields } from "../sources/formd";

/**
 * Form D — índice diario de EDGAR.
 *
 * Las líneas de muestra son literales del índice publicado
 * (`.../daily-index/2026/QTR4/form.20261204.idx`): el parser debe leer el
 * formato real con su relleno de columnas, no un formato ideal.
 */

const INDEX_SAMPLE = [
  "Description:           Daily Index of EDGAR Dissemination Feed by Form Type",
  "Last Data Received:    Dec 4, 2026",
  "Form Type   Company Name                                                  CIK",
  "      Date Filed  File Name",
  "---------------------------------------------------------------------------------------------------------------------------------------------",
  "1-A              MINISTRY PARTNERS INVESTMENT COMPANY, LLC                     944130      20261204    edgar/data/944130/0000944130-26-000031.txt                                                ",
  "D                1010 Mill Creek, LLC                                          2045935     20261204    edgar/data/2045935/0001239944-26-000093.txt                                                ",
  "D                22C Capital III Plus, L.P.                                    2167587     20261204    edgar/data/2167587/0002167587-26-000001.txt                                                ",
  "D/A              22C Capital III, L.P.                                         2167586     20261204    edgar/data/2167586/0002167586-26-000001.txt                                                ",
  "8-K              Anything Else Reported Here                                    999999     20261204    edgar/data/999999/0000999999-26-000001.txt                                                ",
  "S-1              Other Registration Statement                                  888888     20261204    edgar/data/888888/0000888888-26-000001.txt                                                ",
].join("\n");

describe("parseDailyFormIndex", () => {
  const rows = parseDailyFormIndex(INDEX_SAMPLE);

  it("sólo devuelve formularios D y D/A", () => {
    expect(rows.map((row) => row.formType)).toEqual(["D", "D", "D/A"]);
    expect(rows.map((row) => row.company)).toEqual([
      "1010 Mill Creek, LLC",
      "22C Capital III Plus, L.P.",
      "22C Capital III, L.P.",
    ]);
  });

  it("extrae CIK, fecha y ruta del filing", () => {
    expect(rows[1]).toEqual({
      formType: "D",
      company: "22C Capital III Plus, L.P.",
      cik: "2167587",
      filedAt: "20261204",
      filePath: "edgar/data/2167587/0002167587-26-000001.txt",
    });
  });

  it("no inventa filas si el índice viene vacío o truncado", () => {
    expect(parseDailyFormIndex("")).toEqual([]);
    expect(parseDailyFormIndex("Description: Daily Index\n---\n")).toEqual([]);
  });

  it("respeta el tope de filas examinadas", () => {
    expect(parseDailyFormIndex(INDEX_SAMPLE, 2)).toHaveLength(2);
  });
});

function fields(overrides: Partial<FormDFields> = {}): FormDFields {
  return {
    issuer: "22C Capital III Plus, L.P.",
    state: "NY",
    stateDescription: "NEW YORK",
    stateSource: "issuer",
    city: "New York",
    jurisdiction: "DELAWARE",
    entityType: "Limited Partnership",
    industry: "Pooled Investment Fund",
    fundType: "Private Equity Fund",
    totalOffering: "Indefinite",
    totalSold: "0",
    exemptions: ["06b", "3C", "3C.7"],
    persons: [{ name: "Eric Jason Edell", role: "Executive Officer · Managing Partner" }],
    signer: "Eric Jason Edell",
    signerTitle: "Managing Partner of the Manager",
    phone: "(212) 390-9420",
    primaryDocument: "primary_doc.xml",
    accession: "0002167587-26-000001",
    ...overrides,
  };
}

describe("targetStates", () => {
  it("por defecto usa los mercados del ecosistema", () => {
    vi.stubEnv("FORMD_STATES", "");
    expect(targetStates()).toEqual(["FL", "NY", "TX", "CA", "MX"]);
    vi.unstubAllEnvs();
  });

  it("acepta una lista propia y el comodín", () => {
    vi.stubEnv("FORMD_STATES", "FL, tx ,mx");
    expect(targetStates()).toEqual(["FL", "TX", "MX"]);
    vi.stubEnv("FORMD_STATES", "*");
    expect(targetStates()).toEqual([]);
    vi.unstubAllEnvs();
  });
});

describe("stateInTargets", () => {
  it("compara el código por igualdad estricta", () => {
    expect(stateInTargets(fields(), ["FL", "NY", "TX", "CA", "MX"])).toBe(true);
    expect(stateInTargets(fields({ state: "CO", stateDescription: "COLORADO" }), ["NY"])).toBe(false);
  });

  it("no convierte CAYMAN en California", () => {
    const cayman = fields({
      state: "E9",
      stateDescription: "CAYMAN ISLANDS",
      jurisdiction: "CAYMAN ISLANDS",
    });
    expect(stateInTargets(cayman, ["FL", "NY", "TX", "CA", "MX"])).toBe(false);
  });

  it("sin código usa la descripción como alias conocido", () => {
    const noCode = fields({ state: null, stateDescription: null, jurisdiction: "MEXICO" });
    expect(stateInTargets(noCode, ["MX"])).toBe(true);
    const texas = fields({ state: null, stateDescription: null, jurisdiction: "TEXAS" });
    expect(stateInTargets(texas, ["TX"])).toBe(true);
    const florida = fields({ state: null, stateDescription: "FLORIDA", jurisdiction: null });
    expect(stateInTargets(florida, ["FL", "NY"])).toBe(true);
  });

  it("sin estado legible no entra", () => {
    const unknown = fields({ state: null, stateDescription: null, jurisdiction: null });
    expect(stateInTargets(unknown, ["NY"])).toBe(false);
  });

  it("con lista vacía no filtra", () => {
    expect(stateInTargets(fields({ state: "CO" }), [])).toBe(true);
  });
});

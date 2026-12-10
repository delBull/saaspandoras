import { describe, expect, it, vi } from "vitest";

// El extractor consulta Ollama cuando el texto es largo. En pruebas se anula el
// proveedor: así la extracción es determinista y no hay red.
vi.mock("@/lib/ai/ollama", () => ({
  ollamaConfig: () => null,
  ollamaChat: async () => null,
  stripJsonFences: (value: string) => value,
}));

import { extractCandidate, inferDoor } from "../extract";
import { matchesRelevanceTerms, relevanceTerms } from "../spec";
import { DEFAULT_SPEC, FAMILY_CAPITAL_TERMS, type Door, type JobSpec } from "../types";

/**
 * Regresión de la inferencia de puertas.
 *
 * Los textos de los casos negativos son literales de los filings reales que
 * produjeron falsos positivos en la corrida del job `8971c582`: TIAA Real Estate
 * Account, Ready Capital y Capitol Federal. Sólo dicen «consolidated» porque
 * presentan estados financieros consolidados, no porque consoliden hoteles.
 */

const TIAA_TEXT = [
  "TIAA REAL ESTATE ACCOUNT",
  "Condensed Consolidated Statements of Financial Condition",
  "Campus Pointe Consolidation 2.3%   Lincoln Centre 2.1%   Storage Portfolio II 2.1%",
  "Notes to the condensed consolidated financial statements are unaudited.",
].join("\n");

const CAPITOL_TEXT = [
  "Capitol Federal Financial, Inc.",
  "Financial Highlights — Condensed Consolidated Income Statement (dollars in thousands)",
  "Financial Highlights — Condensed Consolidated Balance Sheet",
  "Consolidation accounting policies follow the same basis as the audited statements.",
].join("\n");

const READY_CAPITAL_TEXT = [
  "Ready Capital Corp",
  "Assets of consolidated VIEs 5,175,295",
  "Income from Unconsolidated JV's: $2M",
  "Investment in unconsolidated joint ventures 161,561",
].join("\n");

const DOORS_ANY: Door[] = [];
const VILLAGE_DOORS: Door[] = ["MX_FAMILY", "PATIENT_CAPITAL", "CONSOLIDATOR"];

describe("inferDoor · CONSOLIDATOR exige palabra completa y contexto de negocio", () => {
  it("no marca CONSOLIDATOR a TIAA por decir «Campus Pointe Consolidation»", () => {
    expect(inferDoor(TIAA_TEXT, VILLAGE_DOORS)).toBeNull();
    expect(inferDoor(TIAA_TEXT, DOORS_ANY)).not.toBe("CONSOLIDATOR");
  });

  it("no marca CONSOLIDATOR a Capitol Federal por sus estados consolidados", () => {
    expect(inferDoor(CAPITOL_TEXT, VILLAGE_DOORS)).toBeNull();
    expect(inferDoor(CAPITOL_TEXT, DOORS_ANY)).not.toBe("CONSOLIDATOR");
  });

  it("no marca CONSOLIDATOR a Ready Capital por sus VIEs consolidadas", () => {
    expect(inferDoor(READY_CAPITAL_TEXT, VILLAGE_DOORS)).toBeNull();
    expect(inferDoor(READY_CAPITAL_TEXT, DOORS_ANY)).not.toBe("CONSOLIDATOR");
  });

  it("no se dispara con la raíz suelta en otros contextos contables", () => {
    for (const text of [
      "consolidated subsidiaries",
      "consolidation of variable interest entities",
      "the consolidated statements include all majority-owned subsidiaries",
      "preparación de estados financieros consolidados",
    ]) {
      expect(inferDoor(text, ["CONSOLIDATOR"])).toBeNull();
    }
  });

  it("sí marca CONSOLIDATOR cuando hay negocio hotelero", () => {
    for (const text of [
      "The company is a hotel consolidator focused on select-service assets.",
      "We are a consolidator of limited-service hotels in the Southeast.",
      "Strategy: consolidation of hotels across secondary markets.",
      "The platform consolidates hotels under a single management brand.",
      "Hotel consolidation platform with 40 properties.",
      "A roll-up of select-service hotels, led by the founding family.",
      "Somos un holding hotelero con activos en Quintana Roo.",
      "Grupo hotelero con presencia en el Caribe mexicano.",
    ]) {
      expect(inferDoor(text, ["CONSOLIDATOR"])).toBe("CONSOLIDATOR");
    }
  });
});

describe("inferDoor · BROKER no se dispara con «tax advisor»", () => {
  it("ignora menciones genéricas de asesor", () => {
    expect(inferDoor("Contact your tax advisor regarding the tax implications.", [])).toBeNull();
    expect(inferDoor("Legal advisor to the board of directors.", [])).toBeNull();
  });

  it("reconoce el asesor de negocio", () => {
    expect(inferDoor("Acquisition advisor to institutional hotel investors.", [])).toBe("BROKER");
    expect(inferDoor("Real estate advisors with $2B under management.", [])).toBe("BROKER");
    expect(inferDoor("The sponsor engages residential and office brokers.", [])).toBe("BROKER");
    expect(inferDoor("Asesor de inversión registrado ante la CNBV.", [])).toBe("BROKER");
  });
});

describe("inferDoor · respeta las puertas permitidas y el orden", () => {
  it("devuelve null si la puerta detectada no está permitida", () => {
    expect(inferDoor("A family office based in Miami.", ["CONSOLIDATOR"])).toBeNull();
  });

  it("gana la puerta más específica", () => {
    const text = "Family office that acts as a hotel consolidator in Florida.";
    expect(inferDoor(text, DOORS_ANY)).toBe("MX_FAMILY");
  });

  it("reconoce patrimonio familiar y capital paciente con palabra completa", () => {
    expect(inferDoor("A single family office in Miami.", [])).toBe("MX_FAMILY");
    expect(inferDoor("An endowment investing in real assets.", [])).toBe("PATIENT_CAPITAL");
    expect(inferDoor("Patient capital for hospitality developers.", [])).toBe("PATIENT_CAPITAL");
  });
});

describe("matchesRelevanceTerms · filtro de relevancia del job", () => {
  it("descarta al asesor registrado que no es patrimonio familiar ni capital privado", () => {
    // Caso real: el único prospecto de `adv` en la corrida anterior.
    expect(matchesRelevanceTerms("KEDAARA CAPITAL INVESTMENT MANAGERS LIMITED", [...FAMILY_CAPITAL_TERMS])).toBe(
      false,
    );
    expect(matchesRelevanceTerms("BANCO SANTANDER, S.A.", [...FAMILY_CAPITAL_TERMS])).toBe(false);
    expect(matchesRelevanceTerms("BOOKING.COM B.V.", [...FAMILY_CAPITAL_TERMS])).toBe(false);
    expect(matchesRelevanceTerms("PAYCHEX, INC.", [...FAMILY_CAPITAL_TERMS])).toBe(false);
  });

  it("acepta patrimonio familiar, capital privado y dotaciones", () => {
    for (const text of [
      "ACME FAMILY OFFICE LLC",
      "The Family Offices Group",
      "Northstar Family Wealth",
      "PRIVATE EQUITY ADVISERS",
      "Bay private capital partners",
      "Wealth Management Advisors",
      "Multi-Family Office of Miami",
      "University Endowment Managers",
    ]) {
      expect(matchesRelevanceTerms(text, [...FAMILY_CAPITAL_TERMS])).toBe(true);
    }
  });

  it("no confunde subcadenas con frases", () => {
    expect(matchesRelevanceTerms("PRIVATEEQUITYHOLDINGS", [...FAMILY_CAPITAL_TERMS])).toBe(false);
    expect(matchesRelevanceTerms("family officeworker", [...FAMILY_CAPITAL_TERMS])).toBe(false);
  });

  it("con lista vacía no filtra", () => {
    expect(matchesRelevanceTerms("cualquier cosa", [])).toBe(true);
  });

  it("relevanceTerms lee la lista del job, no del colector", () => {
    const spec: JobSpec = {
      ...DEFAULT_SPEC,
      rules: { ...DEFAULT_SPEC.rules, sourceRelevance: { adv: [...FAMILY_CAPITAL_TERMS] } },
    };
    expect(relevanceTerms(spec, "adv")).toEqual([...FAMILY_CAPITAL_TERMS]);
    expect(relevanceTerms(spec, "formd")).toEqual([]);
  });
});

describe("extractCandidate · el prospecto financiero no hereda puerta CONSOLIDATOR", () => {
  it("un 8-K con estados consolidados entra sin puerta inventada", async () => {
    const spec: JobSpec = {
      ...DEFAULT_SPEC,
      doors: VILLAGE_DOORS,
      sources: ["sec"],
      query: "hotel investment",
      rules: { ...DEFAULT_SPEC.rules, minConfidence: 0 },
    };

    const extracted = await extractCandidate({
      candidate: {
        sourceType: "sec",
        sourceUrl: "https://www.sec.gov/Archives/edgar/data/946155/000094615526000088/tiaareaq2a02.htm",
        sourceTitle: "8-K · TIAA REAL ESTATE ACCOUNT",
        publisher: "TIAA REAL ESTATE ACCOUNT",
        publishedAt: new Date().toISOString(),
        text: TIAA_TEXT,
      },
      spec,
      now: new Date(),
    });

    expect(extracted.door).toBeNull();
    expect(extracted.extraction).toBe("regex");
  });
});

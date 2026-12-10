import { describe, expect, it, vi } from "vitest";

// El extractor consulta Ollama cuando el texto es largo. En pruebas se anula el
// proveedor: así la extracción es determinista y no hay red.
vi.mock("@/lib/ai/ollama", () => ({
  ollamaConfig: () => null,
  ollamaChat: async () => null,
  stripJsonFences: (value: string) => value,
}));

import {
  advDoor,
  directoryDoor,
  FORMD_DOOR,
  isMexicoOrLatam,
  issuerDecision,
  matchIssuerException,
  resolveDoor,
} from "../doors";
import { extractCandidate } from "../extract";
import { normalizeSpec } from "../spec";
import { DEFAULT_SPEC, type Door, type JobSpec, type RawCandidate } from "../types";

/**
 * Puerta por **fuente y semántica**.
 *
 * La corrida del job `8971c582` marcó `CONSOLIDATOR` a TIAA Real Estate Account,
 * Ready Capital y Capitol Federal por leer «consolidated statements». El regex se
 * endureció, pero seguía siendo la autoridad. Estas pruebas fijan la regla
 * nueva: la fuente decide; el texto sólo aporta evidencia en fuentes que no
 * pueden saberlo (`sec`, `press`, `corporate`, `search`), y nunca `CONSOLIDATOR`
 * a partir de estados financieros consolidados.
 */

const VILLAGE_DOORS: Door[] = ["MX_FAMILY", "PATIENT_CAPITAL", "CONSOLIDATOR"];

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

function spec(overrides: Partial<JobSpec> = {}): JobSpec {
  return {
    ...DEFAULT_SPEC,
    doors: VILLAGE_DOORS,
    rules: { ...DEFAULT_SPEC.rules, minConfidence: 0 },
    ...overrides,
  };
}

function secCandidate(text: string, title: string): RawCandidate {
  return {
    sourceType: "sec",
    sourceUrl: "https://www.sec.gov/Archives/edgar/data/946155/000094615526000088/tiaareaq2a02.htm",
    sourceTitle: title,
    publisher: title,
    publishedAt: new Date().toISOString(),
    text,
  };
}

describe("adv · la puerta sale del domicilio, no del texto", () => {
  it("oficina principal en México o LATAM entra como MX_FAMILY", () => {
    expect(advDoor({ country: "Mexico", state: "MX" })).toEqual({
      door: "MX_FAMILY",
      basis: "SOURCE_ADDRESS_MX",
    });
    for (const country of ["Panama", "Colombia", "Brazil", "Costa Rica", "Chile"]) {
      expect(advDoor({ country }).door).toBe("MX_FAMILY");
    }
  });

  it("oficina principal fuera de la región entra como PATIENT_CAPITAL", () => {
    // Casos reales de la bandeja: Custos (Austin, TX) llegó mal marcado MX_FAMILY.
    expect(advDoor({ country: "United States", state: "TX" })).toEqual({
      door: "PATIENT_CAPITAL",
      basis: "SOURCE_ADDRESS_OTHER",
    });
    expect(advDoor({ country: "United States", state: "CA" }).door).toBe("PATIENT_CAPITAL");
    expect(advDoor({ country: "Mauritius" }).door).toBe("PATIENT_CAPITAL");
    expect(advDoor({ country: "Cayman Islands" }).door).toBe("PATIENT_CAPITAL");
  });

  it("sin país determinable no se supone México: entra sin puerta", () => {
    expect(isMexicoOrLatam({})).toBeNull();
    expect(advDoor({})).toEqual({ door: null, basis: "SOURCE_ADDRESS_UNKNOWN" });
    expect(advDoor({ state: "" }).door).toBeNull();
  });

  it("un estado mexicano sin país basta; un estado de EE. UU. no", () => {
    expect(advDoor({ state: "MX" }).door).toBe("MX_FAMILY");
    expect(advDoor({ state: "TX" }).door).toBeNull();
  });
});

describe("formd · oferta privada = capital paciente", () => {
  it("declara PATIENT_CAPITAL por semántica de la fuente", () => {
    expect(FORMD_DOOR).toEqual({ door: "PATIENT_CAPITAL", basis: "SOURCE_FUNDRAISING" });
  });
});

describe("directory · puerta del evento declarada en el job", () => {
  const withDoors: JobSpec = spec({
    rules: {
      ...DEFAULT_SPEC.rules,
      targetDoors: { "https://www.alisconference.com/program": "CONSOLIDATOR" },
    },
  });

  it("usa la puerta que el job declara para esa URL", () => {
    expect(directoryDoor(withDoors, "https://www.alisconference.com/program")).toEqual({
      door: "CONSOLIDATOR",
      basis: "SOURCE_EVENT_DECLARED",
    });
  });

  it("una página del mismo evento hereda la puerta declarada", () => {
    expect(directoryDoor(withDoors, "https://alisconference.com/speakers").door).toBe(
      "CONSOLIDATOR",
    );
  });

  it("sin declaración del job la fila entra sin puerta", () => {
    expect(directoryDoor(withDoors, "https://www.ihifasia.com/ihifasiacom/speakers")).toEqual({
      door: null,
      basis: "SOURCE_NO_DOOR",
    });
    expect(directoryDoor(spec(), "https://www.alisconference.com/program").door).toBeNull();
  });
});

describe("resolveDoor · la fuente manda sobre el texto", () => {
  it("una fila `adv` no cambia de puerta porque el texto diga «family office»", () => {
    const candidate: RawCandidate = {
      sourceType: "adv",
      sourceUrl: "https://adviserinfo.sec.gov/firm/summary/294025",
      sourceTitle: "CUSTOS FAMILY OFFICE LLC · Form ADV",
      text: "Asesor de inversiones registrado. A family office that acts as a hotel consolidator.",
      door: "PATIENT_CAPITAL",
      doorBasis: "SOURCE_ADDRESS_OTHER",
    };
    const resolved = resolveDoor({ candidate, evidenceDoor: "CONSOLIDATOR" });
    expect(resolved).toEqual({ door: "PATIENT_CAPITAL", basis: "SOURCE_ADDRESS_OTHER" });
  });

  it("una fuente que decide y no declaró puerta no se rescata con el texto", () => {
    const candidate: RawCandidate = {
      sourceType: "directory",
      sourceUrl: "https://www.alisconference.com/program",
      sourceTitle: "ALIS 2027",
      text: "Hotel consolidator panel with family offices.",
      door: null,
      doorBasis: "SOURCE_NO_DOOR",
    };
    expect(resolveDoor({ candidate, evidenceDoor: "CONSOLIDATOR" })).toEqual({
      door: null,
      basis: "SOURCE_NO_DOOR",
    });
  });

  it("en `sec` sólo una mención literal puede aportar puerta", () => {
    const candidate: RawCandidate = {
      sourceType: "sec",
      sourceUrl: "https://www.sec.gov/Archives/edgar/data/1/x.htm",
      sourceTitle: "8-K",
      text: "Condensed consolidated statements.",
    };
    expect(resolveDoor({ candidate, evidenceDoor: null })).toEqual({ door: null, basis: "NONE" });
    expect(resolveDoor({ candidate, evidenceDoor: "BROKER" })).toEqual({
      door: "BROKER",
      basis: "TEXT_EVIDENCE",
    });
  });
});

describe("extractCandidate · TIAA y Capitol vuelven a salir sin CONSOLIDATOR", () => {
  it("TIAA: estados consolidados no son consolidación hotelera", async () => {
    const extracted = await extractCandidate({
      candidate: secCandidate(TIAA_TEXT, "8-K · TIAA REAL ESTATE ACCOUNT"),
      spec: spec(),
      now: new Date(),
    });
    expect(extracted.door).toBeNull();
    expect(extracted.doorBasis).toBe("NONE");
  });

  it("Capitol Federal: su balance consolidado no lo convierte en comprador", async () => {
    const extracted = await extractCandidate({
      candidate: secCandidate(CAPITOL_TEXT, "8-K · Capitol Federal Financial"),
      spec: spec(),
      now: new Date(),
    });
    expect(extracted.door).not.toBe("CONSOLIDATOR");
    expect(extracted.door).toBeNull();
  });

  it("una fila `formd` conserva PATIENT_CAPITAL aunque el texto no lo diga", async () => {
    const extracted = await extractCandidate({
      candidate: {
        sourceType: "formd",
        sourceUrl: "https://www.sec.gov/Archives/edgar/data/2167587/000216758726000001/primary_doc.xml",
        sourceTitle: "D · 22C Capital III Plus, L.P.",
        company: "22C Capital III Plus, L.P.",
        text: "Formulario D (oferta privada): 22C Capital III Plus, L.P.",
        door: FORMD_DOOR.door,
        doorBasis: FORMD_DOOR.basis,
      },
      spec: spec(),
      now: new Date(),
    });
    expect(extracted.door).toBe("PATIENT_CAPITAL");
    expect(extracted.doorBasis).toBe("SOURCE_FUNDRAISING");
  });
});

describe("excepciones por emisor declaradas en el job", () => {
  const allowlist = [
    { match: "DiamondRock", reason: "comprador hotelero con mandato activo" },
    { match: "Sunstone", reason: "comprador hotelero con mandato activo" },
  ];
  const blocklist = [{ match: "Braemar", reason: "proceso de venta en curso" }];

  it("coincide por palabra completa sobre el nombre normalizado", () => {
    expect(matchIssuerException("DiamondRock Hospitality Co", allowlist)?.match).toBe("DiamondRock");
    expect(matchIssuerException("Sunstone Hotel Investors, Inc.", allowlist)?.match).toBe(
      "Sunstone",
    );
    expect(matchIssuerException("Diamondrockville Holdings", allowlist)).toBeNull();
    expect(matchIssuerException(null, allowlist)).toBeNull();
  });

  it("con correo localizable la fila queda APPROVED", () => {
    const decision = issuerDecision({
      company: "DiamondRock Hospitality Co",
      allowlist,
      blocklist,
      email: "ir@diamondrockhospitality.com",
    });
    expect(decision?.status).toBe("APPROVED");
    expect(decision?.rejectReason).toBeNull();
    expect(decision?.evidence).toContain("comprador hotelero con mandato activo");
  });

  it("sin correo se queda NEW y se anota qué falta", () => {
    const decision = issuerDecision({
      company: "Sunstone Hotel Investors, Inc.",
      allowlist,
      blocklist,
      email: null,
    });
    expect(decision?.status).toBe("NEW");
    expect(decision?.rejectReason).toContain("falta correo del destinatario");
  });

  it("la exclusión declarada gana y copia el motivo a reject_reason", () => {
    const decision = issuerDecision({
      company: "Braemar Hotels & Resorts Inc.",
      allowlist,
      blocklist,
      email: "jcoe@ashfordinc.com",
    });
    expect(decision?.status).toBe("REJECTED");
    expect(decision?.rejectReason).toBe("excluido por el job: proceso de venta en curso");
  });

  it("un emisor sin excepción no recibe decisión: sigue NEW", () => {
    expect(
      issuerDecision({
        company: "Service Properties Trust",
        allowlist,
        blocklist,
        email: null,
      }),
    ).toBeNull();
  });

  it("la puerta declarada en la lista blanca viaja con la decisión", () => {
    const withDoor = [
      {
        match: "DiamondRock",
        reason: "comprador hotelero con mandato activo",
        door: "CONSOLIDATOR" as Door,
      },
    ];
    const decision = issuerDecision({
      company: "DiamondRock Hospitality Co",
      allowlist: withDoor,
      blocklist: [],
      email: null,
    });
    expect(decision?.door).toBe("CONSOLIDATOR");
    expect(decision?.status).toBe("NEW");
  });
});

describe("normalizeSpec · las excepciones del job se sanean", () => {
  it("conserva puertas de evento y listas con motivo", () => {
    const normalized = normalizeSpec({
      doors: ["MX_FAMILY", "PATIENT_CAPITAL"],
      rules: {
        targetDoors: {
          "https://www.alisconference.com/program": "CONSOLIDATOR",
          "javascript:alert(1)": "CONSOLIDATOR",
          "https://otro.example/agenda": "NO_EXISTE",
        },
        issuerAllowlist: [
          {
            match: "DiamondRock",
            reason: "comprador hotelero con mandato activo",
            door: "CONSOLIDATOR",
          },
          { match: "Sunoco", reason: "" },
          { match: "Otro", reason: "sin puerta válida", door: "NO_EXISTE" },
        ],
        issuerBlocklist: [{ match: "Braemar", reason: "proceso de venta en curso" }],
      },
    });

    expect(normalized.rules.targetDoors).toEqual({
      "https://www.alisconference.com/program": "CONSOLIDATOR",
    });
    expect(normalized.rules.issuerAllowlist).toEqual([
      {
        match: "DiamondRock",
        reason: "comprador hotelero con mandato activo",
        door: "CONSOLIDATOR",
      },
      { match: "Otro", reason: "sin puerta válida" },
    ]);
    expect(normalized.rules.issuerBlocklist).toEqual([
      { match: "Braemar", reason: "proceso de venta en curso" },
    ]);
  });

  it("sin reglas declaradas las listas quedan vacías, no undefined", () => {
    const normalized = normalizeSpec({ query: "hotel" });
    expect(normalized.rules.targetDoors).toEqual({});
    expect(normalized.rules.issuerAllowlist).toEqual([]);
    expect(normalized.rules.issuerBlocklist).toEqual([]);
  });
});

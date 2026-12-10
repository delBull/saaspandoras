import { describe, it, expect } from "vitest";
import { humanize, humanizeWithReport, scoreHuman, stripInvisible, SLOP_LEXICON } from "../humanize";

/**
 * Casos portados del repo MIT `Jakeschincariol/linkedin-agent-skill`
 * (`skills/li-human/humanize.py`, `detect.py`). Cada caso fija comportamiento,
 * no implementación: si la pasada desaparece, el test se cae.
 */

const ZWSP = "\u200B";
const BOM = "\uFEFF";
const SOFT_HYPHEN = "\u00AD";
const NBSP = "\u00A0";

const CLEAN_SPANISH =
  "Un Título de Propiedad no es una promesa: es un derecho con calendario.";

/** Borrador con huella de máquina: relleno, raya, frases parejas. */
const MACHINE_DRAFT = [
  "In today's fast-paced world, we leverage robust seamless solutions to delve into crucial synergies — it's not just a game-changer, it's a testament to innovation.",
  "Our holistic, comprehensive and transformative approach unlocks unparalleled value for every stakeholder in the ecosystem, and it is crucial to note that we streamline, elevate and empower teams across the landscape.",
  "Let that sink in.",
].join(" ");

/** Borrador con voz: cifras, nombres, frases de largo desigual, persona. */
const HUMAN_DRAFT =
  "En marzo de 2026 firmamos 14 títulos en Bucerías. Nosotros revisamos cada calendario con el titular antes de la entrega. El notario, que llegó tarde ese día, firmó de todos modos. Yo prefiero decirlo así: el documento manda, y el resto lo resolvemos en la mesa con el equipo de administración cuando aparece una duda real del titular.";

describe("humanize — caracteres invisibles", () => {
  it("borra zero-width, BOM y guion suave", () => {
    expect(humanize(`Café${ZWSP} con leche${BOM}`)).toBe("Café con leche");
    expect(stripInvisible(`co${SOFT_HYPHEN}operar`)).toBe("cooperar");
  });

  it("borra caracteres de etiqueta Unicode (contrabando de ASCII)", () => {
    expect(humanize("a\u{E0041}\u{E0042}b")).toBe("ab");
  });

  it("convierte el espacio duro en espacio normal", () => {
    expect(humanize(`S'Narai${NBSP}Bucerías`)).toBe("S'Narai Bucerías");
  });

  it("reporta cuántos invisibles quitó", () => {
    const { report } = humanizeWithReport(`hola${ZWSP}${ZWSP}mundo${BOM}`);
    const zeroWidth = report.invisible.find((hit) => hit.name === "ZERO WIDTH SPACE");
    expect(zeroWidth?.count).toBe(2);
    expect(report.invisible.every((hit) => hit.action === "delete")).toBe(true);
  });
});

describe("humanize — tipografía", () => {
  it("convierte el em dash en coma", () => {
    expect(humanize("El edificio — y su gente — importan.")).toBe(
      "El edificio, y su gente, importan.",
    );
    expect(humanize("palabra—palabra")).toBe("palabra, palabra");
  });

  it("convierte el en dash numérico en guion", () => {
    expect(humanize("5–10 años de operación")).toBe("5-10 años de operación");
  });

  it("endereza comillas curvas y expande la elipsis", () => {
    expect(humanize("“Hola”… dijo el notario")).toBe('"Hola"... dijo el notario');
    expect(humanize("‘uno’ y ‘dos’")).toBe("'uno' y 'dos'");
  });

  it("no deja coma delante de puntuación existente", () => {
    expect(humanize("Texto —, con raya.")).toBe("Texto, con raya.");
  });
});

describe("humanize — léxico de relleno", () => {
  it("sustituye el relleno por palabras planas", () => {
    expect(humanize("We leverage a robust and seamless stack.")).toBe(
      "We use a solid and clean stack.",
    );
    // Las frases ganan a las palabras sueltas: "a testament to" y "delve into"
    // entran antes que "testament to" y "delve".
    expect(humanize("This is a testament to delve into crucial work.")).toBe(
      "This is proof of look at important work.",
    );
  });

  it("conserva mayúsculas iniciales y mayúsculas sostenidas", () => {
    expect(humanize("Leverage it now.")).toBe("Use it now.");
    expect(humanize("LEVERAGE it now.")).toBe("USE it now.");
  });

  it("borra aperturas y cierres de relleno", () => {
    expect(humanize("In today's fast-paced world, teams leverage solid tools.")).toBe(
      "Right now, teams use solid tools.",
    );
    expect(humanize("Six exits. Let that sink in.")).toBe("Six exits.");
  });

  it("trae al menos 40 términos en el léxico", () => {
    const terms = new Set(SLOP_LEXICON.map((entry) => entry.find));
    expect(terms.size).toBeGreaterThanOrEqual(40);
    for (const term of ["delve", "leverage", "robust", "seamless", "crucial", "testament to"]) {
      expect(terms.has(term)).toBe(true);
    }
    expect(terms.has("in today's fast-paced world")).toBe(true);
    expect(terms.has("let that sink in")).toBe(true);
  });
});

describe("humanize — no toca URLs ni correos", () => {
  it("deja intacta una URL con léxico dentro del path", () => {
    const input =
      "Mira https://example.com/leverage-robust — y escríbeme a ventas@example.com ahora.";
    const output = humanize(input);
    expect(output).toContain("https://example.com/leverage-robust");
    expect(output).toContain("ventas@example.com");
    expect(output).toContain("Mira https://example.com/leverage-robust, y escríbeme");
  });

  it("deja intacto un enlace www sin esquema", () => {
    expect(humanize("www.example.com/robust-seamless")).toBe("www.example.com/robust-seamless");
  });
});

describe("humanize — idempotencia y texto limpio", () => {
  it("no toca un texto que ya está limpio", () => {
    expect(humanize(CLEAN_SPANISH)).toBe(CLEAN_SPANISH);
  });

  it("es idempotente sobre un borrador sucio", () => {
    const once = humanize(MACHINE_DRAFT);
    expect(humanize(once)).toBe(once);
  });
});

describe("scoreHuman — panel de cinco checks", () => {
  it("devuelve los cinco checks dentro de 0–100", () => {
    const result = scoreHuman(HUMAN_DRAFT);
    expect(Object.keys(result.checks).sort()).toEqual(
      ["BURSTINESS", "FINGERPRINT", "SLOP DENSITY", "SPECIFICITY", "VOICE"].sort(),
    );
    for (const check of Object.values(result.checks)) {
      expect(check.score).toBeGreaterThanOrEqual(0);
      expect(check.score).toBeLessThanOrEqual(100);
      expect(check.detail.length).toBeGreaterThan(0);
    }
    expect(result.overall).toBeGreaterThanOrEqual(0);
    expect(result.overall).toBeLessThanOrEqual(100);
  });

  it("puntúa alto un texto con voz propia", () => {
    const result = scoreHuman(HUMAN_DRAFT);
    expect(result.overall).toBeGreaterThanOrEqual(70);
    expect(result.verdict).toBe("PASS");
    expect(result.checks["SLOP DENSITY"].score).toBe(100);
    expect(result.checks["FINGERPRINT"].score).toBe(100);
  });

  it("puntúa bajo un texto con huella de máquina", () => {
    const result = scoreHuman(MACHINE_DRAFT);
    expect(result.overall).toBeLessThan(55);
    expect(result.verdict).toBe("FLAGGED");
    expect(result.checks["SLOP DENSITY"].score).toBeLessThan(20);
    expect(result.checks["FINGERPRINT"].score).toBeLessThan(100);
  });

  it("sube de veredicto después de humanizar", () => {
    const before = scoreHuman(MACHINE_DRAFT);
    const after = scoreHuman(humanize(MACHINE_DRAFT));
    expect(after.overall).toBeGreaterThan(before.overall);
    expect(after.checks["FINGERPRINT"].score).toBe(100);
  });

  it("no juzga lo que no puede juzgar: texto corto devuelve 50", () => {
    const result = scoreHuman("Dos frases. Cortas.");
    expect(result.checks.BURSTINESS).toEqual({
      score: 50,
      detail: "demasiado corto para juzgar",
    });
    expect(result.checks.SPECIFICITY.score).toBe(50);
    expect(result.checks.VOICE.score).toBe(50);
  });

  it("penaliza frases de longitud uniforme", () => {
    const even =
      "El equipo revisó cada título con calma. El notario firmó el documento sin prisa. La mesa quedó limpia al final del día. El titular recibió su copia por correo.";
    expect(scoreHuman(even).checks.BURSTINESS.score).toBeLessThan(50);
  });
});

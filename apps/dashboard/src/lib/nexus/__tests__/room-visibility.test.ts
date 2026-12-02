import { describe, it, expect } from "vitest";
import { sectionsForViewer } from "../room-visibility";

/**
 * Regla de confidencialidad antes de firmar el NDA. Si se elimina la función y se
 * devuelven las secciones tal cual, estas pruebas fallan: ese es el punto.
 */

const SECTIONS = [
  { code: "01", title: "Resumen", subtitle: "…", content: "cifras de la ronda" },
  { code: "02", title: "Riesgos", subtitle: "…", content: "lo que puede salir mal" },
];

describe("sectionsForViewer", () => {
  it("sin NDA firmado devuelve títulos pero ningún contenido", () => {
    const out = sectionsForViewer(SECTIONS, { ndaEnabled: true, hasFullAccess: false });
    expect(out.map((s) => s.code)).toEqual(["01", "02"]);
    expect(out.map((s) => s.title)).toEqual(["Resumen", "Riesgos"]);
    expect(out.every((s) => s.content === "")).toBe(true);
    expect(JSON.stringify(out)).not.toContain("cifras de la ronda");
  });

  it("con NDA firmado (o vista de operador/creador) devuelve el contenido íntegro", () => {
    const out = sectionsForViewer(SECTIONS, { ndaEnabled: true, hasFullAccess: true });
    expect(out[0]!.content).toBe("cifras de la ronda");
    expect(out[1]!.content).toBe("lo que puede salir mal");
  });

  it("una sala sin NDA no se redacta", () => {
    const out = sectionsForViewer(SECTIONS, { ndaEnabled: false, hasFullAccess: false });
    expect(out[0]!.content).toBe("cifras de la ronda");
  });

  it("no muta el arreglo original", () => {
    sectionsForViewer(SECTIONS, { ndaEnabled: true, hasFullAccess: false });
    expect(SECTIONS[0]!.content).toBe("cifras de la ronda");
  });
});

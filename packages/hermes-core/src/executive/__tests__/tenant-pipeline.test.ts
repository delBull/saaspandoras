import { describe, expect, it } from "vitest";

import { ExecutiveIntentClassifier } from "../intent-classifier";
import { SNARAI_CANONICAL_CLAIM_CONTRACT } from "../../knowledge/claim-contract-engine";

describe("S'Narai · consultas de pipeline y contrato de hechos", () => {
  it("TP-01: reconoce preguntas del dueño sobre ventas / pipeline / leads", () => {
    for (const text of [
      "como va lA venta?",
      "¿Cómo van las ventas?",
      "pásame los leads calificados",
      "top 5 leads",
      "extraelos",
      "pulso de ventas",
      "briefing de ventas",
    ]) {
      expect(ExecutiveIntentClassifier.isTenantPipelineQuery(text), text).toBe(true);
    }
  });

  it("TP-02: no secuestra preguntas normales de un usuario", () => {
    for (const text of [
      "hola",
      "¿Cuál es el precio de un Título de Propiedad?",
      "¿Dónde queda S'Narai?",
      "quiero invertir",
    ]) {
      expect(ExecutiveIntentClassifier.isTenantPipelineQuery(text), text).toBe(false);
    }
  });

  it("TP-03: el contrato activo de S'Narai no permite precios, plusvalía ni fraccionamiento legacy", () => {
    const contract = SNARAI_CANONICAL_CLAIM_CONTRACT;
    expect(contract.version).toBe(5);
    expect(contract.governanceStatus).toBe("ACTIVE");
    const claimIds = contract.claims.map((claim) => claim.claimId);
    expect(claimIds).toContain("claim_no_public_pricing");
    expect(claimIds).toContain("claim_official_levels");
    expect(claimIds).toContain("claim_project_status");
    expect(claimIds).not.toContain("claim_fractional_units");
    expect(claimIds).not.toContain("claim_historical_plusvalia");
    expect(claimIds).not.toContain("claim_vacation_rental_prorata");
    const allPhrasings = contract.claims.flatMap((claim) => claim.permittedPhrasings).join(" ");
    expect(allPhrasings).not.toMatch(/\$50|12%|15%|fraccionad/i);
  });
});

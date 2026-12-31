export const EXPEDIENTE_SECTIONS = [
  { key: 'asset', label: 'Activo y titular', fields: ['what', 'holder', 'documents'] },
  { key: 'rights', label: 'Derechos', fields: ['whatEachPartyGets', 'exclusions', 'regime'] },
  { key: 'governance', label: 'Gobernanza', fields: ['whoDecides', 'majority', 'writtenRules'] },
  { key: 'evidence', label: 'Evidencia', fields: ['documents', 'missing', 'confirmedBy'] },
  { key: 'exit', label: 'Salida', fields: ['howToExit', 'noticePeriods', 'conditions'] },
] as const;

export type ExpedienteSections = Record<string, Record<string, unknown> | undefined>;

export interface ExpedienteChecklist {
  complete: boolean;
  missing: string[];
  filledSections: number;
  totalSections: number;
}

/** Checklist determinista: cada sección requiere todos sus campos con valor. */
export function computeExpedienteChecklist(sections: ExpedienteSections): ExpedienteChecklist {
  const missing: string[] = [];
  let filledSections = 0;
  for (const section of EXPEDIENTE_SECTIONS) {
    const data = sections?.[section.key] ?? {};
    let sectionOk = true;
    for (const field of section.fields) {
      const value = (data as Record<string, unknown>)[field];
      const hasValue =
        Array.isArray(value) ? value.length > 0 : typeof value === 'string' ? value.trim().length > 0 : value !== null && value !== undefined && value !== false;
      if (!hasValue) {
        sectionOk = false;
        missing.push(`${section.key}.${field}`);
      }
    }
    if (sectionOk) filledSections += 1;
  }
  return {
    complete: missing.length === 0,
    missing,
    filledSections,
    totalSections: EXPEDIENTE_SECTIONS.length,
  };
}

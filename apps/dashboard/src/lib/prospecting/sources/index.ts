import type { JobSpec, SourceResult, SourceType } from "../types";
import { collectAdv } from "./adv";
import { collectCorporate } from "./corporate";
import { collectDirectory } from "./directory";
import { collectPress } from "./news";
import { collectSearch } from "./search";
import { collectSec } from "./sec";

export { collectAdv } from "./adv";
export { collectCorporate } from "./corporate";
export { collectDirectory } from "./directory";
export { collectPress } from "./news";
export { collectSearch, searchConfigured } from "./search";
export { collectSec } from "./sec";

/**
 * Registro de fuentes.
 *
 * Agregar una fuente = agregar una entrada aquí y un tipo en `SourceType`.
 * El runner no conoce implementaciones: sólo este mapa.
 */
const COLLECTORS: Record<SourceType, (spec: JobSpec, limit: number) => Promise<SourceResult>> = {
  adv: collectAdv,
  corporate: collectCorporate,
  directory: collectDirectory,
  press: collectPress,
  sec: collectSec,
  search: collectSearch,
};

/**
 * Orden de ejecución bajo presupuesto de tiempo.
 *
 * Primero lo que el operador señaló explícitamente (`directory`: sus URLs
 * objetivo son la señal más fuerte de que hay personas ahí) y después los
 * feeds masivos, que aportan volumen pero compiten por el mismo presupuesto.
 */
const PRIORITY: SourceType[] = ["corporate", "directory", "adv", "sec", "press", "search"];

export async function collectFromSource(
  source: SourceType,
  spec: JobSpec,
  limit: number,
): Promise<SourceResult> {
  const collector = COLLECTORS[source];
  if (!collector) {
    return { source, candidates: [], warning: `fuente no implementada: ${source}`, ms: 0 };
  }
  return collector(spec, limit);
}

export function sourcesInOrder(spec: JobSpec): SourceType[] {
  return PRIORITY.filter((source) => spec.sources.includes(source));
}

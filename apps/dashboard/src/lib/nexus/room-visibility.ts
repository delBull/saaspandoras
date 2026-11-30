/**
 * Confidencialidad de una sala antes de firmar.
 *
 * El gate del NDA se dibujaba en el cliente: el texto de todas las secciones
 * viajaba en el payload y la UI lo ocultaba. Bastaba ver el código fuente de la
 * página para leer el documento completo sin firmar.
 *
 * Aquí vive la regla, en una función pura, para que el servidor la aplique y una
 * prueba pueda demostrar que sin acceso autorizado no sale una sola línea de
 * contenido.
 */
export interface SectionLike {
  code: string;
  title: string;
  subtitle?: string;
  content: string;
}

export function sectionsForViewer<T extends SectionLike>(
  sections: T[],
  options: { ndaEnabled: boolean; hasFullAccess: boolean }
): T[] {
  if (!options.ndaEnabled || options.hasFullAccess) return sections;
  // Se conservan código y título (el índice de la sala es parte del contrato de
  // presentación); el contenido no sale del servidor.
  return sections.map((section) => ({ ...section, content: "" }));
}

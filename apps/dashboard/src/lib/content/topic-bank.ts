/**
 * 🧠 Banco de temas de S'Narai
 *
 * Una pieza de contenido no empieza en el modelo: empieza en una tesis. Este
 * banco guarda la tesis, de dónde sale y qué no se puede decir. El generador
 * escribe el texto; **no decide el tema**.
 *
 * Reglas duras (S'Narai):
 *  - sin precios, sin rendimientos, sin plusvalía, sin "fraccionada";
 *  - sin fideicomiso, sin NOM-151, sin noches ni renta hotelera;
 *  - cada afirmación se apoya en el documento o en una pieza ya publicada.
 *
 * Para otro tenant: el banco es un dato, no código. Cuando el portal lo
 * permita, Hermes propondrá temas a partir de su conocimiento y el tenant los
 * aprueba (ver `MOTOR-DE-CONTENIDO-Y-MENSAJES.md`, fase 2).
 */

export type ContentFormat = 'ficha' | 'cita' | 'dato' | 'plano' | 'hilo';

export interface ContentTopic {
  /** clave estable; también nombra la serie en x_posts */
  id: string;
  format: ContentFormat;
  /** la idea que afirma la pieza. Una sola. */
  thesis: string;
  /** de dónde sale: documento, carrusel o pieza de IG */
  evidence: string;
  /** qué NO debe aparecer en el texto */
  ban?: string[];
}

/** Términos que invalidan un borrador completo si aparecen. */
export const FORBIDDEN_TERMS = [
  'precio',
  'rendimiento',
  'plusvalía',
  'plusvalia',
  'fraccionada',
  'fraccionado',
  'fideicomiso',
  'nom-151',
  'nom 151',
  'renta hotelera',
  'noches',
  'utilidad garantizada',
  'ganancia garantizada',
];

export const SNARAI_TOPICS: ContentTopic[] = [
  {
    id: 'derecho-calendario',
    format: 'ficha',
    thesis: 'Un Título de Propiedad no es una promesa: es un derecho con calendario.',
    evidence: 'Reel M1 «Un derecho con calendario»',
  },
  {
    id: 'quien-administra',
    format: 'ficha',
    thesis: 'El edificio lo opera un equipo con nombre; un titular debe poder saber quién.',
    evidence: 'Reel 08 «¿Quién administra el edificio?»',
  },
  {
    id: 'que-hay-en-el-documento',
    format: 'dato',
    thesis: 'El contrato tipo dice qué se transmite, por cuánto tiempo y cómo se sale.',
    evidence: 'Reel 03 «Lo que hay en el documento»',
  },
  {
    id: 'un-ano-con-tu-titulo',
    format: 'plano',
    thesis: 'El primer año de un titular se lee como un calendario, no como una cuenta.',
    evidence: 'Reel 04 «Un año con tu Título»',
  },
  {
    id: 'por-que-bucerias',
    format: 'cita',
    thesis: 'Bucerías se explica por su ubicación y su ritmo, no por una proyección.',
    evidence: 'Reel 05 «Por qué Bucerías»',
  },
  {
    id: 'dos-de-52',
    format: 'dato',
    thesis: 'De 52 semanas, dos se ocupan en decidir; el resto ya está previsto en el documento.',
    evidence: 'Reel 06 «2 de 52»',
  },
  {
    id: 'cuatro-niveles',
    format: 'hilo',
    thesis: 'Hay cuatro niveles de participación y cada uno tiene su propio calendario.',
    evidence: 'Reel 07 y carrusel C4',
  },
  {
    id: 'temporada-el-lugar',
    format: 'cita',
    thesis: 'La temporada no cambia el derecho; cambia cómo se vive el lugar.',
    evidence: 'Reel 09 «Temporada: el lugar»',
  },
  {
    id: 'mito-no-lo-usas',
    format: 'ficha',
    thesis: 'Que no uses el inmueble todo el año no invalida el derecho que tienes.',
    evidence: 'Reel 10 «Mito: si no lo usas, no pasa nada»',
  },
  {
    id: 'como-se-lee',
    format: 'hilo',
    thesis: 'Un Título se lee en seis puntos, en orden, y ninguno se resuelve por teléfono.',
    evidence: 'Carrusel C2 «Cómo se lee un Título de Propiedad»',
  },
  {
    id: 'el-ano-completo',
    format: 'plano',
    thesis: 'El año completo de un titular cabe en una hoja.',
    evidence: 'Carrusel C3 «El año completo»',
  },
  {
    id: 'documento-antes-que-conversacion',
    format: 'cita',
    thesis: 'Primero se lee el documento; la conversación viene después.',
    evidence: 'Programa de email, correo 1',
  },
  {
    id: 'quien-firma',
    format: 'ficha',
    thesis: 'Quién firma, ante quién y con qué evidencia: eso también está en el expediente.',
    evidence: 'Documento de participación',
  },
  {
    id: 'salida-prevista',
    format: 'dato',
    thesis: 'La salida no se improvisa: está prevista en el mismo documento que la entrada.',
    evidence: 'Calendario del titular',
  },
  {
    id: 'preguntas-frecuentes-bucerias',
    format: 'hilo',
    thesis: 'Las dudas reales son siempre las mismas tres: qué es, cuánto dura y cómo se sale.',
    evidence: 'Bandeja de preguntas de IG',
  },
  {
    id: 'no-es-un-hotel',
    format: 'cita',
    thesis: 'Esto no es reservar noches: es tener un derecho sobre un inmueble.',
    evidence: 'Preguntas frecuentes',
  },
  {
    id: 'expediente-completo',
    format: 'ficha',
    thesis: 'El expediente completo incluye contrato, calendario y operación; nada se entrega por partes.',
    evidence: 'Dossier institucional',
  },
  {
    id: 'ritmo-de-un-titular',
    format: 'plano',
    thesis: 'Un titular no compra prisa: compra un ritmo conocido.',
    evidence: 'Calendario del titular',
  },
];

export function topicsFor(org: string): ContentTopic[] {
  // Sólo S'Narai tiene banco curado. Otro tenant recibe lista vacía y el
  // generador no inventa temas: se queda esperando su banco.
  const slug = String(org || '').toLowerCase().replace(/^org_/, '');
  return slug === 'snarai' ? SNARAI_TOPICS : [];
}

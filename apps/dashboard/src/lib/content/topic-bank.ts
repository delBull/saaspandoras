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

export type ContentFormat = 'ficha' | 'cita' | 'dato' | 'plano' | 'hilo' | 'open_question';

/**
 * 🧪 Modo de contenido: la variable del experimento.
 *
 * Cuatro maneras distintas de tratar la misma tesis, no cuatro temas. Cambia
 * el gancho, el ritmo, el tratamiento visual y el audio; no cambia la tesis ni
 * la prueba. El modo es lo que se mide: si no está declarado, una tanda no
 * sirve para comparar nada (`docs/MODOS-DE-CONTENIDO.md`).
 *
 *  - `documento`  la prueba es una hoja: contrato, calendario, expediente.
 *  - `pregunta`   una sola pregunta, sin respuesta.
 *  - `contraste`  dos columnas: lo que se cree contra lo que es.
 *  - `lugar`      Bucerías: ubicación y ritmo, con imagen y ambiente real.
 */
export type ContentMode = 'documento' | 'pregunta' | 'contraste' | 'lugar';

/** Orden canónico de los modos; también el orden de rotación del calendario. */
export const CONTENT_MODES: ContentMode[] = ['documento', 'pregunta', 'contraste', 'lugar'];

export interface ContentTopic {
  /** clave estable; también nombra la serie en x_posts */
  id: string;
  format: ContentFormat;
  /**
   * Cómo se trata la tesis en esta pieza. Obligatorio: un tema sin modo no
   * entra al experimento y no se puede comparar contra otro.
   */
  mode: ContentMode;
  /** la idea que afirma la pieza. Una sola. */
  thesis: string;
  /** de dónde sale: documento, carrusel o pieza de IG */
  evidence: string;
  /** qué NO debe aparecer en el texto */
  ban?: string[];
  /**
   * Sólo sábado o domingo. Entre semana no se usa: el dueño de negocio no lee
   * «el costo de no decidir» un martes a las ocho de la mañana, lo lee cuando
   * por fin se sienta a revisar el año.
   */
  weekendOnly?: boolean;
  /**
   * Pieza de pregunta abierta: el texto no lo escribe el modelo, se rota de
   * aquí. Sólo pregunta, sin CTA de venta.
   */
  variants?: string[];
  /**
   * Franja fija de publicación. `saturday_night` = sábado 21:00 de la zona de
   * negocio; el cursor diario no la mueve.
   */
  slot?: 'saturday_night';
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
    mode: 'documento',
    thesis: 'Un Título de Propiedad no es una promesa: es un derecho con calendario.',
    evidence: 'Reel M1 «Un derecho con calendario»',
  },
  {
    id: 'quien-administra',
    format: 'ficha',
    mode: 'documento',
    thesis: 'El edificio lo opera un equipo con nombre; un titular debe poder saber quién.',
    evidence: 'Reel 08 «¿Quién administra el edificio?»',
  },
  {
    id: 'que-hay-en-el-documento',
    format: 'dato',
    mode: 'documento',
    thesis: 'El contrato tipo dice qué se transmite, por cuánto tiempo y cómo se sale.',
    evidence: 'Reel 03 «Lo que hay en el documento»',
  },
  {
    id: 'un-ano-con-tu-titulo',
    format: 'plano',
    mode: 'documento',
    thesis: 'El primer año de un titular se lee como un calendario, no como una cuenta.',
    evidence: 'Reel 04 «Un año con tu Título»',
  },
  {
    id: 'por-que-bucerias',
    format: 'cita',
    mode: 'lugar',
    thesis: 'Bucerías se explica por su ubicación y su ritmo, no por una proyección.',
    evidence: 'Reel 05 «Por qué Bucerías»',
  },
  {
    id: 'dos-de-52',
    format: 'dato',
    mode: 'documento',
    thesis: 'De 52 semanas, dos se ocupan en decidir; el resto ya está previsto en el documento.',
    evidence: 'Reel 06 «2 de 52»',
  },
  {
    id: 'cuatro-niveles',
    format: 'hilo',
    mode: 'contraste',
    thesis: 'Hay cuatro niveles de participación y cada uno tiene su propio calendario.',
    evidence: 'Reel 07 y carrusel C4',
  },
  {
    id: 'temporada-el-lugar',
    format: 'cita',
    mode: 'lugar',
    thesis: 'La temporada no cambia el derecho; cambia cómo se vive el lugar.',
    evidence: 'Reel 09 «Temporada: el lugar»',
  },
  {
    id: 'mito-no-lo-usas',
    format: 'ficha',
    mode: 'contraste',
    thesis: 'Que no uses el inmueble todo el año no invalida el derecho que tienes.',
    evidence: 'Reel 10 «Mito: si no lo usas, no pasa nada»',
  },
  {
    id: 'como-se-lee',
    format: 'hilo',
    mode: 'documento',
    thesis: 'Un Título se lee en seis puntos, en orden, y ninguno se resuelve por teléfono.',
    evidence: 'Carrusel C2 «Cómo se lee un Título de Propiedad»',
  },
  {
    id: 'el-ano-completo',
    format: 'plano',
    mode: 'documento',
    thesis: 'El año completo de un titular cabe en una hoja.',
    evidence: 'Carrusel C3 «El año completo»',
  },
  {
    id: 'documento-antes-que-conversacion',
    format: 'cita',
    mode: 'documento',
    thesis: 'Primero se lee el documento; la conversación viene después.',
    evidence: 'Programa de email, correo 1',
  },
  {
    id: 'quien-firma',
    format: 'ficha',
    mode: 'documento',
    thesis: 'Quién firma, ante quién y con qué evidencia: eso también está en el expediente.',
    evidence: 'Documento de participación',
  },
  {
    id: 'salida-prevista',
    format: 'dato',
    mode: 'documento',
    thesis: 'La salida no se improvisa: está prevista en el mismo documento que la entrada.',
    evidence: 'Calendario del titular',
  },
  {
    id: 'preguntas-frecuentes-bucerias',
    format: 'hilo',
    mode: 'pregunta',
    thesis: 'Las dudas reales son siempre las mismas tres: qué es, cuánto dura y cómo se sale.',
    evidence: 'Bandeja de preguntas de IG',
  },
  {
    id: 'no-es-un-hotel',
    format: 'cita',
    mode: 'contraste',
    thesis: 'Esto no es reservar noches: es tener un derecho sobre un inmueble.',
    evidence: 'Preguntas frecuentes',
  },
  {
    id: 'expediente-completo',
    format: 'ficha',
    mode: 'documento',
    thesis: 'El expediente completo incluye contrato, calendario y operación; nada se entrega por partes.',
    evidence: 'Dossier institucional',
  },
  {
    id: 'ritmo-de-un-titular',
    format: 'plano',
    mode: 'contraste',
    thesis: 'Un titular no compra prisa: compra un ritmo conocido.',
    evidence: 'Calendario del titular',
  },
];

/**
 * 🧑‍💼 Seis tesis «emprendedor» — sólo fin de semana
 *
 * El ángulo no es el comprador de segunda casa: es el dueño de negocio cuyo
 * capital ya está concentrado y cuyo excedente no tiene destino. Esas tesis no
 * se sostienen un martes a las 08:00; se leen el sábado, cuando por fin se
 * sienta a revisar el año.
 *
 * Cada `evidence` apunta a una pieza o documento **existente** del repo. No hay
 * cifras inventadas: los números que se pueden usar (52 semanas, 4 niveles,
 * 6 puntos) ya están en el calendario del titular y en el Deal Room.
 *
 * Nota de reparto: cinco de las seis son `contraste` porque el ángulo del dueño
 * de negocio es, por naturaleza, creencia contra realidad. El banco no se
 * rebalancea inventando temas: el modo `lugar` y el modo `pregunta` se cubren
 * con las tandas (`docs/MODOS-DE-CONTENIDO.md` §3).
 */
export const SNARAI_WEEKEND_TOPICS: ContentTopic[] = [
  {
    id: 'excedente-parado',
    format: 'cita',
    mode: 'contraste',
    weekendOnly: true,
    thesis: 'El excedente que se queda quieto también es una decisión de negocio, y casi nadie la revisa.',
    evidence:
      'Pieza de X «tanda-c-02-dinero-quieto» (docs/content/TANDA-C-X.md §3, pilar 2) y reel «La propiedad completa ya no cierra» (docs/ESTRATEGIA-CONTENIDO-PROBLEMA.md §6.1, beat «El dinero quieto también decide»)',
    ban: ['rendimiento', 'liquidez diaria', 'ingreso garantizado'],
  },
  {
    id: 'dinero-que-no-trabaja',
    format: 'dato',
    mode: 'contraste',
    weekendOnly: true,
    thesis: 'El dinero en la cuenta no trabaja: espera. Y esperar también tiene costo.',
    evidence:
      'Piezas de X «tanda-c-post-14» (docs/COPY-X-ESPECIFICIDAD.md §4.3) y «tanda-c-02-dinero-quieto», ambas sobre el pilar 2 «El costo de no decidir»',
    ban: ['rendimiento', 'liquidez diaria', 'ingreso garantizado'],
  },
  {
    id: 'local-comercial-vs-derecho',
    format: 'hilo',
    mode: 'contraste',
    weekendOnly: true,
    thesis:
      'Un local comercial y un derecho sobre un inmueble no se comparan por metraje: se comparan por calendario y por quién opera.',
    evidence:
      'Pilar 4 «Cómo se compara» (docs/ESTRATEGIA-CONTENIDO-PROBLEMA.md §2) y §03 del Deal Room (docs/SNARAI-DEAL-ROOM.md): no es venta de unidad ni arrendamiento tradicional',
    ban: ['renta fija', 'rendimiento', 'plusvalía'],
  },
  {
    id: 'negocio-activo-concentrado',
    format: 'ficha',
    mode: 'contraste',
    weekendOnly: true,
    thesis:
      'Cuando todo el capital vive en el negocio, el patrimonio depende de un solo inquilino: el dueño.',
    evidence:
      'Pilar 1 «El muro» (docs/ESTRATEGIA-CONTENIDO-PROBLEMA.md §2) y pieza de X «tanda-c-post-01» (docs/COPY-X-ESPECIFICIDAD.md §4.6)',
    ban: ['diversificación garantizada', 'rendimiento'],
  },
  {
    id: 'decision-postergada',
    format: 'plano',
    mode: 'pregunta',
    weekendOnly: true,
    thesis:
      'La decisión que se posterga cada año no está en ningún calendario; por eso se posterga otra vez.',
    evidence:
      'Pieza de X «tanda-c-02-dinero-quieto» («nadie la anota, porque no lleva fecha ni recordatorio») y docs/content/TANDA-C-X.md §3',
    ban: ['rendimiento', 'liquidez diaria'],
  },
  {
    id: 'caja-no-es-patrimonio',
    format: 'cita',
    mode: 'contraste',
    weekendOnly: true,
    thesis: 'No es lo mismo caja que patrimonio: la caja se gasta, el patrimonio se lee en un documento.',
    evidence:
      'Pilar 5 «Los límites» (docs/ESTRATEGIA-CONTENIDO-PROBLEMA.md §2) y §03 del Deal Room (docs/SNARAI-DEAL-ROOM.md): no es instrumento de renta fija',
    ban: ['renta fija', 'ingreso garantizado', 'rendimiento'],
  },
];

/**
 * 🌙 Pregunta abierta del sábado por la noche
 *
 * Una pieza por semana, sólo pregunta y sin CTA de venta: el cierre de un reel
 * largo ya deja la pregunta abierta (`docs/SNARAI-CONTENT-SYSTEM-2026-12.md`
 * §2), y en X esa misma mecánica funciona sin pedir nada.
 *
 * El texto **no lo escribe el modelo**: se rota de `variants`. Son seis, una
 * por semana, y todas caben en 260 caracteres. Ninguna vende, ninguna promete y
 * ninguna pide comentario.
 */
export const SNARAI_OPEN_QUESTION: ContentTopic = {
  id: 'pregunta-abierta',
  format: 'open_question',
  mode: 'pregunta',
  weekendOnly: true,
  slot: 'saturday_night',
  thesis:
    'Una pregunta abierta al dueño de negocio: no vende, sólo lo obliga a mirar su propio balance.',
  evidence:
    'Mecánica de cierre con pregunta abierta (docs/SNARAI-CONTENT-SYSTEM-2026-12.md §2) y pilar 2 «El costo de no decidir» (docs/ESTRATEGIA-CONTENIDO-PROBLEMA.md §2)',
  ban: ['comenta', 'escríbenos', 'rendimiento', 'liquidez diaria'],
  variants: [
    '¿En qué se fue el excedente de estos 12 meses? Si la respuesta no está en una hoja, no fue una decisión: fue inercia. El año tiene 52 semanas y ninguna espera.',
    '¿Cuánto de tu capital está trabajando y cuánto está esperando? En 12 meses una cuenta quieta no cambió de lugar: sólo envejeció un año más.',
    '¿Cuántos años llevas posponiendo la misma decisión? La que no tiene fecha en el calendario no se toma: se hereda. Son 52 semanas al año las que pasan.',
    '¿Qué compraste el año pasado que todavía trabaja para ti en 2026? Y de eso, ¿qué ya se gastó sin que lo notaras?',
    '¿Sabes cuántas semanas del año tienes derecho a usar lo que es tuyo? El Título de Propiedad se lee en 6 puntos y uno de ellos es el calendario.',
    '¿Caja o patrimonio? Si mañana el negocio se detiene 30 días, ¿qué parte de tu capital sigue siendo tuya sin vender nada?',
  ],
};

/** Banco completo de S'Narai: temas de entre semana, de fin de semana y la pieza semanal. */
export const SNARAI_TOPIC_BANK: ContentTopic[] = [
  ...SNARAI_TOPICS,
  ...SNARAI_WEEKEND_TOPICS,
  SNARAI_OPEN_QUESTION,
];

export function topicsFor(org: string): ContentTopic[] {
  // Sólo S'Narai tiene banco curado. Otro tenant recibe lista vacía y el
  // generador no inventa temas: se queda esperando su banco.
  const slug = String(org || '').toLowerCase().replace(/^org_/, '');
  return slug === 'snarai' ? SNARAI_TOPIC_BANK : [];
}

/**
 * Qué temas entran en la corrida según el día.
 *
 * Decisión de producto, no del modelo:
 *  - entre semana los temas `weekendOnly` **no se usan**;
 *  - el fin de semana van **primero** (prioridad), y los de entre semana quedan
 *    detrás por si el lote necesita más piezas;
 *  - las piezas con `slot` propio (la pregunta abierta del sábado) van antes que
 *    todo: tienen franja fija y no pueden quedarse fuera porque el lote se llenó
 *    con los seis temas del día.
 */
export function selectTopicsForRun(
  topics: ContentTopic[],
  day: { weekend: boolean },
): ContentTopic[] {
  if (!day.weekend) return topics.filter((topic) => topic.weekendOnly !== true);

  const slotted = topics.filter((topic) => topic.slot !== undefined);
  const weekendTopics = topics.filter(
    (topic) => topic.weekendOnly === true && topic.slot === undefined,
  );
  const weekdayTopics = topics.filter((topic) => topic.weekendOnly !== true);
  return [...slotted, ...weekendTopics, ...weekdayTopics];
}

/**
 * Los temas de un modo, en el orden del banco.
 *
 * Es el selector del experimento de `docs/MODOS-DE-CONTENIDO.md`: la tanda de
 * una semana se arma tomando las tesis de **un solo** modo, para que la muestra
 * sea comparable. No filtra por día ni por formato — eso lo siguen haciendo
 * `selectTopicsForRun` y el generador. Si el modo no existe en el banco
 * recibido, devuelve lista vacía: no se inventa un tema para completar tanda.
 */
export function selectTopicsByMode(
  mode: ContentMode,
  topics: ContentTopic[] = SNARAI_TOPIC_BANK,
): ContentTopic[] {
  return topics.filter((topic) => topic.mode === mode);
}

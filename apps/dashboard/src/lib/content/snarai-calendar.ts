/**
 * Calendario de contenido S'Narai — 30 días (7 dic 2026 → 5 ene 2027).
 *
 * Es la fuente de verdad del plan: el seed lo copia a `content_calendar_items`
 * y el portal lo muestra. Nada se publica desde aquí.
 *
 * Reglas del plan:
 *  - Historias: todos los días, 15–20 s, tres beats, una idea por historia.
 *  - Posts: lunes, miércoles y viernes. Trece en el mes; los seis primeros ya
 *    tienen guion aprobado y son los únicos que se producen por ahora.
 *  - Mecánica de cierre: comentario con la palabra `SNARAI` (el bot responde
 *    por mensaje). En las historias, el sticker de enlace o la respuesta.
 *  - Sin precios, fases, rendimientos, "hotel", "noches" ni "fraccionada".
 */

export type CalendarFormat = 'reel' | 'carousel' | 'story' | 'static';
export type CalendarMechanic = 'comment_keyword' | 'dm_keyword' | 'reply' | 'none';

export type CalendarItem = {
  day: number;
  date: string;
  channel: 'instagram';
  format: CalendarFormat;
  seriesNo?: string;
  title: string;
  hook: string;
  mechanic: CalendarMechanic;
  status: 'APPROVED' | 'DRAFT';
  produce: boolean;
  durationSeconds?: number;
  coverVariant?: 'statement' | 'data' | 'place' | 'proof';
  beats?: string[];
};

const POSTS: CalendarItem[] = [
  {
    day: 1,
    date: '2026-12-07',
    channel: 'instagram',
    format: 'reel',
    seriesNo: '01',
    title: 'Qué es un Título de Propiedad',
    hook: 'Si compras un departamento en la playa, lo usas dos semanas. El resto del año lo pagas cerrado.',
    mechanic: 'comment_keyword',
    status: 'APPROVED',
    produce: true,
    durationSeconds: 23,
    coverVariant: 'statement',
    beats: [
      'Tienes un departamento en la playa',
      'Lo usas dos semanas al año',
      'El resto del año pagas por tenerlo cerrado',
      'En S\'Narai no compras un departamento',
      'Compras un Título de Propiedad',
      'Con estancias anuales y participación en la renta',
      'En Bucerías, Riviera Nayarit',
      'Documentación a la vista y gobernanza',
      'Comenta SNARAI y te llega por mensaje',
    ],
  },
  {
    day: 3,
    date: '2026-12-09',
    channel: 'instagram',
    format: 'reel',
    seriesNo: '02',
    title: '2 de 52',
    hook: 'El año tiene 52 semanas. Tú usas dos.',
    mechanic: 'comment_keyword',
    status: 'APPROVED',
    produce: true,
    durationSeconds: 20,
    coverVariant: 'data',
    beats: [
      'El año tiene 52 semanas',
      'Tú usas dos',
      'Las otras 50 no tienen por qué costarte',
      'Comenta SNARAI si quieres ver cómo funciona',
    ],
  },
  {
    day: 5,
    date: '2026-12-11',
    channel: 'instagram',
    format: 'reel',
    seriesNo: '03',
    title: 'A pasos del mar',
    hook: 'Bucerías no es Punta Mita. Eso es la ventaja.',
    mechanic: 'comment_keyword',
    status: 'APPROVED',
    produce: true,
    durationSeconds: 25,
    coverVariant: 'place',
    beats: [
      'Bucerías no es Punta Mita',
      'Eso es la ventaja',
      'Zona Dorada, a pasos del mar',
      'Comenta SNARAI si quieres ver la zona',
    ],
  },
  {
    day: 8,
    date: '2026-12-14',
    channel: 'instagram',
    format: 'reel',
    seriesNo: '04',
    title: 'Lo que hay en el documento',
    hook: 'Nadie debería comprar un derecho sin ver el papel.',
    mechanic: 'comment_keyword',
    status: 'APPROVED',
    produce: true,
    durationSeconds: 30,
    coverVariant: 'proof',
    beats: [
      'Nadie debería comprar un derecho sin ver el papel',
      'El contrato dice qué usas, cuándo y con qué reglas',
      'La documentación está disponible',
      'Comenta SNARAI y la revisamos contigo',
    ],
  },
  {
    day: 10,
    date: '2026-12-16',
    channel: 'instagram',
    format: 'reel',
    seriesNo: '05',
    title: 'Por qué Bucerías',
    hook: 'Todos miran Punta Mita. El inventario premium se movió al norte.',
    mechanic: 'none',
    status: 'APPROVED',
    produce: true,
    durationSeconds: 50,
    coverVariant: 'place',
    beats: [
      'Todos miran Punta Mita',
      'El inventario premium se movió al norte',
      'Bucerías creció sin perder escala',
      'El proyecto es boutique por decisión, no por falta de terreno',
      'Eso cambia quién vive ahí',
      'Si quieres el plano y los números, ya sabes dónde escribir',
    ],
  },
  {
    day: 12,
    date: '2026-12-18',
    channel: 'instagram',
    format: 'reel',
    seriesNo: '06',
    title: 'Un año con tu Título',
    hook: 'Te cuento cómo se ve un año si hoy compras un Título.',
    mechanic: 'none',
    status: 'APPROVED',
    produce: true,
    durationSeconds: 55,
    coverVariant: 'statement',
    beats: [
      'Enero: reservas tu primera estancia',
      'Semana santa: el edificio está lleno',
      'Verano: la operación trabaja por ti',
      'Octubre: mantenimiento y cierre de temporada',
      'Diciembre: vuelves',
      'No es una promesa: es un calendario',
    ],
  },

  // ── Segunda mitad del mes: definidas, no producidas todavía ─────────────
  {
    day: 15,
    date: '2026-12-21',
    channel: 'instagram',
    format: 'carousel',
    seriesNo: '07',
    title: 'Cuatro niveles, una decisión',
    hook: 'Explorador, Residente, Embajador, Riviera Owner. ¿Cuál te toca?',
    mechanic: 'comment_keyword',
    status: 'DRAFT',
    produce: false,
    coverVariant: 'statement',
    beats: ['Slide 1: los cuatro niveles', 'Slide 2: qué cambia entre uno y otro', 'Slide 3: cómo se elige', 'Slide 4: comenta SNARAI'],
  },
  {
    day: 17,
    date: '2026-12-23',
    channel: 'instagram',
    format: 'reel',
    seriesNo: '08',
    title: 'Quién opera el edificio',
    hook: 'Comprar no es administrar. Alguien tiene que abrir la puerta.',
    mechanic: 'comment_keyword',
    status: 'DRAFT',
    produce: false,
    durationSeconds: 28,
    coverVariant: 'statement',
    beats: ['Comprar no es administrar', 'La operación corre por cuenta del equipo', 'El titular usa, no gestiona', 'Comenta SNARAI'],
  },
  {
    day: 19,
    date: '2026-12-25',
    channel: 'instagram',
    format: 'static',
    seriesNo: '09',
    title: 'Navidad en Bucerías',
    hook: 'La playa no cierra por temporada.',
    mechanic: 'none',
    status: 'DRAFT',
    produce: false,
    coverVariant: 'place',
  },
  {
    day: 22,
    date: '2026-12-28',
    channel: 'instagram',
    format: 'reel',
    seriesNo: '10',
    title: 'El error de comprar y no usar',
    hook: 'Hay departamentos que sólo acumulan polvo y gastos.',
    mechanic: 'comment_keyword',
    status: 'DRAFT',
    produce: false,
    durationSeconds: 26,
    coverVariant: 'statement',
    beats: ['Compras y no usas', 'El gasto corre igual', 'Un derecho se ejerce o se pierde', 'Comenta SNARAI'],
  },
  {
    day: 24,
    date: '2026-12-30',
    channel: 'instagram',
    format: 'reel',
    seriesNo: '11',
    title: 'Cierre de año: qué pasó',
    hook: 'Tres cosas que sí pasaron este año. Sin adornos.',
    mechanic: 'none',
    status: 'DRAFT',
    produce: false,
    durationSeconds: 40,
    coverVariant: 'proof',
    beats: ['Lo que avanzó', 'Lo que falta', 'Lo que no prometemos', 'Nos vemos el año que entra'],
  },
  {
    day: 27,
    date: '2027-01-02',
    channel: 'instagram',
    format: 'carousel',
    seriesNo: '12',
    title: 'Cómo se lee un contrato',
    hook: 'Cinco cláusulas que deberías buscar antes de firmar.',
    mechanic: 'comment_keyword',
    status: 'DRAFT',
    produce: false,
    coverVariant: 'proof',
    beats: ['Slide 1: qué usas', 'Slide 2: cómo se cede', 'Slide 3: quién decide', 'Slide 4: qué pasa si falla', 'Slide 5: comenta SNARAI'],
  },
  {
    day: 29,
    date: '2027-01-04',
    channel: 'instagram',
    format: 'reel',
    seriesNo: '13',
    title: 'La pregunta que todos hacen',
    hook: '“¿Y si quiero salir?”',
    mechanic: 'comment_keyword',
    status: 'DRAFT',
    produce: false,
    durationSeconds: 32,
    coverVariant: 'statement',
    beats: ['La pregunta es siempre la misma', 'Salir depende de las reglas, no del humor de nadie', 'Comenta SNARAI y te lo explico'],
  },
];

const STORY_BEATS: Array<[string, string, string, string, CalendarMechanic]> = [
  ['Qué hay detrás de la palabra Título', 'Un pedazo de papel no es una promesa.', 'Es un derecho con reglas.', 'Y las reglas se pueden leer.', 'reply'],
  ['Las 50 semanas que no usas', '52 semanas al año.', 'Usas dos.', 'Las otras 50 las opera el equipo.', 'none'],
  ['Quién limpia el edificio', 'Nadie compra un edificio para administrarlo.', 'La operación corre por cuenta del equipo.', 'Tú llegas y usas.', 'none'],
  ['Cómo se reserva una estancia', 'No es un chat con el administrador.', 'Hay un calendario y reglas.', 'Se reserva y se confirma.', 'reply'],
  ['El error de comprar y no usar', 'Comprar y no usar sale caro.', 'El gasto corre igual.', 'Un derecho se ejerce o se pierde.', 'none'],
  ['Qué mira un comprador antes de firmar', 'Primero el papel.', 'Después el número.', 'Al final, quién responde.', 'reply'],
  ['Bucerías en tres datos', 'Zona Dorada.', 'A pasos del mar.', 'Un pueblo, no un resort.', 'none'],
  ['La vista desde el rooftop', 'Arriba está el rooftop.', 'Abajo, la calle y los locales.', 'El edificio se usa todo el año.', 'none'],
  ['Por qué no hay 200 unidades', 'Boutique no es un eslogan.', 'Es una decisión de escala.', 'Menos unidades, más atención.', 'none'],
  ['El papel que firma la SAPI', 'La estructura tiene nombre.', 'AZTECAS HUB S.A.P.I. de C.V.', 'Y contratos detrás.', 'reply'],
  ['Qué pasa si quiero salir', 'Se puede ceder.', 'Con reglas y con contraparte.', 'Nadie promete liquidez instantánea.', 'reply'],
  ['Mantenimiento: quién lo paga', 'Todo edificio cuesta.', 'Quién paga y cuánto se define en el contrato.', 'No se improvisa.', 'reply'],
  ['Un año en 30 segundos', 'Enero reservas.', 'Verano opera.', 'Diciembre vuelves.', 'none'],
  ['Reservar no es tener derecho', 'Una reserva caduca.', 'Un derecho se conserva.', 'No es lo mismo.', 'none'],
  ['Cómo se reparte la operación', 'Entra la renta.', 'Salen los gastos.', 'Lo que queda se reparte según el contrato.', 'reply'],
  ['El día que se entrega el edificio', 'La obra termina.', 'Empieza la operación.', 'Ahí se ve quién sabe administrar.', 'none'],
  ['Qué NO es S\'Narai', 'No es un hotel.', 'No es una renta por noches.', 'Es un Título de Propiedad.', 'none'],
  ['La pregunta que todos hacen', '“¿Y si no lo uso?”.', 'Se puede poner a trabajar.', 'Con reglas claras.', 'reply'],
  ['Dos semanas bien usadas', 'Dos semanas no suenan a mucho.', 'Hasta que las usas en el lugar correcto.', 'Y el resto del año trabaja.', 'none'],
  ['El vecino que renta todo el año', 'Hay quien compra para rentar.', 'Aquí el uso es tuyo.', 'La operación es del equipo.', 'none'],
  ['Por qué el proyecto es pequeño', 'Un edificio pequeño se conoce.', 'Se administra mejor.', 'Y se vive distinto.', 'none'],
  ['Cómo se gobierna una decisión', 'Las decisiones tienen reglas.', 'Y quedan registradas.', 'No dependen del humor de nadie.', 'reply'],
  ['El documento que nadie lee', 'Todos firman.', 'Pocos leen.', 'Ahí están las respuestas.', 'reply'],
  ['Qué cambia cuando firmas', 'Antes eres interesado.', 'Después eres titular.', 'Con derechos y obligaciones.', 'none'],
  ['De la obra al huésped', 'Primero el concreto.', 'Después el huésped.', 'Al final, el ingreso.', 'none'],
  ['Cómo se elige el nivel', 'No es una escala de precio.', 'Es una escala de uso.', 'Y de participación.', 'reply'],
  ['La estancia que no usaste', 'Si no la usas, no desaparece.', 'Se puede poner a trabajar.', 'Según el contrato.', 'reply'],
  ['Lo que se mide y lo que no', 'Medimos clics.', 'No medimos promesas.', 'Por eso no las hacemos.', 'none'],
  ['El siguiente paso, sin prisa', 'Primero conversación.', 'Después documento.', 'Al final, decisión.', 'reply'],
  ['Cierre de mes: qué pasó', 'Esto se publicó.', 'Esto avanzó.', 'Esto viene.', 'none'],
];

const stories: CalendarItem[] = STORY_BEATS.map(([title, a, b, c, mechanic], index) => {
  const date = new Date(Date.UTC(2026, 11, 7 + index));
  const iso = date.toISOString().slice(0, 10);
  return {
    day: index + 1,
    date: iso,
    channel: 'instagram' as const,
    format: 'story' as const,
    title,
    hook: a,
    mechanic,
    status: 'DRAFT' as const,
    produce: index === 0,
    durationSeconds: 18,
    beats: [a, b, c],
  };
});

export const SNARAI_CALENDAR: CalendarItem[] = [...POSTS, ...stories].sort((a, b) =>
  a.date === b.date ? (a.format === 'story' ? 1 : -1) : a.date.localeCompare(b.date),
);

export const SNARAI_CALENDAR_META = {
  key: 'snarai-2026-12',
  name: 'S\'Narai · 30 días (dic 2026 – ene 2027)',
  organizationId: 'snarai',
  projectId: 17,
  startsOn: '2026-12-07',
  endsOn: '2027-01-05',
  produce: ['01', '02', '03', '04', '05', '06'],
  storyToValidate: 'Qué hay detrás de la palabra Título',
};

/**
 * S'Narai — Camino paralelo dual 2027.
 *
 * 8 pares de piezas: el mismo tema, copy y CTA en dos plantillas/estilos:
 *   A · verde noche / voz Marto (ElevenLabs)
 *   B · azul noche / voz femenina `sn_oficial` (Kokoro)
 *
 * Regla de experimento:
 *  - mismo guion, duración, keyword y landing para aislar plantilla + voz;
 *  - días y horas distintos a la cola base (20:00 CDMX);
 *  - horas rotadas a la mitad del bloque para separar estilo de horario;
 *  - todo DRAFT y `produce: false`: planificación, no producción.
 *
 * Sin precios, montos, fases numéricas, rendimientos, plusvalía, fideicomiso,
 * NOM-151, "hotel", "noches" ni "CPs".
 */

import type { CalendarItem, CalendarMechanic } from './snarai-calendar';
import type { FounderKeyword } from './snarai-founder-calendar';

export type ParaleloStyle = 'A' | 'B';

export interface ParaleloCalendarItem extends Omit<CalendarItem, 'channel'> {
  channel: 'instagram';
  keyword: FounderKeyword;
  style: ParaleloStyle;
  template: 'verde-marto' | 'azul-femenina';
  voice: 'marto' | 'sn_oficial';
  pairId: number;
  plannedTimeCdmx: string;
  link: string;
  utm: {
    utm_source: string;
    utm_medium: string;
    utm_campaign: string;
    utm_content: string;
    utm_term: string;
  };
}

const LANDING = 'https://snarai.aztecaz.xyz/fundador';
const EXPEDIENTE = 'https://snarai.aztecaz.xyz/fundador/expediente';
const CAMPAIGN = 'snarai-paralelo-2027';

function withUtm(
  baseUrl: string,
  seriesNo: string,
  keyword: FounderKeyword,
): { link: string; utm: ParaleloCalendarItem['utm'] } {
  const utm = {
    utm_source: 'instagram',
    utm_medium: 'organic_social',
    utm_campaign: CAMPAIGN,
    utm_content: seriesNo.toLowerCase(),
    utm_term: keyword.toLowerCase(),
  };
  const url = new URL(baseUrl);
  for (const [key, value] of Object.entries(utm)) url.searchParams.set(key, value);
  return { link: url.toString(), utm };
}

type PairSeed = {
  pairId: number;
  title: string;
  hook: string;
  keyword: FounderKeyword;
  linkBase: string;
  beats: string[];
  a: { date: string; time: string };
  b: { date: string; time: string };
};

const PAIRS: PairSeed[] = [
  {
    pairId: 1,
    title: 'El punto de partida',
    hook: 'La obra aún no inicia. La etapa fundadora es la primera etapa del proyecto.',
    keyword: 'FUNDADOR',
    linkBase: LANDING,
    beats: [
      'S\'Narai está en su etapa inicial',
      'La obra todavía no comienza',
      'La etapa fundadora es la primera etapa del proyecto',
      'Reúne el capital para arrancar',
      'Lo que ya puedes revisar está en el expediente',
      'Comenta FUNDADOR y te mando la guía',
    ],
    a: {date: '2027-01-11', time: '11:00'},
    b: {date: '2027-01-13', time: '16:00'},
  },
  {
    pairId: 2,
    title: 'Antes de la obra, esto ya existe',
    hook: 'No tienes que esperar a la obra para revisar el expediente.',
    keyword: 'EXPEDIENTE',
    linkBase: EXPEDIENTE,
    beats: [
      'Expediente: titularidad, contratos y planos',
      'Gobernanza: reglas y derechos',
      'Riesgos declarados por escrito',
      'Data Room y Project Status Report',
      'Todo se revisa con el equipo',
      'Comenta EXPEDIENTE y te mando la lista',
    ],
    a: {date: '2027-01-18', time: '11:00'},
    b: {date: '2027-01-17', time: '16:00'},
  },
  {
    pairId: 3,
    title: 'No es permanente',
    hook: 'La etapa fundadora existe antes de la obra. No es para siempre.',
    keyword: 'FUNDADOR',
    linkBase: LANDING,
    beats: [
      'La etapa fundadora es previa a la obra',
      'Se cierra cuando el proyecto avanza',
      'No hay fecha pública de cierre',
      'Si quieres revisar el expediente, empieza ahora',
      'Comenta FUNDADOR y te mando la guía',
    ],
    a: {date: '2027-01-25', time: '11:00'},
    b: {date: '2027-01-29', time: '16:00'},
  },
  {
    pairId: 4,
    title: 'Qué se gana al entrar primero',
    hook: 'Entrar en la etapa fundadora es entrar antes de la obra.',
    keyword: 'PARTIDA',
    linkBase: LANDING,
    beats: [
      'Acceso al expediente y al proceso antes del cierre',
      'Revisión del Título de Propiedad y del contrato',
      'Derechos de uso y participación conforme al contrato',
      'Las condiciones se revisan en sesión',
      'Comenta PARTIDA y te mando la guía',
    ],
    a: {date: '2027-02-01', time: '11:00'},
    b: {date: '2027-02-04', time: '16:00'},
  },
  {
    pairId: 5,
    title: 'Qué sigue: Etapa Estratégica',
    hook: 'La etapa fundadora no es el final. Es el punto de partida.',
    keyword: 'ETAPA',
    linkBase: LANDING,
    beats: [
      'Después de la etapa fundadora viene la etapa estratégica',
      'Se abre cuando el proyecto avanza',
      'Las condiciones se revisan en sesión',
      'No hay fecha pública ni promesa de cupo',
      'Comenta ETAPA y te comparto la guía',
    ],
    a: {date: '2027-02-08', time: '16:00'},
    b: {date: '2027-02-11', time: '11:00'},
  },
  {
    pairId: 6,
    title: 'Después: Etapa Pública',
    hook: 'La etapa pública es posterior. No es el punto de partida.',
    keyword: 'ETAPA',
    linkBase: LANDING,
    beats: [
      'Después de la estratégica viene la etapa pública',
      'Mismas reglas de transparencia y contrato',
      'El avance se documenta en el Project Status Report',
      'Sin fechas prometidas ni promesas de resultado',
      'Comenta ETAPA y te comparto la guía',
    ],
    a: {date: '2027-02-16', time: '16:00'},
    b: {date: '2027-02-18', time: '11:00'},
  },
  {
    pairId: 7,
    title: 'Cómo se lee un proyecto por etapas',
    hook: 'Un proyecto se entiende por etapas, no por una sola diapositiva.',
    keyword: 'EXPEDIENTE',
    linkBase: EXPEDIENTE,
    beats: [
      'Primero: dónde está hoy el proyecto',
      'Después: qué documentos ya existen',
      'El avance se documenta en el Project Status Report',
      'Las condiciones se revisan en sesión',
      'Comenta EXPEDIENTE y te mando la lista',
    ],
    a: {date: '2027-02-22', time: '16:00'},
    b: {date: '2027-02-25', time: '11:00'},
  },
  {
    pairId: 8,
    title: 'Decidir con el expediente a la vista',
    hook: 'La decisión se toma con el expediente a la vista.',
    keyword: 'PARTIDA',
    linkBase: LANDING,
    beats: [
      'Revisa titularidad, contratos y riesgos',
      'Revisa la gobernanza y el estado del proyecto',
      'El equipo revisa contigo antes de cualquier decisión',
      'Las condiciones se revisan en sesión',
      'Comenta PARTIDA y te mando la guía',
    ],
    a: {date: '2027-03-01', time: '16:00'},
    b: {date: '2027-03-04', time: '11:00'},
  },
];

type RawItem = Omit<ParaleloCalendarItem, 'day'>;

const raw: RawItem[] = PAIRS.flatMap((pair) => {
  const make = (style: ParaleloStyle): RawItem => {
    const slot = style === 'A' ? pair.a : pair.b;
    const seriesNo = `P${style}${String(pair.pairId).padStart(2, '0')}`;
    return {
      date: slot.date,
      channel: 'instagram',
      format: 'reel',
      seriesNo,
      title: pair.title,
      hook: pair.hook,
      mechanic: 'comment_keyword' as CalendarMechanic,
      status: 'DRAFT',
      produce: false,
      durationSeconds: 24,
      coverVariant: 'statement',
      beats: pair.beats,
      keyword: pair.keyword,
      style,
      template: style === 'A' ? 'verde-marto' : 'azul-femenina',
      voice: style === 'A' ? 'marto' : 'sn_oficial',
      pairId: pair.pairId,
      plannedTimeCdmx: slot.time,
      ...withUtm(pair.linkBase, seriesNo, pair.keyword),
    };
  };
  return [make('A'), make('B')];
});

export const SNARAI_PARALELO_CALENDAR: ParaleloCalendarItem[] = raw
  .sort((a, b) => a.date.localeCompare(b.date) || a.style.localeCompare(b.style))
  .map((item, index) => ({...item, day: index + 1}));

export const SNARAI_PARALELO_CALENDAR_META = {
  key: CAMPAIGN,
  name: "S'Narai · Paralelo dual 2027 (verde/Marto + azul/voz femenina)",
  organizationId: 'snarai',
  projectId: 17,
  startsOn: '2027-01-11',
  endsOn: '2027-03-04',
  pairs: 8,
  pieces: 16,
  status: 'DRAFT — planificación; no produce ni publica',
  keywords: ['FUNDADOR', 'ETAPA', 'PARTIDA', 'EXPEDIENTE'] as const,
  landing: LANDING,
  expediente: EXPEDIENTE,
} as const;

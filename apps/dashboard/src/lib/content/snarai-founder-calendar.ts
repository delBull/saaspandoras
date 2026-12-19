/**
 * S'Narai — Campaña editorial «Etapa Fundadora: el punto de partida».
 *
 * Plan paralelo al calendario `snarai-2026-12`. No reemplaza piezas existentes:
 * nace como calendario separado (`snarai-fundadora-2027-01`) para decidir
 * después si se publica en paralelo o sustituye algunas piezas.
 *
 * Reglas:
 *  - Se comunica que S'Narai está en etapa fundadora y que la obra aún no inicia.
 *  - Se explica por qué existe la etapa, qué se gana (posición inicial/acceso,
 *    no retorno garantizado) y por qué no es permanente.
 *  - Sin precios, montos, fases, número de títulos, rendimientos, plusvalía,
 *    fideicomiso/NOM-151, "hotel", "noches" ni "CPs".
 *  - Cada pieza tiene keyword y landing de destino con UTMs.
 */

import type { CalendarFormat, CalendarMechanic, CalendarItem } from './snarai-calendar';

export type FounderChannel = 'instagram' | 'x' | 'whatsapp';
export type FounderKeyword = 'FUNDADOR' | 'ETAPA' | 'PARTIDA' | 'EXPEDIENTE';

export interface FounderCalendarItem extends Omit<CalendarItem, 'channel'> {
  channel: FounderChannel;
  keyword: FounderKeyword;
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
const WHATSAPP = 'https://wa.me/18336529213?text=SNARAI%20FUNDADOR';

function withUtm(
  baseUrl: string,
  channel: FounderChannel,
  keyword: FounderKeyword,
  pieceId: string,
): { link: string; utm: FounderCalendarItem['utm'] } {
  const utm = {
    utm_source: channel,
    utm_medium: 'organic_social',
    utm_campaign: 'snarai-fundadora-2027-01',
    utm_content: pieceId,
    utm_term: keyword.toLowerCase(),
  };
  const url = new URL(baseUrl);
  for (const [key, value] of Object.entries(utm)) url.searchParams.set(key, value);
  return { link: url.toString(), utm };
}

type FounderSeed = {
  date: string;
  channel: FounderChannel;
  format: CalendarFormat;
  seriesNo: string;
  title: string;
  hook: string;
  keyword: FounderKeyword;
  mechanic: CalendarMechanic;
  linkBase: string;
  status: 'APPROVED' | 'DRAFT';
  produce: boolean;
  durationSeconds?: number;
  coverVariant?: CalendarItem['coverVariant'];
  beats: string[];
};

const SEEDS: FounderSeed[] = [
  {
    date: '2026-12-22',
    channel: 'instagram',
    format: 'reel',
    seriesNo: 'F01',
    title: 'La obra aún no inicia',
    hook: 'S\'Narai está en su etapa inicial. La obra todavía no comienza.',
    keyword: 'FUNDADOR',
    mechanic: 'comment_keyword',
    linkBase: LANDING,
    status: 'APPROVED',
    produce: true,
    durationSeconds: 22,
    coverVariant: 'statement',
    beats: [
      'S\'Narai está en su etapa inicial',
      'La obra todavía no comienza',
      'Esta etapa reúne el capital para arrancar',
      'Lo que ya puedes revisar está en el expediente',
      'Comenta FUNDADOR y te mando la guía',
    ],
  },
  {
    date: '2026-12-24',
    channel: 'instagram',
    format: 'carousel',
    seriesNo: 'F02',
    title: 'Por qué existe la etapa fundadora',
    hook: 'Un proyecto no empieza con la obra. Empieza con su punto de partida.',
    keyword: 'ETAPA',
    mechanic: 'comment_keyword',
    linkBase: LANDING,
    status: 'APPROVED',
    produce: true,
    coverVariant: 'statement',
    beats: [
      'Slide 1: la etapa inicial existe antes de la obra',
      'Slide 2: reúne el capital para arrancar el proyecto',
      'Slide 3: el avance se documenta en el Project Status Report',
      'Slide 4: las condiciones se revisan en sesión',
      'Slide 5: comenta ETAPA y te mando la guía',
    ],
  },
  {
    date: '2026-12-26',
    channel: 'instagram',
    format: 'reel',
    seriesNo: 'F03',
    title: 'Antes de la obra, esto ya existe',
    hook: 'No tienes que esperar a la obra para revisar el expediente.',
    keyword: 'EXPEDIENTE',
    mechanic: 'comment_keyword',
    linkBase: EXPEDIENTE,
    status: 'APPROVED',
    produce: true,
    durationSeconds: 25,
    coverVariant: 'proof',
    beats: [
      'Expediente: titularidad, contratos, planos y memoria',
      'Gobernanza: reglas y derechos',
      'Riesgos declarados por escrito',
      'Data Room y Project Status Report',
      'Comenta EXPEDIENTE y te mando la lista',
    ],
  },
  {
    date: '2026-12-29',
    channel: 'instagram',
    format: 'reel',
    seriesNo: 'F04',
    title: 'La etapa fundadora no es permanente',
    hook: 'La etapa fundadora existe antes de la obra. No es un lugar para siempre.',
    keyword: 'FUNDADOR',
    mechanic: 'comment_keyword',
    linkBase: LANDING,
    status: 'DRAFT',
    produce: false,
    durationSeconds: 23,
    coverVariant: 'statement',
    beats: [
      'La etapa fundadora es previa a la obra',
      'Se cierra cuando el proyecto avanza',
      'No hay fecha pública de cierre',
      'Si quieres revisar el expediente, empieza ahora',
      'Comenta FUNDADOR y te mando la guía',
    ],
  },
  {
    date: '2026-12-31',
    channel: 'instagram',
    format: 'carousel',
    seriesNo: 'F05',
    title: 'Qué se gana en el punto de partida',
    hook: 'Entrar en la etapa fundadora es entrar antes de la obra.',
    keyword: 'PARTIDA',
    mechanic: 'comment_keyword',
    linkBase: LANDING,
    status: 'DRAFT',
    produce: false,
    coverVariant: 'statement',
    beats: [
      'Slide 1: acceso al expediente y al proceso antes del cierre',
      'Slide 2: revisión del Título de Propiedad y del contrato',
      'Slide 3: derechos de uso y participación conforme al contrato',
      'Slide 4: las condiciones se revisan en sesión',
      'Slide 5: comenta PARTIDA y te mando la guía',
    ],
  },
  {
    date: '2026-12-22',
    channel: 'instagram',
    format: 'story',
    seriesNo: 'FS01',
    title: 'Hoy',
    hook: 'S\'Narai está en etapa inicial. La obra aún no inicia.',
    keyword: 'FUNDADOR',
    mechanic: 'reply',
    linkBase: LANDING,
    status: 'DRAFT',
    produce: false,
    durationSeconds: 15,
    beats: ['Hoy', 'Etapa inicial', 'La obra aún no inicia', 'Lo que sigue se documenta'],
  },
  {
    date: '2026-12-23',
    channel: 'instagram',
    format: 'story',
    seriesNo: 'FS02',
    title: 'Por qué existe',
    hook: 'La etapa que reúne el capital para arrancar.',
    keyword: 'ETAPA',
    mechanic: 'reply',
    linkBase: LANDING,
    status: 'DRAFT',
    produce: false,
    durationSeconds: 15,
    beats: ['Primero el expediente', 'Después la obra', 'La etapa fundadora arranca todo'],
  },
  {
    date: '2027-01-01',
    channel: 'instagram',
    format: 'story',
    seriesNo: 'FS03',
    title: 'Antes de la obra',
    hook: 'Esto ya existe.',
    keyword: 'EXPEDIENTE',
    mechanic: 'reply',
    linkBase: EXPEDIENTE,
    status: 'DRAFT',
    produce: false,
    durationSeconds: 15,
    beats: ['Expediente', 'Contrato', 'Gobernanza', 'Riesgos'],
  },
  {
    date: '2026-12-31',
    channel: 'instagram',
    format: 'story',
    seriesNo: 'FS04',
    title: 'No es permanente',
    hook: 'La etapa fundadora tiene un cierre.',
    keyword: 'FUNDADOR',
    mechanic: 'reply',
    linkBase: LANDING,
    status: 'DRAFT',
    produce: false,
    durationSeconds: 15,
    beats: ['Es previa a la obra', 'Se cierra cuando el proyecto avanza', 'Sin fecha pública de cierre'],
  },
  {
    date: '2027-01-06',
    channel: 'x',
    format: 'static',
    seriesNo: 'FX01',
    title: 'Un proyecto se financia por etapas',
    hook: 'La etapa fundadora es la primera: la que reúne el capital para arrancar.',
    keyword: 'FUNDADOR',
    mechanic: 'reply',
    linkBase: LANDING,
    status: 'DRAFT',
    produce: false,
    beats: [
      'Hoy S\'Narai está en etapa inicial',
      'La obra aún no comienza',
      'El avance se documenta en el Project Status Report',
      'Guía: comenta o escribe FUNDADOR',
    ],
  },
  {
    date: '2027-01-07',
    channel: 'x',
    format: 'static',
    seriesNo: 'FX02',
    title: 'Lo que existe hoy vs lo que viene',
    hook: 'Lo que depende de la obra, en condicional. Lo que existe, se revisa hoy.',
    keyword: 'EXPEDIENTE',
    mechanic: 'reply',
    linkBase: EXPEDIENTE,
    status: 'DRAFT',
    produce: false,
    beats: [
      'Existe hoy: expediente, contrato, gobernanza, riesgos, Data Room',
      'Viene después: obra y operación, conforme al contrato',
      'Sin fechas prometidas ni promesas de resultado',
    ],
  },
  {
    date: '2027-01-08',
    channel: 'x',
    format: 'static',
    seriesNo: 'FX03',
    title: 'La etapa fundadora tiene un cierre',
    hook: 'No es una promoción permanente: es el punto de partida.',
    keyword: 'PARTIDA',
    mechanic: 'reply',
    linkBase: LANDING,
    status: 'DRAFT',
    produce: false,
    beats: [
      'Es previa al inicio de la obra',
      'Cuando el proyecto avanza, la etapa cambia',
      'Si quieres revisar el expediente, empieza ahora',
      'Escribe PARTIDA y te mando la guía',
    ],
  },
  {
    date: '2027-01-09',
    channel: 'whatsapp',
    format: 'static',
    seriesNo: 'FW01',
    title: 'Estado del proyecto · WhatsApp status',
    hook: '¿Dónde está S\'Narai hoy? En etapa inicial, antes de la obra.',
    keyword: 'FUNDADOR',
    mechanic: 'none',
    linkBase: LANDING,
    status: 'DRAFT',
    produce: false,
    beats: ['Etapa inicial', 'Obra aún no inicia', 'Revisa el expediente', 'Escribe FUNDADOR'],
  },
  {
    date: '2027-01-10',
    channel: 'whatsapp',
    format: 'static',
    seriesNo: 'FW02',
    title: 'Lo que puedes revisar hoy',
    hook: 'Antes de la obra, esto ya existe.',
    keyword: 'EXPEDIENTE',
    mechanic: 'none',
    linkBase: EXPEDIENTE,
    status: 'DRAFT',
    produce: false,
    beats: ['Expediente', 'Contrato', 'Gobernanza', 'Riesgos y estado'],
  },
];

const start = Date.UTC(2026, 11, 22);
const dayIndexByDate = new Map<string, number>();
for (let i = 0; i < 30; i++) {
  dayIndexByDate.set(new Date(start + i * 86_400_000).toISOString().slice(0, 10), i + 1);
}

export const SNARAI_FOUNDER_CALENDAR: FounderCalendarItem[] = SEEDS.map((seed) => {
  const day = dayIndexByDate.get(seed.date) ?? 1;
  const pieceId = `snarai-fundadora-${seed.seriesNo.toLowerCase()}`;
  return {
    day,
    date: seed.date,
    channel: seed.channel,
    format: seed.format,
    seriesNo: seed.seriesNo,
    title: seed.title,
    hook: seed.hook,
    keyword: seed.keyword,
    mechanic: seed.mechanic,
    status: seed.status,
    produce: seed.produce,
    durationSeconds: seed.durationSeconds,
    coverVariant: seed.coverVariant,
    beats: seed.beats,
    ...withUtm(seed.linkBase, seed.channel, seed.keyword, pieceId),
  };
}).sort((a, b) =>
  a.date === b.date ? (a.format === 'story' ? 1 : -1) : a.date.localeCompare(b.date),
);

export const SNARAI_FOUNDER_CALENDAR_META = {
  key: 'snarai-fundadora-2027-01',
  name: "S'Narai · Etapa Fundadora: el punto de partida",
  organizationId: 'snarai',
  projectId: 17,
  startsOn: '2026-12-22',
  endsOn: '2027-01-10',
  produce: ['F01', 'F02', 'F03'],
  keywords: ['FUNDADOR', 'ETAPA', 'PARTIDA', 'EXPEDIENTE'] as const,
  landing: LANDING,
  expediente: EXPEDIENTE,
  whatsapp: WHATSAPP,
  status: 'APPROVED — sembrado en paralelo; F01–F03 producidas, F04–F05 por producir',
} as const;

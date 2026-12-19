/**
 * Calendario editorial Pandora's — 30 días (21 dic 2026 → 19 ene 2027).
 *
 * Pandora's es el tenant interno maestro (`slug = pandoras`). El plan tiene
 * dos líneas editoriales y tres verticales medibles en el CRM:
 *
 *  - Línea `hermes_growth`: agentes gobernados (Hermes) y CRM con origen
 *    (Growth), con casos de operación. Cada pieza declara su vertical real
 *    (`hermes` o `growth`) para no mezclar la atribución.
 *  - Línea `rwa`: due diligence, Deal Room y activos reales. Sin esquemas de
 *    paquetes ni cotizaciones públicas; el siguiente paso es aplicar a due
 *    diligence.
 *
 * Cada pieza trae un link con `utm_source` (canal), `utm_medium`,
 * `utm_campaign` (incluye la vertical) y `utm_content` (la pieza). Eso permite
 * separar Hermes vs Growth vs RWA en el pipeline del CRM.
 *
 * Nada se publica desde aquí: el seed copia el plan a `content_calendar_items`
 * y el portal/Growth OS lo muestra. Sin cifras, métricas o testimonios
 * inventados; sin promesas de resultado.
 */

import type { CalendarFormat, CalendarMechanic, CalendarItem } from './snarai-calendar';

export type PandoraVertical = 'hermes' | 'growth' | 'rwa';
export type PandoraLine = 'hermes_growth' | 'rwa';
export type PandoraChannel = 'linkedin' | 'instagram' | 'x';

export interface PandoraCalendarItem extends Omit<CalendarItem, 'channel'> {
  channel: PandoraChannel;
  line: PandoraLine;
  vertical: PandoraVertical;
  /** Algunas piezas de X derivan a la comunidad de Discord en lugar del sitio. */
  ctaTarget?: 'link' | 'discord';
  link: string;
  utm: {
    utm_source: string;
    utm_medium: string;
    utm_campaign: string;
    utm_content: string;
    utm_term: string;
  };
}

const LINKS: Record<PandoraVertical, string> = {
  hermes: 'https://dash.pandoras.finance/pricing',
  growth: 'https://dash.pandoras.finance/pricing',
  rwa: 'https://pandoras.finance/es/rwa',
};

const RWA_APPLY_URL = 'https://pandoras.finance/es/rwa/aplicar';
const PANDORAS_DISCORD_URL =
  process.env.NEXT_PUBLIC_PANDORAS_DISCORD_URL || 'https://discord.gg/mAhnd7pXZW';
const DISCORD_X_SERIES = new Set(['X01', 'X11']);

function buildUtm(
  channel: PandoraChannel,
  vertical: PandoraVertical,
  pieceId: string,
): PandoraCalendarItem['utm'] {
  return {
    utm_source: channel,
    utm_medium: 'organic_social',
    utm_campaign: `pandoras-${vertical}-2026-12`,
    utm_content: pieceId,
    utm_term: vertical,
  };
}

function withLink(
  baseUrl: string,
  channel: PandoraChannel,
  vertical: PandoraVertical,
  pieceId: string,
): { link: string; utm: PandoraCalendarItem['utm'] } {
  const utm = buildUtm(channel, vertical, pieceId);
  const url = new URL(baseUrl);
  for (const [key, value] of Object.entries(utm)) url.searchParams.set(key, value);
  return { link: url.toString(), utm };
}

type StorySeed = {
  date: string;
  title: string;
  hook: string;
  vertical: PandoraVertical;
  mechanic: CalendarMechanic;
  beats: string[];
};

const POST_SEEDS: Array<{
  date: string;
  format: CalendarFormat;
  seriesNo: string;
  title: string;
  hook: string;
  mechanic: CalendarMechanic;
  vertical: PandoraVertical;
  line: PandoraLine;
  link: string;
  status: 'APPROVED' | 'DRAFT';
  produce: boolean;
  durationSeconds?: number;
  coverVariant?: CalendarItem['coverVariant'];
  beats: string[];
}> = [
  {
    date: '2026-12-21',
    format: 'static',
    seriesNo: 'P01',
    title: 'Hermes propone, una persona autoriza',
    hook: 'La pregunta no es si el agente puede responder. Es qué puede hacer sin permiso.',
    mechanic: 'reply',
    vertical: 'hermes',
    line: 'hermes_growth',
    link: LINKS.hermes,
    status: 'APPROVED',
    produce: true,
    coverVariant: 'statement',
    beats: [
      'Hermes lee, propone y prepara la acción',
      'La autorización se resuelve en servidor',
      'Pagos, contratos y envíos masivos requieren aprobación humana',
      'Toda acción queda auditada',
    ],
  },
  {
    date: '2026-12-23',
    format: 'carousel',
    seriesNo: 'P02',
    title: 'Un lead sin origen no es medible',
    hook: 'Si el CRM no guarda de dónde vino, el reporte es una opinión.',
    mechanic: 'reply',
    vertical: 'growth',
    line: 'hermes_growth',
    link: LINKS.growth,
    status: 'APPROVED',
    produce: true,
    coverVariant: 'proof',
    beats: [
      'Slide 1: el lead entra con canal, campaña y pieza',
      'Slide 2: el consentimiento se guarda aparte de la atribución',
      'Slide 3: el pipeline separa Hermes, Growth y RWA',
      'Slide 4: sin dato no se rellena con una estimación',
    ],
  },
  {
    date: '2026-12-25',
    format: 'static',
    seriesNo: 'P03',
    title: 'Due diligence antes de digitalizar',
    hook: 'El activo no se digitaliza para parecer moderno. Se documenta para poder revisarlo.',
    mechanic: 'reply',
    vertical: 'rwa',
    line: 'rwa',
    link: LINKS.rwa,
    status: 'APPROVED',
    produce: true,
    coverVariant: 'proof',
    beats: [
      'Primero el activo y su documentación',
      'Después el expediente y la gobernanza',
      'La tecnología documenta derechos, no los inventa',
      'Sin esquemas de paquetes ni cotizaciones públicas',
    ],
  },
  {
    date: '2026-12-28',
    format: 'carousel',
    seriesNo: 'P04',
    title: 'Qué delegar a un agente y qué no',
    hook: 'Automatizar respuestas no es automatizar decisiones.',
    mechanic: 'reply',
    vertical: 'hermes',
    line: 'hermes_growth',
    link: LINKS.hermes,
    status: 'DRAFT',
    produce: false,
    coverVariant: 'statement',
    beats: [
      'Slide 1: sí — responder, resumir y preparar seguimiento',
      'Slide 2: con autorización — ejecutar acciones sensibles',
      'Slide 3: no — conceder permisos o mover dinero por sí solo',
      'Slide 4: la política vive en servidor, no en el prompt',
    ],
  },
  {
    date: '2026-12-30',
    format: 'static',
    seriesNo: 'P05',
    title: 'Consentimiento y atribución no son lo mismo',
    hook: 'Un correo con permiso no dice de dónde vino. Un UTM sin permiso no se puede usar.',
    mechanic: 'reply',
    vertical: 'growth',
    line: 'hermes_growth',
    link: LINKS.growth,
    status: 'DRAFT',
    produce: false,
    coverVariant: 'statement',
    beats: [
      'El consentimiento habilita el contacto',
      'La atribución explica el origen',
      'Cada uno tiene su propia garantía',
      'Sin consentimiento no hay secuencia',
    ],
  },
  {
    date: '2027-01-01',
    format: 'carousel',
    seriesNo: 'P06',
    title: 'Deal Room: el expediente antes del pitch',
    hook: 'Sin documentos verificables, una oportunidad es sólo una historia.',
    mechanic: 'reply',
    vertical: 'rwa',
    line: 'rwa',
    link: LINKS.rwa,
    status: 'DRAFT',
    produce: false,
    coverVariant: 'proof',
    beats: [
      'Slide 1: qué es el activo y quién es el titular',
      'Slide 2: qué documentos lo sustentan',
      'Slide 3: qué falta y quién lo puede confirmar',
      'Slide 4: el acceso se controla y deja evidencia',
    ],
  },
  {
    date: '2027-01-04',
    format: 'static',
    seriesNo: 'P07',
    title: 'Canales separados, identidad compartida',
    hook: 'WhatsApp, Telegram y portal pueden compartir contexto sin compartir permisos.',
    mechanic: 'reply',
    vertical: 'hermes',
    line: 'hermes_growth',
    link: LINKS.hermes,
    status: 'DRAFT',
    produce: false,
    coverVariant: 'statement',
    beats: [
      'El canal no es la autoridad',
      'El contexto se valida de nuevo en servidor',
      'La identidad se resuelve por organización',
      'Cada superficie tiene su alcance',
    ],
  },
  {
    date: '2027-01-06',
    format: 'carousel',
    seriesNo: 'P08',
    title: 'Medir el costo por lead calificado',
    hook: 'El número de leads no dice si el negocio funciona.',
    mechanic: 'reply',
    vertical: 'growth',
    line: 'hermes_growth',
    link: LINKS.growth,
    status: 'DRAFT',
    produce: false,
    coverVariant: 'proof',
    beats: [
      'Slide 1: lead no es lo mismo que oportunidad',
      'Slide 2: origen, etapa y responsable a la vista',
      'Slide 3: el reporte muestra la fuente, no un promedio inventado',
      'Slide 4: lo que no existe se marca como no disponible',
    ],
  },
  {
    date: '2027-01-08',
    format: 'static',
    seriesNo: 'P09',
    title: 'Activos reales: del expediente al derecho',
    hook: 'La tecnología no crea el activo. Documenta quién tiene qué derecho.',
    mechanic: 'reply',
    vertical: 'rwa',
    line: 'rwa',
    link: LINKS.rwa,
    status: 'DRAFT',
    produce: false,
    coverVariant: 'proof',
    beats: [
      'El activo existe fuera de la plataforma',
      'El expediente ordena la evidencia',
      'La gobernanza define quién decide',
      'La salida se conoce antes de entrar',
    ],
  },
  {
    date: '2027-01-11',
    format: 'static',
    seriesNo: 'P10',
    title: 'Seguimiento que no se pierde',
    hook: 'Un prospecto que escribió ayer merece respuesta hoy, no en tres días.',
    mechanic: 'reply',
    vertical: 'hermes',
    line: 'hermes_growth',
    link: LINKS.hermes,
    status: 'DRAFT',
    produce: false,
    coverVariant: 'proof',
    beats: [
      'Cada conversación conserva contexto',
      'El seguimiento se apoya en el consentimiento',
      'Hermes propone el siguiente paso',
      'La persona decide si se envía',
    ],
  },
  {
    date: '2027-01-13',
    format: 'carousel',
    seriesNo: 'P11',
    title: 'Pipeline con origen: Hermes, Growth o RWA',
    hook: 'Si dos verticales entran al mismo CRM sin etiqueta, el reporte las confunde.',
    mechanic: 'reply',
    vertical: 'growth',
    line: 'hermes_growth',
    link: LINKS.growth,
    status: 'DRAFT',
    produce: false,
    coverVariant: 'proof',
    beats: [
      'Slide 1: cada pieza lleva UTM de canal, campaña y contenido',
      'Slide 2: la campaña identifica la vertical',
      'Slide 3: el CRM filtra por vertical sin adivinar',
      'Slide 4: lo que no tiene origen se marca, no se inventa',
    ],
  },
  {
    date: '2027-01-15',
    format: 'static',
    seriesNo: 'P12',
    title: 'Cómo aplicar a due diligence',
    hook: 'El primer paso no es una cotización. Es revisar si el activo es elegible.',
    mechanic: 'reply',
    vertical: 'rwa',
    line: 'rwa',
    link: RWA_APPLY_URL,
    status: 'DRAFT',
    produce: false,
    coverVariant: 'proof',
    beats: [
      'Cuenta qué activo tienes y quién lo controla',
      'Comparte el expediente disponible',
      'Si aplica, pasamos a una sesión de due diligence',
      'Sin promesas ni atajos',
    ],
  },
  {
    date: '2027-01-18',
    format: 'static',
    seriesNo: 'P13',
    title: '72 horas para probar Hermes + Growth',
    hook: 'Sin tarjeta. Con el conocimiento del negocio y el CRM ordenado.',
    mechanic: 'reply',
    vertical: 'growth',
    line: 'hermes_growth',
    link: LINKS.growth,
    status: 'DRAFT',
    produce: false,
    coverVariant: 'statement',
    beats: [
      'Conecta lo que ya usas',
      'Prueba el diagnóstico y el pipeline',
      'Revisa la fuente de cada dato',
      'Decide con evidencia propia',
    ],
  },
];

const STORY_SEEDS: StorySeed[] = [
  { date: '2026-12-21', vertical: 'hermes', title: 'Hermes no ejecuta por su cuenta', hook: 'Propone; la persona autoriza.', mechanic: 'reply', beats: ['Hermes prepara', 'Una persona aprueba', 'La acción queda registrada'] },
  { date: '2026-12-22', vertical: 'hermes', title: 'El prompt no es una autorización', hook: 'Un agente no concede permisos.', mechanic: 'none', beats: ['El permiso vive en servidor', 'El canal no manda', 'La política decide'] },
  { date: '2026-12-23', vertical: 'growth', title: 'De dónde vino este lead', hook: 'Si no hay origen, no hay medición.', mechanic: 'reply', beats: ['Canal', 'Campaña', 'Pieza'] },
  { date: '2026-12-24', vertical: 'rwa', title: 'Due diligence no es un trámite', hook: 'Es la primera prueba de seriedad.', mechanic: 'none', beats: ['Activo', 'Expediente', 'Gobernanza'] },
  { date: '2026-12-25', vertical: 'hermes', title: 'Un agente gobernado puede decir no', hook: 'Saber qué no puede hacer también es producto.', mechanic: 'none', beats: ['No mueve dinero solo', 'No firma solo', 'No publica por su cuenta'] },
  { date: '2026-12-26', vertical: 'growth', title: 'Consentimiento primero', hook: 'Sin permiso, un correo no se usa.', mechanic: 'reply', beats: ['Se registra el consentimiento', 'Se registra la fuente', 'Se respeta la baja'] },
  { date: '2026-12-27', vertical: 'rwa', title: 'El Deal Room ordena la conversación', hook: 'Primero los documentos, después el pitch.', mechanic: 'reply', beats: ['Qué existe', 'Qué falta', 'Quién lo confirma'] },
  { date: '2026-12-28', vertical: 'hermes', title: 'Contexto por canal, autoridad por identidad', hook: 'WhatsApp no es lo mismo que el portal.', mechanic: 'none', beats: ['Cada canal tiene su superficie', 'La identidad se resuelve aparte', 'El alcance se valida'] },
  { date: '2026-12-29', vertical: 'growth', title: 'Un CRM con fuente verificable', hook: 'Cada dato dice de dónde salió.', mechanic: 'reply', beats: ['Origen visible', 'Etapa visible', 'Responsable visible'] },
  { date: '2026-12-30', vertical: 'rwa', title: 'Activo real, no promesa', hook: 'La tokenización documenta; no inventa valor.', mechanic: 'none', beats: ['El activo existe', 'El derecho se documenta', 'El riesgo se declara'] },
  { date: '2026-12-31', vertical: 'hermes', title: 'La aprobación humana deja rastro', hook: 'Aprobar también es un evento auditable.', mechanic: 'reply', beats: ['Quién aprobó', 'Cuándo', 'Qué cambió'] },
  { date: '2027-01-01', vertical: 'growth', title: 'Lo que no se puede medir', hook: 'Se marca no disponible; no se rellena.', mechanic: 'none', beats: ['Sin dato', 'Sin estimación', 'Sin reporte inflado'] },
  { date: '2027-01-02', vertical: 'rwa', title: 'Gobernanza antes de digitalizar', hook: 'Quién decide importa tanto como qué se tokeniza.', mechanic: 'reply', beats: ['Reglas escritas', 'Quórum y plazos', 'Registro de decisiones'] },
  { date: '2027-01-03', vertical: 'hermes', title: 'Seguimiento con memoria acotada', hook: 'Recordar no es cruzarse de tenant.', mechanic: 'none', beats: ['Memoria por organización', 'Por identidad', 'Con trazabilidad'] },
  { date: '2027-01-04', vertical: 'growth', title: 'Hermes y Growth comparten pipeline', hook: 'La conversación y el lead viven en el mismo sistema.', mechanic: 'reply', beats: ['Hermes atiende', 'Growth ordena', 'El equipo decide'] },
  { date: '2027-01-05', vertical: 'rwa', title: 'La salida se conoce antes de entrar', hook: 'Sin mecanismo de salida, no hay inversión seria.', mechanic: 'none', beats: ['Condiciones escritas', 'Tiempos claros', 'Sin liquidez garantizada'] },
  { date: '2027-01-06', vertical: 'growth', title: 'UTM por pieza y por vertical', hook: 'Una pieza, un origen, una lectura.', mechanic: 'reply', beats: ['Canal en utm_source', 'Vertical en utm_campaign', 'Pieza en utm_content'] },
  { date: '2027-01-07', vertical: 'hermes', title: 'Un caso de operación real', hook: 'Menos discurso, más evidencia de proceso.', mechanic: 'none', beats: ['Entrada', 'Decisión', 'Resultado verificable'] },
  { date: '2027-01-08', vertical: 'rwa', title: 'Sin paquetes ni cotizaciones públicas', hook: 'Cada activo se evalúa por su expediente.', mechanic: 'reply', beats: ['Primero elegibilidad', 'Después estructura', 'Sin atajos'] },
  { date: '2027-01-09', vertical: 'growth', title: 'El lead también es una persona', hook: 'Consentimiento y contexto no se separan.', mechanic: 'none', beats: ['Permiso explícito', 'Baja disponible', 'Sin envíos masivos sin base'] },
  { date: '2027-01-10', vertical: 'hermes', title: 'Herramientas con límites', hook: 'Una herramienta disponible no es una herramienta permitida.', mechanic: 'reply', beats: ['Lista de acciones permitidas', 'Verificación por contexto', 'Auditoría'] },
  { date: '2027-01-11', vertical: 'rwa', title: 'El expediente antes del título', hook: 'Documentar no es decorar.', mechanic: 'none', beats: ['Titularidad', 'Contratos', 'Evidencia'] },
  { date: '2027-01-12', vertical: 'growth', title: 'Pipeline sin ruido', hook: 'Una vertical por etiqueta.', mechanic: 'reply', beats: ['Hermes', 'Growth', 'RWA'] },
  { date: '2027-01-13', vertical: 'hermes', title: 'Automatizar respuestas, no decisiones', hook: 'La velocidad no reemplaza la autorización.', mechanic: 'none', beats: ['Respuesta rápida', 'Decisión gobernada', 'Registro completo'] },
  { date: '2027-01-14', vertical: 'growth', title: 'El reporte empieza en la captura', hook: 'Si la entrada está sucia, la salida miente.', mechanic: 'reply', beats: ['Validación en entrada', 'Atribución en captura', 'Lectura consistente'] },
  { date: '2027-01-15', vertical: 'rwa', title: 'Aplicar a due diligence', hook: 'El primer paso es revisar, no cotizar.', mechanic: 'reply', beats: ['Cuéntanos del activo', 'Comparte el expediente', 'Agendamos revisión'] },
  { date: '2027-01-16', vertical: 'hermes', title: 'Cada canal conserva su contexto', hook: 'Telegram, WhatsApp y portal no se confunden.', mechanic: 'none', beats: ['Superficie explícita', 'Contexto validado', 'Permisos por identidad'] },
  { date: '2027-01-17', vertical: 'growth', title: 'Medir con honestidad', hook: 'Un número sin fuente no es un dato.', mechanic: 'reply', beats: ['Fuente visible', 'Fecha visible', 'Límite visible'] },
  { date: '2027-01-18', vertical: 'rwa', title: 'Tokenizar no es magia', hook: 'La infraestructura ordena; el activo sigue siendo real.', mechanic: 'none', beats: ['Activo', 'Derecho', 'Operación'] },
  { date: '2027-01-19', vertical: 'hermes', title: 'El siguiente paso, sin prisa', hook: 'Primero una conversación; después un documento.', mechanic: 'reply', beats: ['Entender el caso', 'Revisar el proceso', 'Decidir con evidencia'] },
];

const dayIndexByDate = new Map<string, number>();
{
  const start = Date.UTC(2026, 11, 21);
  for (let i = 0; i < 30; i++) {
    const iso = new Date(start + i * 86_400_000).toISOString().slice(0, 10);
    dayIndexByDate.set(iso, i + 1);
  }
}

const posts: PandoraCalendarItem[] = POST_SEEDS.flatMap((seed) => {
  const { date, link, ...rest } = seed;
  const day = dayIndexByDate.get(date) ?? 1;
  const linkedin: PandoraCalendarItem = {
    ...rest,
    channel: 'linkedin',
    day,
    date,
    ctaTarget: 'link',
    ...withLink(link, 'linkedin', seed.vertical, `pandoras-${seed.seriesNo.toLowerCase()}`),
  };
  const xSeries = seed.seriesNo.replace(/^P/, 'X');
  const xChannel: PandoraChannel = 'x';
  const useDiscord = DISCORD_X_SERIES.has(xSeries);
  const xBase = useDiscord ? PANDORAS_DISCORD_URL : link;
  const xPost: PandoraCalendarItem = {
    ...rest,
    seriesNo: xSeries,
    channel: xChannel,
    day,
    date,
    ctaTarget: useDiscord ? 'discord' : 'link',
    ...withLink(xBase, xChannel, seed.vertical, `pandoras-${xSeries.toLowerCase()}`),
  };
  return [linkedin, xPost];
});

const REEL_SEEDS: Array<{
  date: string;
  seriesNo: string;
  title: string;
  hook: string;
  vertical: PandoraVertical;
  beats: string[];
}> = [
  {
    date: '2026-12-27',
    seriesNo: 'R01',
    title: 'Reel · Hermes propone, una persona autoriza',
    hook: 'La pregunta no es si el agente puede responder. Es qué puede hacer sin permiso.',
    vertical: 'hermes',
    beats: ['Hermes lee y propone', 'La autorización se resuelve en servidor', 'Pagos, contratos y envíos masivos requieren aprobación', 'Todo queda auditado'],
  },
  {
    date: '2027-01-03',
    seriesNo: 'R02',
    title: 'Reel · Un CRM con origen verificable',
    hook: 'Si el CRM no guarda de dónde vino el lead, el reporte es una opinión.',
    vertical: 'growth',
    beats: ['Canal, campaña y pieza en la captura', 'Consentimiento separado de la atribución', 'Pipeline sin ruido', 'Lo que falta se marca, no se inventa'],
  },
  {
    date: '2027-01-10',
    seriesNo: 'R03',
    title: 'Reel · Due diligence antes de digitalizar',
    hook: 'El activo no se digitaliza para parecer moderno. Se documenta para poder revisarlo.',
    vertical: 'rwa',
    beats: ['Primero el activo y su expediente', 'Después la estructura y la gobernanza', 'Sin promesas de rendimiento', 'Aplicar a due diligence'],
  },
  {
    date: '2027-01-17',
    seriesNo: 'R04',
    title: 'Reel · Seguimiento que no se pierde',
    hook: 'Un prospecto que escribió ayer merece respuesta hoy, no en tres días.',
    vertical: 'hermes',
    beats: ['Cada conversación conserva contexto', 'El seguimiento se apoya en consentimiento', 'Hermes propone el siguiente paso', 'La persona decide si se envía'],
  },
];

const reels: PandoraCalendarItem[] = REEL_SEEDS.map((seed) => {
  const channel: PandoraChannel = 'instagram';
  const day = dayIndexByDate.get(seed.date) ?? 1;
  return {
    day,
    date: seed.date,
    channel,
    format: 'reel',
    seriesNo: seed.seriesNo,
    title: seed.title,
    hook: seed.hook,
    mechanic: 'reply',
    status: 'DRAFT',
    produce: false,
    durationSeconds: 22,
    beats: seed.beats,
    line: seed.vertical === 'rwa' ? 'rwa' : 'hermes_growth',
    vertical: seed.vertical,
    ctaTarget: 'link',
    ...withLink(LINKS[seed.vertical], channel, seed.vertical, `pandoras-${seed.seriesNo.toLowerCase()}`),
  };
});

const stories: PandoraCalendarItem[] = STORY_SEEDS.map((seed) => {
  const channel: PandoraChannel = 'instagram';
  const pieceId = `pandoras-s${String(dayIndexByDate.get(seed.date) ?? 1).padStart(2, '0')}`;
  return {
    day: dayIndexByDate.get(seed.date) ?? 1,
    date: seed.date,
    channel,
    format: 'story',
    title: seed.title,
    hook: seed.hook,
    mechanic: seed.mechanic,
    status: 'DRAFT',
    produce: false,
    durationSeconds: 18,
    beats: seed.beats,
    line: seed.vertical === 'rwa' ? 'rwa' : 'hermes_growth',
    vertical: seed.vertical,
    ctaTarget: 'link',
    ...withLink(LINKS[seed.vertical], channel, seed.vertical, pieceId),
  };
});

export const PANDORAS_CALENDAR: PandoraCalendarItem[] = [...posts, ...stories, ...reels].sort((a, b) =>
  a.date === b.date ? (a.format === 'story' ? 1 : -1) : a.date.localeCompare(b.date),
);

export const PANDORAS_CALENDAR_META = {
  key: 'pandoras-2026-12',
  name: "Pandora's · 30 días (dic 2026 – ene 2027)",
  organizationId: 'pandoras',
  projectId: 148,
  startsOn: '2026-12-21',
  endsOn: '2027-01-19',
  produce: ['P01', 'P02', 'P03'],
  channels: ['linkedin', 'x', 'instagram'] as const,
  discordXSeries: ['X01', 'X11'] as const,
  facebook: 'DEFERRED',
  lines: ['hermes_growth', 'rwa'] as const,
  verticals: ['hermes', 'growth', 'rwa'] as const,
} as const;

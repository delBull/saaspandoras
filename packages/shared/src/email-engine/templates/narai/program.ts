/**
 * Programa de email de S'Narai — contenido, no envío.
 *
 * Aquí vive el guion completo: secuencia base, disparadores y especiales.
 * El runner (pendiente) lo consume; nada de esto envía por sí solo.
 *
 * Reglas del programa: `docs/EMAIL-PROGRAMA-NARAI.md`
 */

export type EmailAudience = 'LEAD' | 'CLIENTE' | 'CUALQUIERA';

export interface ProgramaEmail {
  /** clave estable; se usa para idempotencia (consent + id) */
  id: string;
  /** días desde el alta; sólo aplica a la secuencia base */
  day?: number;
  subject: string;
  preheader: string;
  /** párrafos del cuerpo, en orden. Sin precio, sin rendimiento. */
  body: string[];
  cta?: { label: string; href: string };
  audience: EmailAudience;
  /** si el contacto hace esto, no se envía */
  stopOn?: Array<'responde' | 'baja' | 'whatsapp' | 'firma'>;
}

/** Secuencia base: 12 correos en 4 meses. */
export const SECUENCIA_BASE: ProgramaEmail[] = [
  {
    id: 'narai_01_documento',
    day: 0,
    subject: 'El documento, como pediste',
    preheader: 'Sin prisa: primero se lee.',
    body: [
      'Hola {{nombre}},',
      'Aquí está el documento que pediste. No es un folleto: es el contrato tipo, con las estancias, el calendario y la operación del inmueble.',
      'Léelo con calma. Si algo no se entiende, respóndeme a este correo y te lo explico.',
    ],
    cta: { label: 'Abrir el documento', href: '{{documentoUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'narai_02_como_se_lee',
    day: 3,
    subject: 'Cómo se lee un Título en 6 puntos',
    preheader: 'Las seis cosas que importan, en orden.',
    body: [
      'Un Título de Propiedad se lee en seis puntos: las partes, lo que se transmite, el calendario, la operación, los límites y la salida.',
      'Cada punto tiene su hoja. Ninguno se resuelve por teléfono.',
    ],
    cta: { label: 'Ver los seis puntos', href: '{{carruselUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'narai_03_el_ano',
    day: 7,
    subject: 'El año de un titular',
    preheader: '52 semanas, un derecho.',
    body: [
      'Enero abre el calendario. La temporada alta se reserva con tiempo; la media se disfruta con calma.',
      'No todos los meses se usan igual. Por eso el calendario está escrito antes de firmar.',
    ],
    cta: { label: 'Ver el año completo', href: '{{calendarioUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'narai_04_niveles',
    day: 14,
    subject: 'Cuatro niveles, cuatro calendarios',
    preheader: 'No es más lujo: es más tiempo.',
    body: [
      'Explorador, Residente, Embajador y Riviera Owner. El derecho es el mismo; cambia cuántas veces al año lo ejerces.',
      'La escala se elige por uso, no por vanidad.',
    ],
    cta: { label: 'Ver los cuatro niveles', href: '{{nivelesUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'narai_05_quien_opera',
    day: 21,
    subject: 'Quién opera el edificio',
    preheader: 'No el titular: el equipo.',
    body: [
      'Administración, mantenimiento y atención. Cuando algo falla, hay a quién reclamar y queda registrado.',
      'Eso es operar, no prometer.',
    ],
    cta: { label: 'Ver cómo opera', href: '{{operacionUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'narai_06_el_plano',
    day: 30,
    subject: 'El edificio en una hoja',
    preheader: 'Sótano, planta baja, niveles y terraza.',
    body: [
      'El plano muestra qué hay en cada nivel y cómo se reparte el calendario.',
      'Se lee antes de elegir, no después.',
    ],
    cta: { label: 'Ver el plano', href: '{{planoUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'narai_07_bucerias',
    day: 45,
    subject: 'Bucerías no tiene temporada baja',
    preheader: 'Tiene meses distintos.',
    body: [
      'De noviembre a abril, días claros. De mayo a octubre, lluvia en la tarde. La luz de enero no se parece a la de agosto.',
      'El lugar cambia. El derecho no.',
    ],
    cta: { label: 'Ver el lugar', href: '{{lugarUrl}}' },
    audience: 'CUALQUIERA',
    stopOn: ['baja', 'firma'],
  },
  {
    id: 'narai_08_renta',
    day: 60,
    subject: '¿Esto es una renta disfrazada?',
    preheader: 'No. Es un derecho, con reglas escritas.',
    body: [
      'No es una renta por noches ni un hotel. Es un derecho de uso con estancias anuales y un contrato que lo define.',
      'Si la pregunta era esa, ya está respondida.',
    ],
    cta: { label: 'Leer la respuesta completa', href: '{{faqUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'narai_09_mito',
    day: 75,
    subject: 'El mito del departamento vacío',
    preheader: '“Si no lo uso, no pasa nada.”',
    body: [
      'El inmueble se mantiene igual y el calendario sigue corriendo. El derecho no se congela: se ejerce o se deja pasar.',
      'Por eso conviene mirar el año completo antes de decidir.',
    ],
    cta: { label: 'Ver el calendario', href: '{{calendarioUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'narai_10_salida',
    day: 90,
    subject: '¿Y si algún día quiero salir?',
    preheader: 'El contrato lo define.',
    body: [
      'Plazos, avisos y condiciones. No es una decisión de un día ni se resuelve por teléfono.',
      'Por eso conviene leerlo antes de entrar.',
    ],
    cta: { label: 'Ver la cláusula', href: '{{documentoUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'narai_11_decidir',
    day: 105,
    subject: 'Cómo se decide, sin prisa',
    preheader: 'Cuatro preguntas antes de firmar.',
    body: [
      '¿Cuántas veces al año lo vas a usar? ¿En qué meses? ¿Quién opera el inmueble? ¿Qué pasa si cambias de planes?',
      'Si las cuatro respuestas están claras, la decisión es fácil. Si no, todavía no toca.',
    ],
    cta: { label: 'Hablar con el equipo', href: '{{contactoUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'narai_12_llamada',
    day: 120,
    subject: '¿Te llamo esta semana?',
    preheader: 'Diez minutos, sin presentación de ventas.',
    body: [
      'Si el tema sigue en pie, te llamo y revisamos tus fechas y tu nivel. Si no, también me sirve saberlo.',
      'Responde con “sí” o “todavía no”, y con eso me basta.',
    ],
    cta: { label: 'Pedir llamada', href: '{{agendaUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
];

/** Disparadores por acción. No dependen del calendario. */
export const DISPARADORES: ProgramaEmail[] = [
  {
    id: 'trg_doc',
    subject: 'El documento que pediste',
    preheader: 'Aquí está, sin vueltas.',
    body: ['Lo pediste en la publicación y aquí está.', 'Si prefieres que te lo explique, responde este correo.'],
    cta: { label: 'Abrir el documento', href: '{{documentoUrl}}' },
    audience: 'LEAD',
    stopOn: ['baja', 'firma'],
  },
  {
    id: 'trg_plano',
    subject: 'El plano del edificio',
    preheader: 'Una hoja, todos los niveles.',
    body: ['El plano completo, con lo que hay en cada nivel.', 'Cualquier duda del plano, por aquí.'],
    cta: { label: 'Ver el plano', href: '{{planoUrl}}' },
    audience: 'LEAD',
    stopOn: ['baja', 'firma'],
  },
  {
    id: 'trg_precio',
    subject: 'Sobre el precio',
    preheader: 'No lo publicamos: se revisa contigo.',
    body: [
      'No publicamos precio porque depende del nivel y del calendario que elijas.',
      'Si quieres, lo revisamos juntos con el documento a la vista.',
    ],
    cta: { label: 'Agendar', href: '{{agendaUrl}}' },
    audience: 'LEAD',
    stopOn: ['baja', 'firma'],
  },
  {
    id: 'trg_visita',
    subject: 'Lo que hablamos',
    preheader: 'Resumen y siguiente paso.',
    body: ['Gracias por el tiempo de hoy.', 'Te dejo el resumen y el siguiente paso, para que no se pierda.'],
    cta: { label: 'Ver el resumen', href: '{{resumenUrl}}' },
    audience: 'LEAD',
    stopOn: ['baja'],
  },
  {
    id: 'trg_inactivo',
    subject: '¿Sigue en pie?',
    preheader: 'Una sola pregunta.',
    body: ['Han pasado unas semanas y no quiero insistir.', 'Si el tema sigue en pie, dime y seguimos. Si no, lo dejo aquí.'],
    audience: 'LEAD',
    stopOn: ['responde', 'baja'],
  },
  {
    id: 'trg_firma',
    subject: 'Bienvenido: lo que sigue',
    preheader: 'Tu calendario, tu contacto, tus fechas.',
    body: ['Ya está firmado. Lo que sigue: tu calendario del año, el contacto directo del equipo y cómo se reservan tus fechas.'],
    cta: { label: 'Entrar al portal', href: '{{portalUrl}}' },
    audience: 'CLIENTE',
  },
];

/** Noticias y especiales. Sólo a la lista, cuentan contra el límite semanal. */
export const ESPECIALES: ProgramaEmail[] = [
  {
    id: 'new_etapa',
    subject: 'Se abre una etapa nueva',
    preheader: 'Qué cambia y a quién afecta.',
    body: ['Abrimos una etapa nueva en el proyecto.', 'Si estabas esperando este momento, responde y te cuento qué cambia.'],
    audience: 'CUALQUIERA',
    stopOn: ['baja'],
  },
  {
    id: 'new_evento',
    subject: 'Te invito al proyecto',
    preheader: 'Fecha, cupo y qué vas a ver.',
    body: ['Habrá una visita guiada con el equipo.', 'Cupo limitado; si te interesa, responde y te aparto lugar.'],
    audience: 'CUALQUIERA',
    stopOn: ['baja'],
  },
  {
    id: 'new_temporada',
    subject: 'Quedan estos meses',
    preheader: 'El calendario se mueve.',
    body: ['Cambió la temporada y con ella las fechas disponibles.', 'Si quieres asegurar la tuya, dime y la revisamos.'],
    audience: 'CUALQUIERA',
    stopOn: ['baja'],
  },
  {
    id: 'new_cierre',
    subject: 'Cerramos el año',
    preheader: 'Resumen y calendario del que viene.',
    body: ['Un repaso del año y el calendario del siguiente.', 'Gracias por seguir del otro lado.'],
    audience: 'CUALQUIERA',
    stopOn: ['baja'],
  },
];

export const PROGRAMA = {
  secuencia: SECUENCIA_BASE,
  disparadores: DISPARADORES,
  especiales: ESPECIALES,
};

/**
 * Programa de email de S'Narai — contenido, no envío.
 *
 * Aquí vive el guion: secuencia base, disparadores y especiales. El runner
 * (`apps/dashboard/src/lib/email/sequence-runner.ts`) lo consume; nada de esto
 * envía por sí solo.
 *
 * **Regla de la secuencia base**: sólo pasos sin marcadores sin configurar. El
 * tenant declara hoy `documentUrl` y nada más, así que un paso que pida
 * `{{carruselUrl}}` no se envía: queda `FAILED` con `NOT_CONFIGURED` y ensucia
 * `email_sends`. Por eso la secuencia activa son **4 pasos** (días 0, 3, 7 y 14)
 * que se sostienen con el documento, y el resto vive —intacto— en
 * `SECUENCIA_PENDIENTE_RECURSOS`, listo para reactivarse cuando exista su URL.
 *
 * Reglas del programa y estado de cada paso: `docs/EMAIL-PROGRAMA-NARAI.md`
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

/**
 * Secuencia base activa: 4 correos en 2 semanas (días 0, 3, 7 y 14).
 *
 * Los cuatro se sostienen **sin recurso externo**: los tres primeros reusan el
 * documento (`{{documentoUrl}}`, con respaldo del dossier) y el de «cómo se lee»
 * enseña los seis puntos en el propio cuerpo. Ningún paso activo tiene un
 * marcador sin configurar.
 */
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
    /**
     * Rescatado: el carrusel (`{{carruselUrl}}`) nunca se configuró, así que el
     * paso enseña los seis puntos aquí mismo. Sin recurso externo y sin enlace.
     */
    id: 'narai_02_como_se_lee',
    day: 3,
    subject: 'Cómo se lee un Título en 6 puntos',
    preheader: 'Las seis cosas que importan, en orden.',
    body: [
      'Hola {{nombre}},',
      'Un Título de Propiedad se lee en seis puntos. No hace falta terminarlo para saber si está completo: cada punto deja su huella en el papel.',
      '1. Las partes. Quién transmite y quién recibe. Sin nombres claros no hay documento.',
      '2. Lo que se transmite. No es «el departamento»: es el derecho de uso, con su alcance escrito.',
      '3. El calendario. Cuántas estancias al año y en qué meses. Aquí no se promete: se escribe.',
      '4. La operación. Quién administra, quién mantiene y a quién se le reclama cuando algo falla.',
      '5. Los límites. Qué no incluye. Un documento serio también dice lo que queda fuera.',
      '6. La salida. Plazos, avisos y condiciones para dejarlo. Se lee antes de entrar, no después.',
      'Si alguno de los seis no está claro en tu copia, respóndeme con el número y te señalo la hoja exacta.',
    ],
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    /**
     * Rescatado: sin `{{calendarioUrl}}` el paso explica el año en el cuerpo y
     * manda al calendario **dentro del documento**, que siempre resuelve.
     */
    id: 'narai_03_el_ano',
    day: 7,
    subject: 'El año de un titular',
    preheader: '52 semanas, un derecho.',
    body: [
      'Hola {{nombre}},',
      'Enero abre el calendario. La temporada alta se reserva con tiempo; la media se disfruta con calma.',
      'El año no se reparte en partes iguales: hay semanas que se pelean y semanas que sobran. Por eso el calendario está escrito antes de firmar.',
      'Un titular administra 52 semanas. La pregunta útil no es cuántas hay, sino cuáles vas a usar de verdad.',
      'Antes de decidir, marca en un año completo los meses en los que irías. Si son pocos, el nivel más alto no te sirve; si son muchos, el más bajo se queda corto.',
    ],
    cta: { label: 'Ver el calendario en el documento', href: '{{documentoUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    /**
     * Único paso de cierre que se queda: su CTA usa `{{documentoUrl}}`, que
     * siempre resuelve. Se reubica del día 90 al 14 para cerrar la secuencia
     * corta; el `id` no cambia (es la clave de idempotencia en `email_sends`).
     */
    id: 'narai_10_salida',
    day: 14,
    subject: '¿Y si algún día quiero salir?',
    preheader: 'El contrato lo define.',
    body: [
      'Hola {{nombre}},',
      'Plazos, avisos y condiciones. No es una decisión de un día ni se resuelve por teléfono.',
      'Por eso conviene leerlo antes de entrar.',
    ],
    cta: { label: 'Ver la cláusula', href: '{{documentoUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
];

/**
 * Pasos retirados de la secuencia base: **escritos y probados, pero sentados**.
 *
 * Están aquí, no en el programa, porque cada uno depende de una URL que el
 * tenant todavía no declara en `projects.extra_config.community`. Sostenerlos en
 * `SECUENCIA_BASE` sólo producía filas `FAILED` con `NOT_CONFIGURED` que
 * ensuciaban `email_sends` y frenaban la secuencia.
 *
 * No se borran: se reactivan moviendo la entrada a `SECUENCIA_BASE` **cuando
 * exista el recurso**. Reactivar es (1) declarar la clave indicada en
 * `extra_config.community`, (2) mover el paso al programa y (3) elegir su día:
 * el `day` conservado es el del calendario largo original (12 pasos en 4 meses),
 * no el de la secuencia corta.
 *
 * Requisito de copy: el humanizador bloquea términos prohibidos
 * (`lib/outreach/variants.ts`). `narai_08_renta` usa «renta» y «noches», así que
 * necesita reescritura además de la URL; los demás pasan el filtro.
 */
export interface PasoSecuenciaPendiente {
  /** Paso tal como se escribió; se conserva entero para reactivarlo. */
  step: ProgramaEmail;
  /** Marcadores del paso que hoy no tienen valor configurado. */
  requires: string[];
  /** Clave a declarar en `projects.extra_config.community` (URL http(s)). */
  configKey: string;
  /** Qué recurso hace falta, en una línea. */
  needs: string;
  /** Aviso cuando el paso además necesita reescritura de copy. */
  copyWarning?: string;
}

export const SECUENCIA_PENDIENTE_RECURSOS: PasoSecuenciaPendiente[] = [
  {
    step: {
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
    requires: ['nivelesUrl'],
    configKey: 'nivelesUrl',
    needs: 'Página con los cuatro niveles y el calendario de cada uno.',
  },
  {
    step: {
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
    requires: ['operacionUrl'],
    configKey: 'operacionUrl',
    needs: 'Página de operación: administración, mantenimiento y a quién se reclama.',
  },
  {
    step: {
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
    requires: ['planoUrl'],
    configKey: 'planoUrl',
    needs: 'Plano del edificio con el contenido de cada nivel.',
  },
  {
    step: {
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
    requires: ['lugarUrl'],
    configKey: 'lugarUrl',
    needs: 'Página del lugar: Bucerías por mes, cómo llegar y qué hay alrededor.',
  },
  {
    step: {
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
    requires: ['faqUrl'],
    configKey: 'faqUrl',
    needs: 'Página de preguntas frecuentes con la respuesta larga a la objeción.',
    copyWarning:
      'Asunto, preheader y cuerpo usan «renta» y «noches»: el humanizador los bloquea. Necesita reescritura además de la URL.',
  },
  {
    step: {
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
    requires: ['calendarioUrl'],
    configKey: 'calendarioUrl',
    needs: 'Calendario anual navegable (el mismo que pedía el paso del año, ya reescrito).',
  },
  {
    step: {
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
    requires: ['contactoUrl'],
    configKey: 'contactoUrl',
    needs: 'Página o enlace de contacto directo con el equipo.',
  },
  {
    step: {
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
    requires: ['agendaUrl'],
    configKey: 'agendaUrl',
    needs: 'Agenda de llamadas del equipo (Cal.com, Calendly u equivalente).',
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
  /** Escritos y fuera del calendario hasta que exista su URL. */
  pendientes: SECUENCIA_PENDIENTE_RECURSOS,
  disparadores: DISPARADORES,
  especiales: ESPECIALES,
};

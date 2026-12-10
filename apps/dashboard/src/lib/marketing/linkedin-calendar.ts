import type { LaunchEventInput } from "./launches";

/**
 * Calendario de LinkedIn del primer mes (dic 2026 – ene 2027).
 *
 * LinkedIn es **manual**: no hay vía estable para publicar como una persona
 * desde fuera, y automatizar comentarios o invitaciones va contra su acuerdo de
 * usuario. Aquí sólo se guarda lo que el sistema puede entregar sin publicar:
 * **el copy terminado, la acción y el criterio de a quién**. Publica el dueño
 * desde su perfil personal. Ver `docs/LINKEDIN-ESTRATEGIA-MANUAL.md`.
 *
 * Reglas del copy, no negociables:
 *  - Primera persona, tono sobrio, sin vender.
 *  - Nada de precios, rendimientos, plusvalía, fraccionada, fideicomiso,
 *    NOM-151, noches ni renta. Ni de tracción, promesas o superlativos.
 *  - Cada pieza se apoya en algo ya construido y medido: el caso del build, el
 *    embudo que captura sin fricción, la decisión de no automatizar LinkedIn, la
 *    medición a mano. Es contenido de ingeniero, no de venta.
 *
 * Los `title` son internos (clave natural del evento), no el texto publicado.
 */

const FEED = "https://www.linkedin.com/feed/";
const NETWORK = "https://www.linkedin.com/mynetwork/";

const NOT_ALLOWED = [
  "Reglas del copy: docs/LINKEDIN-ESTRATEGIA-MANUAL.md §2.4 — sin cifras económicas, retorno, estructura legal ni plazos de estancia",
  "Sin tracción, promesas ni superlativos",
  "Si el copy no se sostiene con un dato propio, no se publica: se reescribe",
];

/** 4 posts + 2 comentarios + 2 invitaciones, uno por quincena donde toca. */
export function buildLinkedInEvents(orgId: string): LaunchEventInput[] {
  const portalPath = `/portal/${orgId}/calendar`;

  return [
    {
      kind: "linkedin_post",
      title: "LinkedIn post 01 · 79 horas de build por una bandera",
      channel: "LinkedIn · publicación en el perfil personal",
      url: FEED,
      scheduledAt: "2026-12-16T08:30:00-06:00",
      notes:
        "Miércoles, ventana de mañana laboral. Datos de docs/HN-POST-FINAL.md §3: 202 deployments, 261 min de build en pared, 79 h de Build CPU. Publicar antes de las 10:00; responder comentarios la primera hora.",
      payload: {
        action: "Publicar el copy en el feed, desde el perfil personal — no desde una página de empresa.",
        target: "Audiencia del propio perfil: ingenieros y gente de operación. Sin etiquetas ni menciones para ganar alcance.",
        copy: `Una semana de diciembre nos facturaron 79 horas de Build CPU. Los builds reales tardaron 4.3 horas en reloj de pared. La diferencia no era tráfico.

Tres cosas eran ciertas a la vez:

1. El proyecto compilaba en una máquina de ~30 vCPU, porque Vercel sube la máquina cuando el build tarda.
2. El comando llevaba --concurrency=1, puesto dos semanas antes para evitar un SIGKILL en un build de 6 GB. Usábamos un núcleo y pagábamos treinta.
3. Sin caché remota: cada deploy recompilaba 26 paquetes desde cero.

La solución no tuvo nada de ingenioso: fijar 4 vCPU, activar caché remota de Turborepo y dejar de compilar en Vercel (build local, deploy prebuilt).

El costo no desapareció: se movió. Ahora cada deploy necesita una máquina que controlo y una persona que la opere. Lo acepté a cambio de saber cuánto cuesta cada push.

Dos cosas que me llevo:

— Un workaround con fecha de caducidad merece una nota al lado, o se queda cinco meses.
— Lo caro de mi stack era compilar, no el tráfico, la base ni el ancho de banda.`,
        checklist: [
          "Pegar el copy tal cual desde el portal (botón «copiar»)",
          "Perfil personal, no página de empresa",
          "Revisar la primera línea: es lo único que se ve antes de «ver más»",
          "Sin enlaces en el cuerpo ni en el primer comentario",
          "Responder comentarios durante la primera hora, con dato o ruta de archivo",
          'Marcar publicado: bun scripts/launch-events.ts publish "LinkedIn post 01 · 79 horas de build por una bandera" <url>',
          ...NOT_ALLOWED,
        ],
        portal_path: portalPath,
      },
    },

    {
      kind: "linkedin_comment",
      title: "LinkedIn comentario 01 · reporteo multi-activo",
      channel: "LinkedIn · comentario en publicación de tercero",
      url: FEED,
      scheduledAt: "2026-12-17T09:30:00-06:00",
      notes:
        "No se publica nada propio: se comenta una vez, con un dato de operación. Si en 10 minutos de búsqueda no aparece una publicación que cumpla el criterio, se salta el evento.",
      payload: {
        action: "Comentar una sola vez en una publicación que cumpla el criterio. Comentario, no mensaje directo.",
        target:
          "Publicación de los últimos 7 días de un family office, multi-family office o gestor de patrimonio de EE. UU. que hable de reporteo a comité, consolidación multi-activo o cambio de administrador. Criterios: (1) el autor es la persona, no una página de marca; (2) la publicación tiene comentarios reales, no sólo reacciones; (3) ya hay algo dicho con lo que se pueda discrepar o añadir; (4) no es un anuncio de contratación ni un post de eventos.",
        copy: `El problema del reporteo multi-activo casi nunca es el formato; es que cada administrador cuenta el mismo mes con criterios distintos. Antes de automatizar el reporte hay que fijar quién es la fuente de cada dato y desde cuándo. En nuestro caso tardamos más en eso que en el tablero.`,
        checklist: [
          "Elegir la publicación con el criterio de «Para», no la primera del feed",
          "Leerla completa y los comentarios previos antes de escribir",
          "Un comentario, sin enlaces, sin nombrar producto ni cliente",
          "Si no hay nada que añadir con un dato propio, se salta el evento",
          "Responder una vez a quien conteste; no abrir debate largo",
          'Marcar saltado si no apareció: bun scripts/launch-events.ts skip "LinkedIn comentario 01 · reporteo multi-activo" "sin publicación que cumpla criterio"',
          ...NOT_ALLOWED,
        ],
        portal_path: portalPath,
      },
    },

    {
      kind: "linkedin_dm",
      title: "LinkedIn invitación 01 · principal de family office",
      channel: "LinkedIn · nota de invitación de conexión",
      url: NETWORK,
      scheduledAt: "2026-12-22T10:00:00-06:00",
      notes:
        "Martes por la mañana. La nota de invitación es opcional y su límite depende del tipo de cuenta: 200 caracteres entran en todos los casos. No se envía propuesta ni adjuntos en la invitación.",
      payload: {
        action: "Enviar la invitación de conexión con la nota. Sin mensaje de seguimiento el mismo día.",
        target:
          "Persona con responsabilidad de inversión u operación en un family office o multi-family office de EE. UU. con registro ADV vigente. Criterios: (1) perfil con actividad real en los últimos 90 días; (2) el perfil menciona activos operados, reporteo o patrimonio familiar; (3) sin contacto previo en los últimos 6 meses; (4) no es un intermediario que vende listas.",
        copy: `Leí su nota sobre reporteo a comité. Trabajo en software de operación para activos con varios administradores y estoy comparando cómo lo resuelven otros fondos. ¿Conectamos?`,
        checklist: [
          "Abrir el perfil y verificar que cumple el criterio de «Para»",
          "La nota es opcional: si la cuenta no la ofrece, se envía sin nota",
          "≤ 200 caracteres; sin adjuntos, sin propuesta comercial ni cifras",
          "Un solo envío: no se repite la invitación si no se acepta",
          "Si acepta, no se vende en el primer mensaje: se espera a que pregunte",
          'Marcar enviado: bun scripts/launch-events.ts publish "LinkedIn invitación 01 · principal de family office"',
          ...NOT_ALLOWED,
        ],
        portal_path: portalPath,
      },
    },

    {
      kind: "linkedin_post",
      title: "LinkedIn post 02 · el formulario de un campo",
      channel: "LinkedIn · publicación en el perfil personal",
      url: FEED,
      scheduledAt: "2026-12-30T08:30:00-06:00",
      notes:
        "Cierra el año con la pieza de captura: /l/<code> → cookie de origen → /c/<slug> → POST /api/v1/public/email-consent → email_consents → secuencia con unique (consent_id, sequence, step). Dato de la base vieja: 37 de 76 leads sin origen (docs/SNARAI-MAQUINA-DE-LEADS.md §1).",
      payload: {
        action: "Publicar el copy en el feed, desde el perfil personal.",
        target: "Mismo perfil. Sin etiquetas. Si alguien pregunta por el embudo, responder en comentarios con el dato, no con un enlace.",
        copy: `El formulario más corto que tengo tiene un campo y un checkbox.

Todo lo demás lo resolvió el servidor:

— El enlace de origen guarda la fuente en una cookie antes de que exista un formulario.
— La página de captura resuelve el tenant por slug; si no existe, 404, no una página genérica con el mismo texto para todos.
— El alta escribe consentimiento con fecha, texto aceptado y origen. Si el origen no se puede leer, se escribe null. No se rellena con "directo" para que el reporte se vea completo.

La parte que siempre se rompe es la secuencia de correo. La resolvimos con una restricción de base de datos: unique (consent_id, sequence, step). Si el cron corre dos veces, el segundo intento choca contra el índice y no manda. No hay bandera de "ya enviado" en memoria que se pierda en el reinicio.

Dos cosas que aprendí midiendo:

— En una base vieja, 37 de 76 leads no tenían origen. No era un bug: era captura sin atribución.
— Un formulario de cinco campos no captura más que uno de uno. Captura otra cosa.

Lo que no hice: pedir teléfono en la primera visita. No lo necesito para responder, y quien lo pide en el paso uno está comprando una lista, no una conversación.`,
        checklist: [
          "Pegar el copy tal cual desde el portal",
          "Perfil personal; sin enlaces",
          "Comprobar que la lista con guiones largos se ve bien en móvil",
          "Responder la primera hora",
          'Marcar publicado: bun scripts/launch-events.ts publish "LinkedIn post 02 · el formulario de un campo" <url>',
          ...NOT_ALLOWED,
        ],
        portal_path: portalPath,
      },
    },

    {
      kind: "linkedin_post",
      title: "LinkedIn post 03 · no automatizar LinkedIn",
      channel: "LinkedIn · publicación en el perfil personal",
      url: FEED,
      scheduledAt: "2027-01-13T08:30:00-06:00",
      notes:
        "La pieza meta: explica el criterio que este mismo calendario implementa. Si alguien pregunta «¿y por qué no lo automatizas?», la respuesta está en el post, no en un DM.",
      payload: {
        action: "Publicar el copy en el feed, desde el perfil personal.",
        target: "Perfil propio. Es la publicación que más preguntas va a generar: reservar 30 minutos después.",
        copy: `Decidí no automatizar LinkedIn. No es una postura: no hay una vía estable para publicar como una persona desde fuera, y automatizar comentarios e invitaciones va contra su acuerdo de usuario. Cuando la única forma de hacerlo es saltarse las reglas del canal, el canal deja de ser mío.

Lo que hice en su lugar es más aburrido: un calendario en la base con el copy terminado, un cron que avisa 24 horas y 1 hora antes con la acción concreta, y una pantalla donde el texto está con botón de copiar. Yo publico. El sistema no toca nada.

Las consecuencias, dichas completas:

— Si no lo publico yo, no sale. El calendario puede marcar el evento como vencido todos los días y no arregla nada.
— No hay métricas de LinkedIn dentro del producto. Las leo en LinkedIn.
— Si el copy sale mal, el error es mío y está en el feed con mi nombre.

La tentación de automatizar no era técnica, era de volumen: quería publicar más de lo que tenía algo que decir. Bajé la cadencia.`,
        checklist: [
          "Pegar el copy tal cual desde el portal",
          "Perfil personal; sin enlaces",
          "Tener preparada la respuesta a «¿por qué no lo automatizas?»: es el propio post",
          "Responder la primera hora",
          'Marcar publicado: bun scripts/launch-events.ts publish "LinkedIn post 03 · no automatizar LinkedIn" <url>',
          ...NOT_ALLOWED,
        ],
        portal_path: portalPath,
      },
    },

    {
      kind: "linkedin_comment",
      title: "LinkedIn comentario 02 · cambio de administrador",
      channel: "LinkedIn · comentario en publicación de tercero",
      url: FEED,
      scheduledAt: "2027-01-14T09:30:00-06:00",
      notes:
        "Segundo y último comentario del mes. Si no aparece la publicación, se salta: no se comenta por cumplir.",
      payload: {
        action: "Comentar una sola vez en una publicación que cumpla el criterio.",
        target:
          "Publicación de los últimos 7 días de un fondo, family office o administrador de activos que hable de transición de administrador, datos que no cuadran entre equipos o auditoría operativa. Criterios: (1) autor persona, no página; (2) conversación con respuestas, no sólo reacciones; (3) se puede añadir un dato propio sin contradecir el tono; (4) no es contenido patrocinado.",
        copy: `Coincido en que el deterioro aparece cuando el activo cambia de administrador. Lo que nos funcionó fue guardar el cambio con actor y fecha, no sólo el valor final: un número sin procedencia se discute para siempre; con procedencia se corrige una vez.`,
        checklist: [
          "Elegir la publicación con el criterio de «Para»",
          "Leer comentarios previos: no repetir lo que ya se dijo",
          "Un comentario, sin enlaces ni nombres de clientes",
          "Si no aparece la publicación, marcar saltado y anotar el motivo",
          'Marcar: bun scripts/launch-events.ts publish|skip "LinkedIn comentario 02 · cambio de administrador" [url|motivo]',
          ...NOT_ALLOWED,
        ],
        portal_path: portalPath,
      },
    },

    {
      kind: "linkedin_dm",
      title: "LinkedIn invitación 02 · operador de activos",
      channel: "LinkedIn · nota de invitación de conexión",
      url: NETWORK,
      scheduledAt: "2027-01-20T10:00:00-06:00",
      notes:
        "Segunda invitación del mes, a un perfil de operación (no de capital). Si la primera no fue aceptada, no se insiste con otra persona de la misma organización.",
      payload: {
        action: "Enviar la invitación de conexión con la nota. Sin seguimiento el mismo día.",
        target:
          "Persona que opera activos: gerente de operaciones, administrador de proyecto o responsable de reporteo en un operador inmobiliario, hotelero o de desarrollos. Criterios: (1) perfil activo en los últimos 90 días; (2) publica o comenta sobre operación, no sólo sobre eventos; (3) no es una agencia ni un intermediario; (4) sin contacto previo en 6 meses.",
        copy: `Sigo lo que publica sobre operación de obra. Estoy midiendo qué parte del reporteo se puede automatizar sin perder procedencia. Si le interesa el tema, conectemos.`,
        checklist: [
          "Verificar el criterio de «Para» en el perfil",
          "≤ 200 caracteres; sin adjuntos ni propuesta",
          "Un solo envío; no se repite la invitación",
          "Si acepta, esperar a que pregunte antes de proponer nada",
          'Marcar enviado: bun scripts/launch-events.ts publish "LinkedIn invitación 02 · operador de activos"',
          ...NOT_ALLOWED,
        ],
        portal_path: portalPath,
      },
    },

    {
      kind: "linkedin_post",
      title: "LinkedIn post 04 · medir a mano y decirlo",
      channel: "LinkedIn · publicación en el perfil personal",
      url: FEED,
      scheduledAt: "2027-01-27T08:30:00-06:00",
      notes:
        "Cierra el mes con la pieza de medición: impresiones y visitas al perfil leídas a mano, sin píxel ni atribución inventada. Coherente con no tener métricas de LinkedIn dentro del producto.",
      payload: {
        action: "Publicar el copy en el feed, desde el perfil personal.",
        target: "Perfil propio. Esta pieza se puede reutilizar como respuesta cuando alguien pida «resultados».",
        copy: `Dejé de usar una métrica: "alcance". No porque no exista, sino porque no puedo verificarla por mi cuenta y no quiero un número que no sé defender.

Lo que sí mido, una vez por semana, a mano:

— impresiones y visitas al perfil;
— conversaciones que empiezan con una pregunta concreta;
— altas que llegan con una fuente identificable.

Lo que no mido: leads atribuidos a una red social por un píxel. No tengo ese píxel y no voy a inventar la atribución.

Una regla que uso para todo el reporte: si un número no tiene una consulta o una captura fechada detrás, no entra. Prefiero un reporte con huecos declarados que uno completo y falso.

Medir a mano cuesta unos diez minutos por semana. Automatizarlo costaría más de lo que cuesta equivocarse.`,
        checklist: [
          "Pegar el copy tal cual desde el portal",
          "Perfil personal; sin enlaces",
          "Responder la primera hora",
          'Marcar publicado: bun scripts/launch-events.ts publish "LinkedIn post 04 · medir a mano y decirlo" <url>',
          ...NOT_ALLOWED,
        ],
        portal_path: portalPath,
      },
    },
  ];
}

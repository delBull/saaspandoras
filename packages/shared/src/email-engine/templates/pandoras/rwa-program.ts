/**
 * Programa de email de Pandora's RWA — contenido, no envío.
 *
 * Cinco correos para el dueño de un activo que pidió diagnóstico desde la
 * landing de RWA. Misma interfaz que los demás programas (`ProgramaEmail`).
 *
 * Reglas de copy: sin precio, sin rendimiento, sin promesas. Español de México,
 * tuteo sobrio, sin emojis.
 *
 * Marcadores: `{{nombre}}` (opcional) y las URLs que el tenant declara en
 * `projects.extra_config.community` (`rwaUrl`, `rwaEstructuraUrl`,
 * `rwaAuditoriaUrl`, `panelUrl`, `agendaUrl`). Si falta una URL, el runner deja
 * el paso `FAILED` con `NOT_CONFIGURED` en lugar de enviar un enlace roto.
 */

import type { ProgramaEmail } from '../narai/program';

/** Secuencia del diagnóstico RWA: 5 correos en 3 semanas. */
export const SECUENCIA_RWA: ProgramaEmail[] = [
  {
    id: 'rwa_01_expediente',
    day: 0,
    subject: 'Antes de emitir, el expediente',
    preheader: 'Un activo se ordena antes de mostrarse.',
    body: [
      'Hola {{nombre}},',
      'Recibimos tu solicitud de diagnóstico. Lo primero no es desplegar contratos: es entender el activo, qué derecho se quiere estructurar y quién decide.',
      'Cuando el expediente está ordenado, el resto se vuelve una conversación concreta: partes, reglas, responsables y salida.',
      'En la landing está el proceso completo, paso por paso, sin promesas.',
    ],
    cta: { label: 'Ver cómo opera RWA', href: '{{rwaUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'rwa_02_estructura',
    day: 3,
    subject: 'Qué se escribe antes de estructurar',
    preheader: 'Derechos, reglas y responsables.',
    body: [
      'Hay cuatro decisiones que conviene dejar por escrito antes de tocar cualquier sistema.',
      'Qué derecho se transmite y con qué límites. Quién administra y quién mantiene. Cómo se autoriza un cambio. Y qué pasa el día que alguien quiere salir.',
      'La tecnología puede ejecutar esas reglas; no las inventa por ti. Por eso el diagnóstico empieza por ahí.',
      'Si me respondes con el tipo de activo y el objetivo, te digo con claridad qué parte falta documentar.',
    ],
    cta: { label: 'Ver qué se construye', href: '{{rwaEstructuraUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'rwa_03_dealroom',
    day: 7,
    subject: 'Un solo lugar para el expediente',
    preheader: 'NDA, documentos y accesos por perfil.',
    body: [
      'Cuando cada contraparte recibe una versión distinta, la conversación se llena de dudas y la evidencia se pierde.',
      'El Deal Room reúne documentos, acuerdo de confidencialidad, firma electrónica y accesos por perfil en el mismo lugar.',
      'Cada parte ve lo que le corresponde. El operador conserva el registro de quién entró, qué consultó y cuándo firmó.',
      'Te lo muestro con tu caso, no con una demostración precargada.',
    ],
    cta: { label: 'Conocer el panel', href: '{{panelUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'rwa_04_evidencia',
    day: 14,
    subject: 'Lo que un comité pregunta',
    preheader: 'Quién decidió, cuándo y con qué dato.',
    body: [
      'Un comité no pregunta si la plataforma es vistosa. Pregunta si puedes demostrar qué pasó, quién lo autorizó y con qué documento.',
      'La estructura deja rastro por diseño: firma electrónica con estándar EIP-712, sellos de tiempo y evidencia almacenada con control de acceso.',
      'Cuando una cifra no existe, se dice que no existe. Cuando un documento falta, se señala antes de la revisión.',
      'En la landing explicamos cómo se lee ese rastro de principio a fin.',
    ],
    cta: { label: 'Ver el proceso', href: '{{rwaAuditoriaUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'rwa_05_decision',
    day: 21,
    subject: 'La salida se escribe antes de entrar',
    preheader: 'Plazos, avisos y condiciones.',
    body: [
      'La conversación más incómoda en cualquier estructura llega al final: cómo se sale. Por eso la escribimos al principio.',
      'Si la salida está clara, también se aclaran los derechos, los reportes y la información que recibe cada titular.',
      'No todas las estructuras tienen sentido para todos los activos. Si en el diagnóstico vemos que no es el momento, te lo decimos.',
      'Podemos revisar tu caso en una sesión breve y salir con el alcance recomendado.',
    ],
    cta: { label: 'Agendar diagnóstico', href: '{{agendaUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
];

export const PROGRAMA_RWA = {
  secuencia: SECUENCIA_RWA,
};

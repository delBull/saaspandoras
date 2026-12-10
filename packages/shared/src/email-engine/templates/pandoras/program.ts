/**
 * Programa de email de Pandoras Growth OS — contenido, no envío.
 *
 * Cinco correos para quien compra la plataforma, no para quien compra un
 * proyecto: operador, desarrollador, fondo y broker, y un cierre de decisión.
 * Misma interfaz que la secuencia de S'Narai (`ProgramaEmail`), para que el
 * runner los trate igual.
 *
 * Reglas de copy: sin precio, sin rendimiento, sin promesas. Español de México,
 * tuteo sobrio, sin emojis.
 */

import type { ProgramaEmail } from '../narai/program';

/** Secuencia del comprador de la plataforma: 5 correos en 3 semanas. */
export const SECUENCIA_SAAS: ProgramaEmail[] = [
  {
    id: 'saas_01_operador',
    day: 0,
    subject: 'Lo que ve un operador, sin preguntar',
    preheader: 'Un panel, un registro, una versión.',
    body: [
      'Hola {{nombre}},',
      'Quien opera un proyecto necesita tres respuestas: qué pasa hoy, quién lo autorizó y qué cambió desde ayer. La plataforma guarda las tres en el mismo lugar.',
      'Cada acción queda con su responsable, su hora y el recurso exacto. Cuando alguien pregunta, la respuesta se consulta; no se reconstruye de memoria.',
      'Puedo mostrarte el panel con un proyecto real y decirte con claridad qué queda fuera.',
    ],
    cta: { label: 'Ver el panel', href: '{{panelUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'saas_02_desarrollador',
    day: 3,
    subject: 'El contrato antes del código',
    preheader: 'Si el contrato no está escrito, el código lo inventa.',
    body: [
      'La plataforma se construyó al revés de lo habitual: primero los contratos, después las pantallas.',
      'Identidad, contexto, capacidad, política y alcance del recurso. Cada operación pasa por esas cinco compuertas antes de ejecutarse. El cliente propone; el servidor resuelve.',
      'Eso significa que integrar tu sistema no rompe la autorización de nadie: se enchufa con adaptadores y migraciones aditivas, sin reescribir el núcleo.',
      'Si tu equipo va a revisar el código, te dejo el mapa de módulos y las reglas que no se tocan.',
    ],
    cta: { label: 'Ver la arquitectura', href: '{{arquitecturaUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'saas_03_fondo',
    day: 7,
    subject: 'Trazabilidad que resiste una revisión',
    preheader: 'Cada decisión deja rastro verificable.',
    body: [
      'Un comité no pregunta si el sistema es bonito. Pregunta si puede probar qué pasó, quién lo aprobó y con qué datos.',
      'La plataforma registra las tres cosas por diseño: eventos inmutables, aprobaciones con responsable y el estado del dato en el momento de decidir.',
      'Cuando una cifra no existe, se dice que no existe. No se rellena con un cero ni con un promedio inventado.',
      'Si quieres, revisamos juntos qué evidencia entrega el sistema en una operación completa.',
    ],
    cta: { label: 'Ver el registro de auditoría', href: '{{auditoriaUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'saas_04_broker',
    day: 14,
    subject: 'De dónde vino el lead, sin adivinar',
    preheader: 'Cada prospecto con su origen.',
    body: [
      'El trabajo de un broker no termina en captar: sigue en saber qué funcionó y a quién escribirle hoy.',
      'Cada lead entra con su origen, su canal y su responsable. Si llegó sin atribución, queda marcado como tal; no se le inventa un origen para que el reporte se vea completo.',
      'El seguimiento tiene fecha y próximo paso. Lo que no tiene siguiente paso aparece en la lista de pendientes.',
      'Te muestro el embudo con tus propios datos, no con una demostración precargada.',
    ],
    cta: { label: 'Ver el embudo', href: '{{embudoUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'saas_05_decision',
    day: 21,
    subject: 'Cómo se evalúa, sin prisa',
    preheader: 'Cinco preguntas antes de decidir.',
    body: [
      'No hace falta una presentación larga. Cinco preguntas bastan para saber si la plataforma te sirve.',
      'Qué operación quieres ordenar. Quién autoriza cada paso. Qué evidencia necesitas mostrar. Qué sistemas ya tienes. Qué pasa el día que quieras salir.',
      'Si las cinco respuestas están claras, la decisión se toma sola. Si no, todavía no toca y te lo digo.',
      'Responde este correo con la que te falte y seguimos por ahí.',
    ],
    cta: { label: 'Agendar una revisión', href: '{{agendaUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
];

export const PROGRAMA_SAAS = {
  secuencia: SECUENCIA_SAAS,
};

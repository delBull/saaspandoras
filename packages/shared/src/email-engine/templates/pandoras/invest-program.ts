/**
 * Programa de email de Pandora's — solicitud de acceso / participar.
 *
 * Cuatro correos para quien pidió acceso desde la landing social de inversión
 * (`/es/redes/invertir`). Misma interfaz que los demás programas
 * (`ProgramaEmail`).
 *
 * Reglas de copy: sin precios, montos, rendimientos ni promesas. Español de
 * México, tuteo sobrio, sin emojis.
 *
 * Marcadores: `{{nombre}}` (opcional) y las URLs declaradas por el tenant en
 * `projects.extra_config.community` (`investUrl`, `investTermsUrl`,
 * `investSolicitudUrl`). Si falta una URL, el runner deja el paso `FAILED` con
 * `NOT_CONFIGURED` en lugar de enviar un enlace roto.
 */

import type { ProgramaEmail } from '../narai/program';

/** Secuencia de solicitud de acceso: 4 correos en dos semanas. */
export const SECUENCIA_INVEST: ProgramaEmail[] = [
  {
    id: 'invest_01_solicitud',
    day: 0,
    subject: 'Recibimos tu solicitud de acceso',
    preheader: 'Revisamos cada solicitud con calma.',
    body: [
      'Hola {{nombre}},',
      'Recibimos tu solicitud para participar en los proyectos de Pandora\'s. No es un acceso automático: revisamos cada perfil y el acceso se abre por fases, con reglas publicadas.',
      'Mientras tanto, puedes revisar cómo funciona la plataforma y qué tipo de proyectos se presentan.',
      'Si falta algún dato, responder a este correo es suficiente.',
    ],
    cta: { label: 'Cómo funciona la plataforma', href: '{{investUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'invest_02_curaduria',
    day: 3,
    subject: 'Qué revisamos antes de abrir acceso',
    preheader: 'Curaduría, reglas visibles y riesgos declarados.',
    body: [
      'Hola {{nombre}},',
      'Antes de abrir una oportunidad revisamos que la información esté documentada, que las reglas de participación sean explícitas y que los riesgos se puedan leer con claridad.',
      'No mostramos cifras ni proyectos sin autorización. Si algo no está verificado, se queda fuera hasta que lo esté.',
      'Puedes conocer el enfoque completo en la plataforma.',
    ],
    cta: { label: 'Conocer la plataforma', href: '{{investUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'invest_03_condiciones',
    day: 7,
    subject: 'Reglas publicadas, decisiones informadas',
    preheader: 'Lo que puedes esperar y lo que no.',
    body: [
      'Hola {{nombre}},',
      'Participar en un proyecto conlleva riesgos y no garantiza resultados. Por eso el acceso se organiza por fases y cada oportunidad publica sus condiciones antes de abrir.',
      'No pedimos decisiones apresuradas: primero se revisa la información, luego se resuelven dudas y después se decide.',
      'Puedes consultar términos y alcance en la plataforma.',
    ],
    cta: { label: 'Ver términos', href: '{{investTermsUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
  {
    id: 'invest_04_siguiente',
    day: 14,
    subject: 'Siguiente paso para tu solicitud',
    preheader: 'Si tu perfil avanza, te escribimos.',
    body: [
      'Hola {{nombre}},',
      'Tu solicitud sigue registrada. Si tu perfil encaja con una oportunidad abierta, el equipo te escribirá por correo con los siguientes pasos.',
      'Si tus datos cambiaron o quieres actualizar tu contexto, puedes volver a la página de solicitud.',
      'No compartimos tu información con terceros ajenos al proceso.',
    ],
    cta: { label: 'Actualizar mi solicitud', href: '{{investSolicitudUrl}}' },
    audience: 'LEAD',
    stopOn: ['responde', 'baja', 'whatsapp', 'firma'],
  },
];

export const PROGRAMA_INVEST = {
  secuencia: SECUENCIA_INVEST,
};

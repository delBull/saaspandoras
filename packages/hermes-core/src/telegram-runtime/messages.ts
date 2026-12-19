import { LivePhaseData } from './live-phases';
import { KnowledgePack } from '../types';

const S_NARAI_TAGLINE =
  "Títulos de Propiedad en la Zona Dorada de Bucerías, Riviera Nayarit.";

// ─────────────────────────────────────────────────────────────────
// Helpers — Telegram HTML formatting
// ─────────────────────────────────────────────────────────────────
const b = (t: string) => `<b>${t}</b>`;
const iv = (t: string) => `<i>${t}</i>`;

// ─────────────────────────────────────────────────────────────────
// Welcome
// ─────────────────────────────────────────────────────────────────
export const welcomeMessage = (firstName?: string): string => {
  const name = firstName ? `, ${firstName}` : '';
  return [
    `🏛️ ${b("Hermes Patrimonial · S'Narai")}`,
    '',
    `Bienvenido${name} a S'Narai.`,
    '',
    S_NARAI_TAGLINE,
    '',
    `Soy ${b('Hermes')}, tu gestor patrimonial digital. Estoy aquí para acompañarte a entender la tesis del proyecto, el modelo de Títulos de Propiedad y el siguiente paso: una sesión patrimonial con el equipo.`,
    '',
    `✨ ${b('¿Qué deseas explorar?')}`
  ].join('\n');
};

// ─────────────────────────────────────────────────────────────────
// Thesis
// ─────────────────────────────────────────────────────────────────
export const thesisMessage = (pack: KnowledgePack): string => {
  return [
    `🏛️ ${b("Tesis del Proyecto · S'Narai")}`,
    '',
    pack.publicKnowledge.summary,
    '',
    pack.salesPitch,
    '',
    `La operación corre bajo ${b('Aztecas Hub S.A.P.I. de C.V.')} — más de 15 años de Aztecas Real Estate en Riviera Nayarit.`,
    '',
    iv('Puedes auditar la estructura completa en el Data Room institucional.')
  ].join('\n');
};

// ─────────────────────────────────────────────────────────────────
// Niveles — sin precios, montos, fases ni conteos públicos
// ─────────────────────────────────────────────────────────────────
export const phasesMessage = (_data?: LivePhaseData, _pack?: KnowledgePack): string => {
  return [
    `🏛️ ${b("Niveles de Participación · S'Narai")}`,
    '',
    'Los niveles oficiales son cuatro:',
    '',
    `• ${b('Explorador')}`,
    `• ${b('Residente')}`,
    `• ${b('Embajador')}`,
    `• ${b('Riviera Owner')}`,
    '',
    'Cada nivel define estancias anuales, participación y derechos según el contrato.',
    'Las condiciones, montos, disponibilidad y alcance de cada nivel se revisan en sesión con el equipo; no se cotizan por chat.',
    '',
    iv('Agenda una sesión patrimonial para revisar tu caso.')
  ].join('\n');
};

// ─────────────────────────────────────────────────────────────────
// Data Room
// ─────────────────────────────────────────────────────────────────
export const dataroomStep1Message = (): string => {
  return [
    `📑 ${b("Data Room · S'Narai")}`,
    '',
    '¿Qué prefieres revisar primero?',
    '',
    `📄 ${b('Dossier Ejecutivo')} — resumen patrimonial completo.`,
    `🏛️ ${b('Data Room Institucional')} — documentación legal, financiera y operativa auditada.`
  ].join('\n');
};

export const dataroomDossierMessage = (pack: KnowledgePack, _liveUnits?: number): string => {
  const pricing = pack.publicKnowledge.pricingDetails || {};
  const faqs = pack.publicKnowledge.faqs || [];

  const faqLines = faqs
    .slice(0, 3)
    .map((f) => `${b('P:')} ${f.question}\n${b('R:')} ${f.answer}`);

  return [
    `📄 ${b("Dossier Ejecutivo · S'Narai")}`,
    '',
    pack.publicKnowledge.summary,
    '',
    `💱 ${b('Medios de pago:')} ${(pricing.acceptedCurrencies ?? ['USDC', 'MXN']).join(' · ')} (condiciones en sesión)`,
    pricing.note ? `📌 ${b('Nota:')} ${pricing.note}` : '',
    '',
    ...faqLines,
    '',
    iv('Para documentación completa y auditada, accede al Data Room institucional.')
  ]
    .filter(Boolean)
    .join('\n');
};

// ─────────────────────────────────────────────────────────────────
// Incorporación
// ─────────────────────────────────────────────────────────────────
export const buySelectorMessage = (_pack: KnowledgePack): string => {
  return [
    `🤝 ${b("Proceso de Incorporación · S'Narai")}`,
    '',
    'La participación se formaliza mediante un Título de Propiedad emitido bajo Aztecas Hub S.A.P.I. de C.V.',
    '',
    'Los montos, condiciones y disponibilidad se revisan en una sesión patrimonial con el equipo; no se cotizan por chat ni se publican paquetes.',
    '',
    'Agenda una sesión o solicita que un asesor te contacte.'
  ].join('\n');
};

export const buyWeb3Message = (): string => {
  return [
    `🌐 ${b("Medios de Pago · S'Narai")}`,
    '',
    'El equipo confirma el medio de pago y las condiciones en la sesión patrimonial.',
    '',
    'La incorporación se documenta con un contrato de participación y tu Título de Propiedad.',
    '',
    'Si deseas avanzar, agenda primero tu sesión patrimonial.'
  ].join('\n');
};

export const buySpeiMessage = (): string => {
  return [
    `🇲🇽 ${b("Medios de Pago · S'Narai")}`,
    '',
    'El equipo confirma el medio de pago y las condiciones en la sesión patrimonial.',
    '',
    'La incorporación se documenta con un contrato de participación y tu Título de Propiedad.',
    '',
    'Si deseas avanzar, agenda primero tu sesión patrimonial.'
  ].join('\n');
};

// ─────────────────────────────────────────────────────────────────
// Reunion / Handoff
// ─────────────────────────────────────────────────────────────────
export const reunionMessage = (): string => {
  return [
    `🤝 ${b('Sesión Patrimonial con el Equipo')}`,
    '',
    `Una sesión privada donde el equipo de S'Narai resuelve a fondo tus dudas — estructura del proyecto, marco jurídico, niveles de participación y condiciones vigentes.`,
    '',
    `📅 ${b('Selecciona tu fecha y hora en la agenda oficial.')}`,
    '',
    `O si prefieres, un asesor puede atenderte ${b('ahora mismo')} por este canal.`
  ].join('\n');
};

export const advisorNowMessage = (): string => {
  return [
    `💬 ${b('Conectando con un asesor')}`,
    '',
    `Entendido. Un asesor del equipo S'Narai tomará esta conversación y te contactará ${b('por este mismo canal')} a la brevedad.`,
    '',
    'Mientras tanto, aquí estoy para cualquier duda adicional.'
  ].join('\n');
};

export const reunionAskEmailMessage = (): string => {
  return [
    `📅 ${b('Agenda tu sesión patrimonial')}`,
    '',
    `Para coordinar la sesión privada, escríbeme tu ${b('correo electrónico')} y lo registramos de inmediato.`
  ].join('\n');
};

export const reunionRegisteredMessage = (email?: string): string => {
  return [
    `✅ ${b('Solicitud registrada')}`,
    '',
    email ? `Correo ${b(email)} registrado.` : 'Tu solicitud quedó registrada.',
    'Un asesor te contactará para confirmar la sesión patrimonial.'
  ].join('\n');
};

// ─────────────────────────────────────────────────────────────────
// Position
// ─────────────────────────────────────────────────────────────────
export const positionMessage = (): string => {
  return [
    `👤 ${b("Tu Posición · S'Narai")}`,
    '',
    `Consulta tus Títulos de Propiedad, estancias y distribuciones en el portal con la misma cuenta que usaste al adquirir.`,
    '',
    `Si aún no tienes posición, agenda una sesión patrimonial para revisar las condiciones vigentes.`
  ].join('\n');
};

// ─────────────────────────────────────────────────────────────────
// Export helpers
// ─────────────────────────────────────────────────────────────────
export { b as bold, iv as italic };

/**
 * Landings dedicadas para redes sociales y campañas con palabra clave.
 *
 * Un solo componente (`SocialLanding`) sirve dos motivos:
 *  - proyectos: pymes / proyectos / equipos que quieren ordenar operación,
 *    captación o atención. Su formulario entra al pipeline de verticales
 *    (`/api/verticals/lead` → `/api/v1/marketing/leads/register`).
 *  - invertir: personas que quieren invertir o participar. Su formulario entra
 *    al flujo de acceso existente (`/api/redes/invertir` → `/api/access-requests`).
 *
 * Las variantes por palabra clave se resuelven por ruta (`/redes/proyectos`,
 * `/redes/pymes`, `/redes/invertir`, `/redes/participar`, …) o por UTM/kw, sin
 * crear una página distinta por cada publicación.
 */

export type SocialLocale = "es" | "en";
export type SocialMotivo = "proyectos" | "invertir";
export type SocialVertical = "hermes" | "growth";

const MOTIVO_ALIASES: Record<string, SocialMotivo> = {
  proyectos: "proyectos",
  pymes: "proyectos",
  negocios: "proyectos",
  empresas: "proyectos",
  invertir: "invertir",
  participar: "invertir",
  inversion: "invertir",
  inversores: "invertir",
};

export function resolveSocialMotivo(raw: string): SocialMotivo | null {
  return MOTIVO_ALIASES[raw.trim().toLowerCase()] ?? null;
}

export function normalizeSocialLocale(lang: string): SocialLocale {
  return lang === "en" ? "en" : "es";
}

export function defaultSocialVertical(raw: string | null | undefined): SocialVertical {
  return raw === "hermes" ? "hermes" : "growth";
}

export interface SocialLink {
  label: string;
  href: string;
}

export interface SocialBullet {
  title: string;
  body: string;
}

export interface SocialStep {
  n: string;
  title: string;
  body: string;
}

export interface SocialLandingCopy {
  eyebrow: string;
  title: string;
  accent: string;
  subtitle: string;
  bulletsTitle: string;
  bullets: SocialBullet[];
  stepsTitle: string;
  steps: SocialStep[];
  formTitle: string;
  formDescription: string;
  submitLabel: string;
  successTitle: string;
  successBody: string;
  existingTitle?: string;
  existingBody?: string;
  linksTitle: string;
  links: SocialLink[];
  /** FAQ visible + FAQPage JSON-LD (sólo en landings de conversión). */
  faqTitle?: string;
  faq?: Array<{ q: string; a: string }>;
  disclaimer: string;
}

export const SOCIAL_LANDINGS: Record<SocialMotivo, Record<SocialLocale, SocialLandingCopy>> = {
  proyectos: {
    es: {
      eyebrow: "Pandora's · Proyectos y pymes",
      title: "Tu operación no necesita más herramientas.",
      accent: "Necesita un sistema que trabaje en conjunto.",
      subtitle:
        "Conectamos atención, captación, seguimiento y contenido con agentes gobernados y CRM con origen visible. Cuéntanos qué cuello de botella quieres ordenar primero.",
      bulletsTitle: "Qué podemos ordenar contigo",
      bullets: [
        {
          title: "Atención y seguimiento con Hermes",
          body: "Agentes que responden con conocimiento autorizado de tu negocio y piden aprobación humana en lo sensible.",
        },
        {
          title: "Captación y operación con Growth",
          body: "CRM y pipeline con origen visible, calendario editorial con aprobación, correo con consentimiento y reportes.",
        },
        {
          title: "Un sistema, no piezas sueltas",
          body: "Empezamos por un proceso concreto y lo conectamos con el resto sin reemplazar a tu equipo ni automatizar a ciegas.",
        },
      ],
      stepsTitle: "Cómo seguimos",
      steps: [
        {
          n: "01",
          title: "Nos cuentas el cuello de botella",
          body: "Qué proceso se te está yendo en seguimiento manual, mensajes repetidos o leads sin contexto.",
        },
        {
          n: "02",
          title: "Definimos el alcance",
          body: "Qué parte del sistema conviene ordenar primero y qué se queda fuera en esta etapa.",
        },
        {
          n: "03",
          title: "Probamos o implementamos",
          body: "Con reglas claras, responsables definidos y evidencia de lo que ocurre en cada paso.",
        },
      ],
      formTitle: "Cuéntanos qué quieres ordenar",
      formDescription:
        "Déjanos tus datos y el contexto mínimo. Tu mensaje entra al CRM con su origen y consentimiento; no se pierde en una bandeja personal.",
      submitLabel: "Enviar solicitud",
      successTitle: "Solicitud recibida",
      successBody:
        "Tu mensaje entró al pipeline con su origen. Te respondemos por correo para revisar el siguiente paso.",
      linksTitle: "Conoce más",
      links: [
        { label: "Hermes · atención y seguimiento con IA", href: "/es/hermes" },
        { label: "Growth · captación, CRM y contenido", href: "/es/growth" },
        { label: "Pandora's Finance", href: "/v3" },
      ],
      faqTitle: "Preguntas frecuentes",
      faq: [
        {
          q: "¿Qué tipo de proyectos o equipos atienden?",
          a: "Equipos y negocios que quieren ordenar atención, captación, seguimiento o contenido. Empezamos por un proceso concreto y definimos el alcance en conversación.",
        },
        {
          q: "¿Tengo que reemplazar mis herramientas actuales?",
          a: "No. Conectamos lo que ya usas o reemplazamos sólo lo que no funciona; el alcance se define en conversación.",
        },
        {
          q: "¿Automatizan todas las decisiones?",
          a: "No. Los agentes responden con conocimiento autorizado y proponen acciones; lo sensible requiere aprobación humana.",
        },
        {
          q: "¿Qué pasa cuando envío mi solicitud?",
          a: "Tu mensaje entra al CRM con su origen y consentimiento. Te respondemos por correo para revisar el siguiente paso.",
        },
      ],
      disclaimer:
        "Pandora's Finance · Sin promesas de resultados ni disponibilidad garantizada; el alcance se define en conversación.",
    },
    en: {
      eyebrow: "Pandora's · Projects and SMBs",
      title: "Your operation does not need more tools.",
      accent: "It needs a system that works together.",
      subtitle:
        "We connect customer attention, capture, follow-up and content with governed agents and a CRM with visible origin. Tell us which bottleneck you want to organize first.",
      bulletsTitle: "What we can organize with you",
      bullets: [
        {
          title: "Attention and follow-up with Hermes",
          body: "Agents that answer with approved business knowledge and ask for human approval on sensitive actions.",
        },
        {
          title: "Capture and operations with Growth",
          body: "CRM and pipeline with visible origin, editorial calendar with approval, consent-based email and reports.",
        },
        {
          title: "A system, not loose pieces",
          body: "We start with one concrete process and connect it to the rest without replacing your team or automating blindly.",
        },
      ],
      stepsTitle: "How we move forward",
      steps: [
        {
          n: "01",
          title: "You tell us the bottleneck",
          body: "Which process is leaking into manual follow-up, repeated messages or leads without context.",
        },
        {
          n: "02",
          title: "We define the scope",
          body: "Which part of the system is worth organizing first and what stays out of this stage.",
        },
        {
          n: "03",
          title: "We test or implement",
          body: "With clear rules, defined owners and evidence of what happens at each step.",
        },
      ],
      formTitle: "Tell us what you want to organize",
      formDescription:
        "Leave your details and minimal context. Your message enters the CRM with its source and consent; nothing gets lost in a personal inbox.",
      submitLabel: "Send request",
      successTitle: "Request received",
      successBody:
        "Your message entered the pipeline with its source. We will reply by email to review the next step.",
      linksTitle: "Learn more",
      links: [
        { label: "Hermes · AI attention and follow-up", href: "/en/hermes" },
        { label: "Growth · capture, CRM and content", href: "/en/growth" },
        { label: "Pandora's Finance", href: "/v3" },
      ],
      faqTitle: "Frequently asked questions",
      faq: [
        {
          q: "What kind of projects or teams do you work with?",
          a: "Teams and businesses that want to organize customer attention, capture, follow-up or content. We start with one concrete process and define scope in conversation.",
        },
        {
          q: "Do I have to replace my current tools?",
          a: "No. We connect what you already use or replace only what is not working; scope is defined in conversation.",
        },
        {
          q: "Do you automate every decision?",
          a: "No. Agents answer with authorized business knowledge and propose actions; sensitive steps require human approval.",
        },
        {
          q: "What happens after I submit my request?",
          a: "Your message enters the CRM with its source and consent. We reply by email to review the next step.",
        },
      ],
      disclaimer:
        "Pandora's Finance · No promises of results or guaranteed availability; scope is defined in conversation.",
    },
  },
  invertir: {
    es: {
      eyebrow: "Pandora's · Acceso a proyectos",
      title: "Los mejores proyectos no esperan",
      accent: "a que los encuentres.",
      subtitle:
        "Pandora's conecta personas interesadas en participar con oportunidades en activos reales y proyectos curados, antes de que lleguen al mercado público. El acceso se abre por fases y con reglas publicadas.",
      bulletsTitle: "Qué encontrarás",
      bullets: [
        {
          title: "Curaduría",
          body: "Cada oportunidad pasa por un proceso de validación antes de abrirse a la plataforma.",
        },
        {
          title: "Reglas visibles",
          body: "Cada fase publica qué se ofrece, a quién y bajo qué condiciones cuando está verificada.",
        },
        {
          title: "Sin promesas",
          body: "No mostramos cifras ni proyectos sin autorización. La participación conlleva riesgos y no garantiza resultados.",
        },
      ],
      stepsTitle: "Cómo funciona",
      steps: [
        {
          n: "01",
          title: "Solicita tu lugar",
          body: "Déjanos tu correo y qué tipo de participación te interesa. Revisamos tu solicitud con el contexto que compartas.",
        },
        {
          n: "02",
          title: "Revisa las condiciones",
          body: "Cada oportunidad publica sus reglas y condiciones cuando está verificada. Nada se decide con una diapositiva.",
        },
        {
          n: "03",
          title: "Participa con reglas claras",
          body: "El acceso se abre por fases y depende de las condiciones publicadas de cada proyecto.",
        },
      ],
      formTitle: "Solicita acceso anticipado",
      formDescription:
        "Tu solicitud entra al flujo de acceso de Pandora's. Te escribimos por correo cuando haya un siguiente paso para tu perfil.",
      submitLabel: "Solicitar acceso",
      successTitle: "Solicitud en revisión",
      successBody:
        "Tu solicitud quedó registrada. No todos avanzan a la siguiente fase; recibirás instrucciones si avanzas.",
      existingTitle: "Ya estás en la lista",
      existingBody:
        "Tu solicitud sigue activa. Revisa tu correo y las instrucciones que te compartamos.",
      linksTitle: "Conoce más",
      links: [
        { label: "Cómo funciona la plataforma", href: "/v3" },
        { label: "Pandora's Finance", href: "/v3" },
      ],
      faqTitle: "Preguntas frecuentes",
      faq: [
        {
          q: "¿Qué significa acceso anticipado?",
          a: "Es la solicitud para revisar oportunidades antes de que lleguen al mercado público. El acceso se abre por fases y con reglas publicadas.",
        },
        {
          q: "¿Pandora's garantiza resultados?",
          a: "No. La participación conlleva riesgos y no garantiza resultados. No mostramos cifras ni proyectos sin autorización.",
        },
        {
          q: "¿Cómo se revisa mi solicitud?",
          a: "Revisamos tu solicitud con el contexto que compartas. No todos avanzan a la siguiente fase; te escribimos por correo si hay un siguiente paso.",
        },
        {
          q: "¿Dónde consulto las condiciones de cada oportunidad?",
          a: "Cada oportunidad publica sus reglas y condiciones cuando está verificada. Nada se decide con una diapositiva.",
        },
      ],
      disclaimer:
        "La información contenida en este sitio es de carácter informativo y no constituye asesoramiento financiero, legal o de inversión. La participación en cualquier proyecto conlleva riesgos. Pandora's Finance no garantiza resultados específicos. El acceso a ciertas funciones puede estar restringido en determinadas jurisdicciones.",
    },
    en: {
      eyebrow: "Pandora's · Access to projects",
      title: "The best projects do not wait",
      accent: "for you to find them.",
      subtitle:
        "Pandora's connects people interested in participating with opportunities in real-world assets and curated projects, before they reach the public market. Access opens in phases with published rules.",
      bulletsTitle: "What you will find",
      bullets: [
        {
          title: "Curation",
          body: "Every opportunity goes through an internal validation process before opening to the platform.",
        },
        {
          title: "Visible rules",
          body: "Each phase publishes what is offered, to whom and under which conditions once verified.",
        },
        {
          title: "No promises",
          body: "We do not show figures or projects without permission. Participation involves risk and does not guarantee results.",
        },
      ],
      stepsTitle: "How it works",
      steps: [
        {
          n: "01",
          title: "Request your place",
          body: "Leave your email and the type of participation you are interested in. We review your request with the context you share.",
        },
        {
          n: "02",
          title: "Review the conditions",
          body: "Each opportunity publishes its rules and conditions once verified. Nothing is decided from a slide.",
        },
        {
          n: "03",
          title: "Participate with clear rules",
          body: "Access opens in phases and depends on the published conditions of each project.",
        },
      ],
      formTitle: "Request early access",
      formDescription:
        "Your request enters Pandora's access flow. We will write to you by email when there is a next step for your profile.",
      submitLabel: "Request access",
      successTitle: "Request under review",
      successBody:
        "Your request has been registered. Not everyone advances to the next phase; you will receive instructions if you do.",
      existingTitle: "You are already on the list",
      existingBody:
        "Your request remains active. Check your email and the instructions we share with you.",
      linksTitle: "Learn more",
      links: [
        { label: "How the platform works", href: "/v3" },
        { label: "Pandora's Finance", href: "/v3" },
      ],
      faqTitle: "Frequently asked questions",
      faq: [
        {
          q: "What does early access mean?",
          a: "It is the request to review opportunities before they reach the public market. Access opens in phases with published rules.",
        },
        {
          q: "Does Pandora's guarantee results?",
          a: "No. Participation involves risk and does not guarantee results. We do not show figures or projects without permission.",
        },
        {
          q: "How is my request reviewed?",
          a: "We review your request with the context you share. Not everyone advances to the next phase; we email you if there is a next step.",
        },
        {
          q: "Where can I read each opportunity's terms?",
          a: "Each opportunity publishes its rules and conditions once verified. Nothing is decided from a slide.",
        },
      ],
      disclaimer:
        "The information on this site is for informational purposes only and does not constitute financial, legal or investment advice. Participation in any project involves risk. Pandora's Finance does not guarantee specific results. Access to certain features may be restricted in some jurisdictions.",
    },
  },
};

export interface SocialHubCopy {
  eyebrow: string;
  title: string;
  subtitle: string;
  cards: Array<{
    motivo: SocialMotivo;
    title: string;
    body: string;
    cta: string;
  }>;
}

export const SOCIAL_HUB_COPY: Record<SocialLocale, SocialHubCopy> = {
  es: {
    eyebrow: "Pandora's · Redes",
    title: "¿Por dónde quieres empezar?",
    subtitle:
      "Elige el camino que mejor describe tu interés. Cada uno tiene su propio formulario conectado al pipeline de Pandora's.",
    cards: [
      {
        motivo: "proyectos",
        title: "Tengo un proyecto o pyme",
        body: "Quiero ordenar atención, captación, seguimiento o contenido con Hermes y Growth.",
        cta: "Hablar de mi proyecto",
      },
      {
        motivo: "invertir",
        title: "Quiero invertir o participar",
        body: "Quiero solicitar acceso a proyectos y oportunidades en activos reales.",
        cta: "Solicitar acceso",
      },
    ],
  },
  en: {
    eyebrow: "Pandora's · Social",
    title: "Where do you want to start?",
    subtitle:
      "Choose the path that best describes your interest. Each one has its own form connected to Pandora's pipeline.",
    cards: [
      {
        motivo: "proyectos",
        title: "I have a project or SMB",
        body: "I want to organize attention, capture, follow-up or content with Hermes and Growth.",
        cta: "Talk about my project",
      },
      {
        motivo: "invertir",
        title: "I want to invest or participate",
        body: "I want to request access to projects and opportunities in real-world assets.",
        cta: "Request access",
      },
    ],
  },
};

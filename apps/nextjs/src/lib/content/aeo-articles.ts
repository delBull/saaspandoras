export type AeoLocale = "es" | "en";

export interface AeoFaqItem {
  q: string;
  a: string;
}

export interface AeoSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface AeoArticle {
  slug: string;
  locale: AeoLocale;
  title: string;
  description: string;
  updatedAt: string;
  readingMinutes: number;
  eyebrow: string;
  intro: string;
  sections: AeoSection[];
  faq: AeoFaqItem[];
  cta: { label: string; href: string };
  disclaimer: string;
}

const ES_AGENTES: AeoArticle = {
  slug: "agentes-ia-autorizacion-humana",
  locale: "es",
  title: "Agentes de IA con autorización humana: qué automatizar y qué nunca",
  description:
    "Qué tareas puede resolver un agente de IA en atención y seguimiento, cuáles deben pasar siempre por autorización humana y cómo medir el resultado sin promesas infladas.",
  updatedAt: "2026-12-18",
  readingMinutes: 4,
  eyebrow: "Pandora's · Aprendizaje",
  intro:
    "Un agente de IA útil no es el que hace todo solo. Es el que atiende rápido con información aprobada, ordena el seguimiento y se detiene antes de tomar una decisión sensible. Esa frontera es la diferencia entre un asistente confiable y un riesgo operativo.",
  sections: [
    {
      heading: "Qué sí conviene automatizar",
      paragraphs: [
        "Automatiza lo repetitivo y de bajo riesgo: responder preguntas frecuentes con información aprobada, calificar intención, capturar datos de contacto, sugerir el siguiente paso y ordenar la conversación por canal o campaña.",
        "El agente puede atender en web, Telegram, correo y API, mantener contexto de la conversación y escalar a una persona cuando falta un dato o la consulta sale del alcance permitido.",
      ],
      bullets: [
        "Respuestas basadas en conocimiento aprobado por el negocio.",
        "Calificación inicial y registro de origen del prospecto.",
        "Borradores de seguimiento y recordatorios internos.",
        "Escalamiento a una persona con el contexto ya resumido.",
      ],
    },
    {
      heading: "Qué nunca debe automatizarse sin autorización",
      paragraphs: [
        "Las acciones con impacto económico, legal o de reputación requieren una persona que autorice: ejecutar pagos, firmar o modificar contratos, enviar comunicaciones masivas, cambiar condiciones comerciales o alterar datos críticos.",
        "En estos casos el agente propone, muestra el contexto y espera aprobación. La autorización debe quedar registrada con responsable, fecha y recurso afectado para poder auditarla después.",
      ],
    },
    {
      heading: "Cómo medir si el agente está funcionando",
      paragraphs: [
        "Mide velocidad de primera respuesta, porcentaje de conversaciones atendidas, calidad de calificación y avance real del pipeline. Un agente que responde mucho pero no deja siguiente paso no está resolviendo el negocio.",
        "Los reportes deben declarar fuente, periodo y límites. Si una métrica no está disponible, se muestra como no disponible; no se rellena con una estimación.",
      ],
    },
    {
      heading: "Cómo empezar sin frenar la operación",
      paragraphs: [
        "Empieza con un canal y un conocimiento acotado. Define qué puede responder, qué debe escalar y quién autoriza. Revisa el resultado de la primera semana y amplía el alcance sólo cuando el seguimiento y la evidencia estén claros.",
        "Pandora's ofrece una prueba de 72 horas de Hermes + Growth, sin tarjeta, para validar el flujo con datos reales de la operación.",
      ],
    },
  ],
  faq: [
    {
      q: "¿Un agente de IA puede cometer errores?",
      a: "Sí. Por eso se limita a conocimiento aprobado, se le pide escalar cuando duda y las acciones sensibles requieren autorización humana explícita.",
    },
    {
      q: "¿Necesito cambiar mis sistemas para empezar?",
      a: "No necesariamente. Puedes iniciar con los canales y la información que ya usas; la integración se amplía conforme al alcance acordado.",
    },
    {
      q: "¿Esto garantiza más ventas?",
      a: "No. Ordena atención y seguimiento para que puedas medir y decidir. Los resultados dependen de tu oferta, equipo y mercado.",
    },
  ],
  cta: { label: "Conocer Hermes", href: "/es/hermes" },
  disclaimer:
    "Actualizado: diciembre 2026. Contenido informativo; no sustituye asesoría legal, fiscal o financiera.",
};

const EN_AGENTES: AeoArticle = {
  slug: "agentes-ia-autorizacion-humana",
  locale: "en",
  title: "AI agents with human authorization: what to automate and what not",
  description:
    "Which tasks an AI agent can handle in customer attention and follow-up, which ones must always wait for human authorization, and how to measure outcomes without inflated promises.",
  updatedAt: "2026-12-18",
  readingMinutes: 4,
  eyebrow: "Pandora's · Learning",
  intro:
    "A useful AI agent is not the one that does everything alone. It answers quickly with approved information, organizes follow-up and stops before making a sensitive decision. That boundary separates a reliable assistant from an operational risk.",
  sections: [
    {
      heading: "What is safe to automate",
      paragraphs: [
        "Automate repetitive, low-risk work: answering common questions with approved information, qualifying intent, capturing contact details, suggesting the next step and organizing conversations by channel or campaign.",
        "An agent can operate on web, Telegram, email and API, keep conversation context and escalate to a person when information is missing or the request falls outside the approved scope.",
      ],
      bullets: [
        "Answers grounded in business-approved knowledge.",
        "Initial qualification and prospect source tracking.",
        "Follow-up drafts and internal reminders.",
        "Escalation to a person with summarized context.",
      ],
    },
    {
      heading: "What must never run without human authorization",
      paragraphs: [
        "Actions with financial, legal or reputational impact require a person to approve: executing payments, signing or changing contracts, sending mass communications, changing commercial terms or altering critical data.",
        "In those cases the agent proposes, shows context and waits for approval. The authorization should record who approved, when and which resource was affected so it can be audited later.",
      ],
    },
    {
      heading: "How to measure whether the agent works",
      paragraphs: [
        "Track first-response time, share of conversations handled, qualification quality and real pipeline progression. An agent that replies a lot but leaves no next step is not solving the business.",
        "Reports should state source, period and limits. When a metric is unavailable, it should be shown as unavailable instead of being filled with an estimate.",
      ],
    },
    {
      heading: "How to start without slowing the operation",
      paragraphs: [
        "Start with one channel and a narrow knowledge scope. Define what it can answer, what it must escalate and who approves. Review the first week and expand only when follow-up and evidence are clear.",
        "Pandora's offers a 72-hour Hermes + Growth trial, no card required, to validate the flow with real operational data.",
      ],
    },
  ],
  faq: [
    {
      q: "Can an AI agent make mistakes?",
      a: "Yes. That is why it is limited to approved knowledge, asked to escalate when unsure, and sensitive actions require explicit human authorization.",
    },
    {
      q: "Do I need to replace my systems to start?",
      a: "Not necessarily. You can start with the channels and information you already use; integrations expand as the agreed scope grows.",
    },
    {
      q: "Does this guarantee more sales?",
      a: "No. It brings order to attention and follow-up so you can measure and decide. Results depend on your offer, team and market.",
    },
  ],
  cta: { label: "Explore Hermes", href: "/en/hermes" },
  disclaimer:
    "Updated: December 2026. Informational content; it does not replace legal, tax or financial advice.",
};

const ES_GROWTH: AeoArticle = {
  slug: "consentimiento-lfpdp-y-atribucion-de-leads",
  locale: "es",
  title: "Consentimiento LFPDPPP y atribución de leads: qué sí es un CRM propio",
  description:
    "Cómo registrar consentimiento y origen de cada lead sin comprar listas ni inflar reportes, y qué debe tener un CRM para ser una fuente confiable de tu operación.",
  updatedAt: "2026-12-18",
  readingMinutes: 4,
  eyebrow: "Pandora's · Aprendizaje",
  intro:
    "Un CRM propio no es una tabla con correos. Es un registro donde cada prospecto tiene origen, consentimiento, responsable y siguiente paso. Sin esas cuatro cosas, el reporte más bonito es sólo una opinión.",
  sections: [
    {
      heading: "Consentimiento: qué debe quedar registrado",
      paragraphs: [
        "Para contactar por correo necesitas consentimiento registrado. Eso implica guardar cuándo lo dio, desde qué fuente, con qué finalidad y cómo puede revocarlo. La baja debe funcionar en un clic y respetarse de inmediato.",
        "No compres listas ni importes contactos sin origen. Si un lead llega sin fuente verificable, se marca como tal; no se le inventa atribución para cuadrar un reporte.",
      ],
      bullets: [
        "Fuente y fecha del consentimiento.",
        "Canal y campaña de entrada cuando existan.",
        "Enlace de baja funcional en cada envío.",
        "Separación entre contacto comercial y comunicaciones opcionales.",
      ],
    },
    {
      heading: "Atribución: qué sí es medir y qué no",
      paragraphs: [
        "La atribución conecta una publicación o campaña con el origen del prospecto. Sirve para decidir dónde invertir tiempo y presupuesto; no para prometer ventas que todavía no ocurrieron.",
        "Mide costo por lead calificado, costo por conversación y avance a la siguiente etapa. Declara qué no se puede medir y evita sumar métricas que provienen de fuentes incompatibles.",
      ],
    },
    {
      heading: "Qué debe tener un CRM operativo",
      paragraphs: [
        "Un CRM útil tiene etapas claras, responsable asignado, próxima acción con fecha y bitácora de cambios. También permite ver qué mensaje recibió cada contacto y desde qué canal llegó.",
        "Cuando el seguimiento está en el mismo sistema que la captura, el equipo deja de depender de la memoria de una persona y el reporte semanal se vuelve verificable.",
      ],
      bullets: [
        "Captura desde web, formularios, API y canales de mensajería.",
        "Pipeline con etapas y siguiente paso obligatorio.",
        "Historial de interacciones y consentimiento.",
        "Reportes por fuente, campaña y periodo.",
      ],
    },
    {
      heading: "Punto de partida",
      paragraphs: [
        "Empieza por un formulario y un canal. Registra consentimiento y origen desde el primer contacto, define quién responde y revisa cada semana qué porcentaje de leads queda sin siguiente paso.",
      ],
    },
  ],
  faq: [
    {
      q: "¿Puedo usar mis leads actuales?",
      a: "Sí. Se importan con origen explícito y sin inventar atribución. Si falta la fuente, queda registrado como no verificada.",
    },
    {
      q: "¿Qué pasa si un contacto pide baja?",
      a: "La baja se registra y se respeta en los siguientes envíos. No se elimina el historial de cumplimiento.",
    },
    {
      q: "¿Un CRM garantiza más ventas?",
      a: "No. Ordena captura, seguimiento y evidencia para que puedas medir y decidir con datos propios.",
    },
  ],
  cta: { label: "Conocer Growth", href: "/es/growth" },
  disclaimer:
    "Actualizado: diciembre 2026. Contenido informativo; no sustituye asesoría legal o de protección de datos.",
};

const EN_GROWTH: AeoArticle = {
  slug: "consentimiento-lfpdp-y-atribucion-de-leads",
  locale: "en",
  title: "Consent and lead attribution: what a real first-party CRM looks like",
  description:
    "How to record consent and source for every lead without buying lists or inflating reports, and what a CRM needs to become a reliable source for your operation.",
  updatedAt: "2026-12-18",
  readingMinutes: 4,
  eyebrow: "Pandora's · Learning",
  intro:
    "A first-party CRM is not a spreadsheet of emails. It is a record where every prospect has a source, consent, owner and next step. Without those four things, even the prettiest report is just an opinion.",
  sections: [
    {
      heading: "Consent: what must be recorded",
      paragraphs: [
        "To contact people by email you need recorded consent. That means storing when they gave it, from which source, for what purpose and how they can revoke it. Unsubscribe must work in one click and be honored immediately.",
        "Do not buy lists or import contacts without a source. If a lead arrives without verifiable attribution, mark it as such; do not invent a source to make a report look balanced.",
      ],
      bullets: [
        "Consent source and timestamp.",
        "Entry channel and campaign when available.",
        "Working one-click unsubscribe in every email.",
        "Separation between transactional and optional marketing communication.",
      ],
    },
    {
      heading: "Attribution: what it is and what it is not",
      paragraphs: [
        "Attribution connects a publication or campaign to where the prospect came from. It helps decide where to spend time and budget; it does not promise sales that have not happened yet.",
        "Track cost per qualified lead, cost per conversation and progression to the next stage. State what cannot be measured and avoid adding metrics from incompatible sources.",
      ],
    },
    {
      heading: "What an operational CRM needs",
      paragraphs: [
        "A useful CRM has clear stages, an assigned owner, a next action with a due date and a change log. It also shows which message each contact received and from which channel it arrived.",
        "When follow-up lives in the same system as capture, the team stops depending on one person's memory and the weekly report becomes verifiable.",
      ],
      bullets: [
        "Capture from web, forms, API and messaging channels.",
        "Pipeline with stages and a required next step.",
        "Interaction and consent history.",
        "Reports by source, campaign and period.",
      ],
    },
    {
      heading: "Starting point",
      paragraphs: [
        "Start with one form and one channel. Record consent and source from first contact, define who responds and review each week what share of leads is left without a next step.",
      ],
    },
  ],
  faq: [
    {
      q: "Can I use my current leads?",
      a: "Yes. They are imported with explicit source and no invented attribution. If the source is missing, it is recorded as unverified.",
    },
    {
      q: "What happens when a contact asks to unsubscribe?",
      a: "The unsubscribe is recorded and honored on subsequent sends. Compliance history is not deleted.",
    },
    {
      q: "Does a CRM guarantee more sales?",
      a: "No. It brings order to capture, follow-up and evidence so you can measure and decide with your own data.",
    },
  ],
  cta: { label: "Explore Growth", href: "/en/growth" },
  disclaimer:
    "Updated: December 2026. Informational content; it does not replace legal or data-protection advice.",
};

export const AEO_ARTICLES: Record<AeoLocale, Record<string, AeoArticle>> = {
  es: {
    [ES_AGENTES.slug]: ES_AGENTES,
    [ES_GROWTH.slug]: ES_GROWTH,
  },
  en: {
    [EN_AGENTES.slug]: EN_AGENTES,
    [EN_GROWTH.slug]: EN_GROWTH,
  },
};

export const AEO_SLUGS = [ES_AGENTES.slug, ES_GROWTH.slug];

export function getAeoArticle(lang: string, slug: string): AeoArticle | null {
  const locale: AeoLocale = lang === "en" ? "en" : "es";
  return AEO_ARTICLES[locale]?.[slug] ?? null;
}

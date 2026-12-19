/**
 * Contenido público de las tres verticales de Pandora's: Hermes, Growth y RWA.
 *
 * Reglas de contenido:
 * - Público-seguro: se comunica QUÉ hacemos y qué recibe el cliente; nunca el
 *   CÓMO interno (arquitectura, scoring, prompts, proveedores, implementación).
 * - Sin promesas de resultados, rendimientos, liquidez ni disponibilidad.
 * - Sin casos de clientes ni cifras de terceros hasta que exista autorización
 *   y evidencia verificada (fase fundadora).
 * - Hermes y Growth forman un solo sistema: se venden juntos en un plan único.
 *   Starter $299/mes, Growth $699/mes, Enterprise a medida (contacto).
 */

export type VerticalKey = "hermes" | "growth" | "rwa";
export type VerticalLocale = "es" | "en";

export interface VerticalPlan {
  name: string;
  price: string;
  period?: string;
  description: string;
  features: string[];
  ctaLabel: string;
  ctaHref: string;
  featured?: boolean;
}

export interface VerticalStep {
  n: string;
  title: string;
  body: string;
}

export interface VerticalCapability {
  title: string;
  body: string;
}

export interface VerticalFaq {
  q: string;
  a: string;
}

export interface VerticalFormCopy {
  title: string;
  description: string;
  interestLabel?: string;
  interestOptions?: string[];
  messageLabel?: string;
  messagePlaceholder?: string;
  submitLabel: string;
  successTitle: string;
  successBody: string;
}

export interface VerticalArticleLink {
  title: string;
  slug: string;
}

export interface VerticalContent {
  key: VerticalKey;
  locale: VerticalLocale;
  eyebrow: string;
  name: string;
  title: string;
  accent: string;
  subtitle: string;
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string };
  proof: string[];
  problemTitle: string;
  problemBody: string;
  problemPoints: string[];
  steps: VerticalStep[];
  ownerTitle: string;
  ownerPoints: string[];
  trustTitle: string;
  trustPoints: string[];
  capabilitiesTitle: string;
  capabilities: VerticalCapability[];
  founderKicker: string;
  founderTitle: string;
  founderBody: string;
  plansKicker: string;
  plansTitle: string;
  plansNote: string;
  plans: VerticalPlan[];
  /** RWA no vende paquetes: pasos de la evaluación por due diligence. */
  dueDiligencePoints?: string[];
  faq: VerticalFaq[];
  form: VerticalFormCopy;
  formRoleOptions: string[];
  readingTitle: string;
  reading: VerticalArticleLink[];
  disclaimer: string;
}

const DASH = "https://dash.pandoras.finance";
const TRIAL_URL = `${DASH}/hermes/experience`;

const AEO_AGENTS = "agentes-ia-autorizacion-humana";
const AEO_CONSENT = "consentimiento-lfpdp-y-atribucion-de-leads";
const AEO_CPL = "costo-por-lead-calificado-sin-inflar-reportes";
const AEO_RWA = "estructuracion-rwa-expediente-gobierno-salida";
const AEO_TRIAL = "prueba-72-horas-hermes-growth";

const UNIFIED_PLANS_ES: VerticalPlan[] = [
  {
    name: "Prueba 72 h",
    price: "$0",
    period: "72 horas",
    description:
      "Evaluación de Pandora's con acceso a Hermes y Growth. Sin tarjeta.",
    features: [
      "Hermes + Growth juntos",
      "Operación aislada por organización",
      "72 horas de acceso",
      "Sin tarjeta",
    ],
    ctaLabel: "Iniciar prueba",
    ctaHref: TRIAL_URL,
  },
  {
    name: "Starter",
    price: "$299",
    period: "USD / mes",
    description:
      "Un solo plan para ordenar captación, atención, seguimiento y medición.",
    features: [
      "Hermes + Growth incluidos",
      "Agente con WebChat y Telegram",
      "CRM y pipeline con origen",
      "Aprobaciones humanas y bitácora",
      "Hasta 1,500 conversaciones/mes",
      "1 proyecto",
    ],
    ctaLabel: "Hablar con el equipo",
    ctaHref: "#contacto",
  },
  {
    name: "Growth",
    price: "$699",
    period: "USD / mes",
    description:
      "Para equipos con más volumen que necesitan analítica, voz y más canales.",
    features: [
      "Todo lo de Starter",
      "Voz y analítica",
      "WhatsApp, correo e Instagram",
      "Multi-proyecto",
      "Acompañamiento de implementación",
    ],
    ctaLabel: "Hablar con el equipo",
    ctaHref: "#contacto",
    featured: true,
  },
  {
    name: "Enterprise",
    price: "A medida",
    description:
      "Para operaciones con varios activos, marcas o requerimientos de seguridad.",
    features: [
      "Multi-agente y multi-activo",
      "Integraciones propias",
      "SLA y revisión de seguridad",
      "Acompañamiento dedicado",
    ],
    ctaLabel: "Hablar con el equipo",
    ctaHref: "#contacto",
  },
];

const UNIFIED_PLANS_EN: VerticalPlan[] = [
  {
    name: "72-hour trial",
    price: "$0",
    period: "72 hours",
    description:
      "A Pandora's evaluation with access to both Hermes and Growth. No card required.",
    features: [
      "Hermes + Growth together",
      "Isolated organization workspace",
      "72 hours of access",
      "No card required",
    ],
    ctaLabel: "Start trial",
    ctaHref: TRIAL_URL,
  },
  {
    name: "Starter",
    price: "$299",
    period: "USD / month",
    description:
      "One plan to organize capture, attention, follow-up and measurement.",
    features: [
      "Hermes + Growth included",
      "Agent with WebChat and Telegram",
      "CRM and pipeline with source tracking",
      "Human approvals and audit log",
      "Up to 1,500 conversations/month",
      "1 project",
    ],
    ctaLabel: "Talk to the team",
    ctaHref: "#contacto",
  },
  {
    name: "Growth",
    price: "$699",
    period: "USD / month",
    description:
      "For higher-volume teams that need analytics, voice and more channels.",
    features: [
      "Everything in Starter",
      "Voice and analytics",
      "WhatsApp, email and Instagram",
      "Multi-project",
      "Implementation support",
    ],
    ctaLabel: "Talk to the team",
    ctaHref: "#contacto",
    featured: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    description:
      "For operations with multiple assets, brands or security requirements.",
    features: [
      "Multi-agent and multi-asset",
      "Custom integrations",
      "SLA and security review",
      "Dedicated support",
    ],
    ctaLabel: "Talk to the team",
    ctaHref: "#contacto",
  },
];

const HERMES_ES: VerticalContent = {
  key: "hermes",
  locale: "es",
  eyebrow: "Pandora's · Hermes",
  name: "Hermes",
  title: "Agentes de IA que atienden, califican y dan seguimiento.",
  accent: "Tú autorizas lo que importa.",
  subtitle:
    "Hermes instala agentes sobre la información aprobada de tu negocio y tus canales de conversación. Responden, ordenan el seguimiento y proponen el siguiente paso. Lo sensible pasa por tu autorización y queda registrado. Hermes y Growth forman un solo sistema: se contratan juntos.",
  primaryCta: { label: "Probar 72 horas gratis", href: TRIAL_URL },
  secondaryCta: { label: "Hablar con el equipo", href: "#contacto" },
  proof: [
    "Prueba de 72 horas (Hermes + Growth), sin tarjeta",
    "Aprobación humana en acciones sensibles",
    "Aislamiento por organización",
    "Web, Telegram, correo y API",
  ],
  problemTitle: "El prospecto escribe. Y nadie sabe quién sigue.",
  problemBody:
    "No faltan herramientas. La conversación vive en un chat personal, el seguimiento en una libreta y la decisión importante en la cabeza de una persona.",
  problemPoints: [
    "El mensaje llega de noche y se enfría antes de la mañana.",
    "Nadie recuerda qué publicación trajo a ese prospecto.",
    "Cuando alguien pide información sensible, no queda claro quién autorizó.",
    "El conocimiento del negocio está repartido entre documentos y personas.",
  ],
  steps: [
    {
      n: "01",
      title: "Captura",
      body: "Formularios, web, Telegram, correo y API entran al mismo lugar, con su origen.",
    },
    {
      n: "02",
      title: "Atiende y califica",
      body: "El agente responde con el conocimiento aprobado de tu negocio y detecta intención.",
    },
    {
      n: "03",
      title: "Pide autorización",
      body: "Las acciones sensibles esperan tu visto bueno en el portal o en Telegram.",
    },
    {
      n: "04",
      title: "Ejecuta y registra",
      body: "Se envía o se agenda. Queda fuente, etapa, responsable y próximo paso.",
    },
  ],
  ownerTitle: "Para el dueño del negocio",
  ownerPoints: [
    "Tu operación responde sin depender de que alguien esté conectado.",
    "Cada prospecto tiene dueño, origen y siguiente paso.",
    "Ves qué se propuso, quién lo autorizó y qué ocurrió.",
    "No necesitas entender la arquitectura para usarlo.",
  ],
  trustTitle: "Confianza que se puede verificar",
  trustPoints: [
    "Cada acción sensible requiere autorización explícita y queda registrada.",
    "Los permisos y el acceso se evalúan en servidor por rol y organización.",
    "Solo el conocimiento aprobado alimenta al agente; lo que falta se escala.",
    "El historial de decisiones y autorizaciones se puede revisar y auditar.",
    "Tu operación y tus datos quedan bajo tu control.",
  ],
  capabilitiesTitle: "Lo que instala Hermes",
  capabilities: [
    {
      title: "Atención y seguimiento",
      body: "Un agente que responde en tus canales y ordena la conversación con su origen.",
    },
    {
      title: "Conocimiento aprobado",
      body: "Tu información aprobada en un solo lugar. Lo que no está aprobado no se inventa: se escala.",
    },
    {
      title: "Aprobaciones y evidencia",
      body: "Cola de aprobaciones, responsable y fecha en cada acción, con bitácora de auditoría.",
    },
    {
      title: "Canales conectados",
      body: "WebChat, Telegram, correo y API. Un solo motor para la conversación y el seguimiento.",
    },
    {
      title: "Portal para tu equipo",
      body: "Una consola para ver conversaciones, aprobar, revisar conocimiento y seguir la operación.",
    },
    {
      title: "Conexión con tu negocio",
      body: "Integraciones por API y webhooks documentados, y Deal Rooms para conectar lo que ya usas.",
    },
  ],
  founderKicker: "Fase fundadora",
  founderTitle: "Estamos documentando los primeros casos.",
  founderBody:
    "La fase fundadora abre los primeros permisos, gastos y casos piloto. Cuando un cliente lo autorice y los datos estén verificados, publicaremos evidencia con cifras y fecha. No inventamos testimonios, logos ni resultados.",
  plansKicker: "Planes",
  plansTitle: "Hermes y Growth van juntos.",
  plansNote:
    "Hermes y Growth son un solo sistema: Hermes atiende y Growth captura, ordena y mide. No se venden por separado. La prueba de 72 horas es gratis, sin tarjeta, y después eliges un plan único: Starter, Growth o Enterprise definido con el equipo.",
  plans: UNIFIED_PLANS_ES,
  faq: [
    {
      q: "¿Puedo contratar Hermes sin Growth?",
      a: "No. Hermes y Growth forman un solo sistema y un solo plan: Hermes atiende y da seguimiento; Growth captura con origen, ordena el pipeline y mide. Starter incluye ambos a $299/mes; Growth amplía a $699/mes; Enterprise se define con el equipo.",
    },
    {
      q: "¿Necesito un equipo técnico para operarlo?",
      a: "No. El día a día se opera desde el portal y Telegram. Si tu equipo técnico quiere revisar integración, hay API y webhooks documentados.",
    },
    {
      q: "¿Qué usa el agente para responder?",
      a: "Solo el conocimiento que tú apruebas y el contexto autorizado de la conversación. Si algo no está en el conocimiento aprobado, el agente no lo inventa: lo escala.",
    },
    {
      q: "¿Puede enviar correos o publicar solo?",
      a: "Propone. Las acciones sensibles esperan una autorización explícita y quedan registradas con responsable, fecha y recurso.",
    },
    {
      q: "¿Qué incluye Enterprise?",
      a: "Se define en conversación: multi-agente, varios activos o marcas, integraciones propias, SLA, revisión de seguridad y acompañamiento dedicado. Escríbenos desde el formulario o por WhatsApp.",
    },
    {
      q: "¿Qué no hace Hermes?",
      a: "No reemplaza a tu equipo ni toma decisiones de negocio por ti. No garantiza resultados ni sustituye asesoría legal o fiscal.",
    },
  ],
  form: {
    title: "Hablemos de tu operación.",
    description:
      "Cuéntanos dónde se te están escapando los prospectos o qué te gustaría ordenar primero. Te respondemos con un siguiente paso concreto.",
    interestLabel: "¿Dónde quieres empezar?",
    interestOptions: [
      "Atención y seguimiento",
      "Calificación de prospectos",
      "Conocimiento y aprobaciones",
      "No estoy seguro todavía",
    ],
    messageLabel: "Contexto (opcional)",
    messagePlaceholder: "Ej. recibimos 150 mensajes al mes entre web y Telegram.",
    submitLabel: "Solicitar conversación",
    successTitle: "Recibimos tu mensaje.",
    successBody:
      "Te escribiremos al correo que dejaste con un siguiente paso concreto. Si quieres acelerar, puedes escribirnos por WhatsApp o iniciar la prueba de 72 horas desde el portal.",
  },
  formRoleOptions: ["Fundador / Dirección", "Ventas", "Tecnología", "Operaciones", "Otro"],
  readingTitle: "Sigue leyendo",
  reading: [
    { title: "Agentes de IA con autorización humana: qué automatizar y qué nunca", slug: AEO_AGENTS },
    { title: "Prueba de 72 horas de Hermes + Growth: qué revisar antes de decidir", slug: AEO_TRIAL },
  ],
  disclaimer:
    "Pandora's es infraestructura tecnológica. No sustituye asesoría legal, fiscal ni financiera y no garantiza resultados de negocio.",
};

const HERMES_EN: VerticalContent = {
  key: "hermes",
  locale: "en",
  eyebrow: "Pandora's · Hermes",
  name: "Hermes",
  title: "AI agents that answer, qualify and follow up.",
  accent: "You authorize what matters.",
  subtitle:
    "Hermes installs agents on your business's approved knowledge and conversation channels. They answer, organize follow-up and propose the next step. Sensitive actions wait for your authorization and are recorded. Hermes and Growth are one system: they are contracted together.",
  primaryCta: { label: "Try 72 hours free", href: TRIAL_URL },
  secondaryCta: { label: "Talk to the team", href: "#contacto" },
  proof: [
    "72-hour trial (Hermes + Growth), no card required",
    "Human approval on sensitive actions",
    "Organization-level isolation",
    "Web, Telegram, email and API",
  ],
  problemTitle: "The prospect writes. And nobody knows who follows up.",
  problemBody:
    "Tools are not the problem. The conversation lives in a personal chat, follow-up lives in a notebook, and the important decision lives in one person's head.",
  problemPoints: [
    "The message arrives at night and cools down before morning.",
    "Nobody remembers which publication brought that prospect in.",
    "When someone asks for sensitive information, it is unclear who authorized it.",
    "Business knowledge is scattered across documents and people.",
  ],
  steps: [
    {
      n: "01",
      title: "Capture",
      body: "Forms, web, Telegram, email and API flow into one place, with their source.",
    },
    {
      n: "02",
      title: "Answer and qualify",
      body: "The agent answers with your approved business knowledge and detects intent.",
    },
    {
      n: "03",
      title: "Ask for authorization",
      body: "Sensitive actions wait for your approval in the portal or on Telegram.",
    },
    {
      n: "04",
      title: "Execute and record",
      body: "It sends or schedules. Source, stage, owner and next step are recorded.",
    },
  ],
  ownerTitle: "For the business owner",
  ownerPoints: [
    "Your operation answers without depending on someone being online.",
    "Every prospect has an owner, a source and a next step.",
    "You see what was proposed, who authorized it and what happened.",
    "You do not need to understand the architecture to use it.",
  ],
  trustTitle: "Trust you can verify",
  trustPoints: [
    "Every sensitive action requires explicit authorization and is recorded.",
    "Permissions and access are evaluated server-side by role and organization.",
    "Only approved knowledge feeds the agent; gaps are escalated, not invented.",
    "The history of decisions and authorizations can be reviewed and audited.",
    "Your operation and your data remain under your control.",
  ],
  capabilitiesTitle: "What Hermes installs",
  capabilities: [
    {
      title: "Attention and follow-up",
      body: "An agent that answers on your channels and organizes the conversation with its source.",
    },
    {
      title: "Approved knowledge",
      body: "Your approved information in one place. What is not approved is not invented: it is escalated.",
    },
    {
      title: "Approvals and evidence",
      body: "Approval queue, owner and date on every action, with an audit log.",
    },
    {
      title: "Connected channels",
      body: "WebChat, Telegram, email and API. One engine for conversation and follow-up.",
    },
    {
      title: "Portal for your team",
      body: "A console to view conversations, approve, review knowledge and track the operation.",
    },
    {
      title: "Connects to your business",
      body: "API and documented webhooks, plus Deal Rooms to connect what you already use.",
    },
  ],
  founderKicker: "Founder phase",
  founderTitle: "We are documenting the first cases.",
  founderBody:
    "The founder phase opens the first permits, expenses and pilot cases. When a client authorizes it and the data is verified, we will publish evidence with figures and dates. We do not invent testimonials, logos or results.",
  plansKicker: "Plans",
  plansTitle: "Hermes and Growth go together.",
  plansNote:
    "Hermes and Growth are one system: Hermes answers and follows up; Growth captures with source tracking, organizes the pipeline and measures. They are not sold separately. The 72-hour trial is free, no card required; after that you choose one plan: Starter, Growth or a custom Enterprise plan.",
  plans: UNIFIED_PLANS_EN,
  faq: [
    {
      q: "Can I buy Hermes without Growth?",
      a: "No. Hermes and Growth are one system and one plan: Hermes answers and follows up; Growth captures with source tracking, organizes the pipeline and measures. Starter includes both at $299/month; Growth expands to $699/month; Enterprise is defined with the team.",
    },
    {
      q: "Do I need a technical team to run it?",
      a: "No. Day-to-day work happens from the portal and Telegram. If your technical team wants to review integrations, API and webhooks are documented.",
    },
    {
      q: "What does the agent use to answer?",
      a: "Only the knowledge you approve and the authorized context of the conversation. If something is not in the approved knowledge, the agent does not invent it: it escalates.",
    },
    {
      q: "Can it send emails or publish on its own?",
      a: "It proposes. Sensitive actions wait for explicit authorization and are recorded with owner, date and resource.",
    },
    {
      q: "What does Enterprise include?",
      a: "Defined in conversation: multi-agent, multiple assets or brands, custom integrations, SLA, security review and dedicated support. Write to us from the form or via WhatsApp.",
    },
    {
      q: "What does Hermes not do?",
      a: "It does not replace your team or make business decisions for you. It does not guarantee results or replace legal or tax advice.",
    },
  ],
  form: {
    title: "Let's talk about your operation.",
    description:
      "Tell us where prospects are slipping away or what you would like to organize first. We will reply with a concrete next step.",
    interestLabel: "Where do you want to start?",
    interestOptions: [
      "Attention and follow-up",
      "Prospect qualification",
      "Knowledge and approvals",
      "I'm not sure yet",
    ],
    messageLabel: "Context (optional)",
    messagePlaceholder: "E.g. we receive 150 messages a month across web and Telegram.",
    submitLabel: "Request a conversation",
    successTitle: "We received your message.",
    successBody:
      "We will write to the email you left with a concrete next step. To move faster, message us on WhatsApp or start the 72-hour trial from the portal.",
  },
  formRoleOptions: ["Founder / Leadership", "Sales", "Technology", "Operations", "Other"],
  readingTitle: "Keep reading",
  reading: [
    { title: "AI agents with human authorization: what to automate and what not", slug: AEO_AGENTS },
    { title: "Hermes + Growth 72-hour trial: what to review before deciding", slug: AEO_TRIAL },
  ],
  disclaimer:
    "Pandora's is technology infrastructure. It does not replace legal, tax or financial advice and does not guarantee business results.",
};

const GROWTH_ES: VerticalContent = {
  key: "growth",
  locale: "es",
  eyebrow: "Pandora's · Growth",
  name: "Growth",
  title: "Cada prospecto con origen, dueño y próximo paso.",
  accent: "Sin hojas de cálculo en medio.",
  subtitle:
    "Growth reúne captura, CRM, contenido, correo, calendario y reportes en una sola operación. Cada lead sabe de dónde vino; cada etapa tiene responsable; cada número tiene fuente. Growth y Hermes forman un solo sistema: se contratan juntos.",
  primaryCta: { label: "Probar 72 horas gratis", href: TRIAL_URL },
  secondaryCta: { label: "Hablar con el equipo", href: "#contacto" },
  proof: [
    "Prueba de 72 horas (Hermes + Growth), sin tarjeta",
    "Atribución por publicación",
    "Aprobación antes de publicar o enviar",
    "Reportes con fuente visible",
  ],
  problemTitle: "Tienes prospectos, pero no tienes un sistema.",
  problemBody:
    "El negocio se opera entre WhatsApp, Excel, un Drive y la memoria de dos personas. Cada publicación se explica distinto y cada seguimiento depende de que alguien se acuerde.",
  problemPoints: [
    "El lead entra por varios lados y termina sin origen.",
    "Nadie sabe quién lo atendió ni cuándo toca el siguiente toque.",
    "El contenido se aprueba por mensaje y se publica cuando se puede.",
    "Los reportes se arman a mano y cambian según quién los prepare.",
  ],
  steps: [
    {
      n: "01",
      title: "Captura con origen",
      body: "Enlaces etiquetados, formularios, API y consentimiento entran al mismo registro.",
    },
    {
      n: "02",
      title: "CRM y pipeline",
      body: "Etapas claras, responsable asignado, próxima acción y fecha. Nada queda en el aire.",
    },
    {
      n: "03",
      title: "Contenido y seguimiento",
      body: "Calendario editorial con aprobación por lote y correos con consentimiento y baja en un clic.",
    },
    {
      n: "04",
      title: "Reportes con fuente",
      body: "Lo que se puede medir se muestra con su fuente. Lo que falta se dice: no se rellena con un cero.",
    },
  ],
  ownerTitle: "Para el dueño del negocio",
  ownerPoints: [
    "Sabes qué publicación trae clientes y cuál no.",
    "Tu equipo sabe qué toca hoy y a quién escribirle.",
    "Publicas y envías con aprobación, sin perder velocidad.",
    "Los reportes se leen en minutos, no se arman a mano.",
  ],
  trustTitle: "Confianza que se puede verificar",
  trustPoints: [
    "Cada contacto tiene consentimiento registrado, fuente y baja funcional.",
    "Los permisos se evalúan en servidor por rol y organización.",
    "Los reintentos no duplican correos ni registros.",
    "Cada reporte declara su fuente, periodo y límites.",
    "Tu operación y tus datos quedan bajo tu control.",
  ],
  capabilitiesTitle: "Lo que ordena Growth",
  capabilities: [
    {
      title: "Captura y atribución",
      body: "Formularios, enlaces con código, UTMs y consentimiento en una sola cadena de origen.",
    },
    {
      title: "Pipeline y CRM",
      body: "Oportunidades por etapa, responsable, próxima acción y valor estimado separado del ingreso cerrado.",
    },
    {
      title: "Calendario editorial",
      body: "Planificación por día y canal, con aprobación por lote antes de que algo salga.",
    },
    {
      title: "Correo y secuencias",
      body: "Programas de email con consentimiento, baja en un clic y envíos sin duplicados.",
    },
    {
      title: "Portal y aprobaciones",
      body: "Un espacio para que el equipo vea, apruebe y revise sin perderse en el chat.",
    },
    {
      title: "Reportes e integraciones",
      body: "Métricas con origen y fecha, exportables, con API y webhooks documentados para tus sistemas.",
    },
  ],
  founderKicker: "Fase fundadora",
  founderTitle: "Estamos documentando los primeros casos.",
  founderBody:
    "La fase fundadora abre los primeros permisos, gastos y casos piloto. Cuando un cliente lo autorice y los datos estén verificados, publicaremos evidencia con cifras y fecha. No inventamos testimonios, logos ni resultados.",
  plansKicker: "Planes",
  plansTitle: "Hermes y Growth van juntos.",
  plansNote:
    "Hermes y Growth son un solo sistema: Hermes atiende y Growth captura, ordena y mide. No se venden por separado. La prueba de 72 horas es gratis, sin tarjeta, y después eliges un plan único: Starter, Growth o Enterprise definido con el equipo.",
  plans: UNIFIED_PLANS_ES,
  faq: [
    {
      q: "¿Puedo contratar Growth sin Hermes?",
      a: "No. Hermes y Growth forman un solo sistema y un solo plan: Hermes atiende y da seguimiento; Growth captura con origen, ordena el pipeline y mide. Starter incluye ambos a $299/mes; Growth amplía a $699/mes; Enterprise se define con el equipo.",
    },
    {
      q: "¿La prueba de 72 horas es solo para Hermes?",
      a: "No. La prueba de 72 horas es la prueba general de Pandora's para Hermes y Growth: crea un espacio de evaluación con acceso a ambas capacidades. RWA no tiene prueba automática; se trabaja por evaluación de due diligence.",
    },
    {
      q: "¿Puedo migrar mis leads actuales?",
      a: "Sí. La importación se hace con origen explícito y sin inventar atribución. Si un lead llega sin fuente, queda marcado como tal.",
    },
    {
      q: "¿Growth publica solo en redes?",
      a: "Growth prepara, calendaria y agenda. La publicación sale solo cuando una persona aprueba el lote y la integración de la red lo permite.",
    },
    {
      q: "¿Qué diferencia hay con un CRM tradicional?",
      a: "Un CRM guarda contactos. Growth conecta captura, contenido, aprobaciones, correo y reportes en una misma operación con origen y evidencia.",
    },
    {
      q: "¿Cómo se protegen los correos y el consentimiento?",
      a: "Cada envío exige consentimiento registrado e incluye baja en un clic. Si falta la configuración de baja, no se envía.",
    },
    {
      q: "¿Growth garantiza más ventas?",
      a: "No. Ordena la operación para que puedas medir y decidir. Los resultados dependen de tu oferta, tu equipo y tu mercado.",
    },
  ],
  form: {
    title: "Ordenemos tu operación.",
    description:
      "Cuéntanos qué canal te trae más prospectos y qué parte del seguimiento se te está yendo de las manos. Te respondemos con un siguiente paso concreto.",
    interestLabel: "¿Qué quieres ordenar primero?",
    interestOptions: [
      "CRM y pipeline",
      "Captura y atribución",
      "Contenido y calendario",
      "Correo y seguimiento",
      "No estoy seguro todavía",
    ],
    messageLabel: "Contexto (opcional)",
    messagePlaceholder: "Ej. recibimos leads de Instagram y WhatsApp, hoy todo está en Excel.",
    submitLabel: "Solicitar conversación",
    successTitle: "Recibimos tu mensaje.",
    successBody:
      "Te escribiremos al correo que dejaste con un siguiente paso concreto. Si quieres acelerar, puedes escribirnos por WhatsApp o iniciar la prueba de 72 horas desde el portal.",
  },
  formRoleOptions: ["Fundador / Dirección", "Marketing", "Ventas", "Tecnología", "Operaciones", "Otro"],
  readingTitle: "Sigue leyendo",
  reading: [
    {
      title: "Consentimiento LFPDPPP y atribución de leads: qué sí es un CRM propio",
      slug: AEO_CONSENT,
    },
    {
      title: "Cómo medir el costo por lead calificado sin inflar reportes",
      slug: AEO_CPL,
    },
  ],
  disclaimer:
    "Pandora's es infraestructura tecnológica. No sustituye asesoría legal, fiscal ni financiera y no garantiza resultados de negocio.",
};

const GROWTH_EN: VerticalContent = {
  key: "growth",
  locale: "en",
  eyebrow: "Pandora's · Growth",
  name: "Growth",
  title: "Every prospect with a source, an owner and a next step.",
  accent: "No spreadsheets in between.",
  subtitle:
    "Growth brings capture, CRM, content, email, calendar and reporting into one operation. Every lead knows where it came from; every stage has an owner; every number has a source. Growth and Hermes are one system: they are contracted together.",
  primaryCta: { label: "Try 72 hours free", href: TRIAL_URL },
  secondaryCta: { label: "Talk to the team", href: "#contacto" },
  proof: [
    "72-hour trial (Hermes + Growth), no card required",
    "Attribution by publication",
    "Approval before publishing or sending",
    "Reports with visible source",
  ],
  problemTitle: "You have prospects, but you do not have a system.",
  problemBody:
    "The business runs across WhatsApp, Excel, a Drive folder and two people's memory. Every publication is explained differently and every follow-up depends on someone remembering.",
  problemPoints: [
    "Leads come in from several places and end up without a source.",
    "Nobody knows who handled them or when the next touch is due.",
    "Content is approved by chat message and published whenever possible.",
    "Reports are assembled by hand and change depending on who prepares them.",
  ],
  steps: [
    {
      n: "01",
      title: "Capture with source",
      body: "Tagged links, forms, API and consent enter the same record.",
    },
    {
      n: "02",
      title: "CRM and pipeline",
      body: "Clear stages, assigned owner, next action and date. Nothing is left hanging.",
    },
    {
      n: "03",
      title: "Content and follow-up",
      body: "Editorial calendar with batch approval and email with consent and one-click unsubscribe.",
    },
    {
      n: "04",
      title: "Reports with source",
      body: "What can be measured is shown with its source. What is missing is stated: it is not filled with a zero.",
    },
  ],
  ownerTitle: "For the business owner",
  ownerPoints: [
    "You know which publication brings clients and which one does not.",
    "Your team knows what is due today and who to write to.",
    "You publish and send with approval, without losing speed.",
    "Reports are read in minutes, not assembled by hand.",
  ],
  trustTitle: "Trust you can verify",
  trustPoints: [
    "Every contact has recorded consent, a source and a working unsubscribe link.",
    "Permissions are evaluated server-side by role and organization.",
    "Retries do not duplicate emails or records.",
    "Every report states its source, period and limits.",
    "Your operation and your data remain under your control.",
  ],
  capabilitiesTitle: "What Growth organizes",
  capabilities: [
    {
      title: "Capture and attribution",
      body: "Forms, coded links, UTMs and consent in a single source chain.",
    },
    {
      title: "Pipeline and CRM",
      body: "Opportunities by stage, owner, next action and estimated value separated from closed revenue.",
    },
    {
      title: "Editorial calendar",
      body: "Planning by day and channel, with batch approval before anything goes out.",
    },
    {
      title: "Email and sequences",
      body: "Email programs with consent, one-click unsubscribe and duplicate-free sends.",
    },
    {
      title: "Portal and approvals",
      body: "A space for the team to see, approve and review without getting lost in chat.",
    },
    {
      title: "Reports and integrations",
      body: "Metrics with source and date, exportable, with documented API and webhooks for your systems.",
    },
  ],
  founderKicker: "Founder phase",
  founderTitle: "We are documenting the first cases.",
  founderBody:
    "The founder phase opens the first permits, expenses and pilot cases. When a client authorizes it and the data is verified, we will publish evidence with figures and dates. We do not invent testimonials, logos or results.",
  plansKicker: "Plans",
  plansTitle: "Hermes and Growth go together.",
  plansNote:
    "Hermes and Growth are one system: Hermes answers and follows up; Growth captures with source tracking, organizes the pipeline and measures. They are not sold separately. The 72-hour trial is free, no card required; after that you choose one plan: Starter, Growth or a custom Enterprise plan.",
  plans: UNIFIED_PLANS_EN,
  faq: [
    {
      q: "Can I buy Growth without Hermes?",
      a: "No. Hermes and Growth are one system and one plan: Hermes answers and follows up; Growth captures with source tracking, organizes the pipeline and measures. Starter includes both at $299/month; Growth expands to $699/month; Enterprise is defined with the team.",
    },
    {
      q: "Is the 72-hour trial only for Hermes?",
      a: "No. The 72-hour trial is Pandora's general trial for Hermes and Growth: it creates an evaluation workspace with access to both capabilities. RWA does not have an automatic trial; it starts with a due diligence evaluation.",
    },
    {
      q: "Can I migrate my current leads?",
      a: "Yes. Import happens with explicit source and no invented attribution. If a lead arrives without a source, it is marked as such.",
    },
    {
      q: "Does Growth publish on social media by itself?",
      a: "Growth prepares, schedules and queues. Publishing happens only when a person approves the batch and the network integration allows it.",
    },
    {
      q: "How is this different from a traditional CRM?",
      a: "A CRM stores contacts. Growth connects capture, content, approvals, email and reports in one operation with source and evidence.",
    },
    {
      q: "How are emails and consent protected?",
      a: "Every send requires recorded consent and includes a one-click unsubscribe link. If unsubscribe configuration is missing, nothing is sent.",
    },
    {
      q: "Does Growth guarantee more sales?",
      a: "No. It organizes the operation so you can measure and decide. Results depend on your offer, your team and your market.",
    },
  ],
  form: {
    title: "Let's organize your operation.",
    description:
      "Tell us which channel brings the most prospects and which part of follow-up is slipping away. We will reply with a concrete next step.",
    interestLabel: "What do you want to organize first?",
    interestOptions: [
      "CRM and pipeline",
      "Capture and attribution",
      "Content and calendar",
      "Email and follow-up",
      "I'm not sure yet",
    ],
    messageLabel: "Context (optional)",
    messagePlaceholder: "E.g. we get leads from Instagram and WhatsApp; today everything lives in Excel.",
    submitLabel: "Request a conversation",
    successTitle: "We received your message.",
    successBody:
      "We will write to the email you left with a concrete next step. To move faster, message us on WhatsApp or start the 72-hour trial from the portal.",
  },
  formRoleOptions: ["Founder / Leadership", "Marketing", "Sales", "Technology", "Operations", "Other"],
  readingTitle: "Keep reading",
  reading: [
    {
      title: "Consent and lead attribution: what a real first-party CRM looks like",
      slug: AEO_CONSENT,
    },
    {
      title: "How to measure cost per qualified lead without inflating reports",
      slug: AEO_CPL,
    },
  ],
  disclaimer:
    "Pandora's is technology infrastructure. It does not replace legal, tax or financial advice and does not guarantee business results.",
};

const RWA_ES: VerticalContent = {
  key: "rwa",
  locale: "es",
  eyebrow: "Pandora's · RWA",
  name: "RWA",
  title: "Tu activo es real.",
  accent: "Ahora demuéstralo.",
  subtitle:
    "Deja de vender la idea con un deck bonito. El capital no se mueve por entusiasmo: se mueve por evidencia. Entra a due diligence, abre tus números y deja que los documentos hablen. Si tu activo aguanta, construimos la estructura. Si no, te lo decimos derecho.",
  primaryCta: { label: "Aplicar a due diligence", href: "/es/rwa/aplicar" },
  secondaryCta: { label: "Ver cómo opera", href: "#como-opera" },
  proof: [
    "Due diligence antes de estructura",
    "Deal Room con NDA y evidencia",
    "Sin paquetes ni precios públicos",
    "Decisión clara: sí, no o qué falta",
  ],
  problemTitle: "Tu activo no es el problema. La falta de evidencia sí.",
  problemBody:
    "Puedes tener el mejor inmueble de la zona. Pero si tu expediente vive en WhatsApp, tus números no cuadran y nadie sabe cómo se sale, el capital se va y la confianza también. El mercado no premia promesas: premia pruebas. Y mientras sigues ordenando el desorden, el capital se va con quien sí puede demostrar.",
  problemPoints: [
    "El inversionista pregunta “¿dónde está el documento?” y no hay respuesta.",
    "Cada socio tiene una versión distinta de los números.",
    "La salida no está escrita; se discute cuando ya hay fuego.",
    "El activo parece bueno, pero no se puede auditar en diez minutos.",
  ],
  steps: [
    {
      n: "01",
      title: "Diagnóstico sin maquillaje",
      body: "Miramos el activo, el objetivo, los números y los límites. Sin aplausos automáticos.",
    },
    {
      n: "02",
      title: "Due diligence real",
      body: "Documentos, estructura, riesgos, responsables y salida. Si falta algo, se dice.",
    },
    {
      n: "03",
      title: "Deal Room",
      body: "Si califica, abrimos Deal Room con NDA, documentos, firma y accesos por perfil.",
    },
    {
      n: "04",
      title: "Operación con evidencia",
      body: "Registro, portal para titulares, cobros, reportes y trazabilidad continua.",
    },
  ],
  ownerTitle: "Para el dueño que quiere dejar de improvisar",
  ownerPoints: [
    "Ordenas el activo antes de salir a buscar capital.",
    "El titular ve el mismo expediente que tú, con acceso por perfil.",
    "Cada acuerdo queda firmado y con evidencia.",
    "La salida se escribe antes de entrar, no cuando urge.",
  ],
  trustTitle: "La confianza se demuestra, no se pide",
  trustPoints: [
    "Cada acuerdo queda firmado con evidencia verificable y fecha.",
    "Los accesos se definen por perfil: cada parte ve lo que le corresponde.",
    "El expediente documental se puede revisar de punta a punta.",
    "El procedimiento de salida queda escrito antes de entrar.",
    "La operación y los datos quedan bajo control del dueño del activo.",
  ],
  capabilitiesTitle: "Lo que construimos cuando el activo pasa la prueba",
  capabilities: [
    {
      title: "Estructuración del instrumento",
      body: "Derechos, condiciones, cronograma y reglas de gobierno en un solo documento legible.",
    },
    {
      title: "Deal Room privado",
      body: "NDA, documentos, accesos por perfil y seguimiento de cada contraparte.",
    },
    {
      title: "Firma y evidencia",
      body: "Firma electrónica con sello de tiempo y evidencia verificable.",
    },
    {
      title: "Registro y titulares",
      body: "Registro de participaciones y portal para que cada titular consulte su posición.",
    },
    {
      title: "Cobros y tesorería",
      body: "Flujos de cobro con conciliación y evidencia.",
    },
    {
      title: "Portal de titulares",
      body: "Estado de la operación, participación, documentos y reportes en un solo lugar.",
    },
  ],
  founderKicker: "Fase fundadora",
  founderTitle: "Estamos documentando los primeros casos.",
  founderBody:
    "La fase fundadora abre los primeros permisos, gastos y casos piloto. Cuando un cliente lo autorice y los datos estén verificados, publicaremos evidencia con cifras y fecha. No inventamos testimonios, logos ni resultados.",
  plansKicker: "Due diligence",
  plansTitle: "No vendemos paquetes. Si tu activo no pasa due diligence, no hay trato.",
  plansNote:
    "Aquí no compras una membresía ni un plan de tres niveles. Aplicas, revisamos el activo, los documentos, la estructura, los riesgos y la salida. Si califica, definimos alcance y condiciones por escrito. Si no, te lo decimos derecho.",
  plans: [],
  dueDiligencePoints: [
    "Revisamos el activo, su documentación y sus números",
    "Estructura, derechos, responsables y riesgos",
    "Procedimiento de salida escrito antes de entrar",
    "Alcance y condiciones por escrito solo si califica",
  ],
  faq: [
    {
      q: "¿Qué es tokenizar un activo real?",
      a: "Es representar digitalmente los derechos sobre un activo —inmueble, proyecto o fondo— con reglas escritas, registro y trazabilidad. La tokenización no cambia por sí sola la naturaleza del activo ni sustituye la revisión legal.",
    },
    {
      q: "¿Pandora's es asesor legal o financiero?",
      a: "No. Pandora's aporta la infraestructura tecnológica. Cada estructura requiere revisión legal y fiscal independiente antes de salir a cualquier mercado.",
    },
    {
      q: "¿Esto garantiza liquidez o resultados?",
      a: "No prometemos liquidez ni resultados. Lo que hacemos es escribir el procedimiento de salida, quién firma y bajo qué condiciones queda registrado.",
    },
    {
      q: "¿Qué necesita un proyecto para empezar?",
      a: "Un activo identificable, documentación básica y claridad sobre qué derecho se quiere estructurar. En la evaluación de due diligence vemos qué falta y si tiene sentido avanzar.",
    },
    {
      q: "¿Puedo usar solo el Deal Room sin tokenizar?",
      a: "Sí, según el alcance. Puedes empezar ordenando documentos, NDA, firma y acceso a inversionistas, y decidir después si necesitas el registro digital.",
    },
    {
      q: "¿Cómo se define el alcance y el costo?",
      a: "Cada proyecto se evalúa por due diligence antes de definir alcance y condiciones. No hay paquetes cerrados ni precios públicos para RWA; si el proyecto califica, el alcance, responsables, tiempos y modelo de colaboración se acuerdan por escrito.",
    },
  ],
  form: {
    title: "¿Prefieres preguntar antes de aplicar?",
    description:
      "Si tienes una duda puntual, escríbenos aquí. Si ya sabes que tu activo va en serio, ve directo a la aplicación de due diligence y ábrelo completo.",
    interestLabel: "¿Qué tipo de activo es?",
    interestOptions: [
      "Inmobiliario en operación",
      "Proyecto en desarrollo",
      "Fondo o vehículo existente",
      "Otro",
    ],
    messageLabel: "Contexto (opcional)",
    messagePlaceholder: "Ej. torre boutique en Bucerías, buscamos ordenar el expediente y abrir el Deal Room.",
    submitLabel: "Enviar mensaje",
    successTitle: "Recibimos tu mensaje.",
    successBody:
      "Te escribiremos al correo que dejaste. Si tu activo va en serio, el siguiente paso es la aplicación de due diligence. Si quieres acelerar, escríbenos por WhatsApp.",
  },
  formRoleOptions: ["Desarrollador", "Fondo / Family office", "Operador de activo", "Broker", "Otro"],
  readingTitle: "Sigue leyendo",
  reading: [
    {
      title: "Estructuración RWA en México: expediente, gobierno y salida",
      slug: AEO_RWA,
    },
    { title: "Agentes de IA con autorización humana: qué automatizar y qué nunca", slug: AEO_AGENTS },
    {
      title: "Consentimiento LFPDPPP y atribución de leads: qué sí es un CRM propio",
      slug: AEO_CONSENT,
    },
  ],
  disclaimer:
    "Pandora's RWA ofrece infraestructura tecnológica. La información de este sitio es informativa y no constituye oferta pública de valores ni asesoría legal, fiscal o financiera. Cada estructura requiere revisión independiente.",
};

const RWA_EN: VerticalContent = {
  key: "rwa",
  locale: "en",
  eyebrow: "Pandora's · RWA",
  name: "RWA",
  title: "Your asset is real.",
  accent: "Now prove it.",
  subtitle:
    "Stop selling the idea with a pretty deck. Capital does not move on enthusiasm; it moves on evidence. Enter due diligence, open your numbers and let the documents speak. If your asset holds up, we build the structure. If it doesn't, we tell you straight.",
  primaryCta: { label: "Apply for due diligence", href: "/en/rwa/apply" },
  secondaryCta: { label: "See how it works", href: "#como-opera" },
  proof: [
    "Due diligence before structure",
    "Deal Room with NDA and evidence",
    "No packages or public pricing",
    "Clear decision: yes, no or what is missing",
  ],
  problemTitle: "Your asset is not the problem. The lack of evidence is.",
  problemBody:
    "You may have the best property in town. But if your file lives in WhatsApp, your numbers don't add up and nobody knows how the exit works, capital leaves and trust leaves with it. The market does not reward promises: it rewards proof. And while you keep sorting out the mess, capital goes to whoever can prove it.",
  problemPoints: [
    "The investor asks “where is the document?” and there is no answer.",
    "Every partner has a different version of the numbers.",
    "The exit is not written; it gets argued about once there is already a fire.",
    "The asset looks good, but it cannot be audited in ten minutes.",
  ],
  steps: [
    {
      n: "01",
      title: "Assessment with no makeup",
      body: "We look at the asset, the objective, the numbers and the limits. No automatic applause.",
    },
    {
      n: "02",
      title: "Real due diligence",
      body: "Documents, structure, risks, owners and exit. If something is missing, we say it.",
    },
    {
      n: "03",
      title: "Deal Room",
      body: "If it qualifies, we open the Deal Room with NDA, documents, signature and profile-based access.",
    },
    {
      n: "04",
      title: "Operation with evidence",
      body: "Registry, holder portal, collections, reports and continuous traceability.",
    },
  ],
  ownerTitle: "For the owner who is done improvising",
  ownerPoints: [
    "Organize the asset before going out to seek capital.",
    "The holder sees the same file you do, with profile-based access.",
    "Every agreement is signed and backed by evidence.",
    "The exit is written before entering, not when it becomes urgent.",
  ],
  trustTitle: "Trust is proven, not requested",
  trustPoints: [
    "Every agreement is signed with verifiable evidence and a date.",
    "Access is defined by profile: each party sees only what it should.",
    "The document file can be reviewed end to end.",
    "The exit procedure is written before entering.",
    "The operation and its data remain under the asset owner's control.",
  ],
  capabilitiesTitle: "What we build when the asset passes the test",
  capabilities: [
    {
      title: "Instrument structuring",
      body: "Rights, conditions, schedule and governance rules in one readable document.",
    },
    {
      title: "Private Deal Room",
      body: "NDA, documents, profile-based access and tracking for each counterparty.",
    },
    {
      title: "Signature and evidence",
      body: "Electronic signature with timestamp and verifiable evidence.",
    },
    {
      title: "Registry and holders",
      body: "Registry of participations and a portal for each holder to check their position.",
    },
    {
      title: "Collections and treasury",
      body: "Collection flows with reconciliation and evidence.",
    },
    {
      title: "Holder portal",
      body: "Operation status, participation, documents and reports in one place.",
    },
  ],
  founderKicker: "Founder phase",
  founderTitle: "We are documenting the first cases.",
  founderBody:
    "The founder phase opens the first permits, expenses and pilot cases. When a client authorizes it and the data is verified, we will publish evidence with figures and dates. We do not invent testimonials, logos or results.",
  plansKicker: "Due diligence",
  plansTitle: "We don't sell packages. If your asset doesn't pass due diligence, there is no deal.",
  plansNote:
    "You are not buying a membership or a three-tier plan. You apply; we review the asset, the documents, the structure, the risks and the exit. If it qualifies, we define scope and terms in writing. If it doesn't, we tell you straight.",
  plans: [],
  dueDiligencePoints: [
    "We review the asset, its documentation and its numbers",
    "Structure, rights, responsibilities and risks",
    "Written exit procedure before entering",
    "Scope and terms in writing only if it qualifies",
  ],
  faq: [
    {
      q: "What does tokenizing a real asset mean?",
      a: "It means digitally representing rights over an asset —a property, project or fund— with written rules, registry and traceability. Tokenization does not by itself change the nature of the asset or replace legal review.",
    },
    {
      q: "Is Pandora's a legal or financial advisor?",
      a: "No. Pandora's provides technology infrastructure. Every structure requires independent legal and tax review before entering any market.",
    },
    {
      q: "Does this guarantee liquidity or results?",
      a: "We do not promise liquidity or results. What we do is write the exit procedure, who signs and under what conditions it is recorded.",
    },
    {
      q: "What does a project need to start?",
      a: "An identifiable asset, basic documentation and clarity on which right is being structured. In the due diligence evaluation we see what is missing and whether it makes sense to move forward.",
    },
    {
      q: "Can I use only the Deal Room without tokenizing?",
      a: "Yes, depending on scope. You can start by organizing documents, NDA, signature and investor access, and decide later whether you need digital registry.",
    },
    {
      q: "How are scope and cost defined?",
      a: "Every project is evaluated through due diligence before scope and terms are defined. There are no closed packages or public RWA prices; if the project qualifies, scope, responsibilities, timing and collaboration model are agreed in writing.",
    },
  ],
  form: {
    title: "Prefer to ask before applying?",
    description:
      "If you have a specific question, write to us here. If you already know your asset is serious, go straight to the due diligence application and open it up completely.",
    interestLabel: "What type of asset is it?",
    interestOptions: [
      "Operating real estate",
      "Project under development",
      "Existing fund or vehicle",
      "Other",
    ],
    messageLabel: "Context (optional)",
    messagePlaceholder: "E.g. boutique tower in Bucerías; we want to organize the file and open the Deal Room.",
    submitLabel: "Send message",
    successTitle: "We received your message.",
    successBody:
      "We will write to the email you left. If your asset is serious, the next step is the due diligence application. To move faster, message us on WhatsApp.",
  },
  formRoleOptions: ["Developer", "Fund / Family office", "Asset operator", "Broker", "Other"],
  readingTitle: "Keep reading",
  reading: [
    {
      title: "RWA structuring in Mexico: file, governance and exit",
      slug: AEO_RWA,
    },
    { title: "AI agents with human authorization: what to automate and what not", slug: AEO_AGENTS },
    {
      title: "Consent and lead attribution: what a real first-party CRM looks like",
      slug: AEO_CONSENT,
    },
  ],
  disclaimer:
    "Pandora's RWA provides technology infrastructure. Information on this site is informational and does not constitute a public securities offering or legal, tax or financial advice. Every structure requires independent review.",
};

const CONTENT: Record<VerticalLocale, Record<VerticalKey, VerticalContent>> = {
  es: { hermes: HERMES_ES, growth: GROWTH_ES, rwa: RWA_ES },
  en: { hermes: HERMES_EN, growth: GROWTH_EN, rwa: RWA_EN },
};

export const VERTICAL_KEYS: VerticalKey[] = ["hermes", "growth", "rwa"];

export function normalizeVerticalLocale(lang: string): VerticalLocale {
  return lang === "en" ? "en" : "es";
}

export function getVerticalContent(key: VerticalKey, lang: string): VerticalContent {
  return CONTENT[normalizeVerticalLocale(lang)][key];
}

/** Mapa en español por compatibilidad con código existente. */
export const VERTICALS: Record<VerticalKey, VerticalContent> = CONTENT.es;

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

const ES_CPL: AeoArticle = {
  "slug": "costo-por-lead-calificado-sin-inflar-reportes",
  "locale": "es",
  "title": "Cómo medir el costo por lead calificado sin inflar reportes",
  "description": "Qué contar como lead calificado, qué costos incluir y cómo leer el costo por lead sin mezclar fuentes ni rellenar métricas que no existen.",
  "updatedAt": "2026-12-19",
  "readingMinutes": 4,
  "eyebrow": "Pandora's · Aprendizaje",
  "intro": "El costo por lead calificado sirve para decidir dónde invertir tiempo y presupuesto. Se vuelve inútil cuando se cuenta todo como lead, se mezclan canales o se rellenan los huecos con estimaciones. Medir bien empieza por definir qué es un lead calificado y qué costos entran en la cuenta.",
  "sections": [
    {
      "heading": "Primero define qué es un lead calificado",
      "paragraphs": [
        "No todo formulario ni todo mensaje es un lead calificado. Acuerda con quien atiende tres o cuatro criterios observables: necesidad real, capacidad de decidir, presupuesto o rango suficiente y siguiente paso posible.",
        "Si un contacto no cumple los criterios, queda registrado como lead pero no entra en el numerador de calificados. Cambiar la definición a mitad del periodo rompe la comparación."
      ],
      "bullets": [
        "Criterios escritos y visibles para el equipo.",
        "Mismo criterio para todos los canales.",
        "El origen y el consentimiento se registran desde la entrada."
      ]
    },
    {
      "heading": "Qué costos entran en la cuenta",
      "paragraphs": [
        "Incluye el gasto directo de captación del periodo (pauta, herramientas, producción externa) y declara el periodo exacto. Si el tiempo del equipo no se registra, dilo: no lo inventes como costo ni lo omitas sin avisar.",
        "No mezcles monedas ni periodos. Si una campaña está en dólares y otra en pesos, convierte con una fecha y fuente explícitas o mantén las cifras separadas.",
        "La fórmula base es simple: costo total del periodo dividido entre leads calificados del mismo periodo. Lo difícil no es dividir: es tener numerador y denominador limpios."
      ]
    },
    {
      "heading": "Por qué el reporte se infla (y cómo evitarlo)",
      "paragraphs": [
        "Los reportes se distorsionan por duplicados, formularios de prueba, tráfico fuera del mercado objetivo, leads sin origen y ventanas de atribución incompatibles. Antes de sumar, deduplica por contacto y revisa que cada fila tenga fuente.",
        "Si una métrica no está disponible, se marca como no disponible. Un reporte con huecos declarados permite decidir; uno con cifras inventadas esconde el problema."
      ],
      "bullets": [
        "Depurar duplicados y pruebas antes de contar.",
        "Separar leads totales de leads calificados.",
        "Declarar qué canal no tiene fuente confiable."
      ]
    },
    {
      "heading": "Qué revisar cada semana",
      "paragraphs": [
        "Compara costo por lead calificado, avance a la siguiente etapa y porcentaje de leads sin próximo paso. Si el costo baja pero nadie avanza, el problema es de calificación o de seguimiento, no de precio.",
        "Growth registra origen, consentimiento, etapa y siguiente paso en el mismo sistema para que el reporte se pueda verificar contra la operación real."
      ]
    }
  ],
  "faq": [
    {
      "q": "¿Debo incluir el costo de las herramientas?",
      "a": "Sí, si forma parte del gasto del periodo. Si prefieres separarlo, muestra ambas cifras y aclara qué incluye cada una."
    },
    {
      "q": "¿Qué hago si un lead llega sin fuente?",
      "a": "Se registra como no verificado. No se le inventa un canal para completar el reporte."
    },
    {
      "q": "¿Un costo por lead más bajo siempre es mejor?",
      "a": "No. Un lead barato que no avanza puede costar más que uno calificado que sí llega a la siguiente etapa. Mide avance, no sólo precio."
    }
  ],
  "cta": {
    "label": "Conocer Growth",
    "href": "/es/growth"
  },
  "disclaimer": "Actualizado: diciembre 2026. Contenido informativo; no sustituye asesoría legal, fiscal o financiera."
};

const EN_CPL: AeoArticle = {
  "slug": "costo-por-lead-calificado-sin-inflar-reportes",
  "locale": "en",
  "title": "How to measure cost per qualified lead without inflating reports",
  "description": "What counts as a qualified lead, which costs belong in the calculation, and how to read cost per lead without mixing sources or filling missing metrics.",
  "updatedAt": "2026-12-19",
  "readingMinutes": 4,
  "eyebrow": "Pandora's · Learning",
  "intro": "Cost per qualified lead helps decide where to invest time and budget. It becomes useless when every contact is counted as a lead, channels are mixed, or gaps are filled with estimates. Good measurement starts by defining what a qualified lead is and which costs belong in the count.",
  "sections": [
    {
      "heading": "First define what a qualified lead is",
      "paragraphs": [
        "Not every form or message is a qualified lead. Agree with whoever handles follow-up on three or four observable criteria: real need, decision capacity, sufficient budget or range, and a possible next step.",
        "If a contact does not meet the criteria, it is still recorded as a lead but does not enter the qualified numerator. Changing the definition mid-period breaks comparability."
      ],
      "bullets": [
        "Written criteria visible to the team.",
        "Same criteria across every channel.",
        "Source and consent are recorded at entry."
      ]
    },
    {
      "heading": "Which costs belong in the calculation",
      "paragraphs": [
        "Include direct acquisition spend for the period (ads, tools, external production) and state the exact period. If team time is not tracked, say so: do not invent it as a cost or silently omit it.",
        "Do not mix currencies or periods. If one campaign is in dollars and another in pesos, convert with an explicit date and source or keep the figures separate.",
        "The base formula is simple: total cost for the period divided by qualified leads for the same period. Dividing is easy; keeping a clean numerator and denominator is the hard part."
      ]
    },
    {
      "heading": "Why reports get inflated (and how to avoid it)",
      "paragraphs": [
        "Reports get distorted by duplicates, test forms, traffic outside the target market, leads without a source and incompatible attribution windows. Deduplicate by contact and check that every row has a source before adding anything up.",
        "When a metric is unavailable, mark it unavailable. A report with declared gaps lets you decide; invented numbers hide the problem."
      ],
      "bullets": [
        "Clean duplicates and tests before counting.",
        "Separate total leads from qualified leads.",
        "State which channel lacks a reliable source."
      ]
    },
    {
      "heading": "What to review every week",
      "paragraphs": [
        "Compare cost per qualified lead, progression to the next stage and the share of leads with no next step. If cost drops but nobody advances, the issue is qualification or follow-up, not price.",
        "Growth records source, consent, stage and next step in the same system so the report can be verified against real operations."
      ]
    }
  ],
  "faq": [
    {
      "q": "Should I include tool costs?",
      "a": "Yes, if they are part of the period's spend. If you prefer to separate them, show both figures and clarify what each includes."
    },
    {
      "q": "What if a lead arrives without a source?",
      "a": "It is recorded as unverified. Do not invent a channel to complete the report."
    },
    {
      "q": "Is a lower cost per lead always better?",
      "a": "No. A cheap lead that does not advance can cost more than a qualified one that reaches the next stage. Measure progression, not only price."
    }
  ],
  "cta": {
    "label": "Explore Growth",
    "href": "/en/growth"
  },
  "disclaimer": "Updated: December 2026. Informational content; it does not replace legal, tax or financial advice."
};

const ES_RWA: AeoArticle = {
  "slug": "estructuracion-rwa-expediente-gobierno-salida",
  "locale": "es",
  "title": "Estructuración RWA en México: expediente, gobierno y salida",
  "description": "Qué revisar antes de digitalizar un activo real: expediente, reglas de gobierno, responsables y mecanismo de salida. Sin promesas de rendimiento ni paquetes cerrados.",
  "updatedAt": "2026-12-19",
  "readingMinutes": 5,
  "eyebrow": "Pandora's · Aprendizaje",
  "intro": "Estructurar un activo real no es ponerle un token a un documento. Es ordenar el activo, su expediente, sus reglas de gobierno y su mecanismo de salida antes de invertir a alguien. Si falta una de esas piezas, la estructura no está lista para revisión seria.",
  "sections": [
    {
      "heading": "Qué significa estructurar un activo real",
      "paragraphs": [
        "El activo existe fuera de la plataforma: un inmueble, un proyecto, un fondo o un derecho contractual. La estructuración define qué derecho se representa, quién lo emite, con qué reglas se ejerce y cómo se transfiere.",
        "La tecnología aporta trazabilidad y evidencia; no sustituye la revisión legal, fiscal ni la valuación independiente. Cada proyecto debe revisarse con sus propios asesores."
      ]
    },
    {
      "heading": "El expediente mínimo",
      "paragraphs": [
        "Antes de abrir un Deal Room conviene tener identificados: titularidad y gravámenes, contratos existentes, documentación técnica o financiera, responsables y pendientes por cerrar. Un expediente incompleto no se maquilla: se declara lo que falta.",
        "La evaluación de due diligence revisa el activo, la documentación, los números, los riesgos y la salida. Si el proyecto no califica, se dice con claridad."
      ],
      "bullets": [
        "Identificación del activo y de su titular.",
        "Documentos legales y soportes operativos.",
        "Riesgos declarados y pendientes conocidos.",
        "Acceso controlado con NDA cuando corresponda."
      ]
    },
    {
      "heading": "Gobierno y responsables",
      "paragraphs": [
        "Define quién decide, con qué quórum, en qué plazos y dónde queda registro. La gobernanza no es un adorno: evita que cada decisión dependa de la memoria o del humor de una persona.",
        "Los permisos y aprobaciones viven en el sistema, no en un mensaje ni en una pantalla. Cualquier acción sensible debe poder auditarse con responsable, fecha y recurso."
      ]
    },
    {
      "heading": "La salida se escribe antes de entrar",
      "paragraphs": [
        "Un inversionista debe saber desde el inicio cómo se transfiere su derecho, qué restricciones existen y qué pasa si no encuentra contraparte. No hay liquidez ni rendimiento garantizados.",
        "Si la salida depende de un mercado secundario o de recompras sujetas a disponibilidad, eso se escribe tal cual. No se promete un plazo ni un comprador que no existe."
      ]
    },
    {
      "heading": "Qué no hace Pandora's",
      "paragraphs": [
        "Pandora's aporta infraestructura tecnológica: Deal Room, expediente, firma electrónica con evidencia, registro y portal. No es asesor legal ni financiero, no hace oferta pública de valores y no garantiza resultados.",
        "Cada estructura requiere revisión independiente antes de salir a cualquier mercado."
      ]
    }
  ],
  "faq": [
    {
      "q": "¿Necesito tokenizar para ordenar mi activo?",
      "a": "No. Puedes empezar con el expediente, el Deal Room y la revisión documental; la digitalización del derecho se decide después, si tiene sentido."
    },
    {
      "q": "¿Cuánto cuesta estructurar un proyecto RWA?",
      "a": "No hay paquetes ni precios públicos. Cada proyecto se evalúa por due diligence y, si califica, el alcance y las condiciones se definen por escrito."
    },
    {
      "q": "¿Pandora's garantiza liquidez o rendimiento?",
      "a": "No. La infraestructura ordena evidencia y gobierno; los resultados dependen del activo y de su operación. No se promete liquidez ni rendimiento."
    }
  ],
  "cta": {
    "label": "Aplicar a due diligence",
    "href": "/es/rwa/aplicar"
  },
  "disclaimer": "Actualizado: diciembre 2026. Contenido informativo; no constituye oferta pública de valores ni asesoría legal, fiscal o financiera. Cada estructura requiere revisión independiente."
};

const EN_RWA: AeoArticle = {
  "slug": "estructuracion-rwa-expediente-gobierno-salida",
  "locale": "en",
  "title": "RWA structuring in Mexico: file, governance and exit",
  "description": "What to review before digitalizing a real asset: documentation file, governance rules, owners and exit mechanism. No return promises or closed packages.",
  "updatedAt": "2026-12-19",
  "readingMinutes": 5,
  "eyebrow": "Pandora's · Learning",
  "intro": "Structuring a real asset is not putting a token on a document. It means organizing the asset, its documentation file, its governance rules and its exit mechanism before inviting anyone in. If one of those pieces is missing, the structure is not ready for serious review.",
  "sections": [
    {
      "heading": "What structuring a real asset means",
      "paragraphs": [
        "The asset exists outside the platform: a property, a project, a fund or a contractual right. Structuring defines which right is represented, who issues it, under what rules it is exercised and how it is transferred.",
        "Technology provides traceability and evidence; it does not replace legal, tax or independent valuation review. Every project must be reviewed with its own advisors."
      ]
    },
    {
      "heading": "The minimum file",
      "paragraphs": [
        "Before opening a Deal Room, identify: ownership and liens, existing contracts, technical or financial documentation, owners and pending items. An incomplete file is not polished over: what is missing is disclosed.",
        "The due diligence evaluation reviews the asset, documentation, numbers, risks and exit. If the project does not qualify, we say so plainly."
      ],
      "bullets": [
        "Asset and holder identification.",
        "Legal documents and operating support.",
        "Declared risks and known pending items.",
        "Controlled access with NDA when applicable."
      ]
    },
    {
      "heading": "Governance and owners",
      "paragraphs": [
        "Define who decides, with what quorum, on what timeline and where the record lives. Governance is not decoration: it prevents every decision from depending on one person's memory or mood.",
        "Permissions and approvals live in the system, not in a message or a screen. Every sensitive action must be auditable with owner, date and resource."
      ]
    },
    {
      "heading": "The exit is written before entering",
      "paragraphs": [
        "An investor must know from the start how the right is transferred, what restrictions exist and what happens if no counterparty appears. Liquidity and returns are not guaranteed.",
        "If the exit depends on a secondary market or on repurchases subject to availability, write exactly that. Do not promise a timeline or a buyer that does not exist."
      ]
    },
    {
      "heading": "What Pandora's does not do",
      "paragraphs": [
        "Pandora's provides technology infrastructure: Deal Room, file, electronic signature with evidence, registry and portal. It is not a legal or financial advisor, does not make public securities offerings and does not guarantee results.",
        "Every structure requires independent review before entering any market."
      ]
    }
  ],
  "faq": [
    {
      "q": "Do I need to tokenize to organize my asset?",
      "a": "No. You can start with the file, the Deal Room and document review; digitalizing the right is decided later, if it makes sense."
    },
    {
      "q": "How much does it cost to structure an RWA project?",
      "a": "There are no public packages or prices. Every project is evaluated through due diligence and, if it qualifies, scope and terms are agreed in writing."
    },
    {
      "q": "Does Pandora's guarantee liquidity or returns?",
      "a": "No. The infrastructure organizes evidence and governance; outcomes depend on the asset and its operation. No liquidity or return is promised."
    }
  ],
  "cta": {
    "label": "Apply for due diligence",
    "href": "/en/rwa/apply"
  },
  "disclaimer": "Updated: December 2026. Informational content; it does not constitute a public securities offering or legal, tax or financial advice. Every structure requires independent review."
};

const ES_TRIAL: AeoArticle = {
  "slug": "prueba-72-horas-hermes-growth",
  "locale": "es",
  "title": "Prueba de 72 horas de Hermes + Growth: qué revisar antes de decidir",
  "description": "Qué probar durante la evaluación gratuita de 72 horas de Hermes + Growth, cómo medirla con datos reales y cuándo no contratar.",
  "updatedAt": "2026-12-19",
  "readingMinutes": 4,
  "eyebrow": "Pandora's · Aprendizaje",
  "intro": "La prueba de 72 horas de Hermes + Growth sirve para validar una operación con datos reales, no para deslumbrar con una demo. Entras sin tarjeta, pruebas el flujo y decides con evidencia propia. Esto es lo que conviene revisar antes de contratar.",
  "sections": [
    {
      "heading": "Qué incluye la prueba",
      "paragraphs": [
        "La prueba dura 72 horas, no requiere tarjeta y crea un espacio de evaluación aislado por organización con acceso a Hermes y Growth: atención con conocimiento aprobado, captura de leads con origen y pipeline para seguimiento.",
        "No es una consultoría gratuita ni una implementación completa. Es una ventana para comprobar el flujo con tu información y tus canales."
      ]
    },
    {
      "heading": "Qué revisar el primer día",
      "paragraphs": [
        "Carga una porción acotada de conocimiento aprobado y conecta un canal. Define dos o tres preguntas frecuentes, qué debe escalar el agente y quién autoriza las acciones sensibles.",
        "Prueba también la captura: envía un lead de prueba con UTM y verifica que llegue al CRM con origen, consentimiento y siguiente paso."
      ],
      "bullets": [
        "Calidad de respuesta con información aprobada.",
        "Escalamiento cuando falta un dato.",
        "Registro de origen y consentimiento.",
        "Claridad del pipeline y próximo paso."
      ]
    },
    {
      "heading": "Cómo medirla",
      "paragraphs": [
        "Registra primera respuesta, conversaciones atendidas, calidad de calificación y avance real del pipeline. Si un dato no está disponible, decláralo; no rellenes con estimaciones.",
        "Al final de las 72 horas debes poder responder: ¿el agente resolvió consultas repetitivas?, ¿el equipo sabe quién sigue?, ¿hay evidencia de cada lead?"
      ]
    },
    {
      "heading": "Cuándo no avanzar",
      "paragraphs": [
        "Si todavía no tienes oferta clara, proceso de atención definido o a quién escalar, primero ordena eso. Contratar un agente sobre un proceso confuso sólo acelera el desorden.",
        "Si buscas asesoría legal, fiscal o financiera, Pandora's no es ese servicio. La infraestructura tecnológica no sustituye asesores independientes."
      ]
    }
  ],
  "faq": [
    {
      "q": "¿La prueba de 72 horas cuesta algo?",
      "a": "No. Es gratuita, dura 72 horas y no requiere tarjeta."
    },
    {
      "q": "¿Incluye RWA?",
      "a": "No. La prueba de 72 horas es para Hermes + Growth. RWA se evalúa por due diligence, sin prueba automática."
    },
    {
      "q": "¿Qué pasa con mi información al terminar?",
      "a": "La prueba se opera en un espacio aislado. Si contratas, se define el paso a producción; si no, se revisa contigo qué conservar o eliminar."
    }
  ],
  "cta": {
    "label": "Iniciar prueba de 72 horas",
    "href": "https://dash.pandoras.finance/hermes/experience"
  },
  "disclaimer": "Actualizado: diciembre 2026. Contenido informativo; no sustituye asesoría legal, fiscal o financiera."
};

const EN_TRIAL: AeoArticle = {
  "slug": "prueba-72-horas-hermes-growth",
  "locale": "en",
  "title": "Hermes + Growth 72-hour trial: what to review before deciding",
  "description": "What to test during the free 72-hour Hermes + Growth evaluation, how to measure it with real data and when not to buy.",
  "updatedAt": "2026-12-19",
  "readingMinutes": 4,
  "eyebrow": "Pandora's · Learning",
  "intro": "The Hermes + Growth 72-hour trial is meant to validate an operation with real data, not to impress with a demo. You start without a card, test the flow and decide with your own evidence. This is what to review before buying.",
  "sections": [
    {
      "heading": "What the trial includes",
      "paragraphs": [
        "The trial lasts 72 hours, requires no card and creates an isolated evaluation workspace per organization with access to Hermes and Growth: attention with approved knowledge, lead capture with source tracking and a pipeline for follow-up.",
        "It is not free consulting or a full implementation. It is a window to test the flow with your information and channels."
      ]
    },
    {
      "heading": "What to review on day one",
      "paragraphs": [
        "Load a bounded set of approved knowledge and connect one channel. Define two or three frequent questions, what the agent must escalate and who authorizes sensitive actions.",
        "Also test capture: send a test lead with UTM parameters and verify it reaches the CRM with source, consent and next step."
      ],
      "bullets": [
        "Answer quality using approved information.",
        "Escalation when data is missing.",
        "Source and consent recording.",
        "Clear pipeline and next step."
      ]
    },
    {
      "heading": "How to measure it",
      "paragraphs": [
        "Record first-response time, conversations handled, qualification quality and real pipeline progression. If a metric is unavailable, state it; do not fill it with estimates.",
        "At the end of 72 hours you should be able to answer: did the agent resolve repetitive questions, does the team know who follows up, is there evidence for every lead?"
      ]
    },
    {
      "heading": "When not to move forward",
      "paragraphs": [
        "If you do not yet have a clear offer, a defined service process or someone to escalate to, organize that first. Hiring an agent on top of a confusing process only accelerates the mess.",
        "If you need legal, tax or financial advice, Pandora's is not that service. Technology infrastructure does not replace independent advisors."
      ]
    }
  ],
  "faq": [
    {
      "q": "Does the 72-hour trial cost anything?",
      "a": "No. It is free, lasts 72 hours and requires no card."
    },
    {
      "q": "Does it include RWA?",
      "a": "No. The 72-hour trial is for Hermes + Growth. RWA is evaluated through due diligence, with no automatic trial."
    },
    {
      "q": "What happens to my information afterward?",
      "a": "The trial runs in an isolated workspace. If you buy, the move to production is defined; if not, we review with you what to keep or remove."
    }
  ],
  "cta": {
    "label": "Start 72-hour trial",
    "href": "https://dash.pandoras.finance/hermes/experience"
  },
  "disclaimer": "Updated: December 2026. Informational content; it does not replace legal, tax or financial advice."
};

export const AEO_ARTICLES: Record<AeoLocale, Record<string, AeoArticle>> = {
  es: {
    [ES_AGENTES.slug]: ES_AGENTES,
    [ES_GROWTH.slug]: ES_GROWTH,
    [ES_CPL.slug]: ES_CPL,
    [ES_RWA.slug]: ES_RWA,
    [ES_TRIAL.slug]: ES_TRIAL,
  },
  en: {
    [EN_AGENTES.slug]: EN_AGENTES,
    [EN_GROWTH.slug]: EN_GROWTH,
    [EN_CPL.slug]: EN_CPL,
    [EN_RWA.slug]: EN_RWA,
    [EN_TRIAL.slug]: EN_TRIAL,
  },
};

export const AEO_SLUGS = [
  ES_AGENTES.slug,
  ES_GROWTH.slug,
  ES_CPL.slug,
  ES_RWA.slug,
  ES_TRIAL.slug,
];

export function getAeoArticle(lang: string, slug: string): AeoArticle | null {
  const locale: AeoLocale = lang === "en" ? "en" : "es";
  return AEO_ARTICLES[locale]?.[slug] ?? null;
}

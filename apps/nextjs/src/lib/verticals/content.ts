/**
 * Contenido de las tres verticales de Pandora's: Hermes, Growth y RWA.
 *
 * Los precios y planes salen de `PRODUCT_REGISTRY` (fuente única de verdad
 * comercial). Si cambia un precio allí, se actualiza aquí y en `/pricing`.
 */

export type VerticalKey = "hermes" | "growth" | "rwa";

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

export interface VerticalContent {
  key: VerticalKey;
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
  ctoTitle: string;
  ctoPoints: string[];
  capabilitiesTitle: string;
  capabilities: VerticalCapability[];
  caseKicker: string;
  caseTitle: string;
  caseBody: string;
  caseStats: Array<{ value: string; label: string }>;
  plansKicker: string;
  plansTitle: string;
  plansNote?: string;
  plans: VerticalPlan[];
  faq: VerticalFaq[];
  form: VerticalFormCopy;
  disclaimer: string;
  formRoleOptions: string[];
}

const DASH = "https://dash.pandoras.finance";
const TRIAL_URL = `${DASH}/hermes/experience`;

const HERMES: VerticalContent = {
  key: "hermes",
  eyebrow: "Pandora's · Hermes",
  name: "Hermes",
  title: "Agentes de IA que atienden, califican y dan seguimiento.",
  accent: "Tú autorizas lo que importa.",
  subtitle:
    "Hermes instala agentes sobre la información aprobada de tu negocio y tus canales de conversación. Responden, ordenan el seguimiento y proponen el siguiente paso. Lo sensible pasa por tu autorización y queda registrado.",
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
  ctoTitle: "Para quien construye y mantiene",
  ctoPoints: [
    "Modelo de autoridad: Identity → Context → Capability → Policy → Resource Scope → Execution.",
    "Las herramientas sensibles solo proponen; la ejecución requiere aprobación.",
    "Conocimiento gobernado por niveles y supersesión: solo lo aprobado entra al contexto.",
    "Multi-tenant con alcance por organización, webhooks HMAC y ejecución idempotente.",
  ],
  capabilitiesTitle: "Lo que instala Hermes",
  capabilities: [
    {
      title: "Runtime de agentes",
      body: "Agentes multi-tenant con identidad, contexto, herramientas y políticas por organización.",
    },
    {
      title: "Conocimiento con gobernanza",
      body: "Tu información en un vault por niveles. Lo que no está aprobado no se inventa: se escala.",
    },
    {
      title: "Aprobaciones y evidencia",
      body: "Cola de aprobaciones, actor y fecha en cada acción y bitácora de auditoría.",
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
      body: "Webhooks, API y Deal Rooms para conectar lo que ya usas sin reescribir tu operación.",
    },
  ],
  caseKicker: "Operación real",
  caseTitle: "S'Narai opera sobre Pandora's.",
  caseBody:
    "Un tenant real, no una demo: S'Narai produce contenido, atiende su comunidad, administra su portal y entrega documentos desde la plataforma.",
  caseStats: [
    { value: "12", label: "piezas producidas" },
    { value: "8", label: "entregables PDF" },
    { value: "3", label: "series con arco" },
    { value: "es / en", label: "blog bilingüe" },
  ],
  plansKicker: "Planes",
  plansTitle: "Empieza con 72 horas. Después eliges.",
  plansNote:
    "La prueba de 72 horas es la prueba general de Pandora's para Hermes y Growth: se activa desde el portal, sin tarjeta, y crea un tenant de evaluación con ambas capacidades. Al terminar, tu información queda preservada y eliges el plan que corresponde a tu operación.",
  plans: [
    {
      name: "Prueba 72 h",
      price: "$0",
      period: "72 horas",
      description: "Un tenant de evaluación de Pandora's con acceso a Hermes y Growth.",
      features: [
        "Tenant de evaluación aislado",
        "Hermes + Growth",
        "Hasta 5 fuentes de conocimiento",
        "Sin tarjeta",
      ],
      ctaLabel: "Iniciar prueba",
      ctaHref: TRIAL_URL,
    },
    {
      name: "Starter",
      price: "$299",
      period: "USD / mes",
      description: "Para operar atención, calificación y seguimiento con un equipo pequeño.",
      features: [
        "Agente con WebChat y Telegram",
        "Knowledge Vault",
        "Aprobaciones y bitácora",
        "Hasta 1,500 conversaciones/mes",
      ],
      ctaLabel: "Hablar con el equipo",
      ctaHref: "#contacto",
    },
    {
      name: "Growth",
      price: "$699",
      period: "USD / mes",
      description: "Para equipos con más volumen, voz y analítica.",
      features: [
        "Todo lo de Starter",
        "Voz y analítica",
        "Más conectores (WhatsApp, correo y SignalWire)",
        "Acompañamiento de implementación",
      ],
      ctaLabel: "Hablar con el equipo",
      ctaHref: "#contacto",
      featured: true,
    },
    {
      name: "Enterprise",
      price: "A medida",
      description: "Para operaciones con varios activos, marcas o requerimientos de seguridad.",
      features: [
        "Multi-agente",
        "A2A y API dedicada",
        "SLA y revisión de seguridad",
        "Integraciones propias",
      ],
      ctaLabel: "Hablar con el equipo",
      ctaHref: "#contacto",
    },
  ],
  faq: [
    {
      q: "¿Necesito un equipo técnico para operarlo?",
      a: "No. El día a día se opera desde el portal y Telegram. Si tu equipo técnico quiere revisar la arquitectura, cada landing tiene una sección para ellos y documentación de API.",
    },
    {
      q: "¿Qué usa el agente para responder?",
      a: "Solo el conocimiento que tú apruebas y el contexto autorizado de la conversación. Si algo no está en el conocimiento aprobado, el agente no lo inventa: lo escala.",
    },
    {
      q: "¿Puede enviar correos o publicar solo?",
      a: "Propone. Las acciones sensibles esperan una autorización explícita y quedan registradas con actor, fecha y recurso.",
    },
    {
      q: "¿Cómo protege la información entre organizaciones?",
      a: "Cada tenant tiene su propio alcance, conocimiento y canales. El acceso se resuelve en servidor por identidad, capability y organización.",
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
      "Te escribiremos al correo que dejaste con un siguiente paso concreto. Si quieres acelerar, también puedes iniciar la prueba de 72 horas desde el portal.",
  },
  formRoleOptions: ["Fundador / Dirección", "Ventas", "Tecnología", "Operaciones", "Otro"],
  disclaimer:
    "Pandora's es infraestructura tecnológica. No sustituye asesoría legal, fiscal ni financiera y no garantiza resultados de negocio.",
};

const GROWTH: VerticalContent = {
  key: "growth",
  eyebrow: "Pandora's · Growth",
  name: "Growth",
  title: "Cada prospecto con origen, dueño y próximo paso.",
  accent: "Sin hojas de cálculo en medio.",
  subtitle:
    "Growth reúne captura, CRM, contenido, correo, calendario y reportes en una sola operación. Cada lead sabe de dónde vino; cada etapa tiene responsable; cada número tiene fuente.",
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
  ctoTitle: "Para quien construye y mantiene",
  ctoPoints: [
    "Esquema relacional en Drizzle/Neon con migraciones versionadas.",
    "Eventos idempotentes y webhooks HMAC: nada se procesa dos veces por accidente.",
    "Roles owner/admin/operator/viewer y permisos evaluados por organización.",
    "Consentimiento explícito, baja firmada y ventana de envío; sin excepciones silenciosas.",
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
      body: "Programas de email con consentimiento, baja en un clic, idempotencia y ventana de envío.",
    },
    {
      title: "Portal y aprobaciones",
      body: "Un espacio para que el equipo vea, apruebe y revise sin perderse en el chat.",
    },
    {
      title: "Reportes y API",
      body: "Métricas con origen y fecha, exportables, con API y webhooks para tus sistemas.",
    },
  ],
  caseKicker: "Operación real",
  caseTitle: "S'Narai opera Growth todos los días.",
  caseBody:
    "Calendario editorial, aprobaciones por lote, portal, entregables y blog bilingüe. El mismo tenant donde entran los leads es el que publica y mide.",
  caseStats: [
    { value: "3", label: "series planificadas" },
    { value: "12", label: "piezas producidas" },
    { value: "8", label: "entregables PDF" },
    { value: "1", label: "tenant operando" },
  ],
  plansKicker: "Planes",
  plansTitle: "Empieza con 72 horas. Después eliges.",
  plansNote:
    "La prueba de 72 horas es la prueba general de Pandora's para Hermes y Growth: se activa desde el portal, sin tarjeta, y crea un tenant de evaluación con acceso a ambas capacidades. Al terminar, tu información queda preservada y eliges el plan que corresponde a tu operación.",
  plans: [
    {
      name: "Prueba 72 h",
      price: "$0",
      period: "72 horas",
      description: "Un tenant de evaluación de Pandora's con acceso a Hermes y Growth.",
      features: ["Acceso de evaluación a Hermes y Growth", "Operación aislada", "72 horas", "Sin tarjeta"],
      ctaLabel: "Iniciar prueba",
      ctaHref: TRIAL_URL,
    },
    {
      name: "Starter",
      price: "$249",
      period: "USD / mes",
      description: "Para un proyecto que quiere dejar de operar con hojas de cálculo.",
      features: [
        "CRM y pipeline",
        "Captura y atribución",
        "Calendario de contenido",
        "1 proyecto",
      ],
      ctaLabel: "Hablar con el equipo",
      ctaHref: "#contacto",
    },
    {
      name: "Growth",
      price: "$599",
      period: "USD / mes",
      description: "Para equipos que necesitan medir, automatizar y escalar.",
      features: ["Todo lo de Starter", "Analítica", "Instagram y WhatsApp", "Multi-proyecto"],
      ctaLabel: "Hablar con el equipo",
      ctaHref: "#contacto",
      featured: true,
    },
    {
      name: "Enterprise",
      price: "A medida",
      description: "Para organizaciones con varios activos o requerimientos propios.",
      features: ["Multi-agente", "Integraciones propias", "SLA", "Acompañamiento"],
      ctaLabel: "Hablar con el equipo",
      ctaHref: "#contacto",
    },
  ],
  faq: [
    {
      q: "¿La prueba de 72 horas es solo para Hermes?",
      a: "No. La prueba de 72 horas es la prueba general de Pandora's para Hermes y Growth: crea un tenant de evaluación con acceso a ambas capacidades. RWA no tiene prueba automática; se trabaja por diagnóstico.",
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
      a: "Cada envío exige consentimiento registrado, incluye baja en un clic y es idempotente. Si falta el secreto de baja, no se envía.",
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
      "Te escribiremos al correo que dejaste con un siguiente paso concreto. Si quieres acelerar, también puedes iniciar la prueba de 72 horas desde el portal.",
  },
  formRoleOptions: ["Fundador / Dirección", "Marketing", "Ventas", "Tecnología", "Operaciones", "Otro"],
  disclaimer:
    "Pandora's es infraestructura tecnológica. No sustituye asesoría legal, fiscal ni financiera y no garantiza resultados de negocio.",
};

const RWA: VerticalContent = {
  key: "rwa",
  eyebrow: "Pandora's · RWA",
  name: "RWA",
  title: "Activos reales. Estructura digital.",
  accent: "Tokenización con expediente, gobierno y salida.",
  subtitle:
    "Convertimos un inmueble, un proyecto o un fondo en un instrumento digital legible: Deal Room privado, documentos, firma electrónica, registro y portal para titulares. Cada parte sabe qué recibe, quién decide y cómo se sale.",
  primaryCta: { label: "Solicitar diagnóstico", href: "#contacto" },
  secondaryCta: { label: "Ver cómo opera", href: "#como-opera" },
  proof: [
    "Deal Room con NDA",
    "Firma electrónica EIP-712",
    "Evidencia en IPFS",
    "Portal para titulares",
  ],
  problemTitle: "El activo es bueno. El proceso no se puede auditar.",
  problemBody:
    "La operación vive en PDFs, correos y juntas. Cada contraparte recibe una versión distinta, nadie tiene una sola fuente de verdad y la salida se discute cuando ya urge.",
  problemPoints: [
    "El expediente está repartido entre correos y versiones distintas.",
    "No hay un registro claro de quién autorizó cada cambio.",
    "La salida se negocia al final, no se escribe antes de entrar.",
    "El operador no puede demostrar con evidencia qué pasó y cuándo.",
  ],
  steps: [
    {
      n: "01",
      title: "Diagnóstico",
      body: "Entendemos el activo, el objetivo, la estructura y los límites del proyecto.",
    },
    {
      n: "02",
      title: "Estructura y gobierno",
      body: "Definimos derechos, reglas, responsables y el procedimiento de salida.",
    },
    {
      n: "03",
      title: "Deal Room",
      body: "Documentos, NDA, firma electrónica y accesos por perfil en un solo lugar.",
    },
    {
      n: "04",
      title: "Registro y operación",
      body: "Tokenización, portal para titulares, cobros, reportes y trazabilidad continua.",
    },
  ],
  ownerTitle: "Para el dueño del activo",
  ownerPoints: [
    "Ordenas el activo antes de salir a buscar capital.",
    "El titular ve el mismo expediente que tú, con acceso por perfil.",
    "Cada acuerdo queda firmado y con evidencia.",
    "La salida se escribe antes de entrar, no cuando urge.",
  ],
  ctoTitle: "Para quien construye y mantiene",
  ctoPoints: [
    "Contratos desplegables en EVM con despliegue determinista por versión, cadena y proyecto.",
    "Firma electrónica con estándar EIP-712 y evidencia verificable.",
    "Documentos y evidencia con almacenamiento soberano en IPFS y control de acceso por nivel.",
    "API, webhooks HMAC y multi-tenant con alcance por organización.",
  ],
  capabilitiesTitle: "Lo que construye Pandora's RWA",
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
      body: "Firma electrónica EIP-712, sellos de tiempo y evidencia verificable en IPFS.",
    },
    {
      title: "Tokenización y registro",
      body: "Contratos compatibles con EVM, despliegue determinista y registro de titulares.",
    },
    {
      title: "Cobros y tesorería",
      body: "Flujos de pago SPEI y on-chain con conciliación y evidencia.",
    },
    {
      title: "Portal de titulares",
      body: "Estado de la operación, participación, documentos y reportes en un solo lugar.",
    },
  ],
  caseKicker: "Operación real",
  caseTitle: "S'Narai · un Título de Propiedad que se puede leer.",
  caseBody:
    "Un desarrollo boutique en Bucerías opera con Deal Room, expediente documental, firma electrónica y portal de titulares. La venta no es un salto de fe: es un expediente que se puede leer.",
  caseStats: [
    { value: "Título de Propiedad", label: "modelo de acceso" },
    { value: "Deal Room", label: "con NDA y documentos" },
    { value: "EIP-712", label: "firma electrónica" },
    { value: "Bucerías", label: "Riviera Nayarit" },
  ],
  plansKicker: "Planes",
  plansTitle: "Elige el alcance de tu estructura.",
  plansNote:
    "Todo comienza con una sesión de diagnóstico para definir alcance, estructura y tiempos. La infraestructura se adapta al activo, no al revés.",
  plans: [
    {
      name: "Starter",
      price: "$999",
      period: "USD / mes",
      description: "Para ordenar un activo y abrir su Deal Room con evidencia.",
      features: ["Estructuración inicial", "Deal Room", "NDA y firma electrónica", "1 activo"],
      ctaLabel: "Solicitar diagnóstico",
      ctaHref: "#contacto",
    },
    {
      name: "Growth",
      price: "$2,499",
      period: "USD / mes",
      description: "Para emitir, operar y dar seguimiento a titulares.",
      features: ["Todo lo de Starter", "Tokenización y registro", "Portal de titulares", "Pagos y tesorería"],
      ctaLabel: "Solicitar diagnóstico",
      ctaHref: "#contacto",
      featured: true,
    },
    {
      name: "Enterprise",
      price: "A medida",
      description: "Para fondos u operadores con varios activos y requerimientos propios.",
      features: ["Multi-activo", "Integraciones propias", "API y webhooks", "Acompañamiento"],
      ctaLabel: "Hablar con el equipo",
      ctaHref: "#contacto",
    },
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
      a: "Un activo identificable, documentación básica y claridad sobre qué derecho se quiere estructurar. En el diagnóstico vemos qué falta y si tiene sentido avanzar.",
    },
    {
      q: "¿Puedo usar solo el Deal Room sin tokenizar?",
      a: "Sí, según el alcance. Puedes empezar ordenando documentos, NDA, firma y acceso a inversionistas, y decidir después si necesitas el registro digital.",
    },
  ],
  form: {
    title: "Hablemos de tu activo.",
    description:
      "Cuéntanos qué tipo de activo tienes y qué te gustaría estructurar. Te respondemos con una sesión de diagnóstico y el alcance recomendado.",
    interestLabel: "¿Qué tipo de activo es?",
    interestOptions: [
      "Inmobiliario en operación",
      "Proyecto en desarrollo",
      "Fondo o vehículo existente",
      "Otro",
    ],
    messageLabel: "Contexto (opcional)",
    messagePlaceholder: "Ej. torre boutique en Bucerías, buscamos ordenar el expediente y abrir el Deal Room.",
    submitLabel: "Solicitar diagnóstico",
    successTitle: "Recibimos tu mensaje.",
    successBody:
      "Te escribiremos al correo que dejaste para agendar el diagnóstico y revisar el alcance de tu estructura.",
  },
  formRoleOptions: ["Desarrollador", "Fondo / Family office", "Operador de activo", "Broker", "Otro"],
  disclaimer:
    "Pandora's RWA ofrece infraestructura tecnológica. La información de este sitio es informativa y no constituye oferta pública de valores ni asesoría legal, fiscal o financiera. Cada estructura requiere revisión independiente.",
};

export const VERTICALS: Record<VerticalKey, VerticalContent> = {
  hermes: HERMES,
  growth: GROWTH,
  rwa: RWA,
};

export const VERTICAL_KEYS: VerticalKey[] = ["hermes", "growth", "rwa"];

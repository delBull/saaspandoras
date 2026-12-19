/**
 * Copy y estructura de la aplicación RWA por due diligence.
 *
 * Reglas:
 * - Sin paquetes, sin precios públicos, sin promesas de resultados.
 * - Marketing directo (estilo Vaynerchuk / Klaric): verdad incómoda, filtro,
 *   siguiente paso claro y CTA sin rodeos.
 * - Español e inglés.
 */

export interface RwaApplicationCopy {
  metaTitle: string;
  metaDescription: string;
  nav: {
    aria: string;
    cta: string;
    login: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    accent: string;
    subtitle: string;
    ctaPrimary: string;
    ctaSecondary: string;
    chips: string[];
    warning: string;
  };
  truth: {
    kicker: string;
    title: string;
    body: string;
    bullets: string[];
  };
  evaluation: {
    kicker: string;
    title: string;
    body: string;
    points: string[];
  };
  filter: {
    kicker: string;
    title: string;
    body: string;
    forYouTitle: string;
    forYou: string[];
    notForYouTitle: string;
    notForYou: string[];
  };
  process: {
    kicker: string;
    title: string;
    steps: { n: string; title: string; body: string }[];
  };
  form: {
    kicker: string;
    title: string;
    subtitle: string;
    labels: {
      name: string;
      email: string;
      company: string;
      phone: string;
      role: string;
      assetType: string;
      assetLocation: string;
      interest: string;
      message: string;
      consentPre: string;
      consentLink: string;
      consentPost: string;
      submit: string;
      sending: string;
      select: string;
      another: string;
      back: string;
      next: string;
      skip: string;
      step: string;
      of: string;
      reviewTitle: string;
      enterHint: string;
    };
    steps: {
      contact: { question: string; helper: string };
      company: { question: string; helper: string };
      assetType: { question: string; helper: string };
      interest: { question: string; helper: string };
      details: { question: string; helper: string };
    };
    placeholders: {
      name: string;
      email: string;
      company: string;
      phone: string;
      assetLocation: string;
      message: string;
    };
    roleOptions: string[];
    assetTypes: string[];
    interestOptions: string[];
    errors: {
      name: string;
      email: string;
      company: string;
      assetType: string;
      consent: string;
      invalid: string;
      generic: string;
      network: string;
    };
    successTitle: string;
    successBody: string;
    successNote: string;
    successWhatsappCta: string;
    successWhatsappHint: string;
  };
  footer: {
    note: string;
    disclaimer: string;
  };
}

export const RWA_APPLICATION_COPY: Record<"es" | "en", RwaApplicationCopy> = {
  es: {
    metaTitle: "RWA · Aplica a due diligence | Pandora's",
    metaDescription:
      "No vendemos paquetes ni hacemos promesas vacías. Si tu activo es real, entra al proceso de due diligence de Pandora's RWA y descubre si aguanta estructura, operación y salida.",
    nav: {
      aria: "Verticales",
      cta: "Aplicar a due diligence",
      login: "Entrar",
    },
    hero: {
      eyebrow: "Pandora's · RWA · Due diligence",
      title: "Tu activo es real.",
      accent: "Ahora demuéstralo.",
      subtitle:
        "Deja de vender la idea con un deck bonito. El capital no se mueve por entusiasmo: se mueve por evidencia. Aplica, abre tus números y deja que la due diligence hable. Si tu activo aguanta, construimos la estructura. Si no, te lo decimos derecho.",
      ctaPrimary: "Aplicar a due diligence",
      ctaSecondary: "Ver qué evaluamos",
      chips: ["Sin paquetes", "Sin precios públicos", "Due diligence primero", "Decisión con evidencia"],
      warning:
        "Esto no es para todo mundo. Si buscas un sí en cinco minutos o un cheque en blanco, estás en el lugar equivocado.",
    },
    truth: {
      kicker: "La verdad incómoda",
      title: "El mercado no tiene un problema de capital. Tiene un problema de confianza.",
      body:
        "Puedes tener el mejor inmueble, el proyecto más ambicioso o el fondo más prometedor. Pero si tu expediente vive en WhatsApp, tus números no cuadran y nadie sabe cómo se sale, nadie va a mover un peso. La confianza no se pide: se documenta, se estructura y se prueba.",
      bullets: [
        "El inversionista pregunta “¿dónde está el documento?” y nadie tiene la versión final.",
        "Cada socio tiene números distintos y nadie sabe cuál es la verdad.",
        "La salida no está escrita; se discute cuando ya hay fuego.",
        "El activo es bueno, pero no se puede auditar en diez minutos.",
      ],
    },
    evaluation: {
      kicker: "Qué evaluamos",
      title: "Due diligence de verdad, no un formulario bonito.",
      body:
        "No venimos a aplaudirte ni a venderte una estructura que no necesitas. Venimos a mirar tu activo con ojo crítico y a decirte exactamente qué aguanta y qué falta.",
      points: [
        "Activo y documentación: qué es, quién es dueño, qué lo respalda y qué falta.",
        "Estructura y derechos: quién entra, quién decide, qué recibe y bajo qué reglas.",
        "Riesgos y responsables: qué puede romperse, quién responde y cómo se controla.",
        "Salida y liquidez: cómo se escribe el procedimiento de salida antes de entrar.",
        "Operación y medición: qué evidencia se produce, cómo se reporta y cómo se opera.",
        "Encaje real: si no califica, te lo decimos y no te vendemos una estructura que no necesitas.",
      ],
    },
    filter: {
      kicker: "Filtro",
      title: "No llenes esto por curiosidad. Aplica si tu activo va en serio.",
      body:
        "Preferimos perder tu clic que hacerte perder meses. Este proceso empieza con un filtro honesto: si no hay base, no hay Deal Room.",
      forYouTitle: "Sí es para ti si…",
      forYou: [
        "Tienes un inmueble en operación, un proyecto en desarrollo o un fondo/vehículo existente.",
        "Tienes o puedes conseguir la documentación básica y estás dispuesto a abrir tus números.",
        "Quieres ordenar el activo, abrir un Deal Room y operar con reglas claras.",
        "Entiendes que alcance, condiciones y costos se definen después de la due diligence.",
      ],
      notForYouTitle: "No es para ti si…",
      notForYou: [
        "Buscas un precio de lista o un paquete de tres niveles.",
        "Quieres que te aprobemos sin ver documentos.",
        "Vienes a validar una idea sin un activo identificable.",
        "Crees que la tokenización arregla un negocio que no tiene números.",
      ],
    },
    process: {
      kicker: "Cómo funciona",
      title: "Cuatro pasos. Cero humo.",
      steps: [
        {
          n: "01",
          title: "Aplicas en serio",
          body: "Dos minutos. Nos cuentas qué activo tienes, en qué etapa está y qué quieres lograr. Sin relleno.",
        },
        {
          n: "02",
          title: "Revisión inicial",
          body: "Leemos tu aplicación con ojo crítico. Si no hay encaje básico, te lo decimos.",
        },
        {
          n: "03",
          title: "Sesión de due diligence",
          body: "Si hay encaje, agendamos una sesión para revisar documento, estructura, riesgos y salida.",
        },
        {
          n: "04",
          title: "Decisión y Deal Room",
          body: "Si califica, definimos alcance y condiciones por escrito y abrimos Deal Room. Si no, queda claro qué falta.",
        },
      ],
    },
    form: {
      kicker: "Aplicación",
      title: "Aplica a due diligence.",
      subtitle:
        "Sin tarjeta. Sin wallet. Sin ruido. Solo tu activo, tus datos y un equipo que va a mirar en serio. Si no estás listo para abrir tus números, no apliques todavía.",
      labels: {
        name: "Nombre completo",
        email: "Correo de trabajo",
        company: "Empresa o proyecto",
        phone: "WhatsApp (opcional)",
        role: "Tu rol",
        assetType: "Tipo de activo",
        assetLocation: "Ubicación del activo (opcional)",
        interest: "¿Qué quieres lograr?",
        message: "Cuéntanos el contexto (opcional)",
        consentPre: "Acepto que Pandora's me contacte por correo o WhatsApp sobre esta aplicación. Puedo pedir la baja en cualquier momento. He leído el ",
        consentLink: "aviso de privacidad",
        consentPost: ".",
        submit: "Aplicar a due diligence",
        sending: "Enviando aplicación…",
        select: "Selecciona",
        another: "Enviar otra aplicación",
        back: "Atrás",
        next: "Continuar",
        skip: "Saltar por ahora",
        step: "Paso",
        of: "de",
        reviewTitle: "Revisa tu aplicación",
        enterHint: "Presiona Enter para continuar",
      },
      steps: {
        contact: {
          question: "¿Quién está detrás?",
          helper: "Tu nombre y correo de trabajo. Aquí te escribimos si hay encaje.",
        },
        company: {
          question: "¿Cómo se llama tu empresa o proyecto?",
          helper: "El nombre que aparece en los documentos o el que usas para operar.",
        },
        assetType: {
          question: "¿Qué tipo de activo tienes?",
          helper: "Si no encaja exacto, elige la opción más cercana. No hay respuesta incorrecta.",
        },
        interest: {
          question: "¿Qué quieres lograr?",
          helper: "Una sola opción. Si todavía no lo tienes claro, salta este paso.",
        },
        details: {
          question: "Últimos detalles.",
          helper: "Cuéntanos el contexto en una o dos frases y déjanos un WhatsApp si quieres acelerar. Con eso revisamos si hay encaje.",
        },
      },
      placeholders: {
        name: "Nombre y apellido",
        email: "nombre@empresa.com",
        company: "Nombre de tu empresa o proyecto",
        phone: "Opcional",
        assetLocation: "Ciudad, estado, país",
        message: "Ej. torre boutique en operación, buscamos ordenar el expediente y abrir el Deal Room.",
      },
      roleOptions: ["Propietario / Desarrollador", "Fondo / Family office", "Operador de activo", "Broker", "Otro"],
      assetTypes: ["Inmobiliario en operación", "Proyecto en desarrollo", "Fondo o vehículo existente", "Otro"],
      interestOptions: [
        "Ordenar expediente y abrir Deal Room",
        "Estructurar y tokenizar",
        "Conseguir capital",
        "Todavía no sé, quiero evaluarlo",
      ],
      errors: {
        name: "Escribe tu nombre.",
        email: "Escribe un correo válido.",
        company: "Escribe el nombre de tu empresa o proyecto.",
        assetType: "Selecciona el tipo de activo.",
        consent: "Necesitamos tu consentimiento para revisar tu aplicación.",
        invalid: "Revisa los datos del formulario e intenta de nuevo.",
        generic: "No pudimos registrar tu aplicación. Intenta de nuevo o escríbenos a soporte@pandoras.finance.",
        network: "No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.",
      },
      successTitle: "Aplicación recibida. Ahora empieza el filtro real.",
      successBody:
        "No es un sí automático. Vamos a revisar tu activo por due diligence y, si hay encaje, te escribimos para agendar la sesión de due diligence. Si no, te lo decimos derecho.",
      successNote:
        "Mientras tanto, no nos mandes documentos sensibles por mensajes sueltos. Si avanzamos, te indicamos el canal formal.",
      successWhatsappCta: "Continuar con Hermes por WhatsApp",
      successWhatsappHint:
        "Abre WhatsApp con el resumen de tu aplicación para dar seguimiento con Hermes. Si nos dejaste tu número, ya reconoce tu caso.",
    },
    footer: {
      note: "Pandora's Finance · pandoras.finance · RWA se evalúa por due diligence; no hay paquetes ni precios públicos.",
      disclaimer:
        "Pandora's RWA ofrece infraestructura tecnológica. La información de este sitio es informativa y no constituye oferta pública de valores ni asesoría legal, fiscal o financiera. Cada estructura requiere revisión independiente.",
    },
  },
  en: {
    metaTitle: "RWA · Apply for due diligence | Pandora's",
    metaDescription:
      "We don't sell packages or make empty promises. If your asset is real, enter Pandora's RWA due diligence process and find out if it holds up in structure, operations and exit.",
    nav: {
      aria: "Verticals",
      cta: "Apply for due diligence",
      login: "Sign in",
    },
    hero: {
      eyebrow: "Pandora's · RWA · Due diligence",
      title: "Your asset is real.",
      accent: "Now prove it.",
      subtitle:
        "Stop selling the idea with a pretty deck. Capital does not move on enthusiasm; it moves on evidence. Apply, open your numbers and let due diligence speak. If your asset holds up, we build the structure. If it doesn't, we tell you straight.",
      ctaPrimary: "Apply for due diligence",
      ctaSecondary: "See what we evaluate",
      chips: ["No packages", "No public pricing", "Due diligence first", "Decision based on evidence"],
      warning:
        "This is not for everyone. If you are looking for a yes in five minutes or a blank check, you are in the wrong place.",
    },
    truth: {
      kicker: "The uncomfortable truth",
      title: "The market does not have a capital problem. It has a trust problem.",
      body:
        "You may have the best property, the most ambitious project or the most promising fund. But if your file lives in WhatsApp, your numbers don't add up and nobody knows how the exit works, nobody is moving a dollar. Trust is not requested: it is documented, structured and proven.",
      bullets: [
        "The investor asks “where is the document?” and nobody has the final version.",
        "Every partner has different numbers and nobody knows which one is true.",
        "The exit is not written; it gets argued about once there is already a fire.",
        "The asset is good, but it cannot be audited in ten minutes.",
      ],
    },
    evaluation: {
      kicker: "What we evaluate",
      title: "Real due diligence, not a pretty form.",
      body:
        "We are not here to applaud you or sell you a structure you don't need. We are here to look at your asset with a critical eye and tell you exactly what holds up and what is missing.",
      points: [
        "Asset and documentation: what it is, who owns it, what backs it and what is missing.",
        "Structure and rights: who comes in, who decides, what they receive and under what rules.",
        "Risks and ownership: what can break, who is responsible and how it is controlled.",
        "Exit and liquidity: how the exit procedure is written before entering.",
        "Operations and measurement: what evidence is produced, how it is reported and how it operates.",
        "Real fit: if it does not qualify, we tell you and we don't sell you a structure you don't need.",
      ],
    },
    filter: {
      kicker: "Filter",
      title: "Don't fill this out out of curiosity. Apply if your asset is serious.",
      body:
        "We would rather lose your click than waste your months. This process starts with an honest filter: if there is no base, there is no Deal Room.",
      forYouTitle: "It is for you if…",
      forYou: [
        "You have an operating property, a project under development or an existing fund/vehicle.",
        "You have or can obtain the basic documentation and are willing to open your numbers.",
        "You want to organize the asset, open a Deal Room and operate under clear rules.",
        "You understand that scope, terms and costs are defined after due diligence.",
      ],
      notForYouTitle: "It is not for you if…",
      notForYou: [
        "You are looking for a list price or a three-tier package.",
        "You want to be approved without showing documents.",
        "You are here to validate an idea with no identifiable asset.",
        "You believe tokenization fixes a business that has no numbers.",
      ],
    },
    process: {
      kicker: "How it works",
      title: "Four steps. Zero fluff.",
      steps: [
        {
          n: "01",
          title: "You apply seriously",
          body: "Two minutes. Tell us what asset you have, what stage it is in and what you want to achieve. No fluff.",
        },
        {
          n: "02",
          title: "Initial review",
          body: "We read your application with a critical eye. If there is no basic fit, we tell you.",
        },
        {
          n: "03",
          title: "Due diligence session",
          body: "If there is a fit, we schedule a session to review documents, structure, risks and exit.",
        },
        {
          n: "04",
          title: "Decision and Deal Room",
          body: "If it qualifies, we define scope and terms in writing and open the Deal Room. If not, you know what is missing.",
        },
      ],
    },
    form: {
      kicker: "Application",
      title: "Apply for due diligence.",
      subtitle:
        "No card. No wallet. No noise. Just your asset, your data and a team that will look seriously. If you are not ready to open your numbers, do not apply yet.",
      labels: {
        name: "Full name",
        email: "Work email",
        company: "Company or project",
        phone: "WhatsApp (optional)",
        role: "Your role",
        assetType: "Asset type",
        assetLocation: "Asset location (optional)",
        interest: "What do you want to achieve?",
        message: "Tell us the context (optional)",
        consentPre: "I agree that Pandora's may contact me by email or WhatsApp about this application. I can opt out at any time. I have read the ",
        consentLink: "privacy notice",
        consentPost: ".",
        submit: "Apply for due diligence",
        sending: "Sending application…",
        select: "Select",
        another: "Send another application",
        back: "Back",
        next: "Continue",
        skip: "Skip for now",
        step: "Step",
        of: "of",
        reviewTitle: "Review your application",
        enterHint: "Press Enter to continue",
      },
      steps: {
        contact: {
          question: "Who is behind this?",
          helper: "Your name and work email. That is where we write if there is a fit.",
        },
        company: {
          question: "What is your company or project called?",
          helper: "The name that appears in the documents or the one you operate under.",
        },
        assetType: {
          question: "What type of asset do you have?",
          helper: "If it does not fit exactly, pick the closest option. There is no wrong answer.",
        },
        interest: {
          question: "What do you want to achieve?",
          helper: "One option. If you don't know yet, skip this step.",
        },
        details: {
          question: "Final details.",
          helper: "Give us the context in one or two sentences and leave a WhatsApp number if you want to move faster. With that we review whether there is a fit.",
        },
      },
      placeholders: {
        name: "First and last name",
        email: "name@company.com",
        company: "Your company or project name",
        phone: "Optional",
        assetLocation: "City, state, country",
        message: "E.g. operating boutique tower; we want to organize the file and open the Deal Room.",
      },
      roleOptions: ["Owner / Developer", "Fund / Family office", "Asset operator", "Broker", "Other"],
      assetTypes: ["Operating real estate", "Project under development", "Existing fund or vehicle", "Other"],
      interestOptions: [
        "Organize file and open Deal Room",
        "Structure and tokenize",
        "Raise capital",
        "I don't know yet, I want a due diligence review",
      ],
      errors: {
        name: "Please enter your name.",
        email: "Please enter a valid email.",
        company: "Please enter your company or project name.",
        assetType: "Please select the asset type.",
        consent: "We need your consent to review your application.",
        invalid: "Please review the form fields and try again.",
        generic: "We could not register your application. Try again or write to soporte@pandoras.finance.",
        network: "We could not reach the server. Check your connection and try again.",
      },
      successTitle: "Application received. Now the real filter starts.",
      successBody:
        "This is not an automatic yes. We will review your asset through due diligence and, if there is a fit, we will write to schedule the due diligence session. If not, we will tell you straight.",
      successNote:
        "In the meantime, do not send sensitive documents through random messages. If we move forward, we will share the formal channel.",
      successWhatsappCta: "Continue with Hermes on WhatsApp",
      successWhatsappHint:
        "Opens WhatsApp with a summary of your application so Hermes can follow up. If you left your number, it already recognizes your case.",
    },
    footer: {
      note: "Pandora's Finance · pandoras.finance · RWA is evaluated through due diligence; there are no packages or public prices.",
      disclaimer:
        "Pandora's RWA provides technology infrastructure. Information on this site is informational and does not constitute a public securities offering or legal, tax or financial advice. Every structure requires independent review.",
    },
  },
};

export function normalizeRwaLocale(lang: string): "es" | "en" {
  return lang === "en" ? "en" : "es";
}

/** JSON-LD para la aplicación RWA (WebPage + BreadcrumbList; sin ofertas). */
export function rwaApplicationJsonLd(locale: "es" | "en", url: string) {
  const copy = RWA_APPLICATION_COPY[locale];
  const rwaUrl = `https://pandoras.finance/${locale}/rwa`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: copy.metaTitle,
        description: copy.metaDescription,
        inLanguage: locale === "en" ? "en-US" : "es-MX",
        isPartOf: {
          "@type": "WebSite",
          "@id": "https://pandoras.finance/#website",
          url: "https://pandoras.finance",
          name: "Pandora's Finance",
        },
        about: {
          "@type": "Service",
          name: "Pandora's RWA",
          url: rwaUrl,
        },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Pandora's",
            item: "https://pandoras.finance/v3",
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "RWA",
            item: rwaUrl,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: locale === "en" ? "Apply for due diligence" : "Aplicar a due diligence",
            item: url,
          },
        ],
      },
    ],
  };
}

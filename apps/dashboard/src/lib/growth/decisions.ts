/**
 * 🧭 Reglas de decisión del resumen semanal
 *
 * El resumen no debe terminar en números: tiene que decir qué hacer. Estas
 * reglas son deterministas y explícitas — nada de "el modelo opina". Si un dato
 * falta, se pide el dato; no se inventa una recomendación.
 */

export interface WeeklyFacts {
  igPublished: number;
  igScheduled: number;
  igFailed: number;
  xPublished: number;
  xScheduled: number;
  xFailed: number;
  igReach: number | null;
  xImpressions: number | null;
  leadsNew: number;
  leadsWithoutSource: number;
  emailConsents: number;
  emailSent: number;
  whatsappAwaiting: number | null;
  whatsappMedianMinutes: number | null;
  contentWithoutApproval: number;
  xRunwayDays: number | null;
}

export type RecommendationLevel = "ALTA" | "MEDIA" | "BAJA";

export interface Recommendation {
  level: RecommendationLevel;
  text: string;
  action: string;
}

export function buildRecommendations(facts: WeeklyFacts): Recommendation[] {
  const out: Recommendation[] = [];

  if (facts.igFailed + facts.xFailed > 0) {
    out.push({
      level: "ALTA",
      text: `${facts.igFailed + facts.xFailed} pieza(s) fallaron al publicar esta semana.`,
      action: "Abrir /admin/content y revisar el error antes de que se pierda la siguiente hora.",
    });
  }

  if (facts.whatsappAwaiting !== null && facts.whatsappAwaiting > 0) {
    out.push({
      level: "ALTA",
      text: `${facts.whatsappAwaiting} conversación(es) esperan respuesta.`,
      action: "Entrar a conversaciones y contestar; cada hora baja la probabilidad de cierre.",
    });
  }

  if (facts.whatsappMedianMinutes !== null && facts.whatsappMedianMinutes > 60) {
    out.push({
      level: "ALTA",
      text: `La primera respuesta tarda ~${facts.whatsappMedianMinutes} min de mediana.`,
      action: "Bajar el tiempo de respuesta a menos de 60 min; es el número que más mueve el cierre.",
    });
  }

  if (facts.contentWithoutApproval > 0) {
    out.push({
      level: "MEDIA",
      text: `${facts.contentWithoutApproval} pieza(s) esperan aprobación.`,
      action: "Aprobar el lote en /admin/content; sin eso el cron no publica.",
    });
  }

  if (facts.xRunwayDays !== null && facts.xRunwayDays < 14) {
    out.push({
      level: "MEDIA",
      text: `A X le quedan ~${facts.xRunwayDays} días de cola.`,
      action: "Correr el generador: /api/cron/content-draft y aprobar los borradores.",
    });
  }

  if (facts.igReach !== null && facts.igPublished >= 3 && facts.igReach === 0) {
    out.push({
      level: "MEDIA",
      text: "Hay piezas publicadas pero el alcance medido es 0.",
      action: "Revisar que el cron de métricas corra; sin medición no hay decisión.",
    });
  }

  if (facts.leadsNew > 0 && facts.leadsWithoutSource >= facts.leadsNew / 2) {
    out.push({
      level: "MEDIA",
      text: `${facts.leadsWithoutSource} de ${facts.leadsNew} leads nuevos no tienen origen.`,
      action: "Exigir `source` al crear el lead; sin origen no se sabe qué canal repetir.",
    });
  }

  if (facts.emailConsents === 0) {
    out.push({
      level: "MEDIA",
      text: "No hay un solo consentimiento de correo.",
      action: "Poner el enlace de captura (/c/<tenant>) en la bio y en el cierre de los reels.",
    });
  } else if (facts.emailSent === 0) {
    out.push({
      level: "BAJA",
      text: `Hay ${facts.emailConsents} consentimiento(s) pero ningún correo enviado.`,
      action: "Revisar la ventana y el secreto de baja del runner de email.",
    });
  }

  if (facts.igScheduled < 7) {
    out.push({
      level: "MEDIA",
      text: `Quedan ${facts.igScheduled} piezas programadas en Instagram.`,
      action: "Cargar más inventario antes de que la cola llegue a cero.",
    });
  }

  if (!out.length) {
    out.push({
      level: "BAJA",
      text: "Todo en orden: publica, mide y responde a tiempo.",
      action: "Mantener la cadencia y revisar el resumen la próxima semana.",
    });
  }

  const order: Record<RecommendationLevel, number> = { ALTA: 0, MEDIA: 1, BAJA: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]).slice(0, 4);
}

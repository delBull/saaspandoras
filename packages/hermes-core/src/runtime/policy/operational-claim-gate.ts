/**
 * 🛡️ Operational Claim Gate (deterministic, fail-closed)
 *
 * Prevents Hermes from asserting live operational status, health, metrics,
 * channel synchronization, lead-quality shifts, campaigns or readiness unless
 * the ReasoningContext contains verified live operational evidence for this
 * turn. Static knowledge packs (brand, operations docs, policies) are NOT
 * telemetry and never count as evidence.
 *
 * Honest limitation statements ("no tengo datos verificados en este turno",
 * "no puedo confirmar si el sistema está operativo") are allowed.
 */

import { PolicyViolation, ReasoningContext } from '../contracts';

const LIVE_EVIDENCE_DIMENSIONS = new Set([
  'telemetry',
  'live_status',
  'live_metrics',
  'operational_snapshot',
  'operational_telemetry',
]);

const LIVE_EVIDENCE_KEY =
  /(?:^|[_.:/-])(?:live[_.-]?(?:status|metrics|health|snapshot)|telemetry[_.-]?(?:snapshot|status|metrics)|operational[_.-]?(?:snapshot|health|telemetry))(?:$|[_.:/-])/i;

const CLAIM_PATTERNS: RegExp[] = [
  /\b(?:operando|operativo|operativa|funcionando)\s+(?:al\s+)?100\s*%/i,
  /\b100\s*%\s*(?:operativo|operativa|operando|funcionando|activo|activa|listo|lista)\b/i,
  // Avoid matching the noun phrase "sistema operativo" (operating system):
  // only match when an operational/health state is being asserted.
  /\b(?:sistema|motor|plataforma|hermes(?:\s+os)?|todo\s+el\s+sistema)\b(?!\s+operativ[oa]\b)[^.\n]{0,80}\b(?:al\s+100|100\s*%|operando|encendido|encendida|alineado|alineada)\b/i,
  /\b(?:sistema|motor|plataforma|hermes(?:\s+os)?|todo\s+el\s+sistema)\s+(?:est[aá](?:n)?|se\s+encuentra(?:n)?)\s+(?:operativ[oa]s?|operando|activ[oa]s?|alinead[oa]s?|encendid[oa]s?)\b/i,
  /\b(?:alta disponibilidad|modo de alta disponibilidad)\b/i,
  /\b(?:sin fallos(?:\s+t[eé]cnicos)?|no hay fallos(?:\s+t[eé]cnicos)?|cero fallos|cero errores)\b/i,
  /\b(?:whatsapp|telegram|canales)\b[^.\n]{0,60}\bsincronizad[oa]s?\b/i,
  /\b(?:he detectado|detect[eé]|hemos detectado|estoy detectando|se detect[oó])\b[^.\n]{0,90}\b(?:incremento|aumento|perfiles|leads|cuello de botella|calidad de leads)\b/i,
  /\b(?:incremento|aumento)\s+(?:en\s+)?(?:perfiles|leads|tr[aá]fico|conversi[oó]n)\b/i,
  /\b(?:intensificar|escalar|aumentar|subir)\s+(?:la\s+)?(?:pauta|inversi[oó]n|campa[nñ]a)\b/i,
  /\b(?:listo|lista)\s+para\s+recibir\s+(?:gente\s+)?nueva\b/i,
  /\b(?:puedo|podemos)\s+abrir\s+el\s+grifo\b/i,
  /\b(?:abrir\s+el\s+grifo|con\s+total\s+confianza)\b/i,
  /\b(?:cuello de botella|filtro\s+est[aá]\s+siendo\s+m[aá]s\s+agresivo|calidad\s+de\s+leads)\b/i,
  /\b(?:flujo\s+de\s+entrada\s+est[aá]\s+optimizado|motor\s+est[aá]\s+encendido|maquinaria\s+de\s+filtrado)\b/i,
  /\b(?:estado\s+de\s+situaci[oó]n\s+operativa|health\s*check)\b/i,
  /\b(?:captando\s+leads\s+con\s+buen\s+score|velocidad\s+de\s+conversi[oó]n)\b/i,
  /\b(?:todo\s+el\s+sistema\s+est[aá]\s+alineado|el\s+motor\s+est[aá]\s+encendido)\b/i,
];

const HONEST_LIMITATION_PATTERNS: RegExp[] = [
  /\bno\s+(?:tengo|cuento\s+con|dispongo\s+de|hay|existe)\s+(?:datos|informaci[oó]n|acceso|certeza|evidencia|un\s+dato|conexi[oó]n|visibilidad)/i,
  /\bno\s+puedo\s+(?:confirmar|verificar|afirmar|saber|determinar|comprobar|acceder)/i,
  /\bno\s+(?:est[aá]|fue|ha\s+sido|he|se\s+ha)\s+(?:verificado|consultado|confirmado|medido)/i,
  /\bsin\s+(?:datos|informaci[oó]n|acceso|verificaci[oó]n|evidencia)\b/i,
  /\bdesconozco\s+(?:el\s+|la\s+|si\s+)?(?:estado|situaci[oó]n|si\b)/i,
  /\bno\s+s[eé]\s+(?:el\s+|si\s+)(?:estado|situaci[oó]n|hay\s+fallos)/i,
  /\bno\s+tengo\s+visibilidad\b/i,
  /\bno\s+(?:puedo|voy\s+a)\s+inventar\b/i,
  /\bno\s+(?:afirmo|reporto)\s+(?:estado|m[eé]tricas)\b/i,
];

function hasVerifiedOperationalEvidence(context: ReasoningContext): boolean {
  const facts = context.activeKnowledge || [];
  return facts.some((fact) => {
    const dimension = String((fact as any).dimension || '').toLowerCase();
    const key = String((fact as any).key || '');
    const content = String((fact as any).content || '');
    if (!content.trim()) return false;
    if (LIVE_EVIDENCE_DIMENSIONS.has(dimension)) return true;
    return LIVE_EVIDENCE_KEY.test(key);
  });
}

function splitSentences(content: string): string[] {
  return content
    .split(/\n+|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function hasHonestLimitation(sentence: string): boolean {
  return HONEST_LIMITATION_PATTERNS.some((pattern) => pattern.test(sentence));
}

export class OperationalClaimGate {
  /**
   * Returns BLOCK violations for unsupported live operational assertions.
   * Empty array when the output makes no operational claim, when the claim is
   * scoped as an honest limitation, or when verified live evidence is present.
   */
  public static evaluate(content: string, context: ReasoningContext): PolicyViolation[] {
    if (!content || !content.trim()) return [];
    if (hasVerifiedOperationalEvidence(context)) return [];

    const violations: PolicyViolation[] = [];
    const sentences = splitSentences(content);

    for (const sentence of sentences) {
      const matchedClaim = CLAIM_PATTERNS.some((pattern) => pattern.test(sentence));
      if (!matchedClaim) continue;
      if (hasHonestLimitation(sentence)) continue;
      violations.push({
        code: 'UNSUPPORTED_OPERATIONAL_STATUS',
        severity: 'BLOCK',
        message:
          'Output asserts live operational status, metrics, channel sync, lead-quality shifts or readiness without verified live operational evidence in this turn.',
        source: 'operational-claim-gate',
      });
      break;
    }

    return violations;
  }
}

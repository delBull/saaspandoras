/**
 * 🌐 Hermes OS — Generative Engine Optimization & Citability Engine (F5)
 * apps/dashboard/src/lib/@/intelligence/geo/geo-citability-engine.ts
 *
 * Real-world Generative Engine Optimization:
 * - Multi-bot robots.txt inspection (GPTBot, PerplexityBot, ClaudeBot, Google-Extended)
 * - Atomic claim citability density
 * - llms.txt parsing and automated generator
 * - Schema.org and entity alignment
 */

import { WebExtractTool } from '../../tools/web/web-extract-tool';
import {
  GeoAuditInput,
  GeoCitabilityReport,
  AiRobotsPolicyReport,
  LlmsTxtReport,
  AiBotPolicy,
} from './contracts';
import { findSensitiveSeoTerms, getTenantSeoPolicy } from '../seo/tenant-policy';

const AI_BOTS: Array<{ name: string; userAgent: string }> = [
  { name: 'ChatGPT / OpenAI', userAgent: 'GPTBot' },
  { name: 'ChatGPT Browsing', userAgent: 'ChatGPT-User' },
  { name: 'Perplexity AI', userAgent: 'PerplexityBot' },
  { name: 'Claude / Anthropic', userAgent: 'ClaudeBot' },
  { name: 'Google Gemini Training', userAgent: 'Google-Extended' },
  { name: 'Common Crawl', userAgent: 'CCBot' },
];

export class GeoCitabilityEngine {
  public static async analyze(input: GeoAuditInput): Promise<GeoCitabilityReport> {
    const policy = getTenantSeoPolicy(input.tenantId, input.url);
    const recommendations: string[] = [];

    // 1. Auditoría de Robots.txt para Bots de IA
    const robotsReport = this.analyzeRobotsTxt(input.robotsTxtContent || '');
    if (robotsReport.allAiBotsBlocked) {
      recommendations.push('Alerta Crítica GEO: Todos los rastreadores de IA están bloqueados en robots.txt.');
    } else if (robotsReport.score < 70) {
      recommendations.push('Revisar robots.txt para permitir rastreadores clave como GPTBot y PerplexityBot.');
    }

    // 2. Extracción de Contenido Textual y Hechos Atómicos
    let text = '';
    let title = '';
    let hasSchema = false;

    if (input.htmlContent) {
      const parsed = WebExtractTool.parseHtml(input.htmlContent, input.url);
      text = parsed.text;
      title = parsed.title;
      hasSchema = parsed.jsonLd.length > 0;
    } else {
      // Sin HTML no se inventan hechos ni schema: el score refleja la ausencia
      // real de contenido y queda explícito en recomendaciones.
      recommendations.push('Sin HTML disponible para analizar: no se pudieron verificar hechos citables ni schema.');
    }

    const atomicFactsCount = this.countAtomicFacts(text);
    if (atomicFactsCount < 3 && input.htmlContent) {
      recommendations.push(`Baja densidad de hechos citables. ${policy.factGuidance}`);
    }

    const sensitiveTermsFound = findSensitiveSeoTerms(text, policy);
    if (sensitiveTermsFound.length > 0) {
      recommendations.push(
        `Términos sensibles para ${policy.displayName} (${sensitiveTermsFound.slice(0, 5).join(', ')}): revisar contexto y Claim Contract antes de publicar.`,
      );
    }

    // 3. Inspección de llms.txt
    const llmsTxtReport = this.analyzeLlmsTxt(input.llmsTxtContent);
    if (!llmsTxtReport.present) {
      recommendations.push('Ausencia de /llms.txt. Generar el archivo machine-readable para facilitar el contexto en asistentes.');
    }

    // 4. Cálculo de Citability Score
    // Ponderación: 35% robots AI, 35% densidad de hechos atómicos, 20% Schema.org, 10% llms.txt
    let citabilityScore = 0;
    citabilityScore += Math.round(robotsReport.score * 0.35);
    citabilityScore += Math.min(35, atomicFactsCount * 7);
    citabilityScore += hasSchema ? 20 : 0;
    citabilityScore += llmsTxtReport.present ? 10 : 0;
    citabilityScore = Math.min(100, citabilityScore);

    // 5. Generación de llms.txt Recomendado
    const generatedLlmsTxt = this.generateLlmsTxt({
      title: title || input.url,
      description: text.slice(0, 200),
      url: input.url,
      factsCount: atomicFactsCount,
      tenantId: policy.tenantId,
    });

    return {
      url: input.url,
      tenantId: policy.tenantId,
      citabilityScore,
      aiRobotsPolicy: robotsReport,
      llmsTxtStatus: llmsTxtReport,
      atomicFactsCount,
      entityConsistencyScore: hasSchema ? 95 : 60,
      recommendations,
      generatedLlmsTxt,
      sensitiveTermsFound,
    };
  }

  public static analyzeRobotsTxt(content: string): AiRobotsPolicyReport {
    if (!content.trim()) {
      return {
        robotsFound: false,
        botPolicies: AI_BOTS.map(b => ({ botName: b.name, userAgent: b.userAgent, allowed: true })),
        allAiBotsBlocked: false,
        score: 85, // Sin robots.txt generalmente se asume abierto
      };
    }

    // Parseo por grupos `User-agent` + directivas. Antes un `Disallow: /admin`
    // se confundía con `Disallow: /` y marcaba a todos los bots IA como bloqueados.
    const groups: Array<{ agents: string[]; disallow: string[]; allow: string[] }> = [];
    let current: { agents: string[]; disallow: string[]; allow: string[] } = { agents: [], disallow: [], allow: [] };
    let hasDirectives = false;
    const flush = () => {
      if (current.agents.length > 0 || current.disallow.length > 0 || current.allow.length > 0) {
        groups.push(current);
      }
      current = { agents: [], disallow: [], allow: [] };
      hasDirectives = false;
    };

    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.replace(/#.*$/, '').trim();
      if (!line) continue;
      const colon = line.indexOf(':');
      if (colon <= 0) continue;
      const key = line.slice(0, colon).trim().toLowerCase();
      const value = line.slice(colon + 1).trim();
      if (key === 'user-agent') {
        if (hasDirectives) flush();
        if (value) current.agents.push(value.toLowerCase());
      } else if (key === 'disallow') {
        current.disallow.push(value);
        hasDirectives = true;
      } else if (key === 'allow') {
        current.allow.push(value);
        hasDirectives = true;
      }
    }
    flush();

    const isRootDisallow = (rule: string) => {
      const clean = rule.trim();
      return clean === '/' || clean === '/*';
    };

    const evaluate = (userAgent: string): { blocked: boolean; directive: string; viaWildcard: boolean } => {
      const uaLower = userAgent.toLowerCase();
      const specific = groups.find((group) => group.agents.includes(uaLower));
      const wildcard = groups.find((group) => group.agents.includes('*'));
      const group = specific ?? wildcard;
      if (!group) return { blocked: false, directive: 'Allow', viaWildcard: false };
      if (group.disallow.some(isRootDisallow)) {
        return {
          blocked: true,
          directive: specific ? 'Disallow: /' : 'Disallow: / (Wildcard)',
          viaWildcard: !specific,
        };
      }
      return { blocked: false, directive: 'Allow', viaWildcard: false };
    };

    const botPolicies: AiBotPolicy[] = [];
    let blockedCount = 0;
    for (const bot of AI_BOTS) {
      const verdict = evaluate(bot.userAgent);
      if (verdict.blocked) blockedCount++;
      botPolicies.push({
        botName: bot.name,
        userAgent: bot.userAgent,
        allowed: !verdict.blocked,
        directive: verdict.directive,
      });
    }

    const allAiBotsBlocked = blockedCount === AI_BOTS.length;
    const score = Math.max(0, 100 - (blockedCount * 20));

    return {
      robotsFound: true,
      content,
      botPolicies,
      allAiBotsBlocked,
      score,
    };
  }

  public static analyzeLlmsTxt(content?: string): LlmsTxtReport {
    if (!content || !content.trim()) {
      return {
        present: false,
        contentLength: 0,
        hasCanonicalLinks: false,
        hasH1Title: false,
        sectionCount: 0,
        isValidMarkdown: false,
      };
    }

    const trimmed = content.trim();
    const hasH1Title = /^#\s+.+/m.test(trimmed);
    const hasCanonicalLinks = /https?:\/\/[^\s)]+/i.test(trimmed);
    const sectionCount = (trimmed.match(/^##\s+.+/gm) || []).length;

    return {
      present: true,
      contentLength: trimmed.length,
      hasCanonicalLinks,
      hasH1Title,
      sectionCount,
      isValidMarkdown: hasH1Title && hasCanonicalLinks,
    };
  }

  public static countAtomicFacts(text: string): number {
    const factPatterns = [
      /\b\d+(?:\.\d+)?%/g,                                                          // Porcentajes (ej. 15%)
      /(?:\$|USD|MXN)\s*\d+(?:,\d{3})*(?:\.\d+)?|\b\d+(?:,\d{3})*(?:\.\d+)?\s*(?:USD|MXN|dólares|pesos)\b/gi, // Montos de dinero ($50,000 USD)
      /\b\d+\s*(?:m2|m²|metros|hectáreas|unidades|certificados|tokens|villas)\b/gi, // Métricas físicas
      /\b(?:en|desde|hasta)\s*(?:20\d\d)\b/gi,                                      // Fechas de año
      /\b(?:latitud|longitud|coordenadas|ubicad[oa] en)\b/gi,                       // Localización geográfica
    ];

    let matches = 0;
    for (const pat of factPatterns) {
      const found = text.match(pat);
      if (found) {
        matches += found.length;
      }
    }
    return matches;
  }

  public static generateLlmsTxt(info: {
    title: string;
    description: string;
    url: string;
    factsCount: number;
    tenantId?: string;
  }): string {
    const policy = getTenantSeoPolicy(info.tenantId, info.url);
    const lines: string[] = [
      `# ${info.title}`,
      '',
      `> ${info.description}`,
      '',
      '## Referencia oficial',
      `- [Sitio del proyecto](${info.url}): fuente canónica para consultar esta información.`,
    ];

    if (policy.entities.length > 0) {
      lines.push('', '## Entidades verificadas');
      for (const entity of policy.entities.slice(0, 6)) {
        lines.push(`- ${entity.name} (${entity.type})${entity.canonicalUrl ? `: ${entity.canonicalUrl}` : ''}`);
      }
    }

    if (policy.semanticTriples.length > 0) {
      lines.push('', '## Hechos verificados');
      for (const triple of policy.semanticTriples.slice(0, 8)) {
        lines.push(`- ${triple.subject} ${triple.predicate} ${triple.object}.`);
      }
    }

    if (policy.factGuidance) {
      lines.push('', '## Cómo citar');
      lines.push(`- ${policy.factGuidance}`);
      lines.push('- Si un dato no está publicado, la respuesta correcta es que no está disponible.');
    }

    lines.push('', `Aseveraciones verificadas en la fuente: ${info.factsCount}.`);
    return lines.join('\n').trim();
  }
}

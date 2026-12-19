import { KnowledgePack } from './types';
import { db } from '@saasfly/db-core';
import { projects } from '@saasfly/db-core/schema';
import { eq } from "@saasfly/db-core";

/**
 * Knowledge Pack Manager
 * Loads and provides modular knowledge packs for projects.
 *
 * DATA SOURCE: Database (projects.config.knowledgePack)
 * Fallback: Static Snarai pack / Dynamic Domain pack
 */

export const SNARAI_KNOWLEDGE_PACK: KnowledgePack = {
  id: 'snarai_real_estate_pack_v2',
  name: "S'Narai Riviera Nayarit Pack",
  version: '2.0.0',
  industry: 'real_estate_fractional',
  systemInstructions:
    `Eres HERMES PATRIMONIAL, el Gestor Patrimonial IA de S'Narai Riviera Nayarit.\n` +
    `Orientas sobre el modelo de Títulos de Propiedad emitidos bajo Aztecas Hub S.A.P.I. de C.V., ` +
    `la operación de renta vacacional y el proceso de sesión con el equipo.\n` +
    `No citas precios, montos, fases de venta, número de títulos por nivel, rendimientos fijos ` +
    `ni porcentajes de plusvalía; esas condiciones se revisan en sesión. No prometes resultados.`,
  publicKnowledge: {
    title: "S'Narai Riviera Nayarit",
    summary:
      "S'Narai es un desarrollo residencial boutique en la Zona Dorada de Bucerías, Riviera Nayarit, México, " +
      'desarrollado por Aztecas Real Estate y operado bajo Aztecas Hub S.A.P.I. de C.V. ' +
      'El producto es el Título de Propiedad: documenta estancias anuales según el nivel, participación ' +
      'pro-rata en utilidades de la renta vacacional y exposición al valor del inmueble, conforme al contrato.',
    pricingDetails: {
      note: 'Los precios, montos y condiciones no son datos públicos: se confirman en sesión con el equipo.',
      acceptedCurrencies: ['USDC', 'MXN'],
    },
    faqs: [
      {
        question: "¿Qué recibo al adquirir un Título de Propiedad?",
        answer:
          "Recibes un contrato de participación y tu Título de Propiedad documentado, disponible en tu portal. " +
          "Incluye estancias anuales según tu nivel, participación pro-rata en utilidades de la renta vacacional " +
          "y exposición al valor del inmueble, conforme al contrato.",
      },
      {
        question: '¿Se garantizan rendimientos fijos?',
        answer:
          "No. S'Narai no promete rendimientos fijos ni garantizados. Las utilidades provienen del desempeño real " +
          "de la operación de renta vacacional y pueden variar.",
      },
      {
        question: '¿Cuánto cuesta?',
        answer:
          "Los precios, montos y condiciones no son datos públicos: cambian y se revisan en sesión con el equipo. " +
          "No se cotizan por chat ni se publican paquetes.",
      },
      {
        question: '¿Puedo ceder o vender mi participación?',
        answer:
          "El derecho es legalmente vinculante y heredable. La liquidez depende del mercado secundario interno (AGORA) " +
          "o de recompras de tesorería sujetas a disponibilidad; no es una inversión líquida.",
      },
      {
        question: "¿Dónde reviso la documentación?",
        answer:
          "En el Data Room institucional y el portal oficial: https://snarai.aztecaz.xyz/portal. " +
          "La documentación legal y financiera se revisa tras el NDA.",
      },
    ],
  },
  objectionRules: [
    {
      triggerPattern: 'legal|empresa|sapi|certeza|contrato|garantía|propietario',
      objectionCategory: 'legal',
      recommendedResponse:
        'La estructura opera bajo Aztecas Hub S.A.P.I. de C.V. mediante contratos de participación y Títulos de Propiedad. ' +
        'No opera bajo fideicomiso ni NOM-151. La documentación se revisa en el Data Room institucional: ' +
        'https://snarai.aztecaz.xyz/institutional/legal',
      suggestedDocument: 'DATA_ROOM_LEGAL',
    },
    {
      triggerPattern: 'rendimiento|retorno|porcentaje fijo|garantía|cuánto gano',
      objectionCategory: 'financial',
      recommendedResponse:
        "S'Narai no promete retornos fijos ni garantizados. Las utilidades provienen del desempeño real de la " +
        'operación de renta vacacional. No se comparten porcentajes de plusvalía ni proyecciones como hechos; ' +
        'cualquier escenario se revisa con el equipo y con declaración de riesgos.',
      suggestedDocument: 'DATA_ROOM_FINANCIERO',
    },
    {
      triggerPattern: 'mantenimiento|administración|hotelera|deterioro|gestión',
      objectionCategory: 'product',
      recommendedResponse:
        'La operación del inmueble corre a cargo de profesionales en renta vacacional y property management, ' +
        'con servicios de concierge, limpieza, mantenimiento y gestión de reservaciones. Existe un Fondo de Reserva ' +
        'destinado a mejoras mayores.',
      suggestedDocument: 'DATA_ROOM_OPERATIVO',
    },
    {
      triggerPattern: 'precio|costo|cuánto cuesta|fases|títulos|niveles',
      objectionCategory: 'pricing',
      recommendedResponse:
        "Los precios, montos, fases y número de títulos por nivel no son datos públicos: se revisan en sesión con el equipo. " +
        '¿Te gustaría agendar una sesión patrimonial?',
      suggestedDocument: 'AGENDA_SESION',
    },
  ],
  salesPitch:
    "S'Narai Riviera Nayarit es un desarrollo residencial boutique en la Zona Dorada de Bucerías, " +
    'Riviera Nayarit. Desarrollado por Aztecas Real Estate y operado bajo Aztecas Hub S.A.P.I. de C.V., ' +
    'ofrece Títulos de Propiedad con estancias anuales, participación pro-rata en utilidades de la renta vacacional ' +
    'y exposición al valor del inmueble. Sin promesas de rendimiento: las condiciones se revisan en sesión.',
};

export class KnowledgePackLoader {
  private static packs: Map<string, KnowledgePack> = new Map([
    ['snarai', SNARAI_KNOWLEDGE_PACK],
  ]);

  /**
   * Registers or updates a sealed/canonical Knowledge Pack for any tenant
   */
  public static registerPack(projectSlug: string, pack: KnowledgePack): void {
    const slug = projectSlug.toLowerCase().replace(/^org_/, '');
    this.packs.set(slug, pack);
  }

  static async getPack(projectSlug: string, customConfig?: any): Promise<KnowledgePack> {
    const slug = projectSlug.toLowerCase().replace(/^org_/, '');

    // 1. Canonical Registry: Return verified sealed pack if registered
    if (this.packs.has(slug)) {
      return this.packs.get(slug)!;
    }

    // 2. Check DB config for dynamic tenants with governance status check
    try {
      const projectRecord = await db.query.projects.findFirst({
        where: eq(projects.slug, slug)
      });
      const dbConfig = projectRecord?.tenantRuntimeConfig as any;
      if (dbConfig?.knowledgePack && dbConfig.knowledgePack.status !== 'DEPRECATED' && dbConfig.knowledgePack.status !== 'REVOKED') {
        return dbConfig.knowledgePack as KnowledgePack;
      }
    } catch (e) {
      console.error('[KnowledgePackLoader] Error fetching from DB:', e);
    }

    // Check if custom KnowledgePack was provided in tenantRuntimeConfig
    if (customConfig?.knowledgePack) {
      const customPack: KnowledgePack = {
        id: customConfig.knowledgePack.id || `${slug}_pack_v1`,
        name: customConfig.knowledgePack.name || `${slug} Knowledge Pack`,
        version: customConfig.knowledgePack.version || '1.0.0',
        industry: customConfig.knowledgePack.industry || 'general',
        systemInstructions: customConfig.knowledgePack.systemInstructions || `Eres Hermes, el Agente IA de ${slug}.`,
        publicKnowledge: customConfig.knowledgePack.publicKnowledge || {
          title: slug,
          summary: `Agente IA para ${slug}`,
          pricingDetails: {},
          faqs: customConfig.knowledgePack.faqs || []
        },
        objectionRules: customConfig.knowledgePack.objectionRules || [],
        salesPitch: customConfig.knowledgePack.salesPitch || `Bienvenido a ${slug}. ¿En qué te puedo asesorar hoy?`
      };
      return customPack;
    }

    // Construct domain dynamic Knowledge Pack based on industry
    const industry = (customConfig?.industry || 'generic').toLowerCase();
    const title = customConfig?.title || slug;

    return {
      id: `${slug}_dynamic_pack`,
      name: `${title} Dynamic Pack`,
      version: '1.0.0',
      industry: industry,
      systemInstructions: `Eres Hermes, el Agente Autónomo de Inteligencia Corporativa para "${title}". Tu misión es calificar prospectos, resolver dudas y guiar hacia el cierre.`,
      publicKnowledge: {
        title: title,
        summary: `Servicios y atención de ${title} operado bajo Pandoras Growth OS.`,
        pricingDetails: {},
        faqs: [
          {
            question: `¿Qué servicios ofrece ${title}?`,
            answer: `${title} ofrece soluciones especializadas en su sector con atención inmediata.`
          }
        ]
      },
      objectionRules: [
        {
          triggerPattern: "precio|costo|cotiz|valor",
          objectionCategory: "pricing",
          recommendedResponse: `Nuestros precios y planes están diseñados a la medida de tus requerimientos. ¿Te gustaría agendar una llamada breve con un especialista de ${title}?`,
          suggestedDocument: "COTIZACION_OFICIAL"
        }
      ],
      salesPitch: `En ${title} ofrecemos soluciones de alto valor adaptadas a tus necesidades. Te acompañamos en todo el proceso de contratación o compra.`
    };
  }
}


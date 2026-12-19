import { NextResponse } from 'next/server';
import { resolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { db } from '@saasfly/db';
import { hermesConversationMessages, portalOnboardingState, projects } from '@saasfly/db/schema';
import { eq, and, or, asc } from "@saasfly/db-core";
import { OnboardingStage } from '@saasfly/hermes-core';
import { DefaultOmnichannelGateway } from '@saasfly/hermes-core';
import { ControlPlaneContext } from '@saasfly/hermes-core';
import { HermesOnboardingOrchestrator } from '@saasfly/hermes-core';
import { RuntimeMessage } from '@saasfly/hermes-core';

const omnichannelGateway = new DefaultOmnichannelGateway();

interface PortalChatMessage {
  id: string;
  role: 'hermes' | 'user';
  content: string;
  timestamp: string;
  chips?: string[];
}

interface OrganizationOnboardingState {
  stage: OnboardingStage;
  messages: PortalChatMessage[];
}

function getTopicChips(topicId: string, orgName: string, orgSlug: string): string[] {
  const isKnownSnarai = orgSlug === 'snarai' || orgName.toLowerCase().includes('narai');

  switch (topicId) {
    case 'marketing':
      return isKnownSnarai ? [
        '🚀 Plan de Lanzamiento',
        '💎 Propuesta de Valor y Niveles',
        '🎯 Segmentación de Inversionistas',
        '📊 Campaña Meta & Funnels'
      ] : [
        `🚀 Plan de Crecimiento ${orgName}`,
        '💎 Propuesta de Valor',
        '🎯 Segmentación de Audiencia',
        '📊 Campañas y Canales'
      ];
    case 'tokenomics':
      return isKnownSnarai ? [
        '📜 Estructura de Títulos de Propiedad',
        '🏖️ Estancias Anuales por Nivel',
        '💰 Distribución Pro-Rata USDC',
        '🛡️ Exposición al Valor del Inmueble'
      ] : [
        `📜 Estructura de Activos — ${orgName}`,
        '💰 Modelo de Rendimiento y Utilidad',
        '🛡️ Respaldo y Custodia',
        '⚖️ Reglas de Gobernanza'
      ];
    case 'journeys':
      return [
        '🚨 Reglas de Escalación Humana',
        '📋 Cualificación de Prospectos',
        '📱 Flujo WhatsApp Concierge',
        '💬 Asistente Telegram'
      ];
    case 'general':
    default:
      return [
        '📊 Resumen de Rendimiento',
        '💎 Diagnóstico de Bóveda',
        '🤖 Configurar Nuevo Journey',
        '🔧 Políticas Institucionales'
      ];
  }
}

function getTopicInitialMessage(topicId: string, orgName: string, orgSlug: string, customWelcome?: string): PortalChatMessage {
  const isKnownSnarai = orgSlug === 'snarai' || orgName.toLowerCase().includes('narai');
  const now = new Date().toISOString();

  switch (topicId) {
    case 'marketing':
      return {
        id: `welcome_marketing_${Date.now()}`,
        role: 'hermes',
        content: isKnownSnarai
          ? `🎯 **Estrategia de Marketing & Lanzamiento — ${orgName}**\n\nConozco el dossier, el modelo de Título de Propiedad y el embudo de captura con consentimiento. Los precios, fases y condiciones se confirman en sesión con el equipo; no se recitan de memoria.\n\n¿Qué aspecto de la campaña, embudo o segmentación de inversionistas deseas estructurar hoy?`
          : `🎯 **Estrategia de Marketing & Crecimiento — ${orgName}**\n\nEstoy listo para calibrar tus canales de adquisición, copies publicitarios y embudos de prospección institucionales para **${orgName}**.\n\n¿Qué objetivo de marketing o campaña deseas trabajar hoy?`,
        timestamp: now,
        chips: getTopicChips('marketing', orgName, orgSlug)
      };
    case 'tokenomics':
      return {
        id: `welcome_tokenomics_${Date.now()}`,
        role: 'hermes',
        content: isKnownSnarai
          ? `🏛️ **Estructura Patrimonial — ${orgName}**\n\nEste canal está enfocado en la ingeniería patrimonial de la **Zona Dorada de Bucerías**:\n\n- 📜 **Producto:** Título de Propiedad de Aztecas Hub S.A.P.I. de C.V.\n- 🏖️ **Derechos de uso:** estancias anuales según el nivel (Explorador, Residente, Embajador y Riviera Owner)\n- 💰 **Participación:** utilidades pro-rata de la renta vacacional, según contrato\n- 🛡️ **Exposición:** valor del inmueble; sin promesas de rendimiento ni liquidez garantizada\n\nLas condiciones, precios y disponibilidad se revisan en sesión con el equipo. ¿Qué consulta tienes sobre el activo o la estructura?`
          : `🏛️ **Modelo de Negocio & Tokenomics — ${orgName}**\n\nEste canal analiza la estructura de capital, incentivos y economía de **${orgName}** según los contratos y la bóveda de conocimiento activa.\n\n¿Qué consulta tienes sobre el modelo o las reglas de distribución?`,
        timestamp: now,
        chips: getTopicChips('tokenomics', orgName, orgSlug)
      };
    case 'journeys':
      return {
        id: `welcome_journeys_${Date.now()}`,
        role: 'hermes',
        content: `🤖 **Automatizaciones & Embudo de Prospección — ${orgName}**\n\nControl de flujos conversacionales multicanal para **${orgName}**:\n\n- 📞 **Cualificación de Leads en WhatsApp y Telegram**\n- 🚨 **Escalación Humana Inmediata**\n- 📅 **Agendamiento y Cierre Asistido**\n\n¿Qué flujo deseas calibrar o activar?`,
        timestamp: now,
        chips: getTopicChips('journeys', orgName, orgSlug)
      };
    case 'general':
    default:
      const initialContent = customWelcome
        ? customWelcome
        : isKnownSnarai 
        ? `Hola. Soy **Hermes**, tu Asesor Patrimonial y Growth Intelligence Officer para **${orgName}**.\n\nConozco el modelo de Título de Propiedad, la bóveda de conocimiento y los canales conectados. ¿En qué objetivo estratégico nos enfocamos hoy?`
        : `Hola. Soy **Hermes**, el Concierge inteligente y sistema operativo de **${orgName}**.\n\nEstoy conectado a tu bóveda de conocimiento y canales activos. ¿En qué objetivo o consulta estratégica deseas enfocarte hoy?`;
      return {
        id: `welcome_general_${Date.now()}`,
        role: 'hermes',
        content: initialContent,
        timestamp: now,
        chips: getTopicChips('general', orgName, orgSlug)
      };
  }
}

async function loadOrCreateState(tenantId: string, orgName: string, orgSlug: string, orgId?: string): Promise<OrganizationOnboardingState> {
  try {
    const rows = await db
      .select()
      .from(portalOnboardingState)
      .where(
        or(
          eq(portalOnboardingState.tenantId, tenantId),
          eq(portalOnboardingState.tenantId, orgSlug),
          ...(orgId ? [eq(portalOnboardingState.tenantId, orgId)] : [])
        )
      )
      .limit(1);

    const existing = rows[0];
    if (existing) {
      return {
        stage: existing.stage as OnboardingStage,
        messages: (existing.messages ?? []) as PortalChatMessage[]
      };
    }
  } catch (err) {
    console.warn('[loadOrCreateState] query notice:', err);
  }

  // Attempt to read strategic intent from projects to tailor the Concierge welcome
  let conciergeWelcome: string | undefined;
  try {
    const [proj] = await db
      .select({ extraConfig: projects.extraConfig })
      .from(projects)
      .where(
        or(
          eq(projects.slug, orgSlug),
          eq(projects.slug, tenantId),
          ...(orgId && !isNaN(Number(orgId)) ? [eq(projects.id, Number(orgId))] : [])
        )
      )
      .limit(1);

    const intents = (proj?.extraConfig as any)?.intents;
    if (intents?.hermesPriority) {
      let priorityFocus = 'la atención estratégica a tu comunidad';
      if (intents.hermesPriority === 'INVESTOR_RELATIONS') priorityFocus = 'la atención e información a inversionistas';
      else if (intents.hermesPriority === 'CLIENT_SUPPORT') priorityFocus = 'la atención y resolución a clientes';
      else if (intents.hermesPriority === 'LEAD_GENERATION') priorityFocus = 'la captación y cualificación de prospectos';
      else if (intents.hermesPriority === 'FAQ_AUTOMATION') priorityFocus = 'el soporte institucional y preguntas frecuentes';

      conciergeWelcome = `Hola. Soy **Hermes**, el Concierge y Sistema Operativo de **${orgName}**.\n\nVeo que tu prioridad inicial es **${priorityFocus}**. Ya conozco la estructura básica de tu organización y estamos listos para configurarla juntos sin fricción.\n\n¿Qué debería saber primero sobre tu negocio o propuesta de valor?`;
    }
  } catch {
    // Non-blocking fallback
  }

  const initial = getTopicInitialMessage('general', orgName, orgSlug, conciergeWelcome);
  const initialState: OrganizationOnboardingState = {
    stage: 'BUSINESS_DISCOVERY',
    messages: [initial]
  };

  try {
    await db.insert(portalOnboardingState).values({
      tenantId,
      stage: initialState.stage,
      messages: initialState.messages as unknown as object
    });
  } catch (err) {
    console.warn('[loadOrCreateState] insert notice:', err);
  }
  return initialState;
}

async function saveState(tenantId: string, state: OrganizationOnboardingState): Promise<void> {
  try {
    await db
      .insert(portalOnboardingState)
      .values({
        tenantId,
        stage: state.stage,
        messages: state.messages as unknown as object
      })
      .onConflictDoUpdate({
        target: portalOnboardingState.tenantId,
        set: {
          stage: state.stage,
          messages: state.messages as unknown as object,
          updatedAt: new Date()
        }
      });
  } catch (err) {
    console.warn('[saveState] update notice:', err);
  }
}

export async function GET(request: Request) {
  try {
    if (process.env.HERMES_ENABLED === 'false') {
      return NextResponse.json({ error: 'Hermes is currently disabled' }, { status: 503 });
    }

    const { searchParams } = new URL(request.url);
    const organizationSlug = searchParams.get('organizationSlug');
    const topicId = searchParams.get('topicId') || 'general';

    if (!organizationSlug) {
      return NextResponse.json({ error: 'Missing organizationSlug' }, { status: 400 });
    }

    const context = await resolvePortalContext(organizationSlug);
    const tenantSlug = context.tenant.organizationSlug || context.organization.slug || organizationSlug;
    const orgId = context.tenant.organizationId;
    const orgName = context.organization.name || organizationSlug;
    const conversationId = `portal_${tenantSlug}_${topicId}`;

    // 0. Fetch actual onboarding stage from portalOnboardingState
    let currentStage: OnboardingStage = 'BUSINESS_DISCOVERY';
    try {
      const onboardingRows = await db
        .select({ stage: portalOnboardingState.stage })
        .from(portalOnboardingState)
        .where(
          or(
            eq(portalOnboardingState.tenantId, tenantSlug),
            eq(portalOnboardingState.tenantId, orgId),
            eq(portalOnboardingState.tenantId, organizationSlug),
            eq(portalOnboardingState.tenantId, String(context.organization.projectId))
          )
        )
        .limit(1);

      if (onboardingRows[0]?.stage) {
        currentStage = onboardingRows[0].stage as OnboardingStage;
      }
    } catch (err) {
      console.warn('[Portal Messages GET] onboardingRows fallback:', err);
    }

    const isKnownSnarai = tenantSlug === 'snarai' || orgName.toLowerCase().includes('narai');

    // 1. Fetch persisted messages from hermesConversationMessages
    let dbMessages: any[] = [];
    try {
      dbMessages = await db
        .select()
        .from(hermesConversationMessages)
        .where(
          and(
            or(
              eq(hermesConversationMessages.organizationId, tenantSlug),
              eq(hermesConversationMessages.organizationId, orgId),
              ...(isKnownSnarai ? [eq(hermesConversationMessages.organizationId, 'snarai')] : [])
            ),
            or(
              eq(hermesConversationMessages.conversationId, conversationId),
              eq(hermesConversationMessages.conversationId, `portal_${orgId}_${topicId}`),
              ...(topicId === 'general' ? [eq(hermesConversationMessages.conversationId, `portal_${orgId}`)] : [])
            )
          )
        )
        .orderBy(asc(hermesConversationMessages.sequence));
    } catch (err) {
      console.warn('[Portal Messages GET] dbMessages fallback:', err);
    }

    if (dbMessages.length > 0) {
      const mappedMessages: PortalChatMessage[] = dbMessages.map(m => ({
        id: m.id,
        role: m.role === 'ASSISTANT' ? 'hermes' : 'user',
        content: m.content,
        timestamp: m.createdAt.toISOString(),
      }));

      return NextResponse.json({
        success: true,
        topicId,
        stage: currentStage,
        messages: mappedMessages,
        chips: getTopicChips(topicId, orgName, tenantSlug)
      });
    }

    // 2. Return tailored initial state if no messages exist yet
    const topicInitial = getTopicInitialMessage(topicId, orgName, tenantSlug);
    return NextResponse.json({
      success: true,
      topicId,
      stage: currentStage,
      messages: [topicInitial],
      chips: getTopicChips(topicId, orgName, tenantSlug)
    });
  } catch (error: any) {
    console.error('[Portal Messages GET] Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const organizationSlug = searchParams.get('organizationSlug');
    const topicId = searchParams.get('topicId') || 'general';

    if (!organizationSlug) {
      return NextResponse.json({ error: 'Missing organizationSlug' }, { status: 400 });
    }

    const context = await resolvePortalContext(organizationSlug);
    const tenantSlug = context.tenant.organizationSlug || context.organization.slug || organizationSlug;
    const orgId = context.tenant.organizationId;
    const conversationId = `portal_${tenantSlug}_${topicId}`;

    await db
      .delete(hermesConversationMessages)
      .where(
        and(
          or(
            eq(hermesConversationMessages.organizationId, tenantSlug),
            eq(hermesConversationMessages.organizationId, orgId),
            eq(hermesConversationMessages.organizationId, 'snarai')
          ),
          or(
            eq(hermesConversationMessages.conversationId, conversationId),
            eq(hermesConversationMessages.conversationId, `portal_${orgId}_${topicId}`),
            ...(topicId === 'general' ? [eq(hermesConversationMessages.conversationId, `portal_${orgId}`)] : [])
          )
        )
      );

    return NextResponse.json({ success: true, message: `Historial de ${topicId} limpiado` });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (process.env.HERMES_ENABLED === 'false') {
      return NextResponse.json({ error: 'Hermes is currently disabled' }, { status: 503 });
    }

    const body = await request.json();
    const { organizationSlug, content, clientMessageId } = body;

    if (!organizationSlug || !content) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const context = await resolvePortalContext(organizationSlug);
    const tenantId = context.organization.slug;
    const orgName = context.organization.name || organizationSlug;

    const cpCtx: any = new ControlPlaneContext(
      context.tenant.sessionId,
      context.tenant.actorId,
      context.tenant.role as any,
      context.tenant.permissions as any,
      [{ organizationId: context.tenant.organizationId, role: context.tenant.role as any }]
    );

    const normalizedInbound = await omnichannelGateway.receive({
      channelType: 'portal',
      externalId: clientMessageId || `msg_${Date.now()}`,
      rawPayload: {
        content,
        clientMessageId
      }
    }, cpCtx);

    const state = await loadOrCreateState(tenantId, orgName, organizationSlug, context.tenant.organizationId);
    const currentStage = state.stage;

    const userMsg: PortalChatMessage = {
      id: normalizedInbound.message.externalMessageId,
      role: 'user',
      content: normalizedInbound.message.content,
      timestamp: normalizedInbound.receivedAt.toISOString()
    };
    state.messages.push(userMsg);

    const orchestrator = new HermesOnboardingOrchestrator();
    const currentMsg: RuntimeMessage = {
      id: userMsg.id,
      role: 'USER',
      content: userMsg.content,
      createdAt: new Date(userMsg.timestamp),
    };

    const orchestratorResult = await orchestrator.processTurn(
      tenantId,
      currentStage,
      currentMsg,
      {
        actorId: context.tenant.actorId,
        // El runtime usa el slug como organizationId (mismo valor que `tenantId`);
        // enviar el UUID canónico aquí provocaba K11-A11 organizationId mismatch.
        organizationId: tenantId,
        channel: 'PORTAL_AUTHENTICATED',
        role: context.tenant.role as any,
        permissions: context.tenant.permissions as any,
        sessionId: context.tenant.sessionId,
      } as any
    );

    const hermesMsg: PortalChatMessage = {
      id: `hermes_${Date.now()}`,
      role: 'hermes',
      content: orchestratorResult.replyText,
      timestamp: new Date().toISOString(),
      chips: orchestratorResult.chips
    };
    state.messages.push(hermesMsg);
    state.stage = orchestratorResult.nextStage;

    await saveState(tenantId, state);

    return NextResponse.json({
      success: true,
      stage: state.stage,
      reply: orchestratorResult.replyText,
      chips: orchestratorResult.chips,
      messages: state.messages,
      correlationId: normalizedInbound.correlationId
    });

  } catch (error: any) {
    console.error('[Portal Messages POST] Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

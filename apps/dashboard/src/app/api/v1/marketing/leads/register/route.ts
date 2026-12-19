import { NextRequest, NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { 
  marketingLeads, 
  marketingLeadEvents, 
  users, 
  integrationClients,
  marketingLeadStatusEnum,
  marketingLeadIntentEnum,
  projects,
  partnerReputationEvents,
  ambassadors
} from '@saasfly/db/schema';
import { eq, and, or, sql, ilike, normalizeLeadSource, recordMissingLeadSource } from "@saasfly/db-core";
import { IntegrationKeyService } from '@/lib/integrations/auth';
import { IdentityService } from '@/lib/marketing/identity-service';
import { resolveGrowthAction } from '@/lib/marketing/growth-engine/engine';
import { executeGrowthActions, computeNextGrowthMetadata } from '@/lib/marketing/growth-engine/actions';
import { IdentityResolver } from '@saasfly/shared';
import { AttributionManager } from '@/lib/marketing/scoring-engine';
import { resolveProjectSlug } from '@saasfly/shared';
import { detectProductFromOrigin } from '@saasfly/shared';
import { isTrustedInternalOrigin } from '@/lib/marketing/internal-origin';


export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/marketing/leads/register
 * 
 * Scalable endpoint for multi-tenant lead ingestion.
 * 
 * Header: x-api-key - Validated against integration_clients
 * Body: {
    "email": "user@example.com",
    "name": "John Doe", (optional)
    "intent": "whitelist", (optional, default: explore)
    "consent": true, (required)
    "metadata": {} (optional)
 }
 */
export async function POST(req: NextRequest) {
  try {
    // 1. Authenticate Request
    const rawAuth = req.headers.get('authorization');
    const apiKey = req.headers.get('x-api-key') || (rawAuth?.startsWith('Bearer ') ? rawAuth.substring(7) : null);
    const userAgent = req.headers.get('user-agent') || 'unknown';
    const ip = req.headers.get('x-forwarded-for') || 'unknown';

    console.error(`[Growth OS] ➡️  New Lead Registration attempt from IP: ${ip}, API Key: ${apiKey?.substring(0, 10)}...`);

    // Use request origin/referer as fallback for origin if not provided in body
    // SECURITY: Origin-based internal routing is tolerated for the dashboard's own
    // public marketing forms, but the X-Internal-Service header is NEVER trusted
    // (fully spoofable by any anonymous client).
    const requestOrigin = req.headers.get('origin') || req.headers.get('referer');

    // Sólo dominios propios (hostname exacto/subdominio), localhost o el host
    // configurado. Nunca `includes`: un origen o Referer ajeno con la cadena
    // `pandoras.finance` no debe autenticar como tráfico interno.
    const isInternalDashboard = isTrustedInternalOrigin(requestOrigin);
    
    // EXPLICIT ROUTING: Generic Origin Resolution
    // Instead of hardcoding projects, we look up if the origin hostname is registered
    let autoDiscoveredProjectId: number | null = null;
    let resolutionMethod = 'unknown';

    if (requestOrigin) {
      try {
        const url = new URL(requestOrigin);
        const host = url.hostname.replace('www.', '');
        
        const projectMatch = await db.query.projects.findFirst({
          where: (projects, { sql }) => sql`${projects.allowedDomains}::jsonb ?? ${host}`,
          columns: { id: true }
        });

        if (projectMatch) {
          autoDiscoveredProjectId = projectMatch.id;
          resolutionMethod = 'origin_autodiscovery';
          console.info(`[Growth OS] 🎯 Project Auto-Discovered via Origin: ID=${autoDiscoveredProjectId}, Host=${host}`);
        }
      } catch (e) {
        console.warn(`[Growth OS] Failed to parse request origin for autodiscovery: ${requestOrigin}`);
      }
    }

    let client;
    if (!apiKey && isInternalDashboard) {
      console.info(`[Growth OS] Internal Origin Request. Origin: ${requestOrigin}`);
      // If autoDiscoveredProjectId exists, find its client or fallback to project
      if (autoDiscoveredProjectId) {
        client = await db.query.integrationClients.findFirst({
          where: eq(integrationClients.projectId, autoDiscoveredProjectId)
        });
      }

      if (!client) {
        const targetProjectId = autoDiscoveredProjectId;
        const mainProject = targetProjectId
          ? await db.query.projects.findFirst({ where: eq(projects.id, targetProjectId) })
          : await db.query.projects.findFirst({
              where: (p, { or, ilike }) => or(
                ilike(p.slug, 'pandoras'),
                ilike(p.slug, 'pandoras-protocol'),
                ilike(p.slug, 'snarai')
              )
            });

        if (mainProject) {
          client = {
            projectId: mainProject.id,
            name: `${mainProject.title} (Internal Origin)`,
            environment: 'production'
          } as any;
          console.info(`[Growth OS] Resolved Internal Client for Project: ${mainProject.slug} (ID: ${mainProject.id})`);
        }
      }
    } else if (apiKey) {
      client = await IntegrationKeyService.validateKey(apiKey);
    }

    if (!client) {
      console.warn(`[SECURITY] Invalid or missing API Key attempt: ${apiKey?.substring(0, 12) || 'NONE'} from IP: ${ip}, Origin: ${requestOrigin}`);
      return NextResponse.json({ error: 'Invalid or missing API Key' }, { status: 403 });
    }

    const { keyType = 'secret', keyEnv = 'production', projectId: clientProjectId } = client as any;

    // 2. Parse & Validate Body (Greedy Capture)
    const body = await req.json();
    
    // Support both flat (Narai) and structured (Pandoras) formats
    let email = body.email || body.userEmail;
    let name = body.name || body.userName || body.Nombre || body.nombre || body.metadata?.name || body.metadata?.Nombre;
    let phoneNumber = body.phoneNumber || body.phone || body.whatsapp || body.WhatsApp || body.telefono || body.Telefono || body.metadata?.whatsapp || body.metadata?.phone || body.metadata?.phoneNumber;
    let walletAddress = body.walletAddress || body.wallet || body.metadata?.wallet;
    let fingerprint = body.fingerprint || body.fp;
    let origin = body.origin || requestOrigin;
    let intent = (body.intent || body.metadata?.intent || 'explore').toLowerCase();
    
    // High-Intent Detection (Narai specific keywords).
    // Los leads de las landings verticales declaran su vertical en
    // `metadata.vertical`; para ellos el intent explícito manda y el texto del
    // mensaje no lo sobreescribe (p. ej. un dueño que escribe «departamento» no
    // es un inversionista VIP).
    const highIntentKeywords = ['full_unit', 'full unit', 'departamento', 'unidad', 'inversionista', 'investor', 'full unit narai'];
    const hasDeclaredVertical = typeof body.metadata?.vertical === 'string' && body.metadata.vertical.trim().length > 0;
    const bodyString = JSON.stringify(body).toLowerCase();
    const isHighIntent = !hasDeclaredVertical && highIntentKeywords.some(k => bodyString.includes(k));
    
    if (isHighIntent) {
      intent = 'invest';
    }

    let consent = body.consent ?? true; 
    let bodyScope = body.scope;
    let projectId = body.projectId;

    // Collect everything else into metadata automatically
    const knownKeys = ['email', 'userEmail', 'name', 'userName', 'phoneNumber', 'phone', 'whatsapp', 'walletAddress', 'wallet', 'fingerprint', 'fp', 'origin', 'intent', 'consent', 'metadata', 'projectId', 'scope'];
    let metadata = { ...(body.metadata || {}) };
    
    Object.keys(body).forEach(key => {
      if (!knownKeys.includes(key)) {
        metadata[key] = body[key];
      }
    });

    if (!origin && requestOrigin) {
      origin = requestOrigin;
    }

    // Resolve Project Context - Support both ID (numeric) and Slug (string)
    let targetProjectId: number;
    resolutionMethod = 'unknown';

    // Priority 1: Explicit projectId passed in body or query param
    if (projectId && !isNaN(Number(projectId))) {
      targetProjectId = Number(projectId);
      resolutionMethod = 'explicit_id';
    } else if (projectId && typeof projectId === 'string' && projectId !== 'external') {
      const canonicalSlug = resolveProjectSlug(projectId);
      const projectBySlug = await db.query.projects.findFirst({
        where: (projects, { ilike, eq, or }) => or(
          ilike(projects.slug, canonicalSlug),
          ilike(projects.slug, projectId)
        ),
        columns: { id: true }
      });

      if (projectBySlug) {
        targetProjectId = projectBySlug.id;
        resolutionMethod = 'slug_match';
      } else {
        targetProjectId = Number(clientProjectId || 2); // Default to Project 2 (Narai/S'Narai) or Client default
        resolutionMethod = 'slug_mismatch_fallback';
      }
    } 
    // Priority 2: Generic Autodiscovery via Origin/Allowed-Domains
    else if (autoDiscoveredProjectId) {
      targetProjectId = autoDiscoveredProjectId;
      resolutionMethod = 'origin_autodiscovery_final';
    } 
    // Priority 3: Standard resolution (Client API Key default or Fallback)
    else {
      targetProjectId = Number(clientProjectId || 2); // Default to S'Narai (ID 2) or client default
      resolutionMethod = 'client_default';
    }

    // HARDCODE HERMES:
    // If the modal explicitly sent "hermes", we assign it to Pandora's Access (ID 15)
    // to avoid creating a fake project in the DB, but we keep a flag to name it Hermes later.
    let isHermesLead = false;
    if (projectId === 'hermes' || targetProjectId === 51) {
      targetProjectId = 15; // Pandora's Access DB ID
      isHermesLead = true;
      resolutionMethod = 'explicit_hermes_override';
    }

    console.error(`[Growth OS] 🎯 Project Resolved: ID=${targetProjectId}, Method=${resolutionMethod}, Requested=${projectId}`);

    // ── TENANT SCOPE ENFORCEMENT ──────────────────────────────────────────────
    // API-key clients may ONLY write leads to their own project. An explicit
    // projectId in the body must match the authenticated client's tenant,
    // otherwise this is a cross-tenant write attempt.
    if (apiKey && clientProjectId && Number(clientProjectId) !== targetProjectId) {
      console.warn(`[SECURITY] Cross-tenant lead write blocked: client project ${clientProjectId} attempted target ${targetProjectId} from IP ${ip}`);
      return NextResponse.json({ error: 'Project scope denied' }, { status: 403 });
    }

    // --- ATTRIBUTION ENGINE RESOLUTION ---
    const { AttributionResolver } = await import('@/lib/domain/attribution-resolver');
    const attributionContext = {
      trackerId: metadata.trackerId || body.trackerId || null,
      campaignId: metadata.campaignId || body.campaignId || null,
      assetId: metadata.assetId || body.assetId || null,
      source: metadata.utm_source || body.utm_source || metadata.source || body.source || null,
      medium: metadata.utm_medium || body.utm_medium || metadata.medium || body.medium || null,
      campaign: metadata.utm_campaign || body.utm_campaign || metadata.campaign || body.campaign || null,
      content: metadata.utm_content || body.utm_content || metadata.content || body.content || null,
      term: metadata.utm_term || body.utm_term || metadata.term || body.term || null,
      referrer: metadata.ref || metadata.referrer || body.ref || body.referrer || null,
      landingPage: metadata.landingPage || body.landingPage || null,
      firstTouch: metadata.firstTouch || body.firstTouch || null,
      lastTouch: metadata.lastTouch || body.lastTouch || null,
      sessionId: metadata.sessionId || body.sessionId || null,
    };
    
    const resolvedAttribution = await AttributionResolver.resolve(targetProjectId, attributionContext);
    console.info(`[Attribution] Resolved Campaign: ${resolvedAttribution.campaignId}, Asset: ${resolvedAttribution.assetId}, Source: ${resolvedAttribution.source}`);

    // --- DUAL ENGINE AUTO-ROUTING ---
    // Detect Scope & Owner Context based on Origin or Explicit Body
    const B2B_PATHWAYS = ['/founders', '/protocol', '/protocol-story', '/start', '/utility', '/help', '/growth-os'];
    const isB2BOrigin = origin && B2B_PATHWAYS.some(path => origin.includes(path));
    
    // Rule: If it's B2B origin OR explicitly b2b in body -> scope: b2b
    // Rule: B2B is ALWAYS owner: pandora. B2C is usually owner: client unless it's Pandoras own B2C
    const scope = (bodyScope === 'b2b' || isB2BOrigin) ? 'b2b' : 'b2c';

    // ── PLATFORM OS v3: Auto-assign Product Context ──────────────────────────────
    // 🔒 S'Narai (projectId=2) always defaults to TOKENIZATION — never overridden.
    // detectProductFromOrigin() checks URL path patterns to assign the correct product.
    const { productFamily, product: detectedProduct } = detectProductFromOrigin(origin || requestOrigin);
    // Allow explicit override from body (e.g. direct B2B form submissions)
    const finalProductFamily = body.productFamily || productFamily;
    const finalProduct = body.product || detectedProduct;

    // 1.5 Security Check: Allowed Domains (ONLY FOR PUBLIC KEYS)
    let projectContext = await db.query.projects.findFirst({
      where: eq(projects.id, targetProjectId),
      columns: { 
        allowedDomains: true, 
        slug: true, 
        title: true, 
        businessCategory: true,
        discordWebhookUrl: true,
        description: true,
        tagline: true,
        whatsappPhone: true
      }
    });

    if (!projectContext) {
      // Fallback to S'Narai (ID 2) or first active project so multi-tenant key never fails with 404
      projectContext = await db.query.projects.findFirst({
        where: or(eq(projects.id, 2), eq(projects.slug, 'snarai')),
        columns: {
          allowedDomains: true,
          slug: true,
          title: true,
          businessCategory: true,
          discordWebhookUrl: true,
          description: true,
          tagline: true,
          whatsappPhone: true
        }
      });
    }

    if (!projectContext) {
      return NextResponse.json({ error: 'Invalid project context' }, { status: 404 });
    }

    // --- REFINED ECOSYSTEM SEPARATION (Phase 2.1) ---
    // Core Pandora projects: pandoras_access
    // Everything else: 'client' protocol
    const isCorePandora = ['pandoras', 'pandoras_access', 'pandoras-protocol'].includes(projectContext.slug);
    const ownerContext = isCorePandora ? 'pandora' : 'client';
    const leadType = scope === 'b2b' ? 'founder_prospect' : 'user_prospect';



    if (consent !== true) {
      return NextResponse.json({ error: 'Consent is required' }, { status: 400 });
    }

    // --- TAG PREFIXING SYSTEM ---
    const prefix = scope === 'b2b' ? 'B2B_' : 'B2C_';
    let processedMetadata = metadata || {};
    
    // Inject Resolved Attribution into metadata
    processedMetadata.attribution = {
      context: attributionContext,
      resolved: resolvedAttribution
    };

    if (processedMetadata.tags && Array.isArray(processedMetadata.tags)) {
      processedMetadata.tags = processedMetadata.tags.map((t: string) => 
        t.startsWith('B2B_') || t.startsWith('B2C_') ? t : `${prefix}${t.toUpperCase()}`
      );
    } else if (!processedMetadata.tags) {
       // Add default tag based on intent
       processedMetadata.tags = [`${prefix}${intent?.toUpperCase() || 'EXPLORE'}`];
    }

    const existingUser = email ? await db.query.users.findFirst({
        where: eq(users.email, email.toLowerCase())
    }) : null;

    // --- IDENTITY LAYER RESOLUTION (Foundational SaaS) ---
    const identityId = await IdentityResolver.resolveIdentity({
      fingerprint,
      email,
      walletAddress,
      // If we have a user from the session or auth, pass it here
      userId: existingUser?.id || null
    });

    // `phoneNumber` es la cuarta identidad: sin esto, un lead que sólo deja
    // WhatsApp (el caso normal en este negocio) no se podía registrar.
    const identityHash = IdentityService.getIdentityHash(email, walletAddress, fingerprint, phoneNumber);

    if (!identityHash) {
      return NextResponse.json({ error: 'Failed to resolve identity' }, { status: 400 });
    }

    // 4. Ingest Lead (Smart Upsert with Metadata Merge)
    const orConditions = [];
    if (email) orConditions.push(eq(marketingLeads.email, email.toLowerCase()));
    if (walletAddress) orConditions.push(eq(marketingLeads.walletAddress, walletAddress));
    if (fingerprint) orConditions.push(eq(marketingLeads.fingerprint, fingerprint));
    orConditions.push(eq(marketingLeads.identityHash, identityHash));

    const existingLead = await db.query.marketingLeads.findFirst({
      where: and(
        eq(marketingLeads.projectId, targetProjectId),
        or(...orConditions)
      ),
      columns: { id: true, metadata: true, email: true, walletAddress: true, name: true, phoneNumber: true, origin: true, fingerprint: true, status: true }
    });

    const alreadyRegistered = !!existingLead;
    let finalMetadata = processedMetadata;

    if (existingLead) {
      // Merge: Keep old growth data, update other fields
      const oldMeta = (existingLead.metadata as any) || {};
      finalMetadata = {
        ...oldMeta,
        ...processedMetadata,
        growth: oldMeta.growth || processedMetadata.growth // Prioritize old growth history
      };
    }

    const baseLeadData = {
      userId: existingUser?.id || null,
      projectId: targetProjectId,
      ownerContext: ownerContext as any,
      scope: scope as any,
      identityId: identityId,
      leadType,
      email: email?.toLowerCase() || (existingLead as any)?.email || null,
      name: name || (existingLead as any)?.name || null,
      phoneNumber: phoneNumber || (existingLead as any)?.phoneNumber || null,
      walletAddress: walletAddress || existingUser?.walletAddress || (existingLead as any)?.walletAddress || null,
      fingerprint: fingerprint || (existingLead as any)?.fingerprint || null,
      identityHash: identityHash,
      origin: origin || (existingLead as any)?.origin || null,
      // El utm_source (= código de la publicación, p. ej. `god2f7wy`) es el origen
      // real y es lo que agrupan los reportes del embudo. Antes quedaba null.
      source: normalizeLeadSource(attributionContext.source || (existingLead as any)?.source),
      referrer: processedMetadata.ref || processedMetadata.referrer || body.ref || (existingLead as any)?.referrer || null,
      intent: (['invest', 'explore', 'whitelist', 'earn', 'other'].includes(intent) ? intent : 'explore') as any,
      // Un formulario marca consent=true; un mensaje entrante (DM) NO es opt-in de marketing.
      consent: body.consent === false ? false : true,
      metadata: finalMetadata,
      status: (isHighIntent ? 'hot' : (existingLead ? (existingLead as any).status : 'active')) as any,
      score: isHighIntent ? 100 : (existingLead ? undefined : 50),
      // Platform OS v3: Product context
      productFamily: finalProductFamily,
      product: finalProduct,
      crmStage: (existingLead as any)?.crmStage || 'LEAD',
      updatedAt: new Date(),
    };

    const [result] = await (async () => {
      try {
        if (existingLead) {
          return await db.update(marketingLeads)
            .set(baseLeadData)
            .where(eq(marketingLeads.id, existingLead.id as any))
            .returning();
        } else {
          return await db.insert(marketingLeads)
            .values({ ...baseLeadData, createdAt: new Date() })
            .returning();
        }
      } catch (dbErr: any) {
        console.error('🚨 [Postgres Fatal] Error during Lead Ingestion:', dbErr);
        throw dbErr;
      }
    })();

    // 4.4. Atribución obligatoria: un lead nuevo sin origen se marca para contarlo.
    if (result && !existingLead) {
      await recordMissingLeadSource(db, {
        leadId: result.id,
        source: attributionContext.source,
        projectId: targetProjectId,
        origin: typeof result.origin === 'string' ? result.origin : null,
      });
    }

    // 4.5. Log Attribution Touch (Foundational SaaS)
    if (result) {
      if (resolvedAttribution.assetId && attributionContext.trackerId) {
        try {
          const { shortlinks } = await import('@/db/schema');
          const tracker = await db.query.shortlinks.findFirst({
            where: eq(shortlinks.slug, attributionContext.trackerId)
          });
          
          if (tracker) {
             // Create an explicit event linking the lead to this asset
             const { marketingLeadEvents } = await import('@/db/schema');
             await db.insert(marketingLeadEvents).values({
               leadId: result.id,
               type: 'ASSET_ATTRIBUTION',
               payload: {
                 trackerId: attributionContext.trackerId,
                 assetId: resolvedAttribution.assetId,
                 shortlinkId: tracker.id
               }
             });
          }
        } catch(e) {
          console.error('[Growth OS] Error explicitly logging tracker asset:', e);
        }
      }

      await AttributionManager.logTouch(
        result.id.toString(),
        resolvedAttribution.campaignId,
        'lead_captured',
        { 
          origin: result.origin, 
          method: resolutionMethod,
          identityId: identityId,
          trackerId: attributionContext.trackerId || null,
          assetId: resolvedAttribution.assetId,
          source: resolvedAttribution.source,
          utm_campaign: attributionContext.campaign
        }
      );

      // Reputation Engine: Grant points for new referred leads
      const finalReferrer = resolvedAttribution.creatorId || result.referrer;
      if (!alreadyRegistered && finalReferrer) {
        try {
          const ambassador = await db.query.ambassadors.findFirst({
            where: eq(ambassadors.referralCode, finalReferrer as string)
          });
          
          if (ambassador) {
            await db.insert(partnerReputationEvents).values({
              ambassadorId: ambassador.id,
              event: 'LEAD_CAPTURED',
              points: 10
            });
            console.error(`[Reputation OS] 🏆 Granted 10 points to Partner ${ambassador.id} for new lead`);
          }
        } catch (e) {
          console.error('[Reputation OS] Error granting points:', e);
        }
      }
    }

    // 5. CRM Synchronization (Isolated for B2B)
    if (scope === 'b2b' && result) {
      const { syncLeadAsClient } = await import('@/actions/leads');
      await syncLeadAsClient({
        name: result.name || undefined,
        email: result.email || undefined,
        source: origin || 'direct',
        metadata: processedMetadata
      });
    }

    // 6. Growth Engine Trigger
    const GROWTH_ENGINE_V2 = true;
    try {
    if (GROWTH_ENGINE_V2 && result) {
      // Re-resolve phone from body as last-resort (in case DB upsert didn't preserve it)
      const resolvedPhone = result.phoneNumber || phoneNumber || 
        body.metadata?.whatsapp || body.metadata?.phone || body.metadata?.phoneNumber || null;

      const engineResult = resolveGrowthAction('LEAD_CAPTURED', {
        id: result.id,
        email: result.email,
        name: result.name,
        phoneNumber: resolvedPhone,
        intent: result.intent as string,
        projectId: result.projectId,
        scope: result.scope as 'b2b' | 'b2c',
        metadata: result.metadata
      });
      
      console.error(`[Growth OS] 🧠 Engine Result: Actions=${JSON.stringify(engineResult?.actions || [])}, Rule=${engineResult?.ruleId}`);
      
      // A lead is "new" if it has no prior growth execution history
      const existingGrowthMeta = (result.metadata as any)?.growth;
      const isNewLead = !existingGrowthMeta?.executedActions || Object.keys(existingGrowthMeta.executedActions).length === 0;
      
      // Force VIP bypass for high-intent invest leads regardless of prior registration
      // (user may have re-submitted with a higher intent — always re-trigger VIP path)
      const isVipIntent = result.intent === 'invest' || 
        (result.metadata as any)?.tags?.some((t: string) => t?.toUpperCase?.().includes('FULL_UNIT'));
      const forceBypass = body.forceBypass === true || metadata?.forceBypass === true || isNewLead || isVipIntent;
      
      if (isVipIntent && existingGrowthMeta?.executedActions?.['SEND_VIP_CONCIERGE_WELCOME']) {
        // Reset VIP concierge flag so it can re-fire with correct project context
        delete existingGrowthMeta.executedActions['SEND_VIP_CONCIERGE_WELCOME'];
        console.error(`[Growth OS] 🎖️ VIP intent detected — resetting VIP concierge for re-fire.`);
      }

      if (isNewLead) {
        console.error(`[Growth OS] 🆕 New lead detected — bypassing cooldown to ensure welcome email & notifications fire.`);
      }

      if (engineResult && engineResult.actions.length > 0) {
        console.error(`[Growth OS] 🚀 Triggering ${engineResult.actions.length} actions for ${result.email}... (ForceBypass: ${forceBypass})`);
        console.error(`[Growth OS] 📩 Executing actions: ${JSON.stringify(engineResult.actions)} for Project: ${projectContext?.slug} (category: ${projectContext?.businessCategory})`);
        await executeGrowthActions(engineResult.actions, {
          lead: { ...result, phoneNumber: resolvedPhone } as any,
          project: {
            id: targetProjectId,
            slug: isHermesLead ? 'hermes' : projectContext.slug,
            name: isHermesLead ? 'Hermes AI' : (projectContext?.title || 'Protocolo Ecosystem'),
            businessCategory: projectContext?.businessCategory || 'other',
            differentiator: projectContext?.tagline || projectContext?.description || null,
            discordWebhookUrl: projectContext?.discordWebhookUrl || null,
            whatsappPhone: projectContext?.whatsappPhone || null
          } as any
        }, { 
          ruleId: engineResult.ruleId || 'LEAD_CAPTURED',
          bypassCooldown: forceBypass 
        });
      }

      // --- MARKET ATTACK TRIGGER ---
      if (isVipIntent) {
        console.error(`[Growth OS] 🛡️ High-Intent VIP detected (${result.email}). Launching Market Attack sequence...`);
        const { MarketingEngine } = await import('@/lib/marketing/engine');
        await MarketingEngine.startCampaign("Market Attack", { leadId: result.id });
      }
    }
    } catch (growthEngineErr: any) {
      // Non-blocking: lead ingestion must NEVER fail because the Growth Engine
      // (which relies on db.transaction + SELECT FOR UPDATE) is unavailable under
      // the neon-http driver. Log and continue — alerts/webhooks still fire below.
      console.error(`[Growth OS] ⚠️ Growth Engine failed (non-blocking): ${growthEngineErr?.message || growthEngineErr}`);
    }

    if (!result) {
        return NextResponse.json({ error: 'Failed to process lead' }, { status: 500 });
    }

    // 🔔 Bull's Lab Webhook Emission (Fast Path Optimization)
    try {
      const { WebhookService } = await import('@/lib/integrations/webhook-service');
      const eventName = alreadyRegistered ? 'lead.returning' : 'lead.new';
      
      console.log(`[Webhook] Queuing ${eventName} for ${result.email}...`);
      
      await WebhookService.queueEvent('system', eventName, {
        event: eventName,
        timestamp: new Date().toISOString(),
        data: {
          lead_id: result.id,
          email: result.email,
          name: result.name,
          wallet_address: result.walletAddress,
          phone_number: result.phoneNumber,
          project_id: result.projectId,
          project_slug: projectContext?.slug,
          status: result.status,
          quality: result.quality,
          intent: result.intent,
          score: result.score,
          source: result.origin,
          already_registered: alreadyRegistered,
        }
      });

      // 🚀 FAST PATH: Trigger immediate background dispatch instead of waiting for Cron
      const { WebhookProcessor } = await import('@/lib/integrations/webhook-processor');
      WebhookProcessor.processPendingEvents(5).catch(e => {
        console.error("[Webhook] Background FastPath failed (non-critical):", e.message);
      });

      // 🧲 Aviso del lead: **uno solo**, con el canal resuelto por proyecto.
      //
      // Antes esto era `notifyLeadCaptured` con el canal del tenant suprimido
      // cuando el proyecto tenía webhook propio, delegando el mensaje a la acción
      // `NOTIFY_TEAM` del Growth Engine. Ese motor no dejó ni una fila desde el
      // 2026-08-09 (su fallo se descarta como "non-blocking"), así que los leads
      // de un tenant con webhook —el caso de `snarai`— no avisaban a nadie.
      // `notifyLeadCreated` resuelve el canal (webhook del proyecto → canal del
      // tenant → Telegram de la organización), es idempotente por lead y no
      // duplica si el motor ya avisó.
      if (projectContext?.slug) {
        const { notifyLeadCreated } = await import('@/lib/marketing/lead-notification');
        const notice = await notifyLeadCreated({
          projectId: result.projectId,
          leadId: String(result.id),
          email: result.email,
          name: result.name,
          origin: result.origin,
          sourceDetail: attributionContext?.source ?? null,
          interest: scope ?? null,
        });
        if (notice.outcome !== "SENT") {
          console.warn(
            `[Growth OS] Aviso del lead ${result.id} (${notice.orgSlug}): ${notice.outcome}`,
          );
        }
      }

      // 🚨 Alerta operativa de PLATAFORMA (sólo B2B/enterprise y simulador: el caso
      // normal ya lo avisa el Growth Engine con el nombre del proyecto y el score;
      // mandarlo dos veces llenaba dos canales con el mismo evento).
      //
      // Sólo se manda si el aviso canónico (`NOTIFY_TEAM`) no tiene canal de
      // proyecto, o si el lead viene del simulador (artefacto comercial de
      // plataforma, no del tenant). Con canal de proyecto ya hubo un mensaje.
      const pandorasAlertsWebhookUrl = process.env.DISCORD_WEBHOOK_PANDORAS_ALERTS;
      const hasProjectChannel = Boolean(projectContext?.discordWebhookUrl);
      const isB2BLead = scope === 'b2b' || metadata?.moduleInterest || metadata?.company;
      const isSimulatorLead = metadata?.source === 'hermes_simulator';
      if (pandorasAlertsWebhookUrl && (isSimulatorLead || (isB2BLead && !hasProjectChannel))) {
        const alertTitle = isSimulatorLead
          ? "🏆 NUEVO LEAD — HERMES SIMULATOR"
          : isB2BLead
          ? "🏢 NUEVA SOLICITUD DE PLATAFORMA ENTERPRISE"
          : "👤 NUEVO LEAD CAPTURADO";
        const alertPayload = {
          embeds: [{
            title: alertTitle,
            color: isSimulatorLead ? 0x9b5de5 : (isB2BLead ? 0xf59e0b : 0x10b981),
            fields: [
              { name: "Email", value: result.email || "N/A", inline: true },
              { name: "Nombre", value: result.name || "Sin nombre", inline: true },
              { name: "Teléfono / WhatsApp", value: result.phoneNumber || "No proporcionado", inline: true },
              { name: "Organización / Empresa", value: metadata?.company || "No especificada", inline: true },
              ...(isSimulatorLead && metadata?.attributionRep
                ? [{ name: "Asesor (Demo)", value: String(metadata.attributionRep), inline: true }]
                : []),
              ...(isSimulatorLead && metadata?.industry
                ? [{ name: "Industria Demo", value: String(metadata.industry), inline: true }]
                : []),
              { name: "Módulo Solicitado", value: metadata?.moduleInterest || "General", inline: true },
              { name: "Volumen Leads/Mes", value: metadata?.monthlyLeads || "N/A", inline: true },
              { name: "Origen / Landing", value: result.origin || "Direct", inline: false },
              { name: "Scoring Intención", value: result.intent || "explore", inline: true },
              ...(isSimulatorLead
                ? [{ name: "Acción Sugerida", value: "Revisar Demo Oracle y asignar asesor para follow-up mismo día", inline: false }]
                : [{ name: "Acción Sugerida", value: "Revisar en Admin Dashboard para aprobar Tenant", inline: false }])
            ],
            timestamp: new Date().toISOString(),
            footer: { text: "Pandora's Platform Engine — Alerts v1.0" }
          }]
        };

        fetch(pandorasAlertsWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(alertPayload)
        }).catch(err => console.warn('[Pandoras Alerts] Failed to send webhook alert:', err.message));
      }

    } catch (whError: any) { 
      console.error("[Webhook] Critical queueing error:", whError.message);
      /* Non-critical — never block lead registration */ 
    }

      // 🎟️ VÍA B: AUTOMATIC RESERVA & SANDBOX TRIAL TOKEN GENERATION
      const isB2BLead = scope === 'b2b' || metadata?.moduleInterest || metadata?.company;
      const baseUrl = typeof window !== 'undefined' ? window.location.origin : (process.env.NEXT_PUBLIC_APP_URL || 'https://dash.pandoras.finance');
      
      // Auto-generated $500 USD Deposit Checkout Link (Vía B Direct Digital Closing)
      const automaticCheckoutUrl = `${baseUrl}/pay/deposit-500?leadId=${result.id}&email=${encodeURIComponent(result.email || '')}`;
      
      // Rate-Limited Sandbox Trial Session Token (Valid for 15 minutes, 10 agent queries max)
      const trialSessionToken = `sandbox_trial_${result.id}_${Date.now()}`;
      const sandboxTrialUrl = `${baseUrl}/growth-os/sandbox?token=${trialSessionToken}&expires=${Date.now() + 15 * 60 * 1000}`;

      return NextResponse.json({ 
        success: true, 
        id: result.id, 
        identityId,
        alreadyRegistered,
        automaticCheckoutUrl: isB2BLead ? automaticCheckoutUrl : undefined,
        sandboxTrial: isB2BLead ? {
          url: sandboxTrialUrl,
          expiresInMinutes: 15,
          maxQueriesAllowed: 10,
          token: trialSessionToken
        } : undefined,
        message: alreadyRegistered ? 'Already on the list' : 'Lead captured successfully'
      });

  } catch (error) {
    console.error('❌ Marketing Lead Registration Error:', error);
    return NextResponse.json({ 
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Unknown'
    }, { status: 500 });
  }
}

/**
 * OPTIONS handler for CORS preflight
 */
export async function OPTIONS(req: NextRequest) {
    const origin = req.headers.get("origin") || "*";
    return new NextResponse(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, x-api-key, Authorization",
        "Access-Control-Allow-Credentials": "true",
      },
    });
}

import { NextRequest, NextResponse } from "next/server";
import { db } from "@saasfly/db-core";
import { projects as projectsSchema, integrationClients, installedProducts } from "@saasfly/db-core";
import { eq, and, isNull, like, inArray } from "@saasfly/db-core";
import { getAuth, isAdmin } from "@saasfly/auth-sdk";
import { headers } from "next/headers";
import { IntegrationKeyService } from "@/lib/integrations/auth";
import { resolveDevAccessEntitlement } from "@/lib/platform/dev-access";

export const runtime = "nodejs";

interface RouteParams {
  params: Promise<{ slug: string }>;
}

/**
 * GET /api/admin/projects/[slug]/keys
 * Retrieves the API key fingerprint for a project.
 */
export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const { session } = await getAuth(await headers());
    const userIsAdmin = await isAdmin(session?.address) || await isAdmin(session?.address);

    const { slug } = await params;
    const projectIdRaw = Number(slug);
    const isId = !isNaN(projectIdRaw);

    let project;
    if (isId) {
        project = await db.query.projects.findFirst({
            where: eq(projectsSchema.id, projectIdRaw),
            columns: { id: true, applicantWalletAddress: true, isSimulationMode: true }
        });
    } else {
        project = await db.query.projects.findFirst({
            where: eq(projectsSchema.slug, slug),
            columns: { id: true, applicantWalletAddress: true, isSimulationMode: true }
        });
    }

    if (!project) {
        return NextResponse.json({ message: "Proyecto no encontrado" }, { status: 404 });
    }

    // Auth check: Admin or Project Owner
    const userWallet = (session?.address)?.toLowerCase();
    const isOwner = userWallet && project.applicantWalletAddress?.toLowerCase() === userWallet;

    if (!userIsAdmin && !isOwner) {
        return NextResponse.json({ message: "No autorizado" }, { status: 403 });
    }

    // Check DEV_ACCESS commercial entitlement
    const entitlement = await db.query.installedProducts.findFirst({
        where: and(
            eq(installedProducts.projectId, project.id),
            eq(installedProducts.productFamily, "DEVELOPER"),
            eq(installedProducts.product, "DEV_ACCESS"),
            inArray(installedProducts.plan, ["starter", "growth", "pro", "enterprise"]),
            inArray(installedProducts.status, ["trial", "active"])
        ),
        columns: { id: true, plan: true, status: true }
    });

    // Determine Environment
    const env = (process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_APP_URL?.includes('staging')) ? 'staging' : 'production';

    // 1. Get Public Key Client
    const publicClient = await db.query.integrationClients.findFirst({
        where: and(
            eq(integrationClients.projectId, project.id),
            eq(integrationClients.environment, env),
            eq(integrationClients.isActive, true),
            isNull(integrationClients.revokedAt),
            like(integrationClients.keyFingerprint, 'pk_%')
        )
    });

    // 2. Get Secret Key Client
    const secretClient = await db.query.integrationClients.findFirst({
        where: and(
            eq(integrationClients.projectId, project.id),
            eq(integrationClients.environment, env),
            eq(integrationClients.isActive, true),
            isNull(integrationClients.revokedAt),
            like(integrationClients.keyFingerprint, 'sk_%')
        )
    });

    const activeClient = secretClient || publicClient;

    return NextResponse.json({
        projectId: project.id,
        slug: slug,
        environment: env,
        isSimulationMode: project.isSimulationMode ?? true,
        hasLiveEntitlement: !!entitlement,
        entitlementPlan: entitlement?.plan || null,
        clientId: activeClient?.id || null,
        publicKey: publicClient ? publicClient.keyFingerprint : null,
        secretKey: secretClient ? secretClient.keyFingerprint : null,
        callbackUrl: activeClient?.callbackUrl || null,
        callbackSecretHash: activeClient?.callbackSecretHash ? "whsec_••••••••••••••••••••••••••••••••" : null,
        hasWebhookSecret: !!activeClient?.callbackSecretHash,
        hasKeys: !!publicClient || !!secretClient
    });

  } catch (error) {
    console.error("❌ GET Keys Error:", error);
    return NextResponse.json({ message: "Internal Error" }, { status: 500 });
  }
}

/**
 * POST /api/admin/projects/[slug]/keys
 * Generates/Ensures BOTH an API key and a Secret key for a project.
 */
export async function POST(_request: NextRequest, { params }: RouteParams) {
    try {
        const { session } = await getAuth(await headers());
        const userIsAdmin = await isAdmin(session?.address) || await isAdmin(session?.address);
    
        const { slug } = await params;
        const projectIdRaw = Number(slug);
        const isId = !isNaN(projectIdRaw);
    
        let project;
        if (isId) {
            project = await db.query.projects.findFirst({
                where: eq(projectsSchema.id, projectIdRaw),
                columns: { id: true, title: true, applicantWalletAddress: true }
            });
        } else {
            project = await db.query.projects.findFirst({
                where: eq(projectsSchema.slug, slug),
                columns: { id: true, title: true, applicantWalletAddress: true }
            });
        }
    
        if (!project) {
            return NextResponse.json({ message: "Proyecto no encontrado" }, { status: 404 });
        }
    
        // Auth check: Admin or Project Owner
        const userWallet = (session?.address)?.toLowerCase();
        const isOwner = userWallet && project.applicantWalletAddress?.toLowerCase() === userWallet;
    
        if (!userIsAdmin && !isOwner) {
            return NextResponse.json({ message: "No autorizado" }, { status: 403 });
        }
        
        const rotate = (new URL(_request.url)).searchParams.get("rotate") === "true";
        
        const env = (process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_APP_URL?.includes('staging')) ? 'staging' : 'production';

        // Gate de paquete: no se emiten llaves sin DEV_ACCESS activo; live exige
        // plan comercial activo (starter/growth/pro→growth/enterprise).
        const entitlement = await resolveDevAccessEntitlement(project.id);
        if (!entitlement.active) {
            return NextResponse.json(
                { message: "DEV_ACCESS_NOT_ACTIVE: activa el paquete Developer para emitir llaves." },
                { status: 403 },
            );
        }
        if (env === "production" && !entitlement.canUseLive) {
            return NextResponse.json(
                { message: "PAYMENT_REQUIRED: la llave live requiere plan comercial DEV_ACCESS activo." },
                { status: 402 },
            );
        }

        const permissions = ["read", "deploy", "events:write"];
        if (entitlement.capabilities.hermes_a2a) {
            permissions.push("hermes_a2a");
        }

        const publicResult = await IntegrationKeyService.ensureKeyForProject(
            project.id, 
            env, 
            `Client: ${project.title} (Public)`,
            'public',
            { forceRotate: rotate, permissions }
        );

        const secretResult = await IntegrationKeyService.ensureKeyForProject(
            project.id, 
            env, 
            `Client: ${project.title} (Secret)`,
            'secret',
            { forceRotate: rotate, permissions }
        );
    
        return NextResponse.json({
            message: "API Keys verificadas/generadas exitosamente",
            environment: env,
            publicKey: publicResult.key || publicResult.fingerprint,
            secretKey: secretResult.key || secretResult.fingerprint,
            isNew: publicResult.isNew || secretResult.isNew
        });
    
      } catch (error) {
        console.error("❌ POST Keys Error:", error);
        return NextResponse.json({ message: "Internal Error" }, { status: 500 });
      }
}


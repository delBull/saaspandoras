// API endpoint for managing custom shortlinks
// CRUD operations for admin shortlinks management

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { headers } from "next/headers";
import { eq, desc, and, or, sql } from "@saasfly/db-core";
import { db } from "@saasfly/db-core";
import { getAuth, isAdmin } from "@saasfly/auth-sdk";
import { shortlinks, shortlinkEvents } from "@saasfly/db-core";

export const dynamic = "force-dynamic";

// GET /api/admin/shortlinks - List all shortlinks
export async function GET(req: NextRequest) {
  try {
    // Auth check
    const { session, isVerified } = await getAuth(await headers());
    if (!isVerified || !session?.address || !(await isAdmin(session.address))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const includeInactive = searchParams.get("include_inactive") === "true";
    const showAllShortlinks = searchParams.get("show_all") === "true";

    // Log for debugging admin visibility issue - ALL ADMINS SEE ALL DATA
    console.log(`🔍 [SHORTLINKS] Admin ${session.address} accessing ALL shortlinks globally (show_all: ${showAllShortlinks})`);

    // Build query
    const conditions = [];
    if (!includeInactive) {
      conditions.push(eq(shortlinks.isActive, true));
    }

    const result = await db
      .select({
        id: shortlinks.id,
        slug: shortlinks.slug,
        destinationUrl: shortlinks.destinationUrl,
        title: shortlinks.title,
        description: shortlinks.description,
        isActive: shortlinks.isActive,
        type: shortlinks.type,
        landingConfig: shortlinks.landingConfig,
        createdAt: shortlinks.createdAt,
        updatedAt: shortlinks.updatedAt,
        fullUrl: shortlinks.slug,
      })
      .from(shortlinks)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(shortlinks.createdAt));

    // --- AGGREGATE GLOBAL STATS ---
    const totalClicksResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(shortlinkEvents);

    const uniqueVisitorsResult = await db
      .select({ count: sql<number>`count(distinct ${shortlinkEvents.ip})` })
      .from(shortlinkEvents);

    return NextResponse.json({ 
      data: result,
      stats: {
        totalClicks: Number(totalClicksResult[0]?.count || 0),
        uniqueVisitors: Number(uniqueVisitorsResult[0]?.count || 0)
      }
    });

  } catch (error) {
    console.error("Shortlinks list API error:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        details: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    );
  }
}

// POST /api/admin/shortlinks - Create new shortlink
export async function POST(req: NextRequest) {
  try {
    // Auth check
    const { session, isVerified } = await getAuth(await headers());
    if (!isVerified || !session?.address || !(await isAdmin(session.address))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const body = await req.json();
    const { slug, destinationUrl, title, description, type, landingConfig } = body;

    // Validation
    if (!slug || !destinationUrl) {
      return NextResponse.json(
        { error: "Slug and destination URL are required" },
        { status: 400 }
      );
    }

    // Validate landing type has config
    if (type === 'landing' && !landingConfig) {
      return NextResponse.json(
        { error: "Landing config required for landing type" },
        { status: 400 }
      );
    }

    // Clean slug (lowercase, no spaces/special chars)
    const cleanSlug = slug.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-');

    if (cleanSlug !== slug) {
      return NextResponse.json(
        { error: `Slug must be lowercase with only letters, numbers, and hyphens. Suggested: ${cleanSlug}` },
        { status: 400 }
      );
    }

    // Check if slug is already taken
    const existing = await db
      .select()
      .from(shortlinks)
      .where(eq(shortlinks.slug, cleanSlug))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "Slug already exists" },
        { status: 409 }
      );
    }

    // Validate URL format
    try {
      new URL(destinationUrl);
    } catch {
      return NextResponse.json(
        { error: "Invalid destination URL format" },
        { status: 400 }
      );
    }

    // Create shortlink
    const result = await db
      .insert(shortlinks)
      .values({
        slug: cleanSlug,
        destinationUrl,
        title: title || null,
        description: description || null,
        type: type || 'redirect',
        landingConfig: landingConfig || null,
        createdBy: session.address,
      })
      .returning();

    console.log(`📝 Created shortlink: /${cleanSlug} -> ${destinationUrl} (type: ${type || 'redirect'})`);

    return NextResponse.json({
      data: result[0],
      message: "Shortlink created successfully"
    }, { status: 201 });

  } catch (error) {
    console.error("Shortlinks create API error:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        details: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    );
  }
}
// PATCH /api/admin/shortlinks - Update a shortlink
export async function PATCH(req: NextRequest) {
  try {
    // Auth check
    const { session, isVerified } = await getAuth(await headers());
    if (!isVerified || !session?.address || !(await isAdmin(session.address))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const body = await req.json();
    const { id, destinationUrl, title, isActive, type, landingConfig } = body;

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    // Validate URL if provided
    if (destinationUrl) {
      try {
        new URL(destinationUrl);
      } catch {
        return NextResponse.json(
          { error: "Invalid destination URL format" },
          { status: 400 }
        );
      }
    }

    // Validate landing type has config
    if (type === 'landing' && landingConfig === undefined) {
      return NextResponse.json(
        { error: "Landing config required when setting type to 'landing'" },
        { status: 400 }
      );
    }

    // Build update object
    const updates: any = { updatedAt: new Date() };
    if (destinationUrl !== undefined) updates.destinationUrl = destinationUrl;
    if (title !== undefined) updates.title = title;
    if (isActive !== undefined) updates.isActive = isActive;
    if (type !== undefined) updates.type = type;
    if (landingConfig !== undefined) updates.landingConfig = landingConfig;

    const result = await db
      .update(shortlinks)
      .set(updates)
      .where(eq(shortlinks.id, id))
      .returning();

    if (result.length === 0) {
      return NextResponse.json({ error: "Shortlink not found" }, { status: 404 });
    }

    console.log(`📝 Updated shortlink ID: ${id}`);

    return NextResponse.json({
      data: result[0],
      message: "Shortlink updated successfully"
    });

  } catch (error) {
    console.error("Shortlinks update API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    // Auth check
    const { session, isVerified } = await getAuth(await headers());
    if (!isVerified || !session?.address || !(await isAdmin(session.address))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const body = await req.json();
    const { id } = body;

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    await db.delete(shortlinks).where(eq(shortlinks.id, id));

    console.log(`🗑️ Deleted shortlink ID: ${id}`);

    return NextResponse.json({ success: true, message: "Shortlink deleted" });

  } catch (error) {
    console.error("Shortlinks delete API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

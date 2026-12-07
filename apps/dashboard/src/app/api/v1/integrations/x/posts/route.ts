import { NextResponse, type NextRequest } from "next/server";
import { isOperator, listTweets } from "@/lib/integrations/x-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** GET /api/v1/integrations/x/posts — inventario de lo publicado. No borra nada. */
export async function GET(req: NextRequest) {
  if (!(await isOperator(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const orgId = req.nextUrl.searchParams.get("org") || process.env.X_DEFAULT_ORG_ID || "pandoras";
  const pages = Number(req.nextUrl.searchParams.get("pages") ?? "3");
  try {
    const posts = await listTweets(orgId, pages);
    return NextResponse.json({
      ok: true,
      count: posts.length,
      oldest: posts[posts.length - 1]?.created_at ?? null,
      newest: posts[0]?.created_at ?? null,
      posts,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

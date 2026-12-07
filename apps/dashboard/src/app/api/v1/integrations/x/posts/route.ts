import { NextResponse, type NextRequest } from "next/server";
import { deleteTweet, isOperator, listTweets } from "@/lib/integrations/x-oauth";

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

/**
 * DELETE /api/v1/integrations/x/posts?key=...&max=50
 *
 * Borra posts de la cuenta, del más nuevo al más viejo. Va por tandas para no
 * chocar con el límite de X: si recibe 429, se detiene y devuelve lo que falta.
 */
export async function DELETE(req: NextRequest) {
  if (!(await isOperator(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const orgId = req.nextUrl.searchParams.get("org") || process.env.X_DEFAULT_ORG_ID || "pandoras";
  const max = Math.min(Number(req.nextUrl.searchParams.get("max") ?? "40"), 80);

  try {
    const posts = await listTweets(orgId, 3);
    const batch = posts.slice(0, max);
    const deleted: string[] = [];
    let rateLimited = false;

    for (const post of batch) {
      const result = await deleteTweet(orgId, post.id);
      if (result.ok) {
        deleted.push(post.id);
      } else if (result.status === 429) {
        rateLimited = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 700));
    }

    return NextResponse.json({
      ok: true,
      total_seen: posts.length,
      deleted: deleted.length,
      remaining: posts.length - deleted.length,
      rate_limited: rateLimited,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

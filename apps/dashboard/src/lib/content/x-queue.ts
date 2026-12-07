import postgres from "postgres";

/** Lee la cola de X para mostrarla en el portal. Sólo lectura. */
export async function listXQueue(orgId = "pandoras", limit = 12) {
  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) return [];
  const sql = postgres(url, { ssl: "require", max: 1, idle_timeout: 10 });
  try {
    return await sql<
      Array<{
        series: string;
        format: string;
        text: string;
        scheduled_at: string;
        status: string;
        tweet_id: string | null;
        image_url: string | null;
      }>
    >`
      select series, format, text, scheduled_at, status, tweet_id, image_url
      from x_posts
      where canonical_org_id = ${orgId}
      order by scheduled_at
      limit ${limit}
    `;
  } catch {
    return [];
  } finally {
    await sql.end({ timeout: 5 });
  }
}

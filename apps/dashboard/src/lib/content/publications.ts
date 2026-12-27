import postgres from "postgres";

/** Publicaciones de IG para el portal (lectura) y aprobación. */
function sql() {
  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
  return postgres(url, { ssl: "require", max: 1, idle_timeout: 10 });
}

export type PortalPublication = {
  id: string;
  series: string;
  title: string;
  kind: string;
  scheduled_at: string;
  status: string;
  approved: boolean;
  ig_audio: string | null;
  permalink: string | null;
};

export type HubPublication = PortalPublication & {
  approved_by: string | null;
  approved_at: string | null;
  error: string | null;
  scheduled_at: string;
};

/** Todas las publicaciones de la organización para el Content Hub (sólo lectura). */
export async function listAllPublications(orgId: string, limit = 300): Promise<HubPublication[]> {
  const db = sql();
  try {
    return await db<HubPublication[]>`
      select id, series, title, kind, scheduled_at, status, approved, approved_by,
             approved_at, ig_audio, permalink, error
      from content_publications
      where canonical_org_id = ${orgId}
      order by scheduled_at desc
      limit ${limit}
    `;
  } catch {
    return [];
  } finally {
    await db.end({ timeout: 5 });
  }
}

export async function listPublications(orgId = "pandoras", limit = 10): Promise<PortalPublication[]> {
  const db = sql();
  try {
    return await db<PortalPublication[]>`
      select id, series, title, kind, scheduled_at, status, approved, ig_audio, permalink
      from content_publications
      where canonical_org_id = ${orgId} and status in ('pending','failed')
      order by scheduled_at
      limit ${limit}
    `;
  } catch {
    return [];
  } finally {
    await db.end({ timeout: 5 });
  }
}

export async function setApproval(orgId: string, series: string, approved: boolean, by: string) {
  const db = sql();
  try {
    const rows = await db`
      update content_publications
      set approved = ${approved},
          approved_by = ${approved ? by : null},
          approved_at = ${approved ? new Date() : null},
          updated_at = now()
      where canonical_org_id = ${orgId} and series = ${series} and status <> 'published'
      returning series, approved
    `;
    return rows[0] ?? null;
  } finally {
    await db.end({ timeout: 5 });
  }
}

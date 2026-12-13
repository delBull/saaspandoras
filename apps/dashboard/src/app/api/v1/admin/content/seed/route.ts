import { NextResponse, type NextRequest } from "next/server";
import postgres from "postgres";
import { isOperator } from "@/lib/integrations/x-oauth";
import {
  applyHumanizer,
  HumanizerBlockedError,
  logHumanizerLine,
  resolveHumanizerPolicy,
} from "@/lib/content/humanizer-gate";
import { regionConflicts, socialCopy } from "@/lib/outreach/variants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Item = {
  series: string;
  title: string;
  kind: "reel" | "carousel" | "story";
  scheduledAt: string;
  caption?: string;
  igAudio?: string;
  approved?: boolean;
  media: Array<{ type: "video" | "cover" | "image"; url: string }>;
};

/**
 * Sólo ISO 8601 con offset explícito (`Z` o `±hh:mm`). Sin offset, PostgreSQL
 * interpreta el valor con el `TimeZone` de la sesión (GMT): una pieza de las
 * 20:00 de México se guardaría a las 20:00 UTC, seis horas tarde y con la
 * fecha UTC del día siguiente. Devuelve el instante normalizado a UTC.
 */
const SCHEDULED_AT_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:\d{2})$/;

function parseScheduledAt(value: string): string | null {
  if (!SCHEDULED_AT_RE.test(value)) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * POST /api/v1/admin/content/seed
 * Carga el calendario en `content_publications`. Idempotente por (org, series):
 * actualiza fecha, media y caption, y no toca las ya publicadas.
 */
export async function POST(req: NextRequest) {
  if (!(await isOperator(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) return NextResponse.json({ ok: false, error: "sin DATABASE_URL" }, { status: 500 });

  let body: { orgId?: string; items?: Item[] };
  try {
    body = (await req.json()) as { orgId?: string; items?: Item[] };
  } catch {
    return NextResponse.json({ ok: false, error: "json inválido" }, { status: 400 });
  }
  const orgId = body.orgId || "pandoras";
  const items = body.items ?? [];
  if (!items.length) return NextResponse.json({ ok: false, error: "sin items" }, { status: 400 });

  const normalized: Item[] = [];
  for (const item of items) {
    const scheduledAt = parseScheduledAt(item.scheduledAt);
    if (!scheduledAt) {
      return NextResponse.json(
        {
          ok: false,
          error: `scheduledAt ${item.series}: falta zona horaria explícita (ej. 2026-12-06T20:00:00-06:00)`,
        },
        { status: 422 },
      );
    }
    normalized.push({ ...item, scheduledAt });
  }

  const sql = postgres(url, { ssl: "require", max: 1, idle_timeout: 10 });
  let inserted = 0;
  let scored = 0;
  let review = 0;
  try {
    const humanizerPolicy = await resolveHumanizerPolicy(orgId);
    const regionRows = await sql<Array<{ region: string | null; language: string | null }>>`
      select tenant_runtime_config->'content'->>'region' as region,
             tenant_runtime_config->'content'->>'language' as language
      from projects
      where slug = ${orgId}
      limit 1
    `;
    const social = socialCopy({
      language: regionRows[0]?.language ?? null,
      region: regionRows[0]?.region ?? null,
    });

    await sql`insert into content_settings (canonical_org_id) values (${orgId}) on conflict do nothing`;
    for (const item of normalized) {
      const cover = item.media.find((part) => part.type === "cover")?.url ?? null;

      /**
       * Caption nuevo: pasa por la puerta del humanizador antes de guardarse.
       * No se recorre la tabla ni se reescriben piezas ya cargadas: sólo entra
       * aquí lo que este payload trae. Un caption del Pacífico que nombre el
       * Caribe se rechaza entero (la región es del activo).
       */
      let caption = item.caption ?? null;
      if (caption) {
        let gate;
        try {
          gate = applyHumanizer(caption, {
            org: orgId,
            surface: "instagram",
            minScore: humanizerPolicy.minScore,
          });
        } catch (error) {
          if (error instanceof HumanizerBlockedError) {
            return NextResponse.json(
              {
                ok: false,
                error: `caption ${item.series}: términos prohibidos (${error.terms.join(", ")})`,
              },
              { status: 422 },
            );
          }
          throw error;
        }
        const conflicts = regionConflicts(gate.text, social.region);
        if (conflicts.length) {
          return NextResponse.json(
            {
              ok: false,
              error: `caption ${item.series}: nombra otra región (${conflicts.join(", ")}); el activo es ${social.regionWord}`,
            },
            { status: 422 },
          );
        }
        caption = gate.text;
        scored += 1;
        if (gate.verdict === "REVIEW") review += 1;
        logHumanizerLine({
          org: orgId,
          surface: "instagram",
          score: gate.score,
          verdict: gate.verdict,
          minScore: gate.minScore,
          reference: item.series,
        });
      }

      await sql`
        insert into content_publications
          (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, ig_audio, approved)
        values
          (${orgId}, ${item.series}, ${item.title}, ${item.kind}, ${item.scheduledAt},
           ${sql.json(item.media)}, ${cover}, ${caption}, ${item.igAudio ?? null}, ${item.approved ?? false})
        on conflict (canonical_org_id, series) do update set
          title = excluded.title,
          kind = excluded.kind,
          scheduled_at = excluded.scheduled_at,
          media_urls = excluded.media_urls,
          cover_url = excluded.cover_url,
          caption = excluded.caption,
          ig_audio = excluded.ig_audio,
          approved = excluded.approved,
          updated_at = now()
        where content_publications.status <> 'published'
      `;
      inserted += 1;
    }
    return NextResponse.json({
      ok: true,
      orgId,
      processed: inserted,
      humanizer: { scored, review, minScore: humanizerPolicy.minScore, region: social.region },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  } finally {
    await sql.end({ timeout: 5 });
  }
}

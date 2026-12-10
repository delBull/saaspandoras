import { NextResponse, type NextRequest } from "next/server";
import postgres from "postgres";
import { normalizeOrgSlug } from "@/lib/governance/autonomy";
import { checkRateLimit, clientIpFromHeaders } from "@saasfly/hermes-core";
import {
  ATTRIBUTION_COOKIE,
  ATTRIBUTION_FIELDS,
  isAttributionEmpty,
  mergeAttribution,
  parseAttribution,
  readAttributionFromObject,
  type Attribution,
} from "@/lib/marketing/attribution";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `POST /api/v1/public/conversion`
 *
 * Registra una conversión del sitio en `marketing_lead_events` con
 * `type = 'CONVERSION'`. Es el evento del lado del servidor: la URL de destino
 * de Google Ads sólo avisa de la visita, esto deja la fila verificable.
 *
 * Reglas:
 *  - el lead se resuelve en el servidor (`leadId` o correo, dentro del proyecto);
 *  - deduplicación por `semantic_hash = 'conv:' || <leadId|email>`;
 *  - si no hay lead identificable, no se inventa: se responde 200 con
 *    `recorded: false` y se deja rastro en consola;
 *  - si el insert falla, 500: nunca un fallo silencioso.
 *
 * Atribución de anuncios: `gclid`, `utm_source`, `utm_medium` y `utm_campaign`
 * se aceptan en el cuerpo y/o llegan en la cookie httpOnly del middleware, y se
 * guardan **planos** en el `payload` del evento (`payload.gclid`, …). No hay
 * columnas nuevas: la consulta para conciliar con Ads es
 * `payload->>'gclid'`.
 */

let client: ReturnType<typeof postgres> | null = null;
function sql() {
  if (!client) {
    const url =
      process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 1, idle_timeout: 10 });
  }
  return client;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const ip = clientIpFromHeaders(request.headers);
  if (!checkRateLimit(`conversion:${ip}`, 30, 60_000).allowed) {
    return NextResponse.json({ ok: false, error: "RATE_LIMITED" }, { status: 429 });
  }

  let body: {
    org?: unknown;
    leadId?: unknown;
    email?: unknown;
    source?: unknown;
    value?: unknown;
  } & Partial<Record<(typeof ATTRIBUTION_FIELDS)[number], unknown>>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "INVALID_BODY" }, { status: 400 });
  }

  const org = normalizeOrgSlug(typeof body.org === "string" ? body.org : "");
  const source = String(body.source ?? "capture").trim().slice(0, 40) || "capture";
  const rawEmail = String(body.email ?? "").trim().toLowerCase().slice(0, 160);
  const rawLeadId = String(body.leadId ?? "").trim();

  if (rawLeadId && !UUID_RE.test(rawLeadId)) {
    return NextResponse.json({ ok: false, error: "INVALID_LEAD_ID" }, { status: 400 });
  }
  if (rawEmail && !EMAIL_RE.test(rawEmail)) {
    return NextResponse.json({ ok: false, error: "INVALID_EMAIL" }, { status: 400 });
  }
  if (!rawLeadId && !rawEmail) {
    // Sin lead ni correo no hay conversión atribuible; el aviso público ya se dio.
    console.error(`[conversion] sin lead ni correo (org=${org}, ip=${ip})`);
    return NextResponse.json({ ok: true, recorded: false, reason: "NO_IDENTIFIER" });
  }

  let value: number | null = null;
  if (body.value !== undefined && body.value !== null) {
    const parsed = Number(body.value);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return NextResponse.json({ ok: false, error: "INVALID_VALUE" }, { status: 400 });
    }
    value = parsed;
  }

  /**
   * Atribución: lo que venga en el cuerpo manda; lo que no venga se toma de la
   * cookie que escribió el middleware al entrar a `/c/[slug]` o `/gracias/[slug]`.
   * Sin cookie y sin campos, el payload queda igual que antes.
   */
  const attribution: Attribution = mergeAttribution(
    parseAttribution(request.cookies.get(ATTRIBUTION_COOKIE)?.value),
    readAttributionFromObject(body),
  );

  try {
    const db = sql();

    const [project] = await db<Array<{ id: number }>>`
      select id from projects where slug = ${org} limit 1
    `;
    if (!project) {
      return NextResponse.json({ ok: false, error: "ORGANIZATION_NOT_FOUND" }, { status: 404 });
    }

    /**
     * `marketing_lead_events.lead_id` es obligatorio: el evento pertenece a un
     * lead. Por eso la conversión se ancla al lead real del proyecto; sin lead
     * no se fabrica una fila.
     */
    let leadId: string | null = null;
    if (rawLeadId) {
      const [lead] = await db<Array<{ id: string }>>`
        select id from marketing_leads
        where id = ${rawLeadId}::uuid
          and project_id = ${project.id}
          and is_deleted = false
        limit 1
      `;
      leadId = lead?.id ?? null;
    } else {
      const [lead] = await db<Array<{ id: string }>>`
        select id from marketing_leads
        where lower(email) = ${rawEmail}
          and project_id = ${project.id}
          and is_deleted = false
        order by created_at desc
        limit 1
      `;
      leadId = lead?.id ?? null;
    }

    const semanticHash = `conv:${leadId ?? rawEmail}`;

    if (!leadId) {
      console.error(
        `[conversion] lead no identificable para org=${org}: ${semanticHash}`,
      );
      return NextResponse.json({ ok: true, recorded: false, reason: "LEAD_NOT_FOUND" });
    }

    const payload = isAttributionEmpty(attribution)
      ? value === null
        ? { org, source }
        : { org, source, value }
      : {
          org,
          source,
          ...(value === null ? {} : { value }),
          ...attribution,
        };

    const inserted = await db<Array<{ id: string }>>`
      insert into marketing_lead_events (lead_id, type, payload, semantic_hash)
      values (${leadId}::uuid, 'CONVERSION', ${db.json(payload)}, ${semanticHash})
      on conflict (semantic_hash) do nothing
      returning id
    `;

    if (!inserted.length) {
      return NextResponse.json({ ok: true, recorded: false, duplicate: true });
    }

    return NextResponse.json({ ok: true, recorded: true, eventId: inserted[0]?.id ?? null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    console.error("[conversion]", message);
    return NextResponse.json({ ok: false, error: "SERVER_ERROR" }, { status: 500 });
  }
}

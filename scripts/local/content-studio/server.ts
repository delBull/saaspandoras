#!/usr/bin/env bun
/**
 * Pandora's Content Studio — servidor local (127.0.0.1).
 *
 * Junta dos fuentes:
 *  1. `data/planner.json`: piezas planeadas de LinkedIn (página), X umbrella y
 *     tenants, IG/FB (macros y micros), YouTube, WhatsApp/Newsletter y AEO.
 *     Es editable desde el dashboard (status, notas) y vive sólo en esta Mac.
 *  2. Base de contenido (`content_publications`, `x_posts`, `launch_events`):
 *     lectura en vivo, sin writes. Si la base no responde, el dashboard sigue
 *     mostrando el planner y lo reporta.
 *
 * Sin dependencia de Next.js: un solo proceso Bun. Se mantiene vivo con
 * `launchd` (com.pandoras.content-studio). Documentado para migrar después a
 * un panel de Hermes online para tenants.
 */
import postgres from "postgres";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const PORT = Number(process.env.CONTENT_STUDIO_PORT || 4179);
const ROOT = import.meta.dir;
const PLANNER_PATH = join(ROOT, "data", "planner.json");
const PENDING_PATH = join(ROOT, "data", "pending.json");
const DASH_ENV = "/Users/Marco/Documents/Company/Crypto/Pandoras/DApps/saaspandoras/saaspandoras/.env.local";

function loadDatabaseUrl(): string | null {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  // El runtime de launchd vive en ~/Library/Application Support (fuera de
  // Documents, que macOS protege con TCC). Su copia local `.env` trae sólo
  // DATABASE_URL; si no existe, se intenta el .env.local del repo en sesión
  // interactiva.
  for (const file of [join(ROOT, ".env"), DASH_ENV]) {
    try {
      const text = readFileSync(file, "utf8");
      for (const line of text.split("\n")) {
        if (line.startsWith("DATABASE_URL=")) {
          return line.slice("DATABASE_URL=".length).trim().replace(/^["']|["']$/g, "");
        }
      }
    } catch {
      /* siguiente fuente */
    }
  }
  return null;
}

type PlannerItem = {
  id: string;
  platform: string;
  account: string;
  lane: string;
  title: string;
  copy?: string;
  pillar?: string;
  season?: string;
  status: string;
  scheduledAt?: string | null;
  publishedAt?: string | null;
  url?: string | null;
  notes?: string;
  source?: string;
};

function loadPlanner(): PlannerItem[] {
  if (!existsSync(PLANNER_PATH)) return [];
  try {
    const parsed = JSON.parse(readFileSync(PLANNER_PATH, "utf8"));
    return Array.isArray(parsed.items) ? parsed.items : [];
  } catch (error) {
    console.error("[content-studio] planner inválido:", error);
    return [];
  }
}

function savePlanner(items: PlannerItem[]) {
  writeFileSync(PLANNER_PATH, JSON.stringify({ updatedAt: new Date().toISOString(), items }, null, 2));
}

type PendingTask = {
  id: string;
  title: string;
  status: "pendiente" | "en_progreso" | "bloqueado" | "listo";
  owner?: string;
  summary: string;
  steps?: string[];
  needs?: string[];
  updatedAt?: string;
};

function loadPending(): PendingTask[] {
  if (!existsSync(PENDING_PATH)) return [];
  try {
    const parsed = JSON.parse(readFileSync(PENDING_PATH, "utf8"));
    return Array.isArray(parsed.tasks) ? parsed.tasks : [];
  } catch (error) {
    console.error("[content-studio] pending inválido:", error);
    return [];
  }
}

function savePending(tasks: PendingTask[]) {
  writeFileSync(PENDING_PATH, JSON.stringify({ updatedAt: new Date().toISOString(), tasks }, null, 2));
}

function mapLaunchStatus(status: string): string {
  if (status === "planned" || status === "ready") return "scheduled";
  return status;
}

function mapPubStatus(status: string, approved: boolean): string {
  if (status === "pending") return approved ? "scheduled" : "draft";
  return status;
}

async function loadDbItems() {
  const url = loadDatabaseUrl();
  if (!url) return { items: [] as any[], connected: false, errors: ["DATABASE_URL no disponible"] };
  const sql = postgres(url, { ssl: "require", max: 1, idle_timeout: 15, connect_timeout: 10, onnotice: () => undefined });
  const errors: string[] = [];
  const items: any[] = [];

  try {
    const launches = await sql<any[]>`
      select id, canonical_org_id, kind, title, channel, url, scheduled_at, status, notes, payload
      from launch_events
      where canonical_org_id = 'pandoras'
      order by scheduled_at desc
      limit 200
    `;
    for (const row of launches) {
      const payload = row.payload ?? {};
      items.push({
        id: `launch:${row.id}`,
        platform: "linkedin",
        account: row.kind.startsWith("linkedin") ? "Marco · founder (S'Narai)" : String(row.kind),
        lane: "founder",
        title: row.title,
        copy: payload.copy ?? "",
        pillar: "Fundador / operación",
        season: "S'Narai · perfil Marco",
        status: mapLaunchStatus(row.status),
        scheduledAt: row.scheduled_at ? new Date(row.scheduled_at).toISOString() : null,
        publishedAt: payload.published_at ?? null,
        url: payload.published_url ?? row.url ?? null,
        notes: row.notes ?? "",
        source: "launch_events",
        org: row.canonical_org_id,
        readonly: true,
        kind: row.kind,
      });
    }
  } catch (error) {
    errors.push(`launch_events: ${(error as Error).message}`);
  }

  try {
    const pubs = await sql<any[]>`
      select id, canonical_org_id, series, title, kind, scheduled_at, status, approved,
             caption, permalink, published_at, media_id, cover_url
      from content_publications
      where canonical_org_id in ('pandoras', 'snarai')
      order by scheduled_at desc
      limit 250
    `;
    for (const row of pubs) {
      const org = row.canonical_org_id as string;
      items.push({
        id: `pub:${row.id}`,
        platform: "instagram",
        account: org === "snarai" ? "S'Narai" : "Pandora's",
        lane: org === "snarai" ? "tenant" : "umbrella",
        title: row.title || row.series,
        copy: row.caption ?? "",
        pillar: row.kind ?? "reel",
        season: org === "snarai" ? "S'Narai · IG" : "Pandora's · IG",
        status: mapPubStatus(row.status, Boolean(row.approved)),
        scheduledAt: row.scheduled_at ? new Date(row.scheduled_at).toISOString() : null,
        publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
        url: row.permalink ?? null,
        notes: `media_id=${row.media_id ?? "—"} · series=${row.series}`,
        source: "content_publications",
        org,
        readonly: true,
        kind: row.kind,
      });
    }
  } catch (error) {
    errors.push(`content_publications: ${(error as Error).message}`);
  }

  try {
    const xs = await sql<any[]>`
      select id, canonical_org_id, series, format, text, scheduled_at, status, approved, tweet_id
      from x_posts
      where canonical_org_id in ('pandoras', 'snarai')
      order by scheduled_at desc
      limit 250
    `;
    for (const row of xs) {
      const org = row.canonical_org_id as string;
      const text = String(row.text ?? "");
      items.push({
        id: `x:${row.id}`,
        platform: "x",
        account: org === "snarai" ? "S'Narai" : "Pandora's (umbrella)",
        lane: org === "snarai" ? "tenant" : "umbrella",
        title: text.split("\n")[0]?.slice(0, 110) || row.series,
        copy: text,
        pillar: row.format ?? "post",
        season: org === "snarai" ? "S'Narai · X" : "Pandora's · X",
        status: mapPubStatus(row.status, Boolean(row.approved)),
        scheduledAt: row.scheduled_at ? new Date(row.scheduled_at).toISOString() : null,
        publishedAt: row.status === "published" ? new Date(row.scheduled_at).toISOString() : null,
        url: row.tweet_id ? `https://x.com/i/web/status/${row.tweet_id}` : null,
        notes: `series=${row.series}`,
        source: "x_posts",
        org,
        readonly: true,
        kind: row.format,
      });
    }
  } catch (error) {
    errors.push(`x_posts: ${(error as Error).message}`);
  }

  await sql.end({ timeout: 5 }).catch(() => undefined);
  return { items, connected: errors.length === 0, errors };
}

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);

    if (url.pathname === "/api/health") {
      return Response.json({ ok: true, service: "pandoras-content-studio", port: PORT });
    }

    if (url.pathname === "/api/content" && req.method === "GET") {
      const planner = loadPlanner();
      const db = await loadDbItems();
      const items = [...planner.map((i) => ({ ...i, readonly: false, source: i.source ?? "planner" })), ...db.items];
      items.sort((a, b) => String(b.scheduledAt ?? b.publishedAt ?? "").localeCompare(String(a.scheduledAt ?? a.publishedAt ?? "")));
      const counts: Record<string, number> = {};
      for (const item of items) counts[item.status] = (counts[item.status] ?? 0) + 1;
      return Response.json({
        generatedAt: new Date().toISOString(),
        plannerUpdatedAt: existsSync(PLANNER_PATH) ? JSON.parse(readFileSync(PLANNER_PATH, "utf8")).updatedAt : null,
        dbConnected: db.connected,
        dbErrors: db.errors,
        counts,
        total: items.length,
        items,
      });
    }

    if (url.pathname === "/api/pending" && req.method === "GET") {
      return Response.json({ updatedAt: new Date().toISOString(), tasks: loadPending() });
    }

    if (url.pathname.startsWith("/api/pending/") && req.method === "PATCH") {
      const id = decodeURIComponent(url.pathname.slice("/api/pending/".length));
      let body: Record<string, unknown>;
      try {
        body = (await req.json()) as Record<string, unknown>;
      } catch {
        return Response.json({ ok: false, error: "INVALID_JSON" }, { status: 400 });
      }
      const tasks = loadPending();
      const task = tasks.find((t) => t.id === id);
      if (!task) return Response.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });
      if (typeof body.status === "string") task.status = body.status as PendingTask["status"];
      if (typeof body.summary === "string") task.summary = body.summary;
      task.updatedAt = new Date().toISOString();
      savePending(tasks);
      return Response.json({ ok: true, task });
    }

    if (url.pathname.startsWith("/api/planner/") && req.method === "PATCH") {
      const id = decodeURIComponent(url.pathname.slice("/api/planner/".length));
      let body: Record<string, unknown>;
      try {
        body = (await req.json()) as Record<string, unknown>;
      } catch {
        return Response.json({ ok: false, error: "INVALID_JSON" }, { status: 400 });
      }
      const items = loadPlanner();
      const item = items.find((i) => i.id === id);
      if (!item) return Response.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });
      for (const key of ["status", "notes", "publishedAt", "url", "copy", "scheduledAt"] as const) {
        if (typeof body[key] === "string") (item as any)[key] = body[key];
      }
      savePlanner(items);
      return Response.json({ ok: true, item });
    }

    if (url.pathname === "/" || url.pathname === "/index.html") {
      const html = readFileSync(join(ROOT, "public", "index.html"), "utf8");
      return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }

    return new Response("Not found", { status: 404 });
  },
});

console.log(`[content-studio] escuchando en http://127.0.0.1:${server.port}`);

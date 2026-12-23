#!/usr/bin/env bun
/**
 * Pandora's Content Studio — dashboard local (127.0.0.1:4179).
 *
 * Une en una sola API, separada por proyecto (`?project=pandoras|snarai`):
 *  - DB en vivo: content_publications, x_posts, launch_events, content_calendar_items,
 *    content_metrics, x_metrics y configuración (etapas/keywords) del proyecto;
 *  - planner local editable (data/planner.json) y pendientes (data/pending.json).
 *
 * Cada proyecto ve sólo su organización y su propia configuración
 * (`projects.extra_config.community`, `w2e_config.phases`): S'Narai no aparece
 * en Pandora's ni al revés. Los `launch_events` (perfil Marco/founder) y las
 * piezas del planner con `lane: "tenant"` pertenecen al lado S'Narai; el resto
 * del planner es Pandora's.
 *
 * El dashboard se refresca solo: el frontend vuelve a pedir /api/content cada
 * pocos segundos y el servidor lee la DB en cada request (sin caché).
 * La DB es de sólo lectura desde el dashboard; sólo planner/pending son editables.
 */
import postgres from "postgres";
import { readFileSync, writeFileSync, existsSync, realpathSync, statSync, readdirSync } from "node:fs";
import { join, resolve, basename, extname, sep } from "node:path";
import { pathToFileURL } from "node:url";

const PORT = Number(process.env.CONTENT_STUDIO_PORT || 4179);
const ROOT = import.meta.dir;
const PLANNER_PATH = join(ROOT, "data", "planner.json");
const PENDING_PATH = join(ROOT, "data", "pending.json");
const DASH_ENV = "/Users/Marco/Documents/Company/Crypto/Pandoras/DApps/saaspandoras/saaspandoras/.env.local";
const DULSE_ROOT = "/Users/Marco/orca/workspaces/saaspandoras/dulse";
const REELS_OUT_ROOT = "/Users/Marco/Studio/ReelsStudio/out/pandoras";
const SEO_POLICY_PATH =
  "/Users/Marco/Documents/Company/Crypto/Pandoras/DApps/saaspandoras/saaspandoras/packages/hermes-core/src/intelligence/seo/tenant-policy.ts";
const MEDIA_ROOTS = [DULSE_ROOT, REELS_OUT_ROOT];

function loadDatabaseUrl(): string | null {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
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

type ProjectId = "pandoras" | "snarai";

const PROJECTS: Record<ProjectId, { label: string }> = {
  pandoras: { label: "Pandora's" },
  snarai: { label: "S'Narai" },
};

/** Proyecto pedido en la URL; por defecto Pandora's (umbrella). `null` = inválido. */
function parseProject(url: URL): ProjectId | null {
  const raw = (url.searchParams.get("project") ?? "pandoras").trim().toLowerCase();
  return raw === "pandoras" || raw === "snarai" ? raw : null;
}

/** El planner local no tiene columna de proyecto: el carril tenant es S'Narai. */
function plannerItemProject(item: PlannerItem): ProjectId {
  if (item.lane === "tenant" || /S'Narai/i.test(item.account ?? "")) return "snarai";
  return "pandoras";
}

type PendingTask = {
  id: string;
  title: string;
  status: "pendiente" | "en_progreso" | "bloqueado" | "listo";
  owner?: string;
  summary: string;
  steps?: string[];
  needs?: string[];
  project?: string;
  updatedAt?: string;
};

function pendingTaskProject(task: PendingTask): ProjectId {
  return task.project === "snarai" ? "snarai" : "pandoras";
}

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

function iso(value: unknown): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

type MediaPart = { type: string; url: string | null; label?: string | null; path?: string | null; exists?: boolean };

/** Resuelve una ruta local a un archivo real dentro de las raíces permitidas. */
function resolveLocalFile(rawPath: string): { abs: string; isDir: boolean } | null {
  const clean = String(rawPath ?? "").trim();
  if (!clean || clean.includes("\0")) return null;
  const candidates: string[] = [];
  if (clean.startsWith("reels/")) {
    candidates.push(resolve(REELS_OUT_ROOT, clean.slice("reels/".length)));
  } else if (clean.startsWith("/")) {
    candidates.push(resolve(clean));
  } else {
    candidates.push(resolve(DULSE_ROOT, clean), resolve(DULSE_ROOT, "content", clean), resolve(REELS_OUT_ROOT, clean));
  }
  const roots = MEDIA_ROOTS.map((root) => {
    try {
      return realpathSync(root);
    } catch {
      return resolve(root);
    }
  });
  for (const candidate of candidates) {
    try {
      const real = realpathSync(candidate);
      const allowed = roots.some((root) => real === root || real.startsWith(root + sep));
      if (!allowed) continue;
      const stat = statSync(real);
      return { abs: real, isDir: stat.isDirectory() };
    } catch {
      /* siguiente candidato */
    }
  }
  return null;
}

function localMediaUrl(rawPath: string): string {
  return `/api/media?path=${encodeURIComponent(rawPath)}`;
}

function mediaTypeFromExtension(filePath: string): string {
  const ext = extname(filePath.split("?")[0] ?? "").toLowerCase();
  if (/^\.(mp4|mov|webm|m4v)$/.test(ext)) return "video";
  if (/^\.(png|jpe?g|webp|gif|avif|svg)$/.test(ext)) return "image";
  if (ext === ".pdf") return "pdf";
  return "asset";
}

const MIME_BY_EXT: Record<string, string> = {
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
};

function expandLocalMediaEntry(obj: Record<string, unknown>): MediaPart[] {
  const rawPath = typeof obj.path === "string" ? obj.path : "";
  if (!rawPath) return [];
  const label = typeof obj.label === "string" ? obj.label : null;
  const resolved = resolveLocalFile(rawPath);
  if (!resolved) {
    return [{ type: typeof obj.type === "string" ? obj.type : guessMediaType(rawPath), url: null, label, path: rawPath, exists: false }];
  }
  if (!resolved.isDir) {
    return [
      {
        type: typeof obj.type === "string" ? obj.type : mediaTypeFromExtension(resolved.abs),
        url: localMediaUrl(rawPath),
        label,
        path: rawPath,
        exists: true,
      },
    ];
  }
  try {
    const entries = readdirSync(resolved.abs, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith("."))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
    const parts: MediaPart[] = [];
    for (const name of entries) {
      const type = mediaTypeFromExtension(name);
      if (type === "asset") continue;
      const childPath = rawPath.endsWith("/") ? `${rawPath}${name}` : `${rawPath}/${name}`;
      const childResolved = resolveLocalFile(childPath);
      if (!childResolved || childResolved.isDir) continue;
      parts.push({
        type,
        url: localMediaUrl(childPath),
        label: label ? `${label} · ${basename(name)}` : basename(name),
        path: childPath,
        exists: true,
      });
    }
    return parts.length > 0 ? parts : [{ type: "asset", url: null, label, path: rawPath, exists: false }];
  } catch {
    return [{ type: "asset", url: null, label, path: rawPath, exists: false }];
  }
}

function normalizeMedia(raw: unknown): MediaPart[] {
  let value: unknown = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];
  const parts: MediaPart[] = [];
  for (const entry of value) {
    if (!entry) continue;
    if (typeof entry === "string") {
      parts.push({ type: guessMediaType(entry), url: entry });
      continue;
    }
    if (typeof entry === "object") {
      const obj = entry as Record<string, unknown>;
      const url = typeof obj.url === "string" ? obj.url : typeof obj.src === "string" ? obj.src : "";
      if (url) {
        const type = typeof obj.type === "string" ? obj.type : guessMediaType(url);
        parts.push({ type, url, label: typeof obj.label === "string" ? obj.label : null });
        continue;
      }
      if (typeof obj.path === "string") {
        parts.push(...expandLocalMediaEntry(obj));
      }
    }
  }
  return parts;
}

function guessMediaType(url: string): string {
  return mediaTypeFromExtension(url || "");
}

function pickCover(media: MediaPart[]): string | null {
  return (
    media.find((part) => part.type === "cover")?.url ||
    media.find((part) => part.type === "image")?.url ||
    media.find((part) => part.type === "video")?.url ||
    null
  );
}

type Classification = {
  campaignKey: string;
  campaign: string;
  family: string;
  camino: string;
  caminoLabel: string;
  etapa: string;
  track: string | null;
  template: string | null;
  voice: string | null;
  pairId: number | null;
};

function classify(org: string, rawSeries: string | null | undefined, kind: string | null | undefined): Classification {
  const series = String(rawSeries ?? "");
  if (org === "pandoras") {
    return {
      campaignKey: "pandoras",
      campaign: "Pandora's",
      family: "Pandora's",
      camino: "pandoras",
      caminoLabel: "Pandora's",
      etapa: "Pandora's",
      track: null,
      template: null,
      voice: null,
      pairId: null,
    };
  }

  const parallel = series.match(/^P([AB])(\d{2})$/i);
  if (parallel) {
    const track = (parallel[1] ?? "A").toUpperCase();
    const pairId = Number(parallel[2] ?? 0);
    return {
      campaignKey: "snarai-paralelo-2027",
      campaign: "Camino paralelo dual 2027",
      family: "Paralelo dual",
      camino: track === "A" ? "verde-marto" : "azul-femenina",
      caminoLabel: track === "A" ? "Verde noche · Marto" : "Azul noche · voz femenina",
      etapa: pairId <= 4 ? "Fundadora" : pairId <= 6 ? "Estratégica / Pública" : "Expediente / decisión",
      track,
      template: track === "A" ? "verde-marto" : "azul-femenina",
      voice: track === "A" ? "marto" : "sn_oficial",
      pairId,
    };
  }

  if (/^FS\d+$/i.test(series)) {
    return {
      campaignKey: "snarai-fundadora-historias",
      campaign: "Etapa Fundadora · historias",
      family: "Historias fundadoras",
      camino: "verde-marto",
      caminoLabel: "Verde noche · Marto",
      etapa: "Fundadora",
      track: "A",
      template: "verde-marto",
      voice: "marto",
      pairId: null,
    };
  }

  if (/^FX\d+$/i.test(series)) {
    return {
      campaignKey: "snarai-fundadora-x",
      campaign: "Etapa Fundadora · X",
      family: "X fundador",
      camino: "verde-marto",
      caminoLabel: "Verde noche · Marto",
      etapa: "Fundadora",
      track: "A",
      template: "verde-marto",
      voice: "marto",
      pairId: null,
    };
  }

  if (/^F\d+$/i.test(series)) {
    return {
      campaignKey: "snarai-fundadora-2027-01",
      campaign: "Etapa Fundadora 2027",
      family: "Etapa Fundadora",
      camino: "verde-marto",
      caminoLabel: "Verde noche · Marto",
      etapa: "Fundadora",
      track: "A",
      template: "verde-marto",
      voice: "marto",
      pairId: null,
    };
  }

  if (/^b-s/i.test(series)) {
    return {
      campaignKey: "snarai-camino-b",
      campaign: "Camino B · azul",
      family: "Camino B azul",
      camino: "azul-femenina",
      caminoLabel: "Azul noche · voz femenina",
      etapa: "Base / Camino B",
      track: "B",
      template: "azul-femenina",
      voice: "sn_oficial",
      pairId: null,
    };
  }

  return {
    campaignKey: "snarai-base",
    campaign: kind === "story" ? "S'Narai · historias base" : "S'Narai · base 2026-12",
    family: kind === "story" ? "Historias base" : "Base S'Narai",
    camino: "base-snarai",
    caminoLabel: "Base S'Narai",
    etapa: "Fundadora",
    track: "A",
    template: "verde-marto",
    voice: "marto",
    pairId: null,
  };
}

function extractKeywordFromText(text: string): string | null {
  const match = text.match(/(?:comenta|escribe|responde)\s+([A-ZÁÉÍÓÚÑ]{3,})/i);
  return match?.[1] ? match[1].toUpperCase() : null;
}

function launchAccount(project: ProjectId, kind: string, title: string): string {
  if (kind === "hn") return "Hacker News";
  if (/página/i.test(title)) return project === "pandoras" ? "Pandora's · página LinkedIn" : "S'Narai · página LinkedIn";
  if (/founder/i.test(title)) return "Marco · founder";
  if (kind.startsWith("linkedin")) return "Marco · LinkedIn personal";
  return kind || "Lanzamiento";
}

async function loadDbData(project: ProjectId) {
  const url = loadDatabaseUrl();
  if (!url) {
    return {
      items: [] as any[],
      calendar: [] as any[],
      stages: [] as any[],
      keywords: [] as any[],
      deliverables: [] as any[],
      coverage: {} as Record<string, any>,
      connected: false,
      errors: ["DATABASE_URL no disponible"],
    };
  }

  const sql = postgres(url, { ssl: "require", max: 1, idle_timeout: 15, connect_timeout: 10, onnotice: () => undefined });
  const errors: string[] = [];
  const items: any[] = [];
  const calendar: any[] = [];
  let stages: any[] = [];
  let community: any = {};
  const pubMetrics = new Map<string, any>();
  const xMetrics = new Map<string, any>();
  let calendarKeywords = new Map<string, number>();

  try {
    const projectRows = await sql<any[]>`
      select w2e_config->'phases' as phases, extra_config->'community' as community
      from projects
      where slug = ${project} and is_deleted = false
      limit 1
    `;
    const projectRow = projectRows[0];
    if (projectRow) {
      const phases = Array.isArray(projectRow.phases) ? projectRow.phases : [];
      stages = phases.map((phase: any) => ({
        id: String(phase.id ?? ""),
        name: String(phase.name ?? ""),
        type: phase.type ?? null,
        isActive: Boolean(phase.isActive),
        startDate: phase.startDate ?? null,
        description: phase.description ?? "",
        lockUntilPrevious: Boolean(phase.lockUntilPrevious),
      }));
      community = projectRow.community && typeof projectRow.community === "object" ? projectRow.community : {};
    }
  } catch (error) {
    errors.push(`projects: ${(error as Error).message}`);
  }

  // Cada launch_event pertenece a su organización canónica (canonical_org_id).
  try {
    const launches = await sql<any[]>`
      select id, canonical_org_id, kind, title, channel, url, scheduled_at, status, notes, payload, created_at, updated_at
      from launch_events
      where canonical_org_id = ${project}
      order by scheduled_at desc
      limit 300
    `;
    for (const row of launches) {
      const payload = row.payload ?? {};
      const media = normalizeMedia(payload.media_urls ?? payload.media ?? []);
      const kind = String(row.kind ?? "launch");
      const platform = kind.startsWith("linkedin") ? "linkedin" : kind === "hn" ? "hn" : "other";
      const cls = classify(project, payload.series_no ?? "launch", kind);
      const isPandoras = project === "pandoras";
      items.push({
        id: `launch:${row.id}`,
        platform,
        account: launchAccount(project, kind, String(row.title ?? "")),
        lane: typeof payload.lane === "string" ? payload.lane : "umbrella",
        org: project,
        sourceOrg: row.canonical_org_id,
        title: row.title,
        copy: payload.copy ?? "",
        pillar: "Lanzamiento / operación",
        season: isPandoras ? "Pandora's · lanzamientos" : "S'Narai · perfil Marco",
        ...cls,
        campaign: isPandoras ? "Pandora's · lanzamientos" : "S'Narai · founder",
        family: isPandoras ? "Pandora's lanzamientos" : "S'Narai founder",
        status: mapLaunchStatus(String(row.status ?? "idea")),
        rawStatus: row.status ?? null,
        scheduledAt: iso(row.scheduled_at),
        publishedAt: payload.published_at ?? null,
        url: payload.published_url ?? row.url ?? null,
        notes: row.notes ?? "",
        source: "launch_events",
        readonly: true,
        kind,
        series: typeof payload.series_no === "string" ? payload.series_no : null,
        media,
        coverUrl: pickCover(media),
        mediaCount: media.length,
        keyword: null,
        deliverable: null,
        approved: payload.copy_approved === true || row.status === "published",
        approvedBy: typeof payload.copy_approved_by === "string" ? payload.copy_approved_by : null,
        target: typeof payload.target === "string" ? payload.target : null,
        checklist: Array.isArray(payload.checklist) ? payload.checklist : [],
        copyApproved: payload.copy_approved === true,
        firstComment: typeof payload.first_comment === "string" ? payload.first_comment : null,
        action: typeof payload.action === "string" ? payload.action : null,
        isNew: false,
        newReason: null,
        createdAt: iso(row.created_at),
        updatedAt: iso(row.updated_at),
      });
    }
  } catch (error) {
    errors.push(`launch_events: ${(error as Error).message}`);
  }

  try {
    const pubs = await sql<any[]>`
      select id, canonical_org_id, series, title, kind, scheduled_at, status, approved, approved_by, approved_at,
             caption, permalink, published_at, media_id, cover_url, media_urls, promise_keyword, deliverable_code,
             error, attempts, created_at, updated_at
      from content_publications
      where canonical_org_id = ${project}
      order by scheduled_at desc
      limit 500
    `;
    for (const row of pubs) {
      const org = String(row.canonical_org_id);
      const cls = classify(org, row.series, row.kind);
      const media = normalizeMedia(row.media_urls);
      const coverUrl =
        row.cover_url ||
        media.find((part: MediaPart) => part.type === "cover")?.url ||
        media.find((part: MediaPart) => part.type === "image")?.url ||
        media.find((part: MediaPart) => part.type === "video")?.url ||
        null;
      const approved = Boolean(row.approved);
      items.push({
        id: `pub:${row.id}`,
        publicationId: row.id,
        platform: "instagram",
        account: org === "snarai" ? "S'Narai" : "Pandora's",
        lane: org === "snarai" ? "tenant" : "umbrella",
        org,
        title: row.title || row.series,
        copy: row.caption ?? "",
        pillar: row.kind ?? "reel",
        season: cls.campaign,
        ...cls,
        status: mapPubStatus(String(row.status ?? "pending"), approved),
        rawStatus: row.status ?? null,
        hold: row.status === "pending" && !approved,
        scheduledAt: iso(row.scheduled_at),
        publishedAt: iso(row.published_at),
        url: row.permalink ?? null,
        notes: `media_id=${row.media_id ?? "—"} · series=${row.series ?? "—"}`,
        source: "content_publications",
        readonly: true,
        kind: row.kind,
        series: row.series,
        keyword: row.promise_keyword ?? null,
        deliverable: row.deliverable_code ?? null,
        approved,
        approvedBy: row.approved_by ?? null,
        approvedAt: iso(row.approved_at),
        media,
        coverUrl,
        mediaCount: media.length,
        mediaId: row.media_id ?? null,
        error: row.error ?? null,
        attempts: row.attempts ?? 0,
        createdAt: iso(row.created_at),
        updatedAt: iso(row.updated_at),
      });
    }
  } catch (error) {
    errors.push(`content_publications: ${(error as Error).message}`);
  }

  try {
    const xs = await sql<any[]>`
      select id, canonical_org_id, series, format, text, thread, image_url, scheduled_at, status, approved,
             approved_by, approved_at, tweet_id, error, created_at, updated_at
      from x_posts
      where canonical_org_id = ${project}
      order by scheduled_at desc
      limit 500
    `;
    for (const row of xs) {
      const org = String(row.canonical_org_id);
      const text = String(row.text ?? "");
      const cls = classify(org, row.series, row.format);
      const media: MediaPart[] = row.image_url ? [{ type: "image", url: row.image_url }] : [];
      const keyword = extractKeywordFromText(text);
      const approved = Boolean(row.approved);
      items.push({
        id: `x:${row.id}`,
        xPostId: row.id,
        platform: "x",
        account: org === "snarai" ? "S'Narai" : "Pandora's (umbrella)",
        lane: org === "snarai" ? "tenant" : "umbrella",
        org,
        title: text.split("\n")[0]?.slice(0, 120) || row.series,
        copy: text,
        pillar: row.format ?? "post",
        season: cls.campaign,
        ...cls,
        status: mapPubStatus(String(row.status ?? "pending"), approved),
        rawStatus: row.status ?? null,
        hold: row.status === "pending" && !approved,
        scheduledAt: iso(row.scheduled_at),
        publishedAt: row.status === "published" ? iso(row.scheduled_at) : null,
        url: row.tweet_id ? `https://x.com/i/web/status/${row.tweet_id}` : null,
        notes: `series=${row.series}`,
        source: "x_posts",
        readonly: true,
        kind: row.format,
        series: row.series,
        keyword,
        deliverable: null,
        approved,
        approvedBy: row.approved_by ?? null,
        approvedAt: iso(row.approved_at),
        media,
        coverUrl: row.image_url ?? null,
        mediaCount: media.length,
        tweetId: row.tweet_id ?? null,
        thread: row.thread ?? [],
        error: row.error ?? null,
        createdAt: iso(row.created_at),
        updatedAt: iso(row.updated_at),
      });
    }
  } catch (error) {
    errors.push(`x_posts: ${(error as Error).message}`);
  }

  try {
    const rows = await sql<any[]>`
      select id, organization_id, calendar_key, day_index,
             to_char(scheduled_for, 'YYYY-MM-DD') as scheduled_for,
             channel, format, series_no, title, hook, mechanic, status, duration_seconds,
             cover_variant, beats, is_produced, publish_config
      from content_calendar_items
      where organization_id = ${project}
      order by scheduled_for asc, calendar_key asc, day_index asc
      limit 500
    `;
    for (const row of rows) {
      const config = row.publish_config && typeof row.publish_config === "object" ? row.publish_config : {};
      const attribution = config.attribution && typeof config.attribution === "object" ? config.attribution : {};
      const style = config.style && typeof config.style === "object" ? config.style : {};
      const copyBrief = config.copy_brief && typeof config.copy_brief === "object" ? config.copy_brief : null;
      const awarenessLevel =
        typeof config.awareness_level === "number"
          ? config.awareness_level
          : copyBrief && typeof (copyBrief as any).awarenessLevel === "number"
            ? (copyBrief as any).awarenessLevel
            : null;
      const keyword =
        typeof attribution.keyword === "string"
          ? attribution.keyword.toUpperCase()
          : typeof config.keyword === "string"
            ? config.keyword.toUpperCase()
            : null;
      if (keyword) {
        calendarKeywords.set(keyword, (calendarKeywords.get(keyword) ?? 0) + 1);
      }
      calendar.push({
        id: `cal:${row.id}`,
        calendarKey: row.calendar_key,
        org: row.organization_id,
        dayIndex: row.day_index,
        scheduledFor: row.scheduled_for,
        channel: row.channel,
        format: row.format,
        seriesNo: row.series_no ?? "",
        title: row.title,
        hook: row.hook ?? "",
        mechanic: row.mechanic ?? "",
        status: row.status,
        isProduced: Boolean(row.is_produced),
        durationSeconds: row.duration_seconds ?? null,
        coverVariant: row.cover_variant ?? null,
        beats: Array.isArray(row.beats) ? row.beats : [],
        publishConfig: config,
        style: {
          track: style.track ?? null,
          voice: style.voice ?? null,
          palette: style.palette ?? null,
          template: style.template ?? null,
          plannedTimeCdmx: style.planned_time_cdmx ?? style.plannedTimeCdmx ?? null,
        },
        keyword,
        landing: typeof attribution.landing === "string" ? attribution.landing : typeof attribution.link === "string" ? attribution.link : null,
        utm: attribution.utm ?? null,
        awarenessLevel,
        copyBrief,
        isNew: Boolean(copyBrief),
        newReason: copyBrief ? "Copy brief + video actualizado (22 dic)" : null,
      });
    }
  } catch (error) {
    errors.push(`content_calendar_items: ${(error as Error).message}`);
  }

  // Enlaza la pieza publicada/en cola con su brief de copy del calendario.
  const calBySeries = new Map<string, any>();
  for (const entry of calendar) {
    if (entry.org && entry.seriesNo) calBySeries.set(`${entry.org}|${entry.seriesNo}`, entry);
  }
  for (const item of items) {
    if (!item.series || !item.org) continue;
    const cal = calBySeries.get(`${item.org}|${item.series}`);
    if (!cal) continue;
    if (cal.copyBrief && !item.copyBrief) item.copyBrief = cal.copyBrief;
    if (cal.awarenessLevel && !item.awarenessLevel) item.awarenessLevel = cal.awarenessLevel;
    if (cal.landing && !item.landing) item.landing = cal.landing;
  }
  for (const item of items) {
    if (item.copyBrief) {
      item.isNew = true;
      item.newReason = item.newReason ?? "Copy brief + video actualizado (22 dic)";
    }
  }

  try {
    const rows = await sql<any[]>`
      select distinct on (publication_id)
             publication_id, window_hours, reach, impressions, saves, shares, comments,
             profile_visits, follows, dm_started, leads_created, retention_pct, views, likes,
             replies, navigation, avg_watch_time_ms, duration_ms, captured_at
      from content_metrics
      order by publication_id, captured_at desc
    `;
    for (const row of rows) {
      pubMetrics.set(String(row.publication_id), {
        windowHours: row.window_hours,
        reach: row.reach,
        impressions: row.impressions,
        saves: row.saves,
        shares: row.shares,
        comments: row.comments,
        profileVisits: row.profile_visits,
        follows: row.follows,
        dmStarted: row.dm_started,
        leadsCreated: row.leads_created,
        retentionPct: row.retention_pct !== null && row.retention_pct !== undefined ? Number(row.retention_pct) : null,
        views: row.views,
        likes: row.likes,
        replies: row.replies,
        navigation: row.navigation,
        avgWatchTimeMs: row.avg_watch_time_ms,
        durationMs: row.duration_ms,
        capturedAt: iso(row.captured_at),
      });
    }
  } catch (error) {
    errors.push(`content_metrics: ${(error as Error).message}`);
  }

  try {
    const rows = await sql<any[]>`
      select distinct on (x_post_id)
             x_post_id, window_hours, impressions, likes, replies, reposts, clicks, captured_at
      from x_metrics
      order by x_post_id, captured_at desc
    `;
    for (const row of rows) {
      xMetrics.set(String(row.x_post_id), {
        windowHours: row.window_hours,
        impressions: row.impressions,
        likes: row.likes,
        replies: row.replies,
        reposts: row.reposts,
        clicks: row.clicks,
        capturedAt: iso(row.captured_at),
      });
    }
  } catch (error) {
    errors.push(`x_metrics: ${(error as Error).message}`);
  }

  for (const item of items) {
    if (item.source === "content_publications" && item.publicationId) {
      item.metrics = pubMetrics.get(String(item.publicationId)) ?? null;
    } else if (item.source === "x_posts" && item.xPostId) {
      item.metrics = xMetrics.get(String(item.xPostId)) ?? null;
    } else {
      item.metrics = null;
    }
  }

  // Keywords: mapa oficial de la comunidad + entregables usados por el contenido.
  const keywordMap: Record<string, string> =
    community?.keywords && typeof community.keywords === "object" ? community.keywords : {};
  const deliverableMap: Record<string, any> =
    community?.deliverables && typeof community.deliverables === "object" ? community.deliverables : {};
  const keywordNames = new Set<string>([
    ...Object.keys(keywordMap),
    ...items.map((item) => item.keyword).filter((value): value is string => Boolean(value)),
  ]);
  const keywords = [...keywordNames]
    .sort((a, b) => a.localeCompare(b, "es"))
    .map((keyword) => {
      const pieces = items.filter((item) => item.keyword === keyword);
      const deliverable =
        keywordMap[keyword] ??
        pieces.find((item) => item.deliverable)?.deliverable ??
        (deliverableMap && Object.entries(deliverableMap).find(([, d]) => d?.keyword === keyword)?.[0]) ??
        null;
      const deliverableInfo = deliverable && deliverableMap[deliverable] ? deliverableMap[deliverable] : null;
      return {
        keyword,
        deliverable,
        title: deliverableInfo?.title ?? null,
        url: deliverableInfo?.url ?? null,
        summary: deliverableInfo?.summary ?? null,
        slug: deliverableInfo?.slug ?? null,
        total: pieces.length,
        scheduled: pieces.filter((item) => item.status === "scheduled").length,
        published: pieces.filter((item) => item.status === "published").length,
        hold: pieces.filter((item) => item.hold).length,
        planned: calendarKeywords.get(keyword) ?? 0,
      };
    });

  const deliverables = Object.entries(deliverableMap).map(([code, value]: [string, any]) => ({
    code,
    keyword: value?.keyword ?? null,
    title: value?.title ?? null,
    slug: value?.slug ?? null,
    url: value?.url ?? null,
    summary: value?.summary ?? null,
  }));

  // Cobertura de cola programada por plataforma/tipo.
  const coverage: Record<string, any> = {};
  const addCoverage = (bucket: string, item: any) => {
    if (!item.scheduledAt) return;
    const entry = coverage[bucket] ?? (coverage[bucket] = { count: 0, from: null, to: null });
    entry.count += 1;
    if (!entry.from || item.scheduledAt < entry.from) entry.from = item.scheduledAt;
    if (!entry.to || item.scheduledAt > entry.to) entry.to = item.scheduledAt;
  };
  for (const item of items) {
    if (item.status !== "scheduled") continue;
    if (item.platform === "instagram") addCoverage(`instagram:${item.kind}`, item);
    else addCoverage(item.platform, item);
  }

  await sql.end({ timeout: 5 }).catch(() => undefined);
  return { items, calendar, stages, keywords, deliverables, coverage, connected: errors.length === 0, errors };
}

function parseJsonField(value: unknown): any {
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }
  return value ?? null;
}

let seoPolicyCache: Record<string, any> = {};

async function loadSeoPolicy(project: ProjectId): Promise<{ policy: any | null; error: string | null }> {
  if (seoPolicyCache[project]) return { policy: seoPolicyCache[project], error: null };
  try {
    const mod = await import(pathToFileURL(SEO_POLICY_PATH).href);
    if (typeof mod.getTenantSeoPolicy !== "function") {
      return { policy: null, error: "tenant-policy.ts no exporta getTenantSeoPolicy" };
    }
    const policy = mod.getTenantSeoPolicy(project);
    seoPolicyCache[project] = policy;
    return { policy, error: null };
  } catch (error) {
    return { policy: null, error: (error as Error).message };
  }
}

async function loadSeoData(project: ProjectId) {
  const policyResult = await loadSeoPolicy(project);
  const url = loadDatabaseUrl();
  if (!url) {
    return {
      connected: false,
      errors: ["DATABASE_URL no disponible"],
      latest: null,
      history: [] as any[],
      policy: policyResult.policy,
      policyError: policyResult.error,
    };
  }
  const sql = postgres(url, { ssl: "require", max: 1, idle_timeout: 15, connect_timeout: 10, onnotice: () => undefined });
  try {
    const rows = await sql<any[]>`
      select id, organization_slug, run_key, summary, results, created_at, updated_at
      from seo_visibility_snapshots
      where organization_slug = ${project}
      order by updated_at desc
      limit 12
    `;
    const history = rows.map((row) => ({
      id: row.id,
      organization: row.organization_slug,
      runKey: row.run_key,
      summary: parseJsonField(row.summary),
      results: parseJsonField(row.results),
      createdAt: iso(row.created_at),
      updatedAt: iso(row.updated_at),
    }));
    return {
      connected: true,
      errors: [] as string[],
      latest: history[0] ?? null,
      history,
      policy: policyResult.policy,
      policyError: policyResult.error,
    };
  } catch (error) {
    return {
      connected: false,
      errors: [`seo_visibility_snapshots: ${(error as Error).message}`],
      latest: null,
      history: [] as any[],
      policy: policyResult.policy,
      policyError: policyResult.error,
    };
  } finally {
    await sql.end({ timeout: 5 }).catch(() => undefined);
  }
}

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);

    if (url.pathname === "/api/health") {
      return Response.json({
        ok: true,
        service: "pandoras-content-studio",
        port: PORT,
        version: 4,
        projects: Object.keys(PROJECTS),
      });
    }

    if (url.pathname === "/api/media" && req.method === "GET") {
      const rawPath = url.searchParams.get("path") ?? "";
      const resolved = resolveLocalFile(rawPath);
      if (!resolved) return Response.json({ ok: false, error: "MEDIA_NOT_FOUND" }, { status: 404 });
      if (resolved.isDir) return Response.json({ ok: false, error: "MEDIA_IS_DIRECTORY" }, { status: 400 });
      const file = Bun.file(resolved.abs);
      const size = file.size;
      const contentType = MIME_BY_EXT[extname(resolved.abs).toLowerCase()] || file.type || "application/octet-stream";
      const range = req.headers.get("range");
      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
        if (match) {
          const start = match[1] ? Number(match[1]) : 0;
          const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
          if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && start < size) {
            const chunk = file.slice(start, end + 1);
            return new Response(chunk, {
              status: 206,
              headers: {
                "Content-Type": contentType,
                "Content-Length": String(end - start + 1),
                "Content-Range": `bytes ${start}-${end}/${size}`,
                "Accept-Ranges": "bytes",
                "Cache-Control": "private, max-age=60",
              },
            });
          }
        }
      }
      return new Response(file, {
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(size),
          "Accept-Ranges": "bytes",
          "Cache-Control": "private, max-age=60",
        },
      });
    }

    if (url.pathname === "/api/seo" && req.method === "GET") {
      const project = parseProject(url);
      if (!project) {
        return Response.json({ ok: false, error: "UNKNOWN_PROJECT" }, { status: 400 });
      }
      const seo = await loadSeoData(project);
      return Response.json({
        generatedAt: new Date().toISOString(),
        project,
        projectLabel: PROJECTS[project].label,
        dbConnected: seo.connected,
        dbErrors: seo.errors,
        latest: seo.latest,
        history: seo.history,
        policy: seo.policy,
        policyError: seo.policyError,
      });
    }

    if (url.pathname === "/api/content" && req.method === "GET") {
      const project = parseProject(url);
      if (!project) {
        return Response.json({ ok: false, error: "UNKNOWN_PROJECT" }, { status: 400 });
      }
      const planner = loadPlanner().filter((item) => plannerItemProject(item) === project);
      const db = await loadDbData(project);
      const items = [
        ...planner.map((item) => {
          const cls = classify(project, item.id, item.platform);
          const media = normalizeMedia((item as any).media ?? []);
          return {
            ...item,
            org: project,
            readonly: false,
            source: item.source ?? "planner",
            ...cls,
            campaign: item.season ?? cls.campaign,
            media,
            coverUrl: pickCover(media),
            mediaCount: media.length,
            keyword: null,
            deliverable: null,
            approved: item.status !== "idea" && item.status !== "draft",
            isNew: Boolean((item as any).isNew),
            newReason: typeof (item as any).newReason === "string" ? (item as any).newReason : null,
            metrics: null,
          };
        }),
        ...db.items,
      ];
      items.sort((a, b) =>
        String(b.scheduledAt ?? b.publishedAt ?? "").localeCompare(String(a.scheduledAt ?? a.publishedAt ?? "")),
      );
      const counts: Record<string, number> = {};
      const byPlatform: Record<string, number> = {};
      const byCampaign: Record<string, number> = {};
      for (const item of items) {
        counts[item.status] = (counts[item.status] ?? 0) + 1;
        byPlatform[item.platform] = (byPlatform[item.platform] ?? 0) + 1;
        byCampaign[item.campaign] = (byCampaign[item.campaign] ?? 0) + 1;
      }
      const plannerFile = existsSync(PLANNER_PATH)
        ? JSON.parse(readFileSync(PLANNER_PATH, "utf8"))
        : null;
      const pendingFile = existsSync(PENDING_PATH)
        ? JSON.parse(readFileSync(PENDING_PATH, "utf8"))
        : null;
      return Response.json({
        generatedAt: new Date().toISOString(),
        project,
        projectLabel: PROJECTS[project].label,
        plannerUpdatedAt: plannerFile?.updatedAt ?? null,
        pendingUpdatedAt: pendingFile?.updatedAt ?? null,
        dbConnected: db.connected,
        dbErrors: db.errors,
        counts,
        byPlatform,
        byCampaign,
        total: items.length,
        items,
        calendar: db.calendar,
        stages: db.stages,
        keywords: db.keywords,
        deliverables: db.deliverables,
        coverage: db.coverage,
        pending: loadPending().filter((task) => pendingTaskProject(task) === project),
      });
    }

    if (url.pathname === "/api/pending" && req.method === "GET") {
      const project = parseProject(url);
      if (!project) {
        return Response.json({ ok: false, error: "UNKNOWN_PROJECT" }, { status: 400 });
      }
      return Response.json({
        project,
        updatedAt: new Date().toISOString(),
        tasks: loadPending().filter((task) => pendingTaskProject(task) === project),
      });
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
      return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
    }

    return new Response("Not found", { status: 404 });
  },
});

console.log(`[content-studio] escuchando en http://127.0.0.1:${server.port}`);

import { WebExtractTool } from "@saasfly/hermes-core";
import { directoryDoor } from "../doors";
import { decodeEntities, politeFetch, RobotsBlockedError } from "../http";
import type { JobSpec, RawCandidate, SourceResult } from "../types";
import { segmentSpeakers } from "./speakers";

/**
 * Fuente `directory` — directorios de asociaciones y agendas de conferencias
 * (p. ej. AMEXCAP, gremios de capital privado, listas de ponentes).
 *
 * Se recolecta exactamente lo que el operador declara en `targetUrls` (máximo 8)
 * y, como `corporate`, se siguen hasta 2 páginas del mismo host cuyo patrón sea
 * de directorio/ponentes/equipo. Todo pasa por `robots.txt` y rate limit de
 * 1 req/s; si una página falla se anota el motivo, nunca se simula contenido.
 *
 * Una página de ponentes publica decenas de personas: se segmenta con
 * `segmentSpeakers` para que cada persona sea un candidato verificable en la
 * misma URL. Sin segmentación una lista de 120 personas rendía 1 prospecto.
 */

const DIRECTORY_RE =
  /(directorio|directory|miembros|members|asociados|affiliates|ponentes|speakers|conferencistas|panelist|panelistas|agenda|programa|equipo|team|staff|leadership|advisors|advisers|consejo|comit[eé]|board|nosotros|qui[eé]nes-somos|who-we-are)/i;

/** Nunca se sigue lo que no aporta personas: blog, prensa, empleo, legales. */
const EXCLUDE_RE =
  /(blog|noticias|news|prensa|press|comunicados|careers|empleo|jobs|vacantes|login|sign-?in|registro|privacy|privacidad|terminos|t[eé]rminos|cookies|aviso-de-privacidad)/i;

const MAX_TARGETS = 8;
const MAX_FOLLOW_PER_SITE = 2;
const MAX_TEXT = 24_000;
/** Tramos por página: acota costo/latencia sin monopolizar la fuente. */
const MAX_SEGMENTS_PER_PAGE = 10;

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function sameHost(a: string, b: string): boolean {
  const hostA = hostOf(a);
  const hostB = hostOf(b);
  return Boolean(hostA) && hostA === hostB;
}

/** Descarta anclas, correo y javascript que no son páginas de directorio. */
function usableLink(link: string, base: string): string | null {
  try {
    const url = new URL(link, base);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!sameHost(url.toString(), base)) return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

async function fetchPage(
  url: string,
): Promise<{ title: string; text: string; markdown: string; links: string[] }> {
  const response = await politeFetch(url, {
    accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const html = await response.text();
  const extracted = WebExtractTool.parseHtml(html, url);
  return {
    title: decodeEntities(extracted.title),
    text: extracted.text.slice(0, MAX_TEXT),
    markdown: extracted.markdown.slice(0, MAX_TEXT),
    links: extracted.links,
  };
}

export async function collectDirectory(spec: JobSpec, limit: number): Promise<SourceResult> {
  const started = Date.now();
  const warnings: string[] = [];
  const candidates: RawCandidate[] = [];
  const visited = new Set<string>();

  const targets = spec.targetUrls.slice(0, MAX_TARGETS);
  if (targets.length === 0) {
    return {
      source: "directory",
      candidates: [],
      warning: "sin targets: agrega al menos una URL de directorio o agenda",
      ms: 0,
    };
  }

  const push = (url: string, title: string, text: string): void => {
    if (candidates.length >= limit) return;
    // Puerta del **evento**: la que el job declara para esa URL. Sin
    // declaración, la fila entra sin puerta: una agenda de congreso mezcla
    // asesores, operadores y compradores y no se adivina por el texto.
    const door = directoryDoor(spec, url);
    candidates.push({
      sourceType: "directory",
      sourceUrl: url,
      sourceTitle: title || null,
      publisher: hostOf(url) || null,
      text,
      door: door.door,
      doorBasis: door.basis,
      note: "directorio/agenda pública: verificar la persona en la fuente antes de contactar",
    });
  };

  /** Presupuesto de tramos por página: ninguna página monopoliza la fuente. */
  const perPageCap = Math.max(
    2,
    Math.ceil(limit / Math.max(1, Math.min(targets.length, MAX_TARGETS))),
  );

  /**
   * Una página con varias personas se parte en tramos; una página sin lista
   * (o con una sola persona) entra completa, como antes.
   */
  const pushPage = (url: string, page: { title: string; text: string; markdown: string }): void => {
    const segments = segmentSpeakers(page.markdown, {
      max: Math.min(MAX_SEGMENTS_PER_PAGE, perPageCap, Math.max(1, limit - candidates.length)),
    });
    if (segments.length < 2) {
      push(url, page.title, page.text);
      return;
    }
    for (const segment of segments) {
      push(url, [segment.name, page.title].filter(Boolean).join(" · "), segment.text);
    }
  };

  for (const target of targets) {
    if (candidates.length >= limit) break;
    if (visited.has(target)) continue;
    visited.add(target);

    let followUrls: string[] = [];
    try {
      const page = await fetchPage(target);
      pushPage(target, page);
      followUrls = page.links
        .map((link) => usableLink(link, target))
        .filter((link): link is string => Boolean(link))
        .filter((link) => link !== target && !visited.has(link))
        .filter((link) => DIRECTORY_RE.test(link) && !EXCLUDE_RE.test(link))
        .slice(0, MAX_FOLLOW_PER_SITE);
    } catch (error) {
      const message =
        error instanceof RobotsBlockedError ? error.message : (error as Error).message ?? "error";
      warnings.push(`${target}: ${message}`);
      continue;
    }

    for (const follow of followUrls) {
      if (candidates.length >= limit) break;
      if (visited.has(follow)) continue;
      visited.add(follow);
      try {
        const page = await fetchPage(follow);
        pushPage(follow, page);
      } catch (error) {
        const message =
          error instanceof RobotsBlockedError ? error.message : (error as Error).message ?? "error";
        warnings.push(`${follow}: ${message}`);
      }
    }
  }

  return {
    source: "directory",
    candidates,
    warning: warnings.length ? warnings.join(" · ") : undefined,
    ms: Date.now() - started,
  };
}

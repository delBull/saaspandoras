#!/usr/bin/env bun
/**
 * Google Search Console — login OAuth local (Desktop app) y consulta básica.
 *
 * Uso:
 *   bun scripts/local/gsc-oauth.mjs --client /ruta/al/client_secret.json
 *   bun scripts/local/gsc-oauth.mjs --sites
 *   bun scripts/local/gsc-oauth.mjs --sitemaps https://pandoras.finance/
 *
 * Requisitos en Google Cloud Console (proyecto bold-streamer-442721-d3 o el que uses):
 *   1. APIs & Services → Library → habilitar "Google Search Console API".
 *   2. OAuth consent screen: External (o Internal), agrega tu cuenta de Google
 *      (la dueña de las propiedades en Search Console) como Test user si es Testing.
 *   3. Credentials → Create credentials → OAuth client ID →
 *      Application type: **Desktop app** → Download JSON.
 *
 * El token se guarda en ~/Library/Application Support/PandoraGSC/token.json
 * con permisos 600. No compartas ese archivo ni el client_secret.
 */
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

const TOKEN_DIR = join(homedir(), "Library", "Application Support", "PandoraGSC");
const TOKEN_PATH = join(TOKEN_DIR, "token.json");
const SCOPE = "https://www.googleapis.com/auth/webmasters";

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : null;
}

async function refreshAccessToken(token) {
  const body = new URLSearchParams({
    client_id: token.client_id,
    client_secret: token.client_secret,
    refresh_token: token.refresh_token,
    grant_type: "refresh_token",
  });
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`token refresh ${res.status}: ${JSON.stringify(data).slice(0, 300)}`);
  token.access_token = data.access_token;
  token.expiry = Date.now() + (data.expires_in ?? 3600) * 1000;
  writeFileSync(TOKEN_PATH, JSON.stringify(token, null, 2));
  chmodSync(TOKEN_PATH, 0o600);
  return token.access_token;
}

async function getAccessToken() {
  if (!existsSync(TOKEN_PATH)) throw new Error(`No hay token en ${TOKEN_PATH}. Corre primero --client <client_secret.json>`);
  const token = JSON.parse(readFileSync(TOKEN_PATH, "utf8"));
  if (token.access_token && token.expiry && Date.now() < token.expiry - 60_000) return token.access_token;
  return refreshAccessToken(token);
}

async function login(clientPath) {
  const raw = JSON.parse(readFileSync(clientPath, "utf8"));
  const cfg = raw.installed ?? raw.web ?? raw;
  if (!cfg.client_id || !cfg.client_secret) throw new Error("El JSON no parece un OAuth client de Google (falta client_id/client_secret).");
  if (raw.web) console.warn("Aviso: este es un cliente 'Web'. Lo correcto es crear un OAuth client de tipo Desktop app.");

  const server = createServer();
  const port = await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve(server.address().port));
  });
  const redirectUri = `http://127.0.0.1:${port}`;
  const state = crypto.randomUUID();
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", cfg.client_id);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", SCOPE);
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent");
  authUrl.searchParams.set("state", state);

  console.log("\nAbre esta URL en el navegador y autoriza con la cuenta dueña de Search Console:\n");
  console.log(authUrl.toString());
  console.log("\nEsperando el callback en " + redirectUri + " ...\n");
  // En macOS abre el navegador por defecto automáticamente (si falla, la URL queda impresa).
  try {
    if (process.platform === "darwin") {
      spawn("open", [authUrl.toString()], { stdio: "ignore", detached: true }).unref();
    }
  } catch {
    /* el usuario puede abrir la URL manualmente */
  }

  const code = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timeout esperando autorización (15 min).")), 900_000);
    server.on("request", (req, res) => {
      const u = new URL(req.url ?? "/", redirectUri);
      if (u.pathname !== "/") return;
      if (u.searchParams.get("error")) {
        const err = u.searchParams.get("error");
        res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Autorización rechazada. Puedes cerrar esta pestaña.");
        clearTimeout(timer);
        if (err === "access_denied") {
          reject(
            new Error(
              "OAuth access_denied: la app OAuth está en modo Testing y tu cuenta no es Test user. " +
                "En Google Cloud Console → APIs & Services → OAuth consent screen → Audience/Test users, " +
                "agrega la cuenta de Google que usas (la dueña de las propiedades de Search Console) y vuelve a correr el script.",
            ),
          );
        } else {
          reject(new Error(`OAuth error: ${err}`));
        }
        return;
      }
      if (u.searchParams.get("state") !== state) {
        res.writeHead(400, { "Content-Type": "text/plain" });
        res.end("State inválido");
        return;
      }
      const c = u.searchParams.get("code");
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end("<h2>Listo. Ya puedes cerrar esta pestaña y volver a la terminal.</h2>");
      clearTimeout(timer);
      resolve(c);
    });
  });
  server.close();

  const tokRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: cfg.client_id,
      client_secret: cfg.client_secret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const tokData = await tokRes.json();
  if (!tokRes.ok || !tokData.refresh_token) {
    throw new Error(`No se obtuvo refresh_token (${tokRes.status}): ${JSON.stringify(tokData).slice(0, 400)}`);
  }
  mkdirSync(TOKEN_DIR, { recursive: true });
  const token = {
    client_id: cfg.client_id,
    client_secret: cfg.client_secret,
    refresh_token: tokData.refresh_token,
    access_token: tokData.access_token,
    expiry: Date.now() + (tokData.expires_in ?? 3600) * 1000,
    scope: SCOPE,
    created_at: new Date().toISOString(),
  };
  writeFileSync(TOKEN_PATH, JSON.stringify(token, null, 2));
  chmodSync(TOKEN_PATH, 0o600);
  console.log(`Token guardado en ${TOKEN_PATH} (permisos 600).`);

  const access = await getAccessToken();
  const sitesRes = await fetch("https://www.googleapis.com/webmasters/v3/sites", { headers: { Authorization: `Bearer ${access}` } });
  console.log("sites:", sitesRes.status, (await sitesRes.text()).slice(0, 1500));
}

async function api(path, options = {}) {
  const access = await getAccessToken();
  const res = await fetch(`https://www.googleapis.com/webmasters/v3${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${access}`, ...(options.headers ?? {}) },
  });
  const text = await res.text();
  let body = text;
  try { body = JSON.stringify(JSON.parse(text), null, 2); } catch {}
  console.log(res.status, body.slice(0, 4000));
}

// URL Inspection API (scope readonly): estado real de una URL sin pedir indexación.
async function inspect(inspectionUrl, siteUrl) {
  const access = await getAccessToken();
  const res = await fetch("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", {
    method: "POST",
    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
    body: JSON.stringify({ inspectionUrl, siteUrl, languageCode: "es-MX" }),
  });
  const text = await res.text();
  let body = text;
  try { body = JSON.stringify(JSON.parse(text), null, 2); } catch {}
  console.log(`\n=== ${inspectionUrl} ===`);
  console.log(res.status, body.slice(0, 4000));
}

const clientPath = arg("client");
if (clientPath) {
  await login(clientPath);
} else if (process.argv.includes("--sites")) {
  await api("/sites");
} else if (arg("sitemaps")) {
  const site = arg("sitemaps");
  await api(`/sites/${encodeURIComponent(site)}/sitemaps`);
} else if (arg("inspect")) {
  await inspect(arg("inspect"), arg("site") || "sc-domain:snarai.aztecaz.xyz");
} else if (arg("submit-sitemap")) {
  const submitArg = arg("submit-sitemap");
  const site =
    arg("site") ||
    (submitArg && !submitArg.startsWith("--") ? submitArg : null) ||
    arg("sitemaps");
  const sitemap = arg("sitemap");
  if (!site || !sitemap) {
    throw new Error("Uso: --submit-sitemap <site> --sitemap <url>");
  }
  await api(`/sites/${encodeURIComponent(site)}/sitemaps/${encodeURIComponent(sitemap)}`, { method: "PUT" });
} else {
  console.log(`Uso:
  bun scripts/local/gsc-oauth.mjs --client /ruta/client_secret.json
  bun scripts/local/gsc-oauth.mjs --sites
  bun scripts/local/gsc-oauth.mjs --sitemaps https://pandoras.finance/
  bun scripts/local/gsc-oauth.mjs --inspect https://snarai.aztecaz.xyz/fundador [--site sc-domain:snarai.aztecaz.xyz]`);
}

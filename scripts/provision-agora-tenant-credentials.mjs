#!/usr/bin/env node
/**
 * Provisiona credenciales locales de los tenants de Agora (2027-01):
 * - Crea API keys de production en `integration_clients` (sk_live_ / pk_live_)
 *   si el tenant aún no tiene una activa. El secreto sólo se escribe en los
 *   archivos locales ignorados por git y en un backup local fuera del repo.
 * - Genera una wallet EVM operativa por tenant (para futuras credenciales/RWA).
 * - Escribe un bloque delimitado en el `.env.local` (o `.env` de Ark) de cada
 *   repo local del tenant. NUNCA imprime secretos ni llaves privadas.
 *
 * Uso:
 *   node --env-file=apps/dashboard/.env.production scripts/provision-agora-tenant-credentials.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import pg from 'pg';
import { ethers } from 'ethers';

const rawUrl = process.env.DATABASE_URL;
if (!rawUrl) {
  console.error('Falta DATABASE_URL');
  process.exit(1);
}
const connectionString = rawUrl.replace(/\\n/g, '').trim();
const host = new URL(connectionString).host;
if (/localhost|127\.0\.0\.1/.test(host)) {
  console.error('DATABASE_URL es local; este script apunta a dash/producción.');
  process.exit(1);
}

const COMMUNITY_DISCORD = process.env.NEXT_PUBLIC_PANDORAS_DISCORD_URL || 'https://discord.gg/mAhnd7pXZW';
const API_URL = 'https://dash.pandoras.finance';
const APP_URL = 'https://app.pandoras.finance';

const TENANTS = [
  {
    slug: 'forge-os',
    envFiles: ['/Users/Marco/Documents/Company/ForgeFitnessExpoClean/forge-os/.env.local'],
  },
  {
    slug: 'rabbitty',
    envFiles: [
      '/Users/Marco/Documents/Company/Rabbitty/dApp/.env.local',
      '/Users/Marco/Documents/Company/Rabbitty/dApp/apps/admin/.env.local',
    ],
  },
  {
    slug: 'ark',
    envFiles: ['/Users/Marco/Documents/Company/Harmony/Ark/app/.env'],
  },
];

const SECRET_PERMISSIONS = [
  'read',
  'deploy',
  'events:write',
  'content.asset.read',
  'content.asset.create',
  'content.asset.approve',
  'media:generate',
  'hermes_a2a',
];
const PUBLIC_PERMISSIONS = ['intake:write', 'analytics:read'];

const BLOCK_START = '# >>> AGORA/PANDORAS TENANT INTEGRATION (local, gitignored) >>>';
const BLOCK_END = '# <<< AGORA/PANDORAS TENANT INTEGRATION <<<';

function readBlockValues(filePath) {
  try {
    if (!fs.existsSync(filePath)) return {};
    const content = fs.readFileSync(filePath, 'utf8');
    const start = content.indexOf(BLOCK_START);
    const end = content.indexOf(BLOCK_END);
    if (start === -1 || end === -1 || end < start) return {};
    const block = content.slice(start + BLOCK_START.length, end);
    const values = {};
    for (const line of block.split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) values[m[1]] = m[2].trim();
    }
    return values;
  } catch {
    return {};
  }
}

function upsertEnvBlock(filePath, values) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const blockLines = Object.entries(values).map(([k, v]) => `${k}=${v}`);
  const block = `${BLOCK_START}\n${blockLines.join('\n')}\n${BLOCK_END}\n`;
  let content = '';
  try {
    content = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
  } catch {
    content = '';
  }
  const start = content.indexOf(BLOCK_START);
  const end = content.indexOf(BLOCK_END);
  let next;
  if (start !== -1 && end !== -1 && end > start) {
    next = content.slice(0, start) + block + content.slice(end + BLOCK_END.length).replace(/^\r?\n/, '');
  } else {
    next = `${content}${content && !content.endsWith('\n') ? '\n' : ''}${content ? '\n' : ''}${block}`;
  }
  fs.writeFileSync(filePath, next, { mode: 0o600 });
  try {
    fs.chmodSync(filePath, 0o600);
  } catch {
    // modo best-effort
  }
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function makeKey(env, type) {
  const prefix = `${type}_${env === 'production' ? 'live' : 'test'}_`;
  if (type === 'sk') {
    const raw = `${prefix}${crypto.randomBytes(32).toString('hex')}`;
    return { key: raw, hash: sha256(raw), fingerprint: `${raw.slice(0, 12)}...${raw.slice(-4)}` };
  }
  const raw = `${prefix}${crypto.randomBytes(24).toString('hex')}`;
  return { key: raw, hash: sha256(raw), fingerprint: raw };
}

const client = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  const summary = [];
  const master = {
    generatedAt: new Date().toISOString(),
    apiUrl: API_URL,
    appUrl: APP_URL,
    discordUrl: COMMUNITY_DISCORD,
    tenants: {},
  };

  for (const tenant of TENANTS) {
    const projectRes = await client.query(
      `SELECT id, slug, title, website FROM projects WHERE slug = $1 LIMIT 1`,
      [tenant.slug],
    );
    const project = projectRes.rows[0];
    if (!project) {
      summary.push({ slug: tenant.slug, status: 'PROJECT_NOT_FOUND' });
      continue;
    }

    const existingEnv = tenant.envFiles.reduce((acc, file) => ({ ...acc, ...readBlockValues(file) }), {});
    let walletAddress = existingEnv.AGORA_TENANT_WALLET_ADDRESS || '';
    let walletPrivateKey = existingEnv.AGORA_TENANT_WALLET_PRIVATE_KEY || '';
    if (!walletPrivateKey || !walletAddress) {
      const wallet = ethers.Wallet.createRandom();
      walletAddress = wallet.address;
      walletPrivateKey = wallet.privateKey;
    }

    async function getOrCreateKey(kind) {
      const type = kind === 'secret' ? 'sk' : 'pk';
      const likePrefix = `${type}_%`;
      const existing = await client.query(
        `SELECT id, key_fingerprint FROM integration_clients
         WHERE project_id = $1 AND environment = 'production' AND is_active = true
           AND revoked_at IS NULL AND key_fingerprint LIKE $2
         ORDER BY created_at DESC LIMIT 1`,
        [project.id, likePrefix],
      );
      if (existing.rows[0]) {
        return {
          id: existing.rows[0].id,
          fingerprint: existing.rows[0].key_fingerprint,
          raw: null,
          reused: true,
        };
      }
      const generated = makeKey('production', type);
      const name = `Agora Tenant: ${project.title} (${kind === 'secret' ? 'Secret' : 'Public'})`;
      const permissions = kind === 'secret' ? SECRET_PERMISSIONS : PUBLIC_PERMISSIONS;
      const inserted = await client.query(
        `INSERT INTO integration_clients
           (name, environment, project_id, api_key_hash, key_fingerprint, permissions, is_active, updated_at)
         VALUES ($1, 'production', $2, $3, $4, $5::jsonb, true, NOW())
         RETURNING id, key_fingerprint`,
        [name, project.id, generated.hash, generated.fingerprint, JSON.stringify(permissions)],
      );
      return {
        id: inserted.rows[0].id,
        fingerprint: inserted.rows[0].key_fingerprint,
        raw: generated.key,
        reused: false,
      };
    }

    const secret = await getOrCreateKey('secret');
    const publicKey = await getOrCreateKey('public');

    const secretRaw = secret.raw || existingEnv.PANDORAS_API_KEY || '';
    const publicRaw = publicKey.raw || existingEnv.PANDORAS_PUBLIC_KEY || '';

    if (!secretRaw || !publicRaw) {
      summary.push({
        slug: tenant.slug,
        projectId: project.id,
        status: 'EXISTING_KEY_WITHOUT_LOCAL_SECRET',
        secretKeyId: secret.id,
        publicKeyId: publicKey.id,
        walletAddress,
        envFiles: tenant.envFiles,
      });
      continue;
    }

    const profileUrl = `${APP_URL}/marketplace/${project.slug}`;
    const values = {
      AGORA_API_URL: API_URL,
      AGORA_APP_URL: APP_URL,
      AGORA_TENANT_SLUG: project.slug,
      AGORA_TENANT_PROJECT_ID: String(project.id),
      AGORA_PROFILE_URL: profileUrl,
      AGORA_DISCORD_URL: COMMUNITY_DISCORD,
      PANDORAS_API_URL: API_URL,
      PANDORAS_API_KEY: secretRaw,
      PANDORAS_PUBLIC_KEY: publicRaw,
      PANDORAS_EVENTS_URL: `${API_URL}/api/v1/integrations/events`,
      HERMES_API_URL: API_URL,
      HERMES_API_KEY: secretRaw,
      AGORA_TENANT_WALLET_ADDRESS: walletAddress,
      AGORA_TENANT_WALLET_PRIVATE_KEY: walletPrivateKey,
    };

    for (const file of tenant.envFiles) {
      upsertEnvBlock(file, values);
    }

    master.tenants[project.slug] = {
      projectId: project.id,
      title: project.title,
      website: project.website || null,
      profileUrl,
      discordUrl: COMMUNITY_DISCORD,
      secretKeyId: secret.id,
      secretKeyFingerprint: secret.fingerprint,
      publicKeyId: publicKey.id,
      publicKeyFingerprint: publicKey.fingerprint,
      secretKey: secretRaw,
      publicKey: publicRaw,
      walletAddress,
      walletPrivateKey,
      envFiles: tenant.envFiles,
    };

    summary.push({
      slug: project.slug,
      projectId: project.id,
      walletAddress,
      secretKeyId: secret.id,
      secretKeyFingerprint: secret.fingerprint,
      publicKeyId: publicKey.id,
      publicKeyFingerprint: publicKey.fingerprint,
      secretReused: secret.reused,
      publicReused: publicKey.reused,
      envFiles: tenant.envFiles,
      status: 'READY',
    });
  }

  const masterDir = path.join(os.homedir(), '.config', 'pandora-agora');
  fs.mkdirSync(masterDir, { recursive: true, mode: 0o700 });
  try {
    fs.chmodSync(masterDir, 0o700);
  } catch {}
  const masterPath = path.join(masterDir, 'tenants-2027-01.json');
  fs.writeFileSync(masterPath, JSON.stringify(master, null, 2), { mode: 0o600 });
  try {
    fs.chmodSync(masterPath, 0o600);
  } catch {}

  console.log(JSON.stringify({ ok: true, masterBackupPath: masterPath, tenants: summary }, null, 2));
} catch (error) {
  console.error('ERROR:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end();
}

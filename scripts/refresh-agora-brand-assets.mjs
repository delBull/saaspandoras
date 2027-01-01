#!/usr/bin/env node
/**
 * Refresca los assets raster de Agora (web, favicon, app icon y splash) a partir
 * del kit oficial en `apps/agora-mobile/assets/brand/*.svg`.
 *
 * Uso (desde la raíz del monorepo):
 *   node scripts/refresh-agora-brand-assets.mjs
 *
 * Requiere `sharp` (disponible en node_modules del monorepo) y `magick` para el .ico.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const brandDir = path.join(root, 'apps/agora-mobile/assets/brand');
const mobileAssets = path.join(root, 'apps/agora-mobile/assets');
const webPublic = path.join(root, 'apps/dashboard/public');
const webBrand = path.join(webPublic, 'brands/agora');

const src = (name) => path.join(brandDir, name);
const ICON_SRC = src('agora-app-icon.svg');
const SYMBOL_SRC = src('agora-symbol.svg');
const MASCOT_SRC = src('agora-mascot.svg');
const MASTER_LIGHT = src('agora-master-light.svg');
const MASTER_DARK = src('agora-master-dark.svg');
const WORDMARK_LIGHT = src('agora-wordmark-light.svg');
const WORDMARK_DARK = src('agora-wordmark-dark.svg');
const APP_ICON_BG = '#0D1117';

async function render(svgPath, width, height, opts = {}) {
  const { transparent = true, background = APP_ICON_BG } = opts;
  let pipeline = sharp(svgPath, { density: 384 }).resize(width, height, {
    fit: 'contain',
    background: transparent ? { r: 0, g: 0, b: 0, alpha: 0 } : background,
  });
  if (!transparent) {
    pipeline = pipeline.flatten({ background }).removeAlpha();
  }
  return pipeline.png().toBuffer();
}

async function write(buffer, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buffer);
  console.log(' -', path.relative(root, dest));
}

// ── Móvil: app icon, splash symbol, mascota, wordmark ───────────────────────
await write(await render(ICON_SRC, 1024, 1024, { transparent: false }), path.join(mobileAssets, 'icon.png'));
await write(
  await render(SYMBOL_SRC, 1024, 1024, { transparent: true }),
  path.join(mobileAssets, 'logo-mark.png'),
);
await write(
  await render(MASCOT_SRC, 1024, 1024, { transparent: true }),
  path.join(mobileAssets, 'mascot.png'),
);
await write(
  await render(MASTER_LIGHT, 600, 195, { transparent: true }),
  path.join(brandDir, 'agora-master-light.png'),
);
await write(
  await render(MASTER_DARK, 600, 195, { transparent: true }),
  path.join(brandDir, 'agora-master-dark.png'),
);
await write(
  await render(WORDMARK_LIGHT, 600, 198, { transparent: true }),
  path.join(brandDir, 'agora-wordmark-light.png'),
);
await write(
  await render(WORDMARK_DARK, 600, 198, { transparent: true }),
  path.join(brandDir, 'agora-wordmark-dark.png'),
);

// ── Web: favicons, apple-touch, PWA icons, mascota ──────────────────────────
await write(await render(ICON_SRC, 16, 16, { transparent: true }), path.join(webPublic, 'favicon-16x16.png'));
await write(await render(ICON_SRC, 32, 32, { transparent: true }), path.join(webPublic, 'favicon-32x32.png'));
await write(await render(ICON_SRC, 48, 48, { transparent: true }), path.join(webPublic, 'favicon-48x48.png'));
await write(await render(ICON_SRC, 180, 180, { transparent: true }), path.join(webPublic, 'apple-touch-icon.png'));
await write(await render(ICON_SRC, 192, 192, { transparent: true }), path.join(webBrand, 'app-icon-192.png'));
await write(await render(ICON_SRC, 512, 512, { transparent: true }), path.join(webBrand, 'app-icon-512.png'));
await write(await render(ICON_SRC, 1024, 1024, { transparent: true }), path.join(webBrand, 'app-icon-1024.png'));
await write(await render(MASCOT_SRC, 512, 512, { transparent: true }), path.join(webBrand, 'agora-mascot.png'));
await write(await render(SYMBOL_SRC, 512, 512, { transparent: true }), path.join(webBrand, 'agora-symbol.png'));

// favicon.ico multi-tamaño (16/32/48) con ImageMagick
const tmpDir = fs.mkdtempSync(path.join('/private/var/folders/0m/7snq8b6s1fd924vmggdmwm0w0000gp/T/opencode', 'agora-favicon-'));
const sizes = [16, 32, 48];
const pngs = [];
for (const size of sizes) {
  const p = path.join(tmpDir, `fav-${size}.png`);
  fs.writeFileSync(p, await render(ICON_SRC, size, size, { transparent: true }));
  pngs.push(p);
}
try {
  execFileSync('magick', [pngs[0], pngs[1], pngs[2], path.join(webPublic, 'favicon.ico')]);
  console.log(' - apps/dashboard/public/favicon.ico');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log('Assets de Agora actualizados.');

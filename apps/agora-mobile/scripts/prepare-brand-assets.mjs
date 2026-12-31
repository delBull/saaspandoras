#!/usr/bin/env node
/**
 * Genera assets de la app a partir del logo final de Agora:
 *   - assets/icon.png       1024x1024 opaco (fondo #09090B, logo centrado con margen seguro)
 *   - assets/logo-mark.png  transparente 1024x1024 (para splash / marca)
 *
 * Uso:
 *   1) Coloca tu logo en apps/agora-mobile/assets/brand/agora-logo.svg (preferido)
 *      o agora-logo.png (PNG transparente de alta resolución, >=1024px).
 *   2) Desde apps/agora-mobile:  node scripts/prepare-brand-assets.mjs
 *
 * Requiere `sharp` (ya disponible en node_modules del monorepo).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(scriptDir, '..');
const brandDir = path.join(appDir, 'assets', 'brand');
const assetsDir = path.join(appDir, 'assets');

const candidates = ['agora-logo.svg', 'agora-logo.png', 'logo.svg', 'logo.png']
  .map((name) => path.join(brandDir, name))
  .filter((file) => fs.existsSync(file));

if (candidates.length === 0) {
  console.error(
    'No encontré el logo en apps/agora-mobile/assets/brand/. ' +
      'Coloca agora-logo.svg (preferido) o agora-logo.png transparente >=1024px y vuelve a correr el script.',
  );
  process.exit(1);
}

const source = candidates[0];
const density = source.endsWith('.svg') ? 384 : undefined;

async function renderContain(size) {
  return sharp(source, density ? { density } : undefined)
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
}

// Fondo del icono: por defecto el verde de marca de Agora (#36e55c) para
// full-bleed; configurable con ICON_BG=#RRGGBB si el logo cambia de paleta.
const iconBg = process.env.ICON_BG || '#36e55c';
const iconLogo = await renderContain(1024);
await sharp({
  create: {
    width: 1024,
    height: 1024,
    channels: 3,
    background: iconBg,
  },
})
  .composite([{ input: iconLogo, gravity: 'center' }])
  .flatten({ background: iconBg })
  .removeAlpha()
  .png()
  .toFile(path.join(assetsDir, 'icon.png'));

const mark = await renderContain(960);
await sharp({
  create: {
    width: 1024,
    height: 1024,
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  },
})
  .composite([{ input: mark, gravity: 'center' }])
  .png()
  .toFile(path.join(assetsDir, 'logo-mark.png'));

console.log(`Assets generados desde ${path.relative(appDir, source)}:`);
console.log(' - assets/icon.png (1024x1024 opaco)');
console.log(' - assets/logo-mark.png (1024x1024 transparente)');

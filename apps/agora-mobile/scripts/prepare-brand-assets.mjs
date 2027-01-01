#!/usr/bin/env node
/**
 * Genera los assets raster de la app Agora a partir del kit oficial en
 * `apps/agora-mobile/assets/brand/*.svg`:
 *   - assets/icon.png       1024x1024 opaco (agora-app-icon.svg, fondo #0D1117)
 *   - assets/logo-mark.png  1024x1024 transparente (símbolo para splash)
 *   - assets/mascot.png     1024x1024 transparente (mascota para in-app)
 *   - assets/brand/agora-master-light.png | agora-master-dark.png (wordmark)
 *
 * Uso (desde apps/agora-mobile):
 *   node scripts/prepare-brand-assets.mjs
 *
 * Para refrescar también favicon/PWA/web usa el script raíz:
 *   node scripts/refresh-agora-brand-assets.mjs
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(scriptDir, '..');
const brandDir = path.join(appDir, 'assets', 'brand');
const assetsDir = path.join(appDir, 'assets');
const APP_ICON_BG = '#0D1117';

async function render(svgName, width, height, { transparent = true } = {}) {
  let pipeline = sharp(path.join(brandDir, svgName), { density: 384 }).resize(width, height, {
    fit: 'contain',
    background: transparent ? { r: 0, g: 0, b: 0, alpha: 0 } : APP_ICON_BG,
  });
  if (!transparent) pipeline = pipeline.flatten({ background: APP_ICON_BG }).removeAlpha();
  return pipeline.png().toBuffer();
}

const { writeFileSync } = await import('node:fs');

writeFileSync(path.join(assetsDir, 'icon.png'), await render('agora-app-icon.svg', 1024, 1024, { transparent: false }));
writeFileSync(path.join(assetsDir, 'logo-mark.png'), await render('agora-symbol.svg', 1024, 1024));
writeFileSync(path.join(assetsDir, 'mascot.png'), await render('agora-mascot.svg', 1024, 1024));
writeFileSync(path.join(brandDir, 'agora-master-light.png'), await render('agora-master-light.svg', 600, 195));
writeFileSync(path.join(brandDir, 'agora-master-dark.png'), await render('agora-master-dark.svg', 600, 195));
writeFileSync(path.join(brandDir, 'agora-wordmark-light.png'), await render('agora-wordmark-light.svg', 600, 198));
writeFileSync(path.join(brandDir, 'agora-wordmark-dark.png'), await render('agora-wordmark-dark.svg', 600, 198));

console.log('Assets Agora generados:');
console.log(' - assets/icon.png');
console.log(' - assets/logo-mark.png');
console.log(' - assets/mascot.png');
console.log(' - assets/brand/agora-master-light.png');
console.log(' - assets/brand/agora-master-dark.png');

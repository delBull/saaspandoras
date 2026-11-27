#!/usr/bin/env bun
/**
 * 🎨 Renderizador local de piezas (sin sesión de portal, sin GPU)
 *
 * El endpoint `/api/v1/hermes/media/render` exige cookie de portal: no se puede
 * automatizar. Este script hace lo mismo —mismas plantillas, mismo brand kit del
 * tenant— pero en local, y deja las piezas en la **biblioteca del tenant**.
 *
 * Uso:
 *   DATABASE_URL=… BLOB_READ_WRITE_TOKEN=… bun apps/dashboard/scripts/render-tenant-media.ts \
 *     --slug=snarai --file=/tmp/piezas.json [--out=/tmp/salida] [--dry]
 *
 * Formato del archivo (`pieces`):
 *   [{ "name": "carrusel-1", "template": "cover", "lines": ["Qué es un","Título de","Propiedad"],
 *      "goldLine": 2, "kicker": "Título de Propiedad", "imageUrl": "https://…" }]
 *
 * No publica nada: sólo genera PNG y lo registra en `tenant_media_assets`.
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { db } from '@saasfly/db-core';
import { eq } from '@saasfly/db-core';
import { projects } from '@saasfly/db-core/schema';
import {
  buildBrandPlate,
  buildTemplateElement,
  TEMPLATE_IDS,
  type BrandKit,
  type TemplateId,
} from '../src/lib/media/render/templates';
import { uploadTenantAsset } from '../src/lib/media/tenant-assets';

interface Piece {
  name: string;
  template: TemplateId;
  lines: string[];
  goldLine?: number | null;
  kicker?: string | null;
  body?: string | null;
  imageUrl?: string | null;
  backgroundImage?: string | null;
  cardImages?: string[] | null;
  phone?: string | null;
  /** '4:5' (1080×1350) por defecto, '1:1' (1080×1080) o '9:16' (1080×1920). */
  size?: '4:5' | '1:1' | '9:16';
}

const SIZES: Record<string, { width: number; height: number }> = {
  '4:5': { width: 1080, height: 1350 },
  '1:1': { width: 1080, height: 1080 },
  '9:16': { width: 1080, height: 1920 },
};

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : undefined;
}

async function loadFonts(publicDir: string) {
  const read = (file: string) => readFileSync(path.join(publicDir, 'fonts', file));
  return [
    { name: 'Playfair', data: read('Playfair-Bold-static.ttf'), weight: 700 as const, style: 'normal' as const },
    { name: 'Playfair', data: read('Playfair-SemiBold-static.ttf'), weight: 600 as const, style: 'normal' as const },
    { name: 'Playfair', data: read('Playfair-Regular-static.ttf'), weight: 400 as const, style: 'normal' as const },
  ];
}

async function main() {
  const slug = (arg('slug') || '').trim().toLowerCase();
  const file = (arg('file') || '').trim();
  const outDir = (arg('out') || '').trim();
  const dry = process.argv.includes('--dry');
  // `--local`: sólo escribe en disco, sin tocar la biblioteca del tenant.
  const localOnly = process.argv.includes('--local');

  if (!slug || !file) {
    console.error('Uso: --slug=<tenant> --file=<piezas.json> [--out=<dir>] [--dry]');
    process.exit(1);
  }

  const [project] = await db
    .select({
      title: projects.title,
      organizationId: projects.organizationId,
      runtimeConfig: projects.tenantRuntimeConfig,
    })
    .from(projects)
    .where(eq(projects.slug, slug))
    .limit(1);

  if (!project?.organizationId) {
    console.error(`❌ No existe el tenant '${slug}'.`);
    process.exit(1);
  }

  // Brand kit canónico del tenant (el mismo que usa el render del portal y el correo).
  const kit = ((project.runtimeConfig as any)?.brandConfig ?? {}) as Record<string, unknown>;
  const brand: BrandKit = {
    background: typeof kit.background === 'string' ? kit.background : '#0A151F',
    gold: typeof kit.color === 'string' ? kit.color : typeof kit.primaryColor === 'string' ? kit.primaryColor : '#C99960',
    text: typeof kit.textColor === 'string' ? kit.textColor : '#F5F2EA',
    muted: '#9FB0C0',
    logoUrl: typeof kit.logoUrl === 'string' && /^https:\/\//.test(kit.logoUrl) ? kit.logoUrl : null,
    name: typeof kit.name === 'string' ? kit.name : typeof kit.companyName === 'string' ? kit.companyName : project.title,
    tagline: typeof kit.tagline === 'string' ? kit.tagline : null,
    // Piezas sin marca: el tenant lo decide en su brand kit. Por defecto sí.
    showWordmark: kit.showWordmark === false ? false : true,
  };

  const payload = JSON.parse(readFileSync(file, 'utf8'));
  const pieces: Piece[] = Array.isArray(payload) ? payload : payload.pieces;
  if (!Array.isArray(pieces) || pieces.length === 0) {
    console.error('❌ El archivo no trae piezas.');
    process.exit(1);
  }

  const fonts = await loadFonts(path.join(process.cwd(), 'public'));
  if (outDir) mkdirSync(outDir, { recursive: true });

  console.log(`tenant: ${slug} · ${pieces.length} pieza(s)${dry ? ' · DRY RUN' : ''}`);

  const result: Array<{ name: string; template: string; url?: string; file?: string; bytes: number }> = [];

  for (const piece of pieces) {
    if (!TEMPLATE_IDS.includes(piece.template)) {
      console.error(`  ✗ ${piece.name}: plantilla desconocida '${piece.template}'`);
      continue;
    }

    const size = SIZES[piece.size ?? '4:5'] ?? SIZES['4:5']!;
    const element = buildTemplateElement({
      template: piece.template,
      brand,
      lines: piece.lines,
      goldLine: piece.goldLine ?? null,
      kicker: piece.kicker ?? null,
      body: piece.body ?? null,
      imageUrl: piece.imageUrl ?? null,
      backgroundImage: piece.backgroundImage ?? null,
      cardImages: piece.cardImages ?? null,
      phone: piece.phone ?? null,
      // El pie se estampa con sharp después: aquí no se pinta en el árbol.
      showFooter: false,
      width: size.width,
      height: size.height,
    });

    const svg = await satori(element as any, { width: size.width, height: size.height, fonts });
    const rendered = new Resvg(svg, { fitTo: { mode: 'width', value: size.width } }).render().asPng();

    /**
     * El pie se estampa aparte: satori no pintaba esa capa dentro de la
     * composición principal. Se renderiza su propia placa y se superpone con
     * sharp, con el mismo resultado para cualquier tenant. Si el tenant no
     * quiere marca (`showWordmark === false`), no se estampa nada.
     */
    let bytes = Buffer.from(rendered);
    const plate = buildBrandPlate({ brand });
    if (plate && !process.argv.includes('--no-stamp')) {
      // Lienzo amplio y transparente: se recorta al contenido real de la marca,
      // así el pie no arrastra una caja vacía a la derecha.
      const canvas = { width: 640, height: 180 };
      const plateSvg = await satori(plate as any, { width: canvas.width, height: canvas.height, fonts });
      const rawPlate = Buffer.from(
        new Resvg(plateSvg, { fitTo: { mode: 'width', value: canvas.width } }).render().asPng(),
      );
      const platePng = await sharp(rawPlate).trim({ threshold: 1 }).png().toBuffer();
      const plateMeta = await sharp(platePng).metadata();
      const plateH = plateMeta.height ?? canvas.height;

      bytes = await sharp(bytes)
        .composite([{ input: platePng, left: 76, top: size.height - 64 - plateH }])
        .png()
        .toBuffer();
    }

    if (dry) {
      console.log(`  [dry] ${piece.name} · ${(bytes.length / 1024).toFixed(0)} KB · ${size.width}×${size.height}`);
      continue;
    }

    if (outDir) {
      const outFile = path.join(outDir, `${piece.name}.png`);
      writeFileSync(outFile, bytes);
      console.log(`  ✓ ${piece.name} → ${outFile} (${(bytes.length / 1024).toFixed(0)} KB)`);
      result.push({ name: piece.name, template: piece.template, file: outFile, bytes: bytes.length });
    }

    if (localOnly) {
      result.push({ name: piece.name, template: piece.template, bytes: bytes.length });
      continue;
    }

    const asset = await uploadTenantAsset({
      canonicalOrgId: project.organizationId,
      bytes,
      filename: `${piece.name}.png`,
      mimeType: 'image/png',
      title: `${brand.name} · ${piece.name}`,
      source: 'generated',
      createdBy: 'script:render-tenant-media',
    });
    console.log(`    biblioteca → ${asset.url}`);
    result.push({ name: piece.name, template: piece.template, url: asset.url, bytes: bytes.length });
  }

  console.log('\nJSON:');
  console.log(JSON.stringify(result, null, 2));
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Error renderizando:', err?.message || err);
    process.exit(1);
  });

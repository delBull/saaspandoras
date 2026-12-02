/**
 * 🧪 Artefactos generados por proveedor
 *
 * Un worker de GPU puede devolver PNG con `content-type: text/plain`, una URL
 * temporal o bytes basura. Estas pruebas fijan el comportamiento: se confía en
 * los **magic bytes**, no en lo que declara el proveedor, y se respetan los
 * límites de tamaño.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  sniffImageMime,
  resolveArtifactBytes,
  downloadImageBytes,
  MAX_ARTIFACT_BYTES,
} from '../generated-artifact';

const PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const WEBP = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from('WEBPVP8 '),
  Buffer.from([0x00, 0x00, 0x00, 0x00]),
]);

describe('sniffImageMime', () => {
  it('detecta PNG, JPEG y WebP por firma', () => {
    expect(sniffImageMime(PNG)).toEqual({ mime: 'image/png', ext: 'png' });
    expect(sniffImageMime(JPEG)).toEqual({ mime: 'image/jpeg', ext: 'jpg' });
    expect(sniffImageMime(WEBP)).toEqual({ mime: 'image/webp', ext: 'webp' });
  });

  it('rechaza lo que no es imagen (aunque el proveedor diga que sí)', () => {
    expect(sniffImageMime(Buffer.from('<!doctype html><html>503</html>'))).toBeNull();
    expect(sniffImageMime(Buffer.from('short'))).toBeNull();
  });
});

describe('resolveArtifactBytes', () => {
  afterEach(() => vi.restoreAllMocks());

  it('prefiere los bytes inline del worker', async () => {
    const resolved = await resolveArtifactBytes({ bytes: new Uint8Array(PNG), sourceUrl: null });
    expect(resolved?.mime).toBe('image/png');
    expect(resolved?.bytes.equals(PNG)).toBe(true);
  });

  it('descarga la URL cuando no hay bytes inline', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(new Uint8Array(JPEG), {
        status: 200,
        headers: { 'content-type': 'text/plain', 'content-length': String(JPEG.length) },
      }) as any
    );

    const resolved = await resolveArtifactBytes({
      bytes: null,
      sourceUrl: 'https://worker.example/out.png',
    });

    // El mime sale de la firma real, no del content-type del worker.
    expect(resolved?.mime).toBe('image/jpeg');
    expect(resolved?.ext).toBe('jpg');
  });

  it('devuelve null si el worker no entrega una imagen verificable', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('<html>error</html>', { status: 500 }) as any
    );

    expect(
      await resolveArtifactBytes({ bytes: null, sourceUrl: 'https://worker.example/err' })
    ).toBeNull();
  });

  it('ignora URLs que no son https (no se descarga http interno)', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    expect(await resolveArtifactBytes({ bytes: null, sourceUrl: 'http://169.254.169.254/latest' })).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('downloadImageBytes', () => {
  afterEach(() => vi.restoreAllMocks());

  it('corta por tamaño declarado antes de leer el cuerpo', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(new Uint8Array(PNG), {
        status: 200,
        headers: { 'content-length': String(MAX_ARTIFACT_BYTES + 1) },
      }) as any
    );

    expect(await downloadImageBytes('https://worker.example/huge.png')).toBeNull();
  });
});

/**
 * 🧾 Artefactos generados por proveedor de cómputo (RunPod / Sofía)
 *
 * El orquestador de Hermes cobra y registra el artefacto, pero el archivo puede
 * llegar de tres formas: bytes en base64, una URL temporal del worker, o nada.
 * Esta capa lo convierte en bytes reales **verificados por firma** antes de
 * guardarlo en la biblioteca del tenant: el `mimeType` que declara el proveedor
 * no se usa a ciegas (un worker devuelve PNG con content-type text/plain).
 */

export const MAX_ARTIFACT_BYTES = 8 * 1024 * 1024;

/** Detecta el formato real por magic bytes. `null` = no es una imagen soportada. */
export function sniffImageMime(buffer: Buffer): { mime: string; ext: 'png' | 'jpg' | 'webp' } | null {
  if (buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mime: 'image/png', ext: 'png' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }

  // WebP: "RIFF"…"WEBP"
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }

  return null;
}

/**
 * Descarga la imagen del worker con límites duros.
 *
 * El worker es un proveedor externo: se trata como no confiable (tiempo, tamaño y
 * tipo). Si no se puede verificar, devuelve `null` y el artefacto queda sin
 * archivo en lugar de guardar algo inválido.
 */
export async function downloadImageBytes(
  url: string,
  options: { timeoutMs?: number; maxBytes?: number } = {}
): Promise<Buffer | null> {
  const timeoutMs = options.timeoutMs ?? 15_000;
  const maxBytes = options.maxBytes ?? MAX_ARTIFACT_BYTES;

  if (!/^https:\/\//i.test(url)) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    if (!res.ok) return null;

    const declared = Number(res.headers.get('content-length') || 0);
    if (declared > maxBytes) return null;

    const arrayBuffer = await res.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > maxBytes) return null;

    return Buffer.from(arrayBuffer);
  } catch {
    // Timeout, DNS, 5xx: el proveedor no entregó nada verificable.
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Bytes del artefacto: inline primero, URL del worker como respaldo. */
export async function resolveArtifactBytes(input: {
  bytes: Uint8Array | null;
  sourceUrl: string | null;
}): Promise<{ bytes: Buffer; mime: string; ext: 'png' | 'jpg' | 'webp' } | null> {
  const candidates: Buffer[] = [];

  if (input.bytes && input.bytes.byteLength > 0) {
    candidates.push(Buffer.from(input.bytes));
  }
  if (input.sourceUrl) {
    const downloaded = await downloadImageBytes(input.sourceUrl);
    if (downloaded) candidates.push(downloaded);
  }

  for (const candidate of candidates) {
    if (candidate.length > MAX_ARTIFACT_BYTES) continue;
    const sniffed = sniffImageMime(candidate);
    if (sniffed) return { bytes: candidate, mime: sniffed.mime, ext: sniffed.ext };
  }

  return null;
}

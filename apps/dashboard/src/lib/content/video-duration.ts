/**
 * Duración real de un MP4 sin ffmpeg.
 *
 * La Graph API de Instagram devuelve `ig_reels_avg_watch_time` en milisegundos,
 * pero no la duración del reel. Sin denominador no hay retención. El MP4 que ya
 * subimos a Blob sí la tiene, en el átomo `mvhd`, así que se lee de ahí con una
 * petición Range sobre la cola del archivo (el `moov` va al final en la mayoría
 * de los renders de x264).
 *
 * Devuelve `null` —nunca 0— cuando no se puede determinar: sin content-length,
 * sin rangos, sin `mvhd` en la ventana leída o con `duration = 0` (MP4
 * fragmentado, donde `mvhd` no lleva la duración total).
 */

const TAIL_BYTES = 2 * 1024 * 1024;

function readU32(buf: Uint8Array, offset: number): number {
  return (
    ((buf[offset]! << 24) | (buf[offset + 1]! << 16) | (buf[offset + 2]! << 8) | buf[offset + 3]!) >>> 0
  );
}

function readU64(buf: Uint8Array, offset: number): number {
  return readU32(buf, offset) * 2 ** 32 + readU32(buf, offset + 4);
}

/** Busca `mvhd` de atrás hacia adelante y valida timescale/duración. */
function parseMvhd(buf: Uint8Array): number | null {
  const signature = [0x6d, 0x76, 0x68, 0x64]; // "mvhd"
  for (let at = buf.length - 4; at >= 0; at -= 1) {
    if (
      buf[at] !== signature[0] ||
      buf[at + 1] !== signature[1] ||
      buf[at + 2] !== signature[2] ||
      buf[at + 3] !== signature[3]
    ) {
      continue;
    }
    const body = at + 4;
    if (body + 20 > buf.length) continue;
    const version = buf[body]!;

    const timescaleOffset = body + 4 + (version === 1 ? 16 : 8);
    if (timescaleOffset + 12 > buf.length) continue;
    const timescale = readU32(buf, timescaleOffset);
    const duration = version === 1 ? readU64(buf, timescaleOffset + 4) : readU32(buf, timescaleOffset + 4);

    if (timescale <= 0) continue;
    if (duration <= 0) continue;
    const ms = Math.round((duration / timescale) * 1000);
    // Un reel de más de 3 h no existe: si el número no es plausible, es un falso
    // positivo de la firma dentro de `mdat`.
    if (ms <= 0 || ms > 3 * 3_600_000) continue;
    return ms;
  }
  return null;
}

export async function probeMp4DurationMs(url: string, timeoutMs = 8_000): Promise<number | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const head = await fetch(url, { method: "HEAD", signal: controller.signal });
    if (!head.ok) return null;
    const total = Number(head.headers.get("content-length") ?? "");
    if (!Number.isFinite(total) || total <= 0) return null;

    const start = Math.max(0, total - TAIL_BYTES);
    const tail = await fetch(url, {
      headers: { Range: `bytes=${start}-${total - 1}` },
      signal: controller.signal,
    });
    if (tail.status !== 206 && tail.status !== 200) return null;
    const buf = new Uint8Array(await tail.arrayBuffer());
    if (!buf.length) return null;
    return parseMvhd(buf);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Audio entrante de WhatsApp → texto (Ollama audio, sin proveedores externos).
 *
 * Flujo:
 *  1. Descarga el media de Meta Graph API con el token del número que lo recibió.
 *  2. Decodifica OGG/Opus (formato de las notas de voz de WhatsApp) con
 *     `ogg-opus-decoder` (WASM) y lo convierte a WAV 16 kHz mono PCM 16-bit.
 *  3. Envía el WAV en `images[]` al /api/chat de Ollama (mismo contrato que
 *     /api/nexus/chat/transcribe; `lfm3-audio` detecta RIFF/WAVE).
 *
 * El audio no se persiste y el texto transcripto no se loguea.
 */

const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const TARGET_SAMPLE_RATE = 16000;
const META_GRAPH = 'https://graph.facebook.com/v21.0';

export interface TranscriptionResult {
  ok: boolean;
  text?: string;
  error?: string;
}

export function cleanTranscript(raw: unknown): string {
  let text = String(raw ?? '').trim();
  if (!text) return '';
  text = text.replace(/^(transcripci[oó]n|transcript)\s*:\s*/i, '').trim();
  text = text.replace(/^["“'«]+|["”'»]+$/g, '').trim();
  return text.replace(/\s+/g, ' ');
}

/** Downmix a mono y remuestrea a 16 kHz con interpolación lineal. */
export function downmixAndResample16k(channelData: Float32Array[], sampleRate: number): Float32Array {
  const channels = channelData.filter((c) => c && c.length > 0);
  if (channels.length === 0) return new Float32Array(0);
  const length = channels[0]!.length;
  const mono = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    let sum = 0;
    for (const ch of channels) sum += ch[i] ?? 0;
    mono[i] = sum / channels.length;
  }
  if (!Number.isFinite(sampleRate) || sampleRate <= 0 || sampleRate === TARGET_SAMPLE_RATE) {
    return mono;
  }
  const ratio = sampleRate / TARGET_SAMPLE_RATE;
  const outLength = Math.max(1, Math.floor(length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = mono[idx] ?? 0;
    const b = mono[Math.min(idx + 1, length - 1)] ?? a;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

/** WAV PCM 16-bit mono 16 kHz. */
export function encodeWav16kMono(samples: Float32Array): Buffer {
  const dataSize = samples.length * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(TARGET_SAMPLE_RATE, 24);
  buf.writeUInt32LE(TARGET_SAMPLE_RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] ?? 0));
    buf.writeInt16LE(Math.round(s < 0 ? s * 0x8000 : s * 0x7fff), 44 + i * 2);
  }
  return buf;
}

function extensionForMime(mimeType: string): string {
  const mt = (mimeType || '').toLowerCase();
  if (mt.includes('mpeg') || mt.includes('mp3')) return 'mp3';
  if (mt.includes('mp4') || mt.includes('m4a') || mt.includes('aac')) return 'm4a';
  if (mt.includes('wav')) return 'wav';
  if (mt.includes('opus')) return 'opus';
  if (mt.includes('webm')) return 'webm';
  if (mt.includes('flac')) return 'flac';
  return 'ogg';
}

/**
 * Whisper vía Groq (mismo camino que Forge usa para notas de voz).
 * Acepta OGG/Opus de WhatsApp directamente, sin transcodificar.
 */
export async function transcribeWithGroqWhisper(
  buffer: Buffer,
  mimeType = 'audio/ogg',
): Promise<TranscriptionResult> {
  const key = (process.env.GROQ_API_KEY || '').trim();
  if (!key) return { ok: false, error: 'GROQ_NOT_CONFIGURED' };
  const timeoutMs = Number(process.env.TRANSCRIBE_TIMEOUT_MS || 45000);
  try {
    const form = new FormData();
    form.append('file', new Blob([buffer], { type: mimeType || 'audio/ogg' }), `voice.${extensionForMime(mimeType)}`);
    form.append('model', (process.env.GROQ_WHISPER_MODEL || 'whisper-large-v3').trim());
    form.append('language', (process.env.GROQ_WHISPER_LANGUAGE || 'es').trim());
    const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      const detail = (await res.text().catch(() => '')).slice(0, 120);
      return { ok: false, error: `GROQ_${res.status}:${detail}`.slice(0, 160) };
    }
    const json = (await res.json().catch(() => ({}))) as { text?: string };
    const text = cleanTranscript(json?.text);
    if (!text) return { ok: false, error: 'EMPTY_TRANSCRIPTION' };
    return { ok: true, text };
  } catch (error) {
    const name = (error as { name?: string })?.name;
    return { ok: false, error: name === 'TimeoutError' || name === 'AbortError' ? 'TRANSCRIPTION_TIMEOUT' : 'PROVIDER_UNREACHABLE' };
  }
}

export async function transcribeWavWithOllama(wav: Buffer): Promise<TranscriptionResult> {
  const baseUrl = (
    process.env.TRANSCRIBE_BASE_URL ||
    process.env.OLLAMA_BASE_URL ||
    'http://127.0.0.1:11434'
  ).replace(/\/$/, '');
  const model = (process.env.TRANSCRIBE_MODEL || process.env.OLLAMA_TRANSCRIBE_MODEL || 'lfm3-audio').trim();
  const apiKey = (process.env.TRANSCRIBE_API_KEY || process.env.OLLAMA_API_KEY || '').trim();
  const timeoutMs = Number(process.env.TRANSCRIBE_TIMEOUT_MS || 45000);

  try {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model,
        stream: false,
        options: { temperature: 0 },
        messages: [
          {
            role: 'user',
            content:
              'Transcribe el audio exactamente como se dice, en español. Devuelve únicamente la ' +
              'transcripción, sin comillas, sin etiquetas y sin comentarios.',
            images: [wav.toString('base64')],
          },
        ],
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });

    const payload = (await res.json().catch(() => ({}))) as {
      message?: { content?: string };
      error?: string;
    };
    if (!res.ok) {
      return { ok: false, error: res.status === 404 ? 'MODEL_NOT_FOUND' : 'TRANSCRIPTION_FAILED' };
    }
    const text = cleanTranscript(payload?.message?.content);
    if (!text) return { ok: false, error: 'EMPTY_TRANSCRIPTION' };
    return { ok: true, text };
  } catch (error) {
    const name = (error as { name?: string })?.name;
    return { ok: false, error: name === 'TimeoutError' || name === 'AbortError' ? 'TRANSCRIPTION_TIMEOUT' : 'PROVIDER_UNREACHABLE' };
  }
}

function isAllowedMetaMediaUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return (
      host.endsWith('.fbcdn.net') ||
      host.endsWith('.facebook.com') ||
      host.endsWith('.fbsbx.com') ||
      host === 'lookaside.fbsbx.com'
    );
  } catch {
    return false;
  }
}

export async function downloadWhatsAppAudio(mediaId: string, accessToken: string): Promise<{ ok: boolean; buffer?: Buffer; mimeType?: string; error?: string }> {
  if (!mediaId || !accessToken) return { ok: false, error: 'MISSING_CREDENTIALS' };
  try {
    const metaRes = await fetch(`${META_GRAPH}/${encodeURIComponent(mediaId)}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });
    if (!metaRes.ok) return { ok: false, error: `META_LOOKUP_${metaRes.status}` };
    const meta = (await metaRes.json()) as { url?: string; file_size?: number; mime_type?: string };
    if (!meta.url || !isAllowedMetaMediaUrl(meta.url)) return { ok: false, error: 'INVALID_MEDIA_URL' };
    if (typeof meta.file_size === 'number' && meta.file_size > MAX_AUDIO_BYTES) {
      return { ok: false, error: 'AUDIO_TOO_LARGE' };
    }
    const binRes = await fetch(meta.url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });
    if (!binRes.ok) return { ok: false, error: `META_DOWNLOAD_${binRes.status}` };
    const buffer = Buffer.from(await binRes.arrayBuffer());
    if (buffer.length === 0) return { ok: false, error: 'EMPTY_AUDIO' };
    if (buffer.length > MAX_AUDIO_BYTES) return { ok: false, error: 'AUDIO_TOO_LARGE' };
    const contentType = (binRes.headers.get('content-type') || meta.mime_type || 'audio/ogg').split(';')[0]!.trim();
    return { ok: true, buffer, mimeType: contentType.startsWith('audio/') ? contentType : 'audio/ogg' };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.name : 'DOWNLOAD_ERROR' };
  }
}

export async function decodeAudioToWav16k(input: Buffer): Promise<{ ok: boolean; wav?: Buffer; error?: string }> {
  if (input.length < 12) return { ok: false, error: 'EMPTY_AUDIO' };
  // Si ya viene WAV RIFF, se asume PCM y se pasa tal cual.
  if (input.subarray(0, 4).toString('ascii') === 'RIFF') {
    return { ok: true, wav: input };
  }
  try {
    const { OggOpusDecoder } = await import('ogg-opus-decoder');
    const decoder = new OggOpusDecoder();
    try {
      await decoder.ready;
      const decoded = await decoder.decodeFile(new Uint8Array(input));
      const channels = Array.from(decoded.channelData ?? []) as Float32Array[];
      const samples = downmixAndResample16k(channels, decoded.sampleRate);
      if (samples.length === 0) return { ok: false, error: 'EMPTY_AUDIO' };
      return { ok: true, wav: encodeWav16kMono(samples) };
    } finally {
      try {
        decoder.free();
      } catch {
        /* liberar best-effort */
      }
    }
  } catch (error) {
    return { ok: false, error: `DECODE_FAILED:${error instanceof Error ? error.message.slice(0, 80) : 'unknown'}` };
  }
}

/** Descarga y transcribe una nota de voz de WhatsApp.
 * Si hay GROQ_API_KEY usa Whisper en Groq (OGG directo, igual que Forge);
 * si no, intenta el camino Ollama (WAV 16 kHz en images[]). */
export async function transcribeWhatsAppAudio(mediaId: string, accessToken: string): Promise<TranscriptionResult> {
  const download = await downloadWhatsAppAudio(mediaId, accessToken);
  if (!download.ok || !download.buffer) return { ok: false, error: download.error ?? 'DOWNLOAD_FAILED' };
  if ((process.env.GROQ_API_KEY || '').trim()) {
    return transcribeWithGroqWhisper(download.buffer, download.mimeType ?? 'audio/ogg');
  }
  const wav = await decodeAudioToWav16k(download.buffer);
  if (!wav.ok || !wav.wav) return { ok: false, error: wav.error ?? 'DECODE_FAILED' };
  return transcribeWavWithOllama(wav.wav);
}

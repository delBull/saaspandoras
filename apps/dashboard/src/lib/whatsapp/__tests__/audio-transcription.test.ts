import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  cleanTranscript,
  downmixAndResample16k,
  encodeWav16kMono,
  transcribeWavWithOllama,
} from '../audio-transcription';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('WhatsApp audio · transcripción con Ollama', () => {
  it('AT-01: cleanTranscript limpia comillas y prefijos', () => {
    expect(cleanTranscript('"Hola Marco"')).toBe('Hola Marco');
    expect(cleanTranscript('Transcripción: hola mundo')).toBe('hola mundo');
    expect(cleanTranscript('   ')).toBe('');
  });

  it('AT-02: downmix+resample convierte 48k estéreo a 16k mono', () => {
    const left = new Float32Array(4800).fill(0.5);
    const right = new Float32Array(4800).fill(0.5);
    const out = downmixAndResample16k([left, right], 48000);
    expect(out.length).toBe(1600);
    expect(out[0]).toBeCloseTo(0.5, 3);
  });

  it('AT-03: encodeWav16kMono escribe cabecera RIFF/WAVE válida a 16 kHz mono', () => {
    const wav = encodeWav16kMono(new Float32Array(160));
    expect(wav.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(wav.subarray(8, 12).toString('ascii')).toBe('WAVE');
    expect(wav.readUInt32LE(24)).toBe(16000);
    expect(wav.readUInt16LE(22)).toBe(1);
    expect(wav.length).toBe(44 + 320);
  });

  it('AT-04: manda el WAV a Ollama en images[] con el modelo configurado', async () => {
    vi.stubEnv('TRANSCRIBE_BASE_URL', 'http://mini.local:11434');
    vi.stubEnv('TRANSCRIBE_MODEL', 'lfm3-audio');
    delete process.env.TRANSCRIBE_API_KEY;
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ message: { content: 'Hola, esto es una prueba.' } }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await transcribeWavWithOllama(Buffer.from('RIFFWAVE'));
    expect(res).toEqual({ ok: true, text: 'Hola, esto es una prueba.' });
    const [url, init] = fetchMock.mock.calls[0] as any;
    expect(url).toBe('http://mini.local:11434/api/chat');
    const body = JSON.parse(init.body);
    expect(body.model).toBe('lfm3-audio');
    expect(Buffer.from(body.messages[0].images[0], 'base64').toString('ascii')).toBe('RIFFWAVE');
  });

  it('AT-05: proveedor caído o vacío devuelve error explícito, nunca texto inventado', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
    const res = await transcribeWavWithOllama(Buffer.from('RIFFWAVE'));
    expect(res.ok).toBe(false);
    expect(res.error).toBe('PROVIDER_UNREACHABLE');

    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ message: { content: '   ' } }), { status: 200 })));
    const empty = await transcribeWavWithOllama(Buffer.from('RIFFWAVE'));
    expect(empty.ok).toBe(false);
    expect(empty.error).toBe('EMPTY_TRANSCRIPTION');
  });
});

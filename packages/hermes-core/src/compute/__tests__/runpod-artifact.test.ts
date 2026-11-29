/**
 * 🧪 Normalización de la salida de un worker serverless
 *
 * Los workers devuelven el archivo de formas distintas: `images: ['https://…']`
 * (legacy), `videos[]` / `images[]` con `{ type, data, media_type }` (worker-comfyui
 * v5) o base64 estilo OpenAI. Si esto se adivina mal, el artefacto se guarda sin
 * archivo y el tenant paga por nada.
 */
import { describe, it, expect } from 'vitest';
import { extractRunPodArtifact } from '../runpod-serverless.service';

describe('extractRunPodArtifact', () => {
  it('URL legacy en images[]', () => {
    const r = extractRunPodArtifact({ images: ['https://blob.example/a.png'] });
    expect(r.sourceUrl).toBe('https://blob.example/a.png');
    expect(r.inlineBase64).toBeNull();
    expect(r.mimeType).toBe('image/png');
  });

  it('formato v5 de worker-comfyui con video en base64', () => {
    const r = extractRunPodArtifact({
      videos: [{ filename: 'out.mp4', type: 'base64', data: 'AAAA', media_type: 'video/mp4' }],
    });
    expect(r.inlineBase64).toBe('AAAA');
    expect(r.sourceUrl).toBeNull();
    expect(r.mimeType).toBe('video/mp4');
  });

  it('formato v5 con URL firmada (s3_url)', () => {
    const r = extractRunPodArtifact({
      images: [{ type: 's3_url', data: 'https://s3.example/x.png', media_type: 'image/png' }],
    });
    expect(r.sourceUrl).toBe('https://s3.example/x.png');
    expect(r.mimeType).toBe('image/png');
  });

  it('prefiere video sobre imagen si el worker entrega ambos', () => {
    const r = extractRunPodArtifact({
      images: ['https://blob.example/still.png'],
      videos: [{ type: 'base64', data: 'BBBB', media_type: 'video/mp4' }],
    });
    expect(r.inlineBase64).toBe('BBBB');
    expect(r.mimeType).toBe('video/mp4');
  });

  it('base64 estilo OpenAI', () => {
    expect(extractRunPodArtifact({ data: [{ b64_json: 'CCCC' }] }).inlineBase64).toBe('CCCC');
    expect(extractRunPodArtifact({ b64_json: 'DDDD' }).inlineBase64).toBe('DDDD');
  });

  it('nombres planos y video', () => {
    expect(extractRunPodArtifact({ videoUrl: 'https://blob.example/v.mp4' }).mimeType).toBe('video/mp4');
    expect(extractRunPodArtifact({ image: 'https://blob.example/i.png' }).sourceUrl).toBe('https://blob.example/i.png');
  });

  it('sin salida utilizable no inventa nada', () => {
    const r = extractRunPodArtifact({ status: 'COMPLETED' });
    expect(r.sourceUrl).toBeNull();
    expect(r.inlineBase64).toBeNull();
    expect(extractRunPodArtifact(null).sourceUrl).toBeNull();
  });
});

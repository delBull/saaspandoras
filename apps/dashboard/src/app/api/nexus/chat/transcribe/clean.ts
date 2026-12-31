/** Quita comillas, prefijos y saltos sobrantes que agrega el modelo. */
export function cleanTranscript(raw: unknown): string {
  let text = String(raw ?? '').trim();
  if (!text) return '';

  text = text.replace(/^(transcripci[oó]n|transcript)\s*:\s*/i, '').trim();
  text = text.replace(/^["“'«]+|["”'»]+$/g, '').trim();
  return text.replace(/\s+/g, ' ');
}

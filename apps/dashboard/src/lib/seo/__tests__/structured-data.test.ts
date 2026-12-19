import { describe, expect, it } from 'vitest';
import { faqPageSchema } from '../structured-data';

describe('faqPageSchema', () => {
  it('emite FAQPage con las mismas preguntas y respuestas visibles', () => {
    const schema = faqPageSchema([
      { question: '¿Qué incluye?', answer: 'Hermes y Growth en un solo plan.' },
    ]);
    expect(schema['@type']).toBe('FAQPage');
    const main = schema.mainEntity as Array<Record<string, unknown>>;
    expect(main).toHaveLength(1);
    expect(main[0]?.name).toBe('¿Qué incluye?');
    expect((main[0]?.acceptedAnswer as Record<string, unknown>)?.text).toBe(
      'Hermes y Growth en un solo plan.',
    );
  });

  it('no emite preguntas si la lista está vacía', () => {
    const schema = faqPageSchema([]);
    expect(schema.mainEntity).toEqual([]);
  });
});

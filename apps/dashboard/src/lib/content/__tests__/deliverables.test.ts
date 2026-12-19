import { describe, expect, it, vi } from 'vitest';

vi.mock('@saasfly/db-core', () => ({
  db: {},
  eq: (...args: unknown[]) => args,
  projects: { __table: 'projects' },
}));

import { findDeliverable, readDeliverables } from '../deliverables';

describe('deliverables · lectura y búsqueda', () => {
  const deliverables = readDeliverables({
    deliverables: {
      D1: {
        title: 'Las dos hojas',
        slug: 'hoja',
        keyword: 'HOJA',
        summary: 'Dos hojas para imprimir.',
        bullets: ['Hoja 1', 'Hoja 2', ''],
        url: 'https://dash.pandoras.finance/r/snarai/hoja',
        pdfUrl: 'https://blob.example/d1.pdf',
      },
      D2: {
        title: 'El expediente completo',
        url: 'https://blob.example/d2.pdf',
      },
      D3: { title: 'Sin URL' },
    },
  });

  it('valida URL http(s) y prefiere pdfUrl sobre url', () => {
    expect(Object.keys(deliverables)).toEqual(['D1', 'D2']);
    expect(deliverables.D1!.pdfUrl).toBe('https://blob.example/d1.pdf');
    expect(deliverables.D2!.pdfUrl).toBe('https://blob.example/d2.pdf');
    expect(deliverables.D1!.bullets).toEqual(['Hoja 1', 'Hoja 2']);
  });

  it('resuelve por código, slug o keyword sin distinguir acentos ni mayúsculas', () => {
    expect(findDeliverable(deliverables, 'hoja')?.code).toBe('D1');
    expect(findDeliverable(deliverables, 'HOJA')?.code).toBe('D1');
    expect(findDeliverable(deliverables, 'd1')?.code).toBe('D1');
    expect(findDeliverable(deliverables, 'D9')).toBeNull();
    expect(findDeliverable(deliverables, '%E0%A4%A')).toBeNull();
  });
});

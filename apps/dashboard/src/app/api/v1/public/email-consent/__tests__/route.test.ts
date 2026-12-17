/**
 * 🧪 `/api/v1/public/email-consent` — un consentimiento crea lead.
 *
 * Antes sólo escribía `email_consents`: el correo entraba a la secuencia y el
 * equipo del tenant no se enteraba (ni había lead en el CRM). Ahora:
 *  - inserta en `marketing_leads` del proyecto del tenant (`projects.slug` = org);
 *  - `source` = `capture` o `telegram` y `metadata.source_detail` con el valor crudo;
 *  - un segundo consentimiento no duplica ni repite el aviso (índice único real);
 *  - una organización sin proyecto devuelve `lead: 'NO_PROJECT'` y el
 *    consentimiento no falla.
 */

import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// `sql()` exige la variable, pero el driver está mockeado: nunca hay conexión.
process.env.DATABASE_URL = 'postgres://test:test@localhost:5432/testdb';

const state = {
  hasProject: true,
  leadExists: false,
};

const queries: Array<{ text: string; values: unknown[] }> = [];

function fakeSql(strings: TemplateStringsArray, ...values: unknown[]): Promise<unknown[]> {
  const text = strings.join('?').replace(/\s+/g, ' ').trim();
  queries.push({ text, values });

  if (text.startsWith('select id from projects')) {
    return Promise.resolve(state.hasProject ? [{ id: 17 }] : []);
  }
  if (text.startsWith('insert into marketing_leads')) {
    return Promise.resolve(state.leadExists ? [] : [{ id: 'lead-consent-1' }]);
  }
  return Promise.resolve([]);
}
fakeSql.json = (value: unknown) => JSON.stringify(value);

vi.mock('postgres', () => ({ default: vi.fn(() => fakeSql) }));

vi.mock('@/lib/governance/autonomy', () => ({
  normalizeOrgSlug: (org: string | null | undefined) => {
    const raw = String(org ?? '').trim().toLowerCase();
    if (!raw) return 'pandoras';
    return raw.startsWith('org_') ? raw.slice(4) : raw;
  },
}));

const notifyLeadCreated = vi.fn(async (_input: Record<string, unknown>) => ({
  outcome: 'SENT',
  channel: 'project_webhook',
  delivered: 1,
  orgSlug: 'snarai',
}));

vi.mock('@/lib/marketing/lead-notification', () => ({ notifyLeadCreated }));

const { POST } = await import('../route');

function request(body: Record<string, unknown>) {
  return new NextRequest('http://localhost:3000/api/v1/public/email-consent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function leadInserts() {
  return queries.filter((q) => q.text.startsWith('insert into marketing_leads'));
}

beforeEach(() => {
  queries.length = 0;
  notifyLeadCreated.mockClear();
  state.hasProject = true;
  state.leadExists = false;
});

describe('/api/v1/public/email-consent — consentimiento y lead', () => {
  it('crea el lead en el proyecto del tenant y avisa una vez', async () => {
    const res = await POST(request({ org: 'snarai', email: 'Ana@Example.com', source: 'capture_page' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ ok: true, lead: 'REGISTERED' });

    const inserts = leadInserts();
    expect(inserts).toHaveLength(1);
    // project_id del proyecto del tenant, correo normalizado, source de captura.
    expect(inserts[0]!.values[0]).toBe(17);
    expect(inserts[0]!.values[1]).toBe('ana@example.com');
    expect(inserts[0]!.values[2]).toBe('capture');
    expect(String(inserts[0]!.values[3])).toContain('capture_page');

    expect(notifyLeadCreated).toHaveBeenCalledTimes(1);
    expect(notifyLeadCreated.mock.calls[0]![0]).toMatchObject({
      projectId: 17,
      leadId: 'lead-consent-1',
      email: 'ana@example.com',
      sourceDetail: 'capture_page',
    });
  });

  it('un segundo consentimiento del mismo correo no duplica ni vuelve a avisar', async () => {
    state.leadExists = true; // el índice único (project_id, email) rechaza la fila

    const res = await POST(request({ org: 'snarai', email: 'ana@example.com', source: 'capture_page' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ ok: true, lead: 'REGISTERED' });
    expect(leadInserts()).toHaveLength(1); // hubo intento, el ON CONFLICT lo descartó
    expect(notifyLeadCreated).not.toHaveBeenCalled();
  });

  it('el origen de Telegram se registra como `telegram`', async () => {
    await POST(request({ org: 'snarai', email: 'ana@example.com', source: 'telegram:documento' }));

    const inserts = leadInserts();
    expect(inserts[0]!.values[2]).toBe('telegram');
    expect(String(inserts[0]!.values[3])).toContain('telegram:documento');
  });

  it('normaliza el origen desconocido a web y guarda el entregable en el lead', async () => {
    await POST(
      request({
        org: 'snarai',
        email: 'ana@example.com',
        source: 'ig_hoja',
        keyword: 'HOJA',
        deliverable_code: 'd1',
      }),
    );

    const consent = queries.find((q) => q.text.startsWith('insert into email_consents'));
    expect(consent).toBeDefined();
    // source normalizado (`web`), deliverable_code `D1` y keyword `HOJA`.
    expect(consent!.values).toContain('web');
    expect(consent!.values).toContain('D1');
    expect(consent!.values).toContain('HOJA');

    const inserts = leadInserts();
    expect(inserts).toHaveLength(1);
    const metadata = String(inserts[0]!.values[3]);
    expect(metadata).toContain('ig_hoja');
    expect(metadata).toContain('D1');
    expect(metadata).toContain('HOJA');
    expect(notifyLeadCreated.mock.calls[0]![0]).toMatchObject({
      sourceDetail: 'ig_hoja:D1',
    });
  });

  it('una organización sin proyecto no rompe el consentimiento y lo declara', async () => {
    state.hasProject = false;

    const res = await POST(request({ org: 'org-sin-proyecto', email: 'ana@example.com', source: 'web' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ ok: true, lead: 'NO_PROJECT' });
    expect(leadInserts()).toHaveLength(0);
    expect(notifyLeadCreated).not.toHaveBeenCalled();
    // El consentimiento sí quedó escrito: es la fuente de verdad del opt-in.
    expect(queries.some((q) => q.text.startsWith('insert into email_consents'))).toBe(true);
  });
});

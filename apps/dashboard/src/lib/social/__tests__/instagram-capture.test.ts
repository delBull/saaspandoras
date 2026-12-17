/**
 * Captura de correo en el DM: la segunda puerta.
 *
 * Se prueba lo que puede romperse en silencio: que el enlace de WhatsApp siga
 * primero, que la línea de correo se resuelva con el `captureUrl` del tenant y
 * que desaparezca cuando el tenant no lo tiene configurado.
 */
import { describe, it, expect, vi } from 'vitest';

const PROJECT_ROWS: any[] = [
  {
    slug: 'snarai',
    organizationId: '9079ecf5-2162-4078-bddf-66b607e2d32f',
    title: "S'Narai",
    extraConfig: {
      community: {
        igUserId: '17841400000000001',
        whatsappNumber: '+18336529213',
        keyword: 'SNARAI',
        captureUrl: 'https://dash.pandoras.finance/c/snarai',
        dmTemplates: {
          default: {
            cta: 'link',
            text:
              'Gracias por escribirnos. Te paso el detalle de {{project}} por WhatsApp, donde el equipo te responde al momento:\n\n{{wa}}\n\no si prefieres, deja tu correo aquí y te lo mando: {{captureUrl}}',
          },
        },
      },
    },
    runtimeConfig: {},
  },
];

vi.mock('@saasfly/db-core', () => {
  const db = {
    select: () => ({
      from: () => ({ limit: async () => PROJECT_ROWS }),
    }),
    insert: () => ({
      values: () => ({ onConflictDoNothing: () => ({ returning: async () => [] }) }),
    }),
    update: () => ({ set: () => ({ where: async () => undefined }) }),
  };

  return {
    db,
    sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({ strings, values }),
    and: (...args: any[]) => args,
    eq: (...args: any[]) => args,
    desc: (...args: any[]) => args,
    projects: { __table: 'projects' },
    socialDmLog: { __table: 'social_dm_log' },
    tenantSocialIntegrations: { __table: 'tenant_social_integrations' },
  };
});

vi.mock('@saasfly/db-core/schema', () => ({
  projects: 'projects',
  socialDmLog: 'social_dm_log',
  tenantSocialIntegrations: 'tenant_social_integrations',
}));

import { renderDmTemplate, resolveDmTemplate, type DmTemplate } from '../instagram';

const TEMPLATE: DmTemplate = {
  cta: 'link',
  text:
    'Te paso el detalle de {{project}} por WhatsApp:\n\n{{wa}}\n\no si prefieres, deja tu correo aquí y te lo mando: {{captureUrl}}',
};

describe('resolveDmTemplate · captura de correo', () => {
  it('devuelve el captureUrl configurado por el tenant', async () => {
    const template = await resolveDmTemplate('snarai', null);
    expect(template?.captureUrl).toBe('https://dash.pandoras.finance/c/snarai');
    expect(template?.text).toContain('{{captureUrl}}');
  });

  it('ignora un captureUrl que no sea http(s)', async () => {
    PROJECT_ROWS[0].extraConfig.community.captureUrl = 'javascript:alert(1)';
    const template = await resolveDmTemplate('snarai', null);
    expect(template?.captureUrl).toBeNull();

    PROJECT_ROWS[0].extraConfig.community.captureUrl = 'https://dash.pandoras.finance/c/snarai';
  });
});

describe('renderDmTemplate · captura de correo', () => {
  it('resuelve la URL y deja el enlace de WhatsApp primero', () => {
    const text = renderDmTemplate(TEMPLATE, {
      projectTitle: "S'Narai",
      whatsappNumber: '+1 833 652-9213',
      keyword: 'SNARAI',
      code: 'god2f7wy',
      captureUrl: 'https://dash.pandoras.finance/c/snarai',
    });

    const waIndex = text.indexOf('https://api.whatsapp.com/send?phone=18336529213');
    const captureIndex = text.indexOf('https://dash.pandoras.finance/c/snarai');

    expect(waIndex).toBeGreaterThan(-1);
    expect(captureIndex).toBeGreaterThan(waIndex);
    expect(text).toContain('deja tu correo aquí');
    expect(text).toContain('SNARAI%20god2f7wy');
    // La plantilla ya trae el enlace: no se agrega un segundo bloque.
    expect(text.match(/api\.whatsapp\.com/g)).toHaveLength(1);
    expect(text).not.toContain('{{');
  });

  it('sin captureUrl quita el renglón de correo en lugar de dejarlo cojo', () => {
    const text = renderDmTemplate(TEMPLATE, {
      projectTitle: "S'Narai",
      whatsappNumber: '18336529213',
      keyword: 'SNARAI',
      captureUrl: null,
    });

    expect(text).toContain('https://api.whatsapp.com/send?phone=18336529213');
    expect(text).not.toContain('deja tu correo aquí');
    expect(text).not.toContain('{{captureUrl}}');
  });

  it('resuelve los marcadores del entregable y conserva el orden con el correo', () => {
    const text = renderDmTemplate(
      {
        cta: 'none',
        text:
          'Aquí está: {{deliverableTitle}}.\n\n{{deliverableUrl}}\n\no si prefieres, deja tu correo aquí y te lo mando: {{captureUrl}}',
      },
      {
        projectTitle: "S'Narai",
        whatsappNumber: '18336529213',
        keyword: 'HOJA',
        captureUrl: 'https://dash.pandoras.finance/c/snarai?d=D1&src=ig_hoja',
        deliverableCode: 'D1',
        deliverableTitle: 'Las dos hojas',
        deliverableUrl: 'https://dash.pandoras.finance/r/snarai/hoja',
      },
    );

    expect(text).toContain('Las dos hojas');
    expect(text.indexOf('https://dash.pandoras.finance/r/snarai/hoja')).toBeGreaterThan(-1);
    expect(text.indexOf('deja tu correo aquí')).toBeGreaterThan(
      text.indexOf('https://dash.pandoras.finance/r/snarai/hoja'),
    );
    expect(text).not.toContain('{{');
    expect(text).not.toContain('api.whatsapp.com');
  });

  it('sin {{wa}} en el texto, el enlace se agrega igual y antes del correo', () => {
    const text = renderDmTemplate(
      {
        cta: 'link',
        text:
          'Te paso los detalles por WhatsApp.\n\no si prefieres, deja tu correo aquí y te lo mando: {{captureUrl}}',
      },
      {
        projectTitle: "S'Narai",
        whatsappNumber: '18336529213',
        keyword: 'SNARAI',
        captureUrl: 'https://dash.pandoras.finance/c/snarai',
      },
    );

    const waIndex = text.indexOf('https://api.whatsapp.com/send?phone=18336529213');
    const captureIndex = text.indexOf('https://dash.pandoras.finance/c/snarai');
    expect(waIndex).toBeGreaterThan(-1);
    expect(captureIndex).toBeGreaterThan(waIndex);
  });
});

describe('renderDmTemplate · comunidad', () => {
  const base = {
    projectTitle: "S'Narai",
    whatsappNumber: '18336529213',
    keyword: 'SNARAI',
    captureUrl: 'https://dash.pandoras.finance/c/snarai',
  };

  it('deja la comunidad al final aunque la plantilla la traiga antes del correo', () => {
    const text = renderDmTemplate(
      {
        cta: 'link',
        text:
          'Te paso el detalle de {{project}}.\n\ny si quieres entrar a la comunidad: https://discord.gg/mAhnd7pXZW\n\no si prefieres, deja tu correo aquí y te lo mando: {{captureUrl}}',
      },
      base,
    );

    const captureIndex = text.indexOf('deja tu correo aquí');
    const communityIndex = text.indexOf('https://discord.gg/mAhnd7pXZW');
    expect(captureIndex).toBeGreaterThan(-1);
    expect(communityIndex).toBeGreaterThan(captureIndex);
    expect(text.indexOf('https://discord.gg/mAhnd7pXZW')).toBe(
      text.lastIndexOf('https://discord.gg/mAhnd7pXZW'),
    );
  });

  it('no publica el renglón si la invitación no es de Discord', () => {
    const text = renderDmTemplate(
      {
        cta: 'none',
        text: 'Hola.\n\ny si quieres entrar a la comunidad: https://ejemplo.com/x',
      },
      { ...base, captureUrl: null },
    );

    expect(text).not.toContain('entrar a la comunidad');
    expect(text).not.toContain('ejemplo.com');
  });
});

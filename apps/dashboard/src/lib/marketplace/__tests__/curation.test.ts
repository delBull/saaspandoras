import { describe, expect, it } from 'vitest';
import {
  allowedActionsFor,
  canCurateTransition,
  evaluatePublishPreconditions,
} from '../curation';
import { isReservedOrTestSlug } from '../listings';
import { rwaApplicationUrl, tenantAcquisitionUrl } from '../funnel-links';

describe('Agora marketplace · curación y aprobación humana', () => {
  it('flujo feliz: DRAFT → IN_REVIEW → APPROVED → PUBLISHED', () => {
    expect(canCurateTransition('DRAFT', 'SUBMIT')).toMatchObject({ allowed: true, next: 'IN_REVIEW' });
    expect(canCurateTransition('IN_REVIEW', 'APPROVE')).toMatchObject({ allowed: true, next: 'APPROVED' });
    expect(canCurateTransition('APPROVED', 'PUBLISH')).toMatchObject({ allowed: true, next: 'PUBLISHED' });
  });

  it('no permite saltar aprobación humana ni publicar desde DRAFT/IN_REVIEW', () => {
    expect(canCurateTransition('DRAFT', 'PUBLISH').allowed).toBe(false);
    expect(canCurateTransition('IN_REVIEW', 'PUBLISH').allowed).toBe(false);
    expect(canCurateTransition('CHANGES_REQUESTED', 'APPROVE').allowed).toBe(false);
    expect(canCurateTransition('PUBLISHED', 'PUBLISH').allowed).toBe(false);
  });

  it('permite cambios, rechazo, suspensión y archivo según estado', () => {
    expect(canCurateTransition('IN_REVIEW', 'REQUEST_CHANGES').next).toBe('CHANGES_REQUESTED');
    expect(canCurateTransition('CHANGES_REQUESTED', 'SUBMIT').next).toBe('IN_REVIEW');
    expect(canCurateTransition('IN_REVIEW', 'REJECT').next).toBe('REJECTED');
    expect(canCurateTransition('PUBLISHED', 'SUSPEND').next).toBe('SUSPENDED');
    expect(canCurateTransition('SUSPENDED', 'ARCHIVE').next).toBe('ARCHIVED');
    expect(allowedActionsFor('PUBLISHED')).toEqual(['SUSPEND']);
  });

  it('precondiciones de PUBLISH exigen aprobador humano, proyecto real y slug público', () => {
    const base = {
      status: 'APPROVED',
      slug: 'snarai',
      tenantSlug: 'snarai',
      approvedBy: 'admin:0xabc',
      approvedAt: new Date(),
      tenantProjectExists: true,
      tenantProjectDeleted: false,
    };
    expect(evaluatePublishPreconditions(base)).toEqual({ ok: true, reasons: [] });

    expect(evaluatePublishPreconditions({ ...base, approvedBy: null }).reasons).toContain(
      'HUMAN_APPROVAL_REQUIRED',
    );
    expect(evaluatePublishPreconditions({ ...base, tenantProjectExists: false }).reasons).toContain(
      'TENANT_PROJECT_NOT_FOUND',
    );
    expect(evaluatePublishPreconditions({ ...base, slug: 'demo-celeste' }).reasons).toContain(
      'RESERVED_OR_TEST_SLUG',
    );
    expect(evaluatePublishPreconditions({ ...base, slug: 'pandoras' }).reasons).toContain(
      'RESERVED_OR_TEST_SLUG',
    );
  });

  it('enlaza los embudos de captación con UTM y origen marketplace', () => {
    const tenant = new URL(tenantAcquisitionUrl({ content: 'home_cta' }));
    expect(tenant.pathname).toBe('/es/redes/proyectos');
    expect(tenant.searchParams.get('utm_source')).toBe('pandoras_marketplace');
    expect(tenant.searchParams.get('utm_content')).toBe('home_cta');
    expect(tenant.searchParams.get('origen')).toBe('agora_marketplace_tenant');

    const rwa = new URL(rwaApplicationUrl({ content: 'detail' }));
    expect(rwa.pathname).toBe('/es/rwa/aplicar');
    expect(rwa.searchParams.get('origen')).toBe('agora_marketplace_rwa');
  });

  it('bloquea slugs privados/demo/test/sandbox', () => {
    expect(isReservedOrTestSlug('pandoras')).toBe(true);
    expect(isReservedOrTestSlug('demo-celeste')).toBe(true);
    expect(isReservedOrTestSlug('workspace-oscar-test-com')).toBe(true);
    expect(isReservedOrTestSlug('snarai')).toBe(false);
    expect(isReservedOrTestSlug('forge')).toBe(false);
  });
});

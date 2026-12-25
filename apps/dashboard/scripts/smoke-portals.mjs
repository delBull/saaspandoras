#!/usr/bin/env node
/**
 * Smoke test de portales Hermes y Growth (dash.pandoras.finance).
 *
 * Verifica sin credenciales:
 *  - Páginas públicas del portal y docs (200).
 *  - Páginas protegidas redirigen a login (sin exponer 200).
 *  - APIs sensibles de Hermes/Growth/Control Plane responden 401/403 sin sesión.
 *  - Health público es mínimo (sin components) y el detalle interno no se filtra.
 *  - CORS no refleja localhost en producción y headers básicos presentes.
 *
 * Uso:
 *   node apps/dashboard/scripts/smoke-portals.mjs
 *   node apps/dashboard/scripts/smoke-portals.mjs --base=https://dash.pandoras.finance
 */
const args = process.argv.slice(2);
const baseArg = args.find((a) => a.startsWith('--base='));
const BASE = (baseArg ? baseArg.slice('--base='.length) : 'https://dash.pandoras.finance').replace(/\/$/, '');

const results = [];

async function request(path, init = {}) {
  const res = await fetch(`${BASE}${path}`, {
    redirect: 'manual',
    signal: AbortSignal.timeout(15000),
    ...init,
    headers: { accept: 'application/json,text/html;q=0.9', ...(init.headers || {}) },
  });
  let text = '';
  try { text = await res.text(); } catch {}
  return { res, text };
}

function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail: detail || '' });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

async function expectPage200(name, path, needle) {
  try {
    const { res, text } = await request(path);
    const ok = res.status === 200 && (!needle || text.includes(needle));
    check(name, ok, `HTTP ${res.status}${needle && !text.includes(needle) ? ' (sin marcador esperado)' : ''}`);
  } catch (err) {
    check(name, false, String(err?.message || err));
  }
}

async function expectRedirectToLogin(name, path) {
  try {
    const { res } = await request(path);
    const location = res.headers.get('location') || '';
    const ok = [301, 302, 303, 307, 308].includes(res.status) && location.includes('/portal/login');
    check(name, ok, `HTTP ${res.status}${location ? ` -> ${location.replace(BASE, '').slice(0, 80)}` : ''}`);
  } catch (err) {
    check(name, false, String(err?.message || err));
  }
}

async function expectApiDenied(name, path, method = 'GET', body = undefined, statuses = [401, 403]) {
  try {
    const init = { method };
    if (method !== 'GET' && method !== 'HEAD') {
      init.body = body === undefined ? '{}' : JSON.stringify(body);
      init.headers = { 'content-type': 'application/json' };
    }
    const { res, text } = await request(path, init);
    const ok = statuses.includes(res.status);
    check(name, ok, `HTTP ${res.status}${ok ? '' : ` (esperado ${statuses.join('/')}) ${text.slice(0, 90)}`}`);
  } catch (err) {
    check(name, false, String(err?.message || err));
  }
}

async function main() {
  // 1. Páginas públicas
  await expectPage200('page: /portal/login', '/portal/login', 'Acceso a tu Consola Hermes');
  await expectPage200('page: /portal', '/portal');
  await expectPage200('page: /developers', '/developers');
  await expectPage200('page: /developers/docs', '/developers/docs');

  // 2. Portales protegidos: redirección a login (no 200)
  await expectRedirectToLogin('guard: /portal/pandoras', '/portal/pandoras');
  await expectRedirectToLogin('guard: /portal/pandoras/knowledge', '/portal/pandoras/knowledge');
  await expectRedirectToLogin('guard: /portal/pandoras/developers', '/portal/pandoras/developers');
  await expectRedirectToLogin('guard: /growth-os/organizations/pandoras', '/growth-os/organizations/pandoras');
  await expectRedirectToLogin('guard: /growth-os/organizations/pandoras/pipeline', '/growth-os/organizations/pandoras/pipeline');
  await expectRedirectToLogin('guard: /growth-os/organizations/pandoras/developer', '/growth-os/organizations/pandoras/developer');
  await expectRedirectToLogin('guard: /growth-os/hermes/settings?slug=pandoras', '/growth-os/hermes/settings?slug=pandoras');

  // 3. APIs Hermes/Growth/Control Plane sin sesión (401/403)
  const apiGet = [
    '/api/v1/hermes/tenant/1/kernel/overview',
    '/api/v1/hermes/analytics',
    '/api/v1/hermes/knowledge?organizationSlug=pandoras',
    '/api/v1/hermes/overview?organizationSlug=pandoras',
    '/api/v1/hermes/settings',
    '/api/v1/hermes/addons?organizationSlug=pandoras',
    '/api/v1/hermes/policies?organizationSlug=pandoras',
    '/api/v1/hermes/identity?organizationSlug=pandoras',
    '/api/v1/hermes/journeys?organizationSlug=pandoras',
    '/api/v1/hermes/conversations?organizationSlug=pandoras',
    '/api/v1/hermes/activity?organizationSlug=pandoras',
    '/api/v1/control-plane/overview?organizationId=pandoras',
    '/api/v1/control-plane/intents?organizationId=pandoras',
    '/api/v1/control-plane/tenant-project?slug=pandoras',
    '/api/v1/growth/overview?organizationId=pandoras',
    '/api/v1/growth/capabilities?organizationId=pandoras',
    '/api/v1/growth/analytics?organizationId=pandoras',
    '/api/v1/growth/automations?organizationId=pandoras',
    '/api/v1/growth/email?organizationId=pandoras',
    '/api/v1/growth/wallet?organizationId=pandoras',
    '/api/v1/growth/pipeline?organizationId=pandoras',
    '/api/v1/growth/nft-lab?organizationId=pandoras',
    '/api/v1/portal/session',
  ];
  for (const path of apiGet) {
    await expectApiDenied(`api deny GET ${path}`, path);
  }
  await expectApiDenied('api deny POST /api/v1/hermes/chat', '/api/v1/hermes/chat', 'POST', {});
  await expectApiDenied('api deny POST /api/v1/webhooks/test', '/api/v1/webhooks/test', 'POST', {});
  await expectApiDenied('api deny POST /api/hermes/tools/execute', '/api/hermes/tools/execute', 'POST', {});
  await expectApiDenied('api deny POST /api/v1/hermes/webhook/telegram', '/api/v1/hermes/webhook/telegram?slug=pandoras', 'POST', {}, [401, 403, 503]);
  await expectApiDenied('api deny POST /api/v1/portal/auth invalid token', '/api/v1/portal/auth', 'POST', { token: 'invalid' }, [400, 401]);

  // 4. Health público mínimo
  try {
    const { res, text } = await request('/api/v1/hermes/health');
    let body = null;
    try { body = JSON.parse(text); } catch {}
    const ok = res.status === 200 && body?.ok === true && !('components' in (body || {}));
    check('health público mínimo', ok, `HTTP ${res.status} keys=${body ? Object.keys(body).join(',') : 'sin json'}`);
  } catch (err) {
    check('health público mínimo', false, String(err?.message || err));
  }

  // 5. Validación de entrada en magic-link (sin enviar correo)
  await expectApiDenied('magic-link email inválido', '/api/v1/portal/magic-link', 'POST', { email: 'not-an-email' }, [400, 429]);

  // 6. Headers de seguridad y CORS
  try {
    const { res } = await request('/portal/login');
    const xcto = res.headers.get('x-content-type-options') || '';
    const xfo = res.headers.get('x-frame-options') || '';
    const ref = res.headers.get('referrer-policy') || '';
    check('header X-Content-Type-Options', xcto.toLowerCase() === 'nosniff', xcto || 'ausente');
    check('header X-Frame-Options/CSP', Boolean(xfo) || Boolean(res.headers.get('content-security-policy')), xfo || 'CSP');
    check('header Referrer-Policy', Boolean(ref), ref || 'ausente');
  } catch (err) {
    check('security headers', false, String(err?.message || err));
  }
  try {
    const res = await fetch(`${BASE}/api/v1/hermes/overview`, {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:3000', 'Access-Control-Request-Method': 'GET' },
      signal: AbortSignal.timeout(15000),
    });
    const acao = (res.headers.get('access-control-allow-origin') || '').toLowerCase();
    check('CORS no permite localhost en prod', !acao.startsWith('http://localhost'), `ACAO=${acao || 'ausente'}`);
  } catch (err) {
    check('CORS no permite localhost en prod', false, String(err?.message || err));
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\nSmoke ${BASE}: ${results.length - failed.length}/${results.length} OK`);
  if (failed.length) {
    console.log('Fallos:');
    for (const f of failed) console.log(`  - ${f.name}: ${f.detail}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Smoke fatal:', err);
  process.exit(1);
});

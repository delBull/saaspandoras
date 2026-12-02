/**
 * E2E del flujo de inversionista, contra la base de producción y el build local.
 *
 * Se corre a mano y con permiso explícito:
 *   E2E_ALLOW=1 DATABASE_URL=... NEXUS_DEAL_TOKEN_SECRET=... bun scripts/e2e-investor-flow.ts
 *
 * Escribe en la base (solicitud, firmante, NDA, auditoría) y borra todo al final.
 * No se debe ejecutar desde CI ni desde un cron.
 *
 * No envía correos ni notificaciones: arranca con RESEND/Discord vacíos para que
 * los envíos fallen en el `catch` y el resto del flujo se pueda verificar.
 * Todo lo que escribe (solicitud, firmante, NDA, auditoría) se borra al final.
 */
import { sql } from '@saasfly/db-core';
import { db } from '@saasfly/db';
import { ethers } from 'ethers';
import { createAccessRequest, decideAccessRequest } from '../src/lib/nexus/deal-access';
import { generateDealToken, buildNdaSignMessage } from '@saasfly/nexus-deals-sdk';

if (process.env.E2E_ALLOW !== '1') {
  console.error('E2E deshabilitado: exporta E2E_ALLOW=1 para correrlo contra la base.');
  process.exit(2);
}

process.env.RESEND_API_KEY = 'invalid-e2e';
process.env.DISCORD_WEBHOOK_URL = '';

const BASE = 'http://127.0.0.1:3100';
const EMAIL = 'e2e.flow@pandoras.finance';
const PUBLIC_ID = 'PDR-PANDORAS-CAPITAL';
const results: Array<[string, boolean, string]> = [];

function check(name: string, ok: boolean, detail = '') {
  results.push([name, ok, detail]);
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

const [room]: any = await db.execute(
  sql`select id, title, nda_version, status from nexus_deal_rooms where public_id = ${PUBLIC_ID}`,
);
const [pod]: any = await db.execute(sql`select id from nexus_deal_pods where code = 'pandoras'`);
if (!room || !pod) {
  console.error('sala o pod no encontrados');
  process.exit(1);
}

// ── limpieza previa (por si quedó algo de una corrida anterior) ──────────────
async function cleanup() {
  await db.execute(sql`delete from nexus_nda_acceptances where email = ${EMAIL}`);
  await db.execute(sql`delete from nexus_deal_signers where room_id = ${room.id} and email = ${EMAIL}`);
  await db.execute(sql`delete from nexus_deal_access_requests where room_id = ${room.id} and email = ${EMAIL}`);
  await db.execute(sql`delete from nexus_deal_audit_events where room_id = ${room.id} and detail like ${'%' + EMAIL + '%'}`);
}
await cleanup();

// ── 1. one-pager web y PDF ───────────────────────────────────────────────────
const web = await fetch(`${BASE}/pitch/pandoras/resumen`);
const webHtml = await web.text();
check('one-pager web responde 200', web.status === 200, String(web.status));
check('one-pager contiene el respaldo', webHtml.includes('209 MDP'));

const pdf = await fetch(`${BASE}/api/public/pitch/pandoras/pdf`);
const pdfBytes = Buffer.from(await pdf.arrayBuffer());
const pages = (pdfBytes.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;
check('one-pager PDF responde 200', pdf.status === 200, String(pdf.status));
check('PDF válido y de una página', pdfBytes.subarray(0, 4).toString() === '%PDF' && pages === 1, `${pages} página(s)`);

// ── 2. solicitud de acceso ───────────────────────────────────────────────────
const created = await createAccessRequest({
  podId: pod.id,
  roomId: room.id,
  orgId: 'pandoras',
  email: EMAIL,
  name: 'E2E Flow',
  company: 'Prueba interna',
  role: 'Analista',
  consent: true,
  source: 'room',
});
check('solicitud de acceso creada', Boolean(created?.request?.id), created?.request?.status ?? 'sin fila');

// ── 3. aprobación (sin correo) ───────────────────────────────────────────────
const decided = await decideAccessRequest({
  requestId: created!.request.id,
  podId: pod.id,
  orgId: 'pandoras',
  actor: 'e2e',
  action: 'approve',
});
// Con el proveedor de correo inválido, el flujo debe decir la verdad: aprobado,
// pero enlace NO enviado. Antes marcaba `magicSent: true` aunque Resend diera 401.
check('aprobación registrada', Boolean(decided.ok), JSON.stringify(decided).slice(0, 90));
check(
  'no se declara enviado un correo que falló',
  decided.ok === true && decided.magicSent === false,
  `magicSent=${decided.ok ? decided.magicSent : 'n/a'}`,
);

// Un pitch deja de ser borrador al abrirse al primer prospecto.
const [afterApproval]: any = await db.execute(
  sql`select status, signature_required from nexus_deal_rooms where id = ${room.id}`,
);
check(
  'sala de lectura queda PUBLISHED',
  afterApproval?.status === 'PUBLISHED' && afterApproval?.signature_required === false,
  `${afterApproval?.status} · signature_required=${afterApproval?.signature_required}`,
);

const token = generateDealToken(room.id, PUBLIC_ID, EMAIL);

// ── 4. la sala antes del NDA: título sí, contenido no ────────────────────────
const before = await fetch(`${BASE}/deal/${PUBLIC_ID}?token=${encodeURIComponent(token)}`);
const beforeHtml = await before.text();
check('sala abre con token', before.status === 200, String(before.status));
check('contenido oculto antes del NDA', !beforeHtml.includes('209 MDP en inmuebles propios'));
check('índice de secciones visible', beforeHtml.includes('Resumen ejecutivo') || beforeHtml.includes('Respaldo patrimonial'));

// ── 5. firma del NDA con una wallet de prueba ────────────────────────────────
const wallet = ethers.Wallet.createRandom();
const timestamp = new Date().toISOString();
// El cliente firma con la wallet en minúsculas: el servidor también. Si aquí se usa
// la forma checksum, el mensaje cambia y la firma no recupera la misma dirección.
const message = buildNdaSignMessage({ email: EMAIL, wallet: wallet.address.toLowerCase(), ndaVersion: room.nda_version, timestamp });
const signature = await wallet.signMessage(message);

const ndaRes = await fetch(`${BASE}/api/public/deals/${PUBLIC_ID}/nda`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: EMAIL,
    name: 'E2E Flow',
    wallet: wallet.address,
    signature,
    timestamp,
    signatureCompany: 'Prueba interna',
    signatureRole: 'Analista',
  }),
});
const ndaBody = await ndaRes.text();
check('NDA firmado y aceptado', ndaRes.status === 200, `HTTP ${ndaRes.status} ${ndaBody.slice(0, 100)}`);

// ── 6. la sala después del NDA: contenido visible ───────────────────────────
const after = await fetch(`${BASE}/deal/${PUBLIC_ID}?token=${encodeURIComponent(token)}`);
const afterHtml = await after.text();
check('contenido visible tras firmar', afterHtml.includes('209 MDP en inmuebles propios'));
// La sala es documento de lectura: el payload debe decir que no se firma.
check('sala marcada como lectura (sin firma)', afterHtml.includes('signatureRequired') && /signatureRequired\\?":false/.test(afterHtml));

// ── 7. PDF: cerrado sin token, abierto con token ─────────────────────────────
const pdfClosed = await fetch(`${BASE}/api/public/deals/${PUBLIC_ID}/pdf`);
check('PDF de la sala 403 sin token', pdfClosed.status === 403, String(pdfClosed.status));

const pdfOpen = await fetch(`${BASE}/api/public/deals/${PUBLIC_ID}/pdf?token=${encodeURIComponent(token)}`);
const roomPdf = Buffer.from(await pdfOpen.arrayBuffer());
check('PDF de la sala 200 con token', pdfOpen.status === 200 && roomPdf.subarray(0, 4).toString() === '%PDF', `${pdfOpen.status} · ${roomPdf.byteLength} bytes`);

// ── 8. limpieza ─────────────────────────────────────────────────────────────
await cleanup();
const [left]: any = await db.execute(sql`select count(*)::int as n from nexus_nda_acceptances where email = ${EMAIL}`);
check('datos de prueba eliminados', Number(left?.n ?? -1) === 0, `${left?.n} registros`);

const failed = results.filter(([, ok]) => !ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones OK`);
process.exit(failed.length === 0 ? 0 : 1);

import { db, sql } from "@saasfly/db-core";
import { sendEmail } from "@saasfly/shared";
import { getRoomByPublicId, generateDealToken } from "@saasfly/nexus-deals-sdk";
import { signClientOnboardingToken } from "./client-onboarding-token";

/**
 * Correos de onboarding de un cliente que aceptó una propuesta en el Deal Room.
 *
 * Cola en `client_onboarding_emails`:
 *  - `welcome`       → inmediato, con insignia de adquisición y accesos.
 *  - `questionnaire` → programado (+24 h por defecto), con datos que necesitamos
 *                      y datos que el cliente recibe de nosotros.
 *
 * No usa el runner de secuencias de marketing: son correos transaccionales de
 * relación contractual y no requieren opt-in de marketing.
 */

const FROM = process.env.RESEND_FROM_EMAIL ?? "Pandora's Group <hello@pandoras.finance>";
const DEFAULT_APP_URL = "https://dash.pandoras.finance";
const DEFAULT_SECOND_EMAIL_HOURS = 24;

export function appBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || DEFAULT_APP_URL).replace(/\/$/, "");
}

export function badgeImageUrl(): string {
  return `${appBaseUrl()}/badges/cliente-pandoras.png`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function firstNameOf(name: string | null | undefined, fallback = "equipo"): string {
  const clean = String(name || "").trim();
  if (!clean) return fallback;
  return clean.split(/\s+/)[0] || fallback;
}

export interface ClientOnboardingInput {
  dealPublicId: string;
  roomId?: string | null;
  clientId?: string | null;
  recipientEmail: string;
  recipientName?: string | null;
  company?: string | null;
  dealTitle?: string | null;
  summary?: string | null;
  /** Enlace de pago de la configuración inicial (USD 2,500). */
  paymentUrl?: string | null;
  /** Enlace personal para firmar el PDR en el Deal Room. */
  signingUrl?: string | null;
  metadata?: Record<string, unknown>;
}

export const SETUP_CONFIGURATION_AMOUNT_USD = 2500;

export function formatUsdAmount(amount: number): string {
  return `USD ${Number(amount).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

/** Enlace personal firmado de alta B2B sin wallet; si no hay secreto, cae a /onboarding. */
export function clientOnboardingLink(input: ClientOnboardingInput): string {
  const base = appBaseUrl();
  if (input.clientId && input.dealPublicId && input.recipientEmail) {
    const token = signClientOnboardingToken({
      clientId: input.clientId,
      dealPublicId: input.dealPublicId,
      email: input.recipientEmail,
    });
    if (token) return `${base}/client-onboarding/${encodeURIComponent(token)}`;
  }
  return `${base}/onboarding`;
}

export interface ScheduledOnboardingEmails {
  welcomeId: string | null;
  questionnaireId: string | null;
  questionnaireDueAt: string;
}

export async function scheduleClientOnboardingEmails(
  input: ClientOnboardingInput,
  now: Date = new Date(),
): Promise<ScheduledOnboardingEmails> {
  const email = String(input.recipientEmail || "").trim().toLowerCase();
  if (!email) throw new Error("recipientEmail requerido");
  const hoursRaw = Number(process.env.CLIENT_ONBOARDING_SECOND_EMAIL_HOURS ?? DEFAULT_SECOND_EMAIL_HOURS);
  const hours = Number.isFinite(hoursRaw) && hoursRaw > 0 ? hoursRaw : DEFAULT_SECOND_EMAIL_HOURS;
  const questionnaireDue = new Date(now.getTime() + hours * 60 * 60 * 1000);
  const meta = JSON.stringify(input.metadata ?? {});

  const insertRow = async (kind: "welcome" | "questionnaire", dueAt: Date) => {
    const rows = await db.execute(sql`
      insert into client_onboarding_emails
        (room_id, deal_public_id, client_id, recipient_email, recipient_name, company, kind, due_at, metadata)
      values (
        ${input.roomId ?? null}::uuid,
        ${input.dealPublicId},
        ${input.clientId ?? null},
        ${email},
        ${input.recipientName ?? null},
        ${input.company ?? null},
        ${kind},
        ${dueAt.toISOString()}::timestamptz,
        ${meta}::jsonb
      )
      on conflict (deal_public_id, recipient_email, kind) do update
        set room_id = coalesce(excluded.room_id, client_onboarding_emails.room_id),
            client_id = coalesce(excluded.client_id, client_onboarding_emails.client_id),
            recipient_name = coalesce(excluded.recipient_name, client_onboarding_emails.recipient_name),
            company = coalesce(excluded.company, client_onboarding_emails.company),
            metadata = client_onboarding_emails.metadata || excluded.metadata,
            updated_at = now()
        where client_onboarding_emails.status <> 'sent'
      returning id, kind
    `);
    const row = Array.isArray(rows) ? rows[0] : (rows as any)?.rows?.[0];
    if (row?.id) return String(row.id);
    const existing = await db.execute(sql`
      select id from client_onboarding_emails
       where deal_public_id = ${input.dealPublicId}
         and recipient_email = ${email}
         and kind = ${kind}
       limit 1
    `);
    const found = Array.isArray(existing) ? existing[0] : (existing as any)?.rows?.[0];
    return found?.id ? String(found.id) : null;
  };

  const welcomeId = await insertRow("welcome", now);
  const questionnaireId = await insertRow("questionnaire", questionnaireDue);
  return { welcomeId, questionnaireId, questionnaireDueAt: questionnaireDue.toISOString() };
}

export function renderClientWelcomeEmail(input: ClientOnboardingInput): { subject: string; html: string } {
  const base = appBaseUrl();
  const firstName = firstNameOf(input.recipientName, "equipo");
  const company = input.company || "tu organización";
  const badge = badgeImageUrl();
  const onboardingUrl = clientOnboardingLink(input);
  const docsUrl = `${base}/developers/docs`;
  const portalLoginUrl = `${base}/portal/login`;

  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>Bienvenido a Pandora's</title></head>
<body style="margin:0;padding:0;background-color:#070B12;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#070B12;">
    <tr><td align="center" style="padding:36px 14px;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px;margin:0 auto;background:#0F1722;border:1px solid rgba(201,153,96,0.25);border-radius:18px;overflow:hidden;">
        <tr><td style="background:linear-gradient(135deg,#0A151F 0%,#16263A 100%);padding:30px 28px 22px;text-align:center;">
          <div style="font-size:10px;letter-spacing:3px;text-transform:uppercase;color:rgba(201,153,96,0.85);margin-bottom:10px;">PANDORA'S · CLIENTE</div>
          <div style="font-size:24px;font-weight:700;color:#ffffff;letter-spacing:-0.3px;">Tu propuesta fue aceptada</div>
          <div style="font-size:13px;color:rgba(255,255,255,0.55);margin-top:6px;">${escapeHtml(company)}</div>
        </td></tr>
        <tr><td style="padding:28px 30px 8px;text-align:center;">
          <img src="${badge}" alt="Insignia de cliente Pandora's" width="170" height="170" style="width:170px;height:170px;border-radius:20px;display:inline-block;border:1px solid rgba(201,153,96,0.3);" />
          <p style="margin:16px 0 0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#84CC16;">Insignia de adquisición · Miembro Fundador 2026</p>
        </td></tr>
        <tr><td style="padding:18px 30px 28px;">
          <p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:rgba(255,255,255,0.82);">
            Hola <strong style="color:#ffffff;">${escapeHtml(firstName)}</strong>,<br/><br/>
            Gracias por aceptar la propuesta${input.dealTitle ? ` <strong style="color:#ffffff;">${escapeHtml(input.dealTitle)}</strong>` : ""}.
            Tu aceptación quedó registrada con sello de tiempo y tu equipo ya es parte del seguimiento de clientes de Pandora's.
          </p>
          ${input.summary ? `<div style="margin:0 0 18px;padding:14px 16px;background:rgba(201,153,96,0.06);border:1px solid rgba(201,153,96,0.18);border-radius:10px;font-size:13px;line-height:1.65;color:rgba(255,255,255,0.72);">${escapeHtml(input.summary)}</div>` : ""}
          ${input.signingUrl ? `<div style="margin:0 0 18px;padding:16px 18px;background:rgba(201,153,96,0.08);border:1px solid rgba(201,153,96,0.35);border-radius:12px;">
            <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#C99960;margin-bottom:8px;">Siguiente paso · Firma tu propuesta</div>
            <p style="margin:0 0 12px;font-size:13px;line-height:1.7;color:rgba(255,255,255,0.78);">
              Para formalizar tu aceptación, abre tu enlace personal y firma el acuerdo en el Deal Room. Es gratis y sin gas.
              Después de la firma recibirás el enlace de pago de la configuración inicial (${formatUsdAmount(SETUP_CONFIGURATION_AMOUNT_USD)}).
            </p>
            <a href="${input.signingUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:linear-gradient(135deg,#C99960,#E9C58F);color:#081018;text-decoration:none;font-size:14px;font-weight:700;padding:12px 24px;border-radius:10px;">Firmar mi propuesta en el Deal Room →</a>
          </div>` : ""}
          <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">
            <tr><td align="center" style="padding:4px 0 10px;">
              <a href="${onboardingUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.2);color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;padding:11px 22px;border-radius:10px;">Completar mi alta en línea →</a>
            </td></tr>
          </table>
          <p style="margin:0 0 14px;font-size:13px;line-height:1.7;color:rgba(255,255,255,0.68);">
            En las próximas <strong style="color:#ffffff;">24 horas</strong> recibirás un segundo correo con el cuestionario de onboarding: los datos que necesitamos de ${escapeHtml(company)} y los accesos que te entregaremos.
            Si prefieres que lo hagamos nosotros, responde este correo con la información y creamos tu espacio con tus datos.
          </p>
          <div style="margin:0 0 18px;padding:14px 16px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.07);border-radius:10px;font-size:12px;line-height:1.8;color:rgba(255,255,255,0.62);">
            <strong style="color:#ffffff;">Accesos y referencias</strong><br/>
            · Portal de clientes: <a href="${portalLoginUrl}" style="color:#C99960;text-decoration:none;">${portalLoginUrl}</a><br/>
            · Documentación para desarrolladores: <a href="${docsUrl}" style="color:#C99960;text-decoration:none;">${docsUrl}</a><br/>
            · Alta en dash: <a href="${onboardingUrl}" style="color:#C99960;text-decoration:none;">${onboardingUrl.includes("/client-onboarding/") ? "enlace personal de alta" : onboardingUrl}</a>${onboardingUrl.includes("/client-onboarding/") ? " (sin wallet; completa el cuestionario y tu espacio queda listo)" : " (el alta autoservicio solicita conectar wallet para firmar)"}
          </div>
          <p style="margin:0;font-size:12px;line-height:1.6;color:rgba(255,255,255,0.42);text-align:center;">
            Tu espacio de cliente y tu Developer Hub de tenant se habilitan al completar el aprovisionamiento.<br/>
            El Developer Hub de Nexus es operación interna de Pandora's y no se comparte con clientes.
          </p>
        </td></tr>
        <tr><td style="background:#070B12;padding:16px 28px;border-top:1px solid rgba(255,255,255,0.06);text-align:center;">
          <div style="font-size:10px;color:rgba(255,255,255,0.28);">Pandora's Group · Cliente · Documento confidencial</div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
  return {
    subject: `Bienvenido a Pandora's, ${firstName} · Propuesta aceptada`,
    html,
  };
}

export function renderClientQuestionnaireEmail(input: ClientOnboardingInput): { subject: string; html: string } {
  const base = appBaseUrl();
  const firstName = firstNameOf(input.recipientName, "equipo");
  const company = input.company || "tu organización";
  const onboardingUrl = clientOnboardingLink(input);
  const personalOnboarding = onboardingUrl.includes("/client-onboarding/");
  const docsUrl = `${base}/developers/docs`;
  const portalLoginUrl = `${base}/portal/login`;
  const developerExample = `${base}/portal/tu-organizacion/developers`;

  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>Onboarding · Datos para arrancar</title></head>
<body style="margin:0;padding:0;background-color:#070B12;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#070B12;">
    <tr><td align="center" style="padding:36px 14px;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;margin:0 auto;background:#0F1722;border:1px solid rgba(201,153,96,0.25);border-radius:18px;overflow:hidden;">
        <tr><td style="background:linear-gradient(135deg,#0A151F 0%,#16263A 100%);padding:28px;text-align:center;">
          <div style="font-size:10px;letter-spacing:3px;text-transform:uppercase;color:rgba(201,153,96,0.85);margin-bottom:8px;">PANDORA'S · ONBOARDING DE CLIENTE</div>
          <div style="font-size:23px;font-weight:700;color:#ffffff;">Datos para arrancar con ${escapeHtml(company)}</div>
        </td></tr>
        <tr><td style="padding:26px 30px 30px;">
          <p style="margin:0 0 18px;font-size:15px;line-height:1.65;color:rgba(255,255,255,0.82);">
            Hola <strong style="color:#ffffff;">${escapeHtml(firstName)}</strong>,<br/><br/>
            Ya tienes tu propuesta aceptada. Para dejar listo el espacio de ${escapeHtml(company)} en Pandora's y arrancar la semana 1, compártenos los siguientes datos.
            Puedes responder este correo con las respuestas o iniciar el alta tú mismo en dash.
          </p>
          ${input.signingUrl ? `<div style="margin:0 0 18px;padding:14px 16px;background:rgba(201,153,96,0.06);border:1px solid rgba(201,153,96,0.25);border-radius:12px;">
            <p style="margin:0 0 10px;font-size:13px;line-height:1.7;color:rgba(255,255,255,0.78);">
              <strong style="color:#ffffff;">Firma pendiente:</strong> completa la firma de tu propuesta en el Deal Room desde tu enlace personal.
            </p>
            <a href="${input.signingUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:linear-gradient(135deg,#C99960,#E9C58F);color:#081018;text-decoration:none;font-size:13px;font-weight:700;padding:10px 20px;border-radius:8px;">Firmar mi propuesta →</a>
          </div>` : ""}

          <div style="margin:0 0 18px;padding:16px 18px;background:rgba(201,153,96,0.06);border:1px solid rgba(201,153,96,0.2);border-radius:12px;">
            <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#C99960;margin-bottom:10px;">Datos que necesitamos de ${escapeHtml(company)}</div>
            <ol style="margin:0;padding-left:18px;font-size:13px;line-height:1.8;color:rgba(255,255,255,0.76);">
              <li>Razón social, RFC, domicilio fiscal, representante legal y contacto ARCO/privacidad.</li>
              <li>Inventario vigente (104 fracciones), precios por tipología y condiciones de pago; confirmación de la Estancia Discovery.</li>
              <li>Reglas de uso, calendario y proceso de cierre/cesión.</li>
              <li>Accesos a cuentas publicitarias (Meta/Google) y presupuesto de pauta aprobado.</li>
              <li>Activos de marca (logo, fotos, videos, renders) y derechos de uso.</li>
              <li>Moneda y datos de facturación; responsable único de aprobaciones.</li>
              <li>Si se habilita atención automatizada: número de WhatsApp Business, verificación Meta y plantillas.</li>
            </ol>
          </div>

          <div style="margin:0 0 18px;padding:16px 18px;background:rgba(132,204,22,0.05);border:1px solid rgba(132,204,22,0.2);border-radius:12px;">
            <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#BEF264;margin-bottom:10px;">Qué recibes de nosotros</div>
            <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.8;color:rgba(255,255,255,0.76);">
              <li>Propuesta firmada en PDF y constancia de aceptación.</li>
              <li>Insignia de cliente Pandora's (Miembro Fundador 2026).</li>
              <li>Acceso al portal de tu tenant y a tu Developer Hub de tenant (<strong style="color:#fff;">/portal/&lt;slug&gt;/developers</strong>) con API keys y endpoints disponibles.</li>
              <li>Documentación pública para desarrolladores: <a href="${docsUrl}" style="color:#C99960;text-decoration:none;">${docsUrl}</a>.</li>
              <li>Plan de arranque, calendario de campañas, guiones y base de conocimiento aprobada para Hermes.</li>
              <li>Reporte semanal con fuentes, métricas y decisiones.</li>
            </ul>
          </div>

          <div style="margin:0 0 18px;padding:16px 18px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:12px;">
            <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,0.55);margin-bottom:10px;">Dos formas de completar el alta</div>
            <p style="margin:0 0 10px;font-size:13px;line-height:1.7;color:rgba(255,255,255,0.74);">
              <strong style="color:#ffffff;">A · Alta en línea${personalOnboarding ? " (sin wallet)" : " en dash"}:</strong> ${personalOnboarding
                ? `entra a tu <a href="${onboardingUrl}" style="color:#C99960;text-decoration:none;">enlace personal de alta</a>, completa el cuestionario y tu espacio queda listo.`
                : `entra a <a href="${onboardingUrl}" style="color:#C99960;text-decoration:none;">${onboardingUrl}</a> y crea tu espacio (el flujo solicita conectar una wallet para firmar el alta, sin gas).`}
            </p>
            <p style="margin:0;font-size:13px;line-height:1.7;color:rgba(255,255,255,0.74);">
              <strong style="color:#ffffff;">B · Acompañamiento:</strong> responde este correo con los datos de arriba. Nosotros creamos el tenant con los productos acordados, cargamos tu información y te enviamos el enlace de acceso al portal (<a href="${portalLoginUrl}" style="color:#C99960;text-decoration:none;">${portalLoginUrl}</a>).
            </p>
          </div>

          ${input.paymentUrl ? `<div style="margin:0 0 18px;padding:16px 18px;background:rgba(201,153,96,0.08);border:1px solid rgba(201,153,96,0.3);border-radius:12px;">
            <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#C99960;margin-bottom:8px;">Configuración inicial · ${formatUsdAmount(SETUP_CONFIGURATION_AMOUNT_USD)}</div>
            <p style="margin:0 0 12px;font-size:13px;line-height:1.7;color:rgba(255,255,255,0.74);">
              Puedes dejar listo el pago de la configuración inicial (${formatUsdAmount(SETUP_CONFIGURATION_AMOUNT_USD)}) desde el enlace seguro.
            </p>
            <a href="${input.paymentUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#C99960;color:#081018;text-decoration:none;font-size:13px;font-weight:700;padding:10px 20px;border-radius:8px;">Pagar configuración inicial (${formatUsdAmount(SETUP_CONFIGURATION_AMOUNT_USD)})</a>
          </div>` : ""}

          <div style="margin:0 0 20px;padding:14px 16px;background:rgba(168,85,247,0.06);border:1px solid rgba(168,85,247,0.2);border-radius:10px;font-size:12px;line-height:1.75;color:rgba(255,255,255,0.68);">
            <strong style="color:#ffffff;">Si van a requerir conexión para desarrolladores</strong><br/>
            La documentación pública está en <a href="${docsUrl}" style="color:#C99960;text-decoration:none;">${docsUrl}</a>.
            Al aprovisionar el tenant, el Developer Hub del cliente queda en <span style="font-family:monospace;color:#E9C58F;">${escapeHtml(developerExample)}</span> con API keys y los endpoints disponibles. Los webhooks y agentes externos se habilitan según el alcance acordado. El Developer Hub de Nexus es interno de Pandora's y no se comparte.
          </div>

          <table width="100%" cellpadding="0" cellspacing="0">
            <tr><td align="center" style="padding:4px 0;">
              <a href="${onboardingUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:linear-gradient(135deg,#C99960,#E9C58F);color:#081018;text-decoration:none;font-size:14px;font-weight:700;padding:12px 26px;border-radius:10px;">${personalOnboarding ? "Completar mi alta en línea →" : "Iniciar alta en dash →"}</a>
            </td></tr>
          </table>
          <p style="margin:16px 0 0;font-size:12px;color:rgba(255,255,255,0.42);text-align:center;line-height:1.6;">
            También puedes responder directamente a este correo con tus datos y lo dejamos listo.<br/>
            Aviso de privacidad y tratamiento de datos: <a href="${base}/whitepaper#privacy-policy" style="color:#C99960;text-decoration:none;">whitepaper#privacy-policy</a><br/>
            Pandora's Group · Onboarding de clientes · Documento confidencial
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
  return {
    subject: `Onboarding de ${company}: datos para arrancar`,
    html,
  };
}

interface OnboardingEmailRow {
  id: string;
  deal_public_id: string;
  client_id: string | null;
  recipient_email: string;
  recipient_name: string | null;
  company: string | null;
  kind: "welcome" | "questionnaire";
  metadata: Record<string, unknown> | null;
}

export interface ProcessOnboardingResult {
  checked: number;
  sent: number;
  failed: number;
}

/**
 * Enlace personal para firmar el PDR en el Deal Room. Sólo se emite si el
 * destinatario es firmante registrado y la sala aún no está firmada.
 */
async function resolveDealSigningUrl(dealPublicId: string, email: string): Promise<string | null> {
  try {
    const room = await getRoomByPublicId(dealPublicId);
    if (!room || room.status === "SIGNED") return null;
    const clean = email.trim().toLowerCase();
    const signer = (room.signers ?? []).find((s) => String(s.email || "").toLowerCase() === clean);
    if (!signer || signer.status === "SIGNED") return null;
    const token = generateDealToken(room.id, room.publicId, signer.email);
    return `${appBaseUrl()}/deal/${room.publicId}?token=${encodeURIComponent(token)}`;
  } catch (error) {
    console.warn("[ClientOnboardingEmails] No se pudo resolver el enlace de firma:", error);
    return null;
  }
}

export async function processClientOnboardingEmails(options: {
  now?: Date;
  limit?: number;
  dealPublicId?: string;
  recipientEmail?: string;
  kind?: "welcome" | "questionnaire";
} = {}): Promise<ProcessOnboardingResult> {
  const now = options.now ?? new Date();
  const limit = Math.min(Math.max(options.limit ?? 20, 1), 100);
  const result: ProcessOnboardingResult = { checked: 0, sent: 0, failed: 0 };

  const filters = [
    sql`status = 'pending'`,
    sql`due_at <= ${now.toISOString()}::timestamptz`,
  ];
  if (options.dealPublicId) filters.push(sql`deal_public_id = ${options.dealPublicId}`);
  if (options.recipientEmail) filters.push(sql`recipient_email = ${options.recipientEmail.toLowerCase()}`);
  if (options.kind) filters.push(sql`kind = ${options.kind}`);

  const due = await db.execute(sql`
    select id, deal_public_id, client_id, recipient_email, recipient_name, company, kind, metadata
      from client_onboarding_emails
     where ${sql.join(filters, sql` and `)}
     order by due_at asc
     limit ${limit}
  `);
  const rows = (Array.isArray(due) ? due : (due as any)?.rows ?? []) as OnboardingEmailRow[];

  for (const row of rows) {
    result.checked++;
    const claimed = await db.execute(sql`
      update client_onboarding_emails
         set status = 'sending', updated_at = now()
       where id = ${row.id}::uuid and status = 'pending'
      returning id
    `);
    const claimedRows = Array.isArray(claimed) ? claimed : (claimed as any)?.rows ?? [];
    if (!claimedRows.length) continue;

    let paymentUrl: string | null = null;
    if (row.kind === "questionnaire" && row.client_id) {
      try {
        const payRows = await db.execute(sql`
          select id from payment_links
           where client_id = ${row.client_id}
             and is_active = true
           order by created_at desc
           limit 1
        `);
        const payRow = Array.isArray(payRows) ? payRows[0] : (payRows as any)?.rows?.[0];
        if (payRow?.id) paymentUrl = `${appBaseUrl()}/pay/${payRow.id}`;
      } catch (error) {
        console.warn("[ClientOnboardingEmails] No se pudo consultar payment_links:", error);
      }
    }

    const signingUrl = await resolveDealSigningUrl(row.deal_public_id, row.recipient_email);
    const input: ClientOnboardingInput = {
      dealPublicId: row.deal_public_id,
      clientId: row.client_id,
      recipientEmail: row.recipient_email,
      recipientName: row.recipient_name,
      company: row.company,
      paymentUrl,
      signingUrl,
      metadata: row.metadata ?? {},
    };

    try {
      const rendered =
        row.kind === "welcome"
          ? renderClientWelcomeEmail(input)
          : renderClientQuestionnaireEmail(input);
      const sent = await sendEmail({
        to: row.recipient_email,
        from: FROM,
        subject: rendered.subject,
        html: rendered.html,
        tags: [
          { name: "flow", value: "client_onboarding" },
          { name: "step", value: row.kind },
        ],
      });

      if (!sent.success) {
        result.failed++;
        await db.execute(sql`
          update client_onboarding_emails
             set status = 'failed', error = ${(sent.error ?? "sendEmail falló").slice(0, 300)}, updated_at = now()
           where id = ${row.id}::uuid
        `);
        continue;
      }

      result.sent++;
      await db.execute(sql`
        update client_onboarding_emails
           set status = 'sent', sent_at = now(), provider_id = ${sent.id ?? null}, error = null, updated_at = now()
         where id = ${row.id}::uuid
      `);
    } catch (error) {
      result.failed++;
      const message = error instanceof Error ? error.message : "error";
      await db.execute(sql`
        update client_onboarding_emails
           set status = 'failed', error = ${message.slice(0, 300)}, updated_at = now()
         where id = ${row.id}::uuid
      `).catch(() => undefined);
    }
  }

  return result;
}

export function renderQuestionnaireReminderEmail(input: ClientOnboardingInput): { subject: string; html: string } {
  const base = appBaseUrl();
  const firstName = firstNameOf(input.recipientName, "equipo");
  const company = input.company || "tu organización";
  const onboardingUrl = clientOnboardingLink(input);
  const personal = onboardingUrl.includes("/client-onboarding/");
  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>Recordatorio de onboarding</title></head>
<body style="margin:0;padding:0;background-color:#070B12;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#070B12;">
    <tr><td align="center" style="padding:36px 14px;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;margin:0 auto;background:#0F1722;border:1px solid rgba(201,153,96,0.25);border-radius:18px;overflow:hidden;">
        <tr><td style="background:linear-gradient(135deg,#0A151F 0%,#16263A 100%);padding:28px;text-align:center;">
          <div style="font-size:10px;letter-spacing:3px;text-transform:uppercase;color:rgba(201,153,96,0.85);margin-bottom:8px;">PANDORA'S · ONBOARDING DE CLIENTE</div>
          <div style="font-size:22px;font-weight:700;color:#ffffff;">Recordatorio: falta tu cuestionario</div>
        </td></tr>
        <tr><td style="padding:26px 30px 30px;">
          <p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:rgba(255,255,255,0.82);">
            Hola <strong style="color:#ffffff;">${escapeHtml(firstName)}</strong>,<br/><br/>
            Para dejar listo el espacio de <strong style="color:#ffffff;">${escapeHtml(company)}</strong> y arrancar la semana 1, seguimos necesitando los datos del cuestionario de onboarding.
            Puedes completarlo en línea o responder este correo con la información.
          </p>
          <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">
            <tr><td align="center" style="padding:4px 0;">
              <a href="${onboardingUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:linear-gradient(135deg,#C99960,#E9C58F);color:#081018;text-decoration:none;font-size:14px;font-weight:700;padding:12px 26px;border-radius:10px;">${personal ? "Completar mi alta en línea →" : "Iniciar alta en dash →"}</a>
            </td></tr>
          </table>
          <p style="margin:0;font-size:12px;color:rgba(255,255,255,0.42);text-align:center;line-height:1.6;">
            Datos: razón social/RFC/representante, inventario y precios, reglas Discovery, accesos publicitarios, activos de marca y facturación.<br/>
            Aviso de privacidad: <a href="${base}/whitepaper#privacy-policy" style="color:#C99960;text-decoration:none;">whitepaper#privacy-policy</a><br/>
            Pandora's Group · Onboarding de clientes · Documento confidencial
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
  return {
    subject: `Recordatorio: datos de onboarding de ${company}`,
    html,
  };
}

/**
 * Recordatorio único a las 48 h si el cuestionario se envió y el cliente aún no
 * ha respondido ni tiene tenant aprovisionado. Marca `questionnaireReminderSentAt`
 * en `clients.metadata` para no repetir.
 */
export async function sendQuestionnaireReminders(options: { now?: Date; limit?: number } = {}): Promise<{
  checked: number;
  sent: number;
  failed: number;
}> {
  const now = options.now ?? new Date();
  const limit = Math.min(Math.max(options.limit ?? 20, 1), 100);
  const result = { checked: 0, sent: 0, failed: 0 };

  const rowsRaw = await db.execute(sql`
    select e.id, e.deal_public_id, e.client_id, e.recipient_email, e.recipient_name, e.company
      from client_onboarding_emails e
      join clients c on c.id = e.client_id
     where e.kind = 'questionnaire'
       and e.status = 'sent'
       and e.sent_at <= ${now.toISOString()}::timestamptz - interval '48 hours'
       and coalesce(c.metadata->'onboardingQuestionnaire', 'null'::jsonb) = 'null'::jsonb
       and coalesce(c.metadata->>'questionnaireReminderSentAt', '') = ''
       and coalesce(c.metadata->>'tenantSlug', '') = ''
       and c.status = 'closed_won'
     order by e.sent_at asc
     limit ${limit}
  `);
  const rows = (Array.isArray(rowsRaw) ? rowsRaw : (rowsRaw as any)?.rows ?? []) as Array<{
    id: string;
    deal_public_id: string;
    client_id: string;
    recipient_email: string;
    recipient_name: string | null;
    company: string | null;
  }>;

  for (const row of rows) {
    result.checked++;
    const rendered = renderQuestionnaireReminderEmail({
      dealPublicId: row.deal_public_id,
      clientId: row.client_id,
      recipientEmail: row.recipient_email,
      recipientName: row.recipient_name,
      company: row.company,
    });
    try {
      const sent = await sendEmail({
        to: row.recipient_email,
        from: FROM,
        subject: rendered.subject,
        html: rendered.html,
        tags: [
          { name: "flow", value: "client_onboarding" },
          { name: "step", value: "reminder" },
        ],
      });
      if (!sent.success) {
        result.failed++;
        continue;
      }
      result.sent++;
      await db.execute(sql`
        update clients
           set metadata = jsonb_set(coalesce(metadata, '{}'::jsonb), '{questionnaireReminderSentAt}', to_jsonb(${now.toISOString()}::text)),
               updated_at = now()
         where id = ${row.client_id}
      `);
    } catch (error) {
      result.failed++;
      console.error("[ClientOnboardingEmails] reminder failed:", error);
    }
  }

  return result;
}

export function renderClientSetupPaymentEmail(
  input: ClientOnboardingInput & { amountUsd?: number },
): { subject: string; html: string } {
  const base = appBaseUrl();
  const firstName = firstNameOf(input.recipientName, "equipo");
  const company = input.company || "tu organización";
  const amount = Number(input.amountUsd ?? SETUP_CONFIGURATION_AMOUNT_USD);
  const amountLabel = formatUsdAmount(amount);
  const paymentUrl = input.paymentUrl || `${base}/portal/login`;
  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>Pago de configuración inicial</title></head>
<body style="margin:0;padding:0;background-color:#070B12;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#070B12;">
    <tr><td align="center" style="padding:36px 14px;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px;margin:0 auto;background:#0F1722;border:1px solid rgba(201,153,96,0.25);border-radius:18px;overflow:hidden;">
        <tr><td style="background:linear-gradient(135deg,#0A151F 0%,#16263A 100%);padding:28px;text-align:center;">
          <div style="font-size:10px;letter-spacing:3px;text-transform:uppercase;color:rgba(201,153,96,0.85);margin-bottom:8px;">PANDORA'S · SIGUIENTE PASO</div>
          <div style="font-size:23px;font-weight:700;color:#ffffff;">Pago de configuración inicial</div>
          <div style="font-size:13px;color:rgba(255,255,255,0.55);margin-top:6px;">${escapeHtml(company)}</div>
        </td></tr>
        <tr><td style="padding:28px 30px 30px;">
          <p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:rgba(255,255,255,0.82);">
            Hola <strong style="color:#ffffff;">${escapeHtml(firstName)}</strong>,<br/><br/>
            Tu propuesta quedó firmada. Para arrancar la implementación del piloto de 90 días, deja listo el pago de la
            <strong style="color:#ffffff;">configuración inicial (${amountLabel})</strong> desde el enlace seguro.
          </p>
          <div style="margin:0 0 18px;padding:16px 18px;background:rgba(201,153,96,0.08);border:1px solid rgba(201,153,96,0.3);border-radius:12px;text-align:center;">
            <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#C99960;margin-bottom:8px;">Configuración inicial</div>
            <div style="font-size:28px;font-weight:700;color:#ffffff;margin-bottom:12px;">${amountLabel}</div>
            <a href="${paymentUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#C99960;color:#081018;text-decoration:none;font-size:14px;font-weight:700;padding:12px 26px;border-radius:10px;">Pagar configuración inicial (${amountLabel}) →</a>
          </div>
          <p style="margin:0 0 14px;font-size:13px;line-height:1.7;color:rgba(255,255,255,0.68);">
            El enlace admite los métodos habilitados de pago (transferencia bancaria o cripto). El equipo confirma el pago y coordina el kickoff de la semana 1.
            La operación mensual (USD 1,800/mes) se factura por adelantado.
          </p>
          <p style="margin:0;font-size:12px;color:rgba(255,255,255,0.42);text-align:center;line-height:1.6;">
            ¿Dudas con el pago? Responde este correo y te apoyamos.<br/>
            Pandora's Group · Cliente · Documento confidencial
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
  return {
    subject: `Pago de configuración inicial (${amountLabel}) · ${company}`,
    html,
  };
}

export async function sendClientSetupPaymentEmail(input: {
  recipientEmail: string;
  recipientName?: string | null;
  company?: string | null;
  dealPublicId?: string | null;
  clientId?: string | null;
  paymentUrl: string;
  amountUsd?: number;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const rendered = renderClientSetupPaymentEmail({
    dealPublicId: input.dealPublicId ?? "",
    clientId: input.clientId ?? null,
    recipientEmail: input.recipientEmail,
    recipientName: input.recipientName,
    company: input.company,
    paymentUrl: input.paymentUrl,
    amountUsd: input.amountUsd,
  });
  return sendEmail({
    to: input.recipientEmail,
    from: FROM,
    subject: rendered.subject,
    html: rendered.html,
    tags: [
      { name: "flow", value: "client_onboarding" },
      { name: "step", value: "setup_payment" },
    ],
  });
}

export function renderClientTransferPendingEmail(
  input: ClientOnboardingInput & { amountUsd?: number; reference?: string | null },
): { subject: string; html: string } {
  const firstName = firstNameOf(input.recipientName, "equipo");
  const company = input.company || "tu organización";
  const amount = Number(input.amountUsd ?? SETUP_CONFIGURATION_AMOUNT_USD);
  const amountLabel = formatUsdAmount(amount);
  const ref = input.reference ? ` Referencia: ${escapeHtml(input.reference)}.` : "";
  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>Transferencia recibida · esperando confirmación</title></head>
<body style="margin:0;padding:0;background-color:#070B12;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#070B12;">
    <tr><td align="center" style="padding:36px 14px;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px;margin:0 auto;background:#0F1722;border:1px solid rgba(201,153,96,0.25);border-radius:18px;overflow:hidden;">
        <tr><td style="background:linear-gradient(135deg,#0A151F 0%,#16263A 100%);padding:28px;text-align:center;">
          <div style="font-size:10px;letter-spacing:3px;text-transform:uppercase;color:rgba(201,153,96,0.85);margin-bottom:8px;">PANDORA'S · PAGO EN CONFIRMACIÓN</div>
          <div style="font-size:23px;font-weight:700;color:#ffffff;">Transferencia reportada</div>
          <div style="font-size:13px;color:rgba(255,255,255,0.55);margin-top:6px;">${escapeHtml(company)}</div>
        </td></tr>
        <tr><td style="padding:28px 30px 30px;">
          <p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:rgba(255,255,255,0.82);">
            Hola <strong style="color:#ffffff;">${escapeHtml(firstName)}</strong>,<br/><br/>
            Recibimos tu aviso de transferencia bancaria por la configuración inicial (${amountLabel}).${ref}
            Tu pago quedó como <strong style="color:#fbbf24;">esperando confirmación</strong>: el equipo verifica la recepción y te avisamos en cuanto quede aprobada.
          </p>
          <div style="margin:0 0 18px;padding:14px 16px;background:rgba(251,191,36,0.05);border:1px solid rgba(251,191,36,0.25);border-radius:10px;font-size:13px;line-height:1.7;color:rgba(255,255,255,0.72);">
            Mientras confirmamos, tu bienvenida y tu proceso de onboarding siguen activos. No necesitas volver a reportar la transferencia.
          </div>
          <p style="margin:0;font-size:12px;color:rgba(255,255,255,0.42);text-align:center;line-height:1.6;">
            ¿Dudas? Responde este correo y te apoyamos.<br/>
            Pandora's Group · Cliente · Documento confidencial
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
  return {
    subject: `Transferencia recibida · esperando confirmación (${amountLabel}) · ${company}`,
    html,
  };
}

export async function sendClientTransferPendingEmail(input: {
  recipientEmail: string;
  recipientName?: string | null;
  company?: string | null;
  dealPublicId?: string | null;
  clientId?: string | null;
  amountUsd?: number;
  reference?: string | null;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const rendered = renderClientTransferPendingEmail({
    dealPublicId: input.dealPublicId ?? "",
    clientId: input.clientId ?? null,
    recipientEmail: input.recipientEmail,
    recipientName: input.recipientName,
    company: input.company,
    amountUsd: input.amountUsd,
    reference: input.reference,
  });
  return sendEmail({
    to: input.recipientEmail,
    from: FROM,
    subject: rendered.subject,
    html: rendered.html,
    tags: [
      { name: "flow", value: "client_onboarding" },
      { name: "step", value: "payment_pending_confirmation" },
    ],
  });
}

export function renderClientPaymentConfirmedEmail(
  input: ClientOnboardingInput & { amountUsd?: number; method?: string | null },
): { subject: string; html: string } {
  const base = appBaseUrl();
  const firstName = firstNameOf(input.recipientName, "equipo");
  const company = input.company || "tu organización";
  const amount = Number(input.amountUsd ?? SETUP_CONFIGURATION_AMOUNT_USD);
  const amountLabel = formatUsdAmount(amount);
  const onboardingUrl = clientOnboardingLink(input);
  const methodLabel = input.method === "wire" ? "Transferencia bancaria" : "Pago cripto";
  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>Pago confirmado</title></head>
<body style="margin:0;padding:0;background-color:#070B12;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#070B12;">
    <tr><td align="center" style="padding:36px 14px;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px;margin:0 auto;background:#0F1722;border:1px solid rgba(201,153,96,0.25);border-radius:18px;overflow:hidden;">
        <tr><td style="background:linear-gradient(135deg,#0A151F 0%,#16263A 100%);padding:28px;text-align:center;">
          <div style="font-size:10px;letter-spacing:3px;text-transform:uppercase;color:rgba(201,153,96,0.85);margin-bottom:8px;">PANDORA'S · PAGO CONFIRMADO</div>
          <div style="font-size:23px;font-weight:700;color:#ffffff;">Configuración inicial confirmada</div>
          <div style="font-size:13px;color:rgba(255,255,255,0.55);margin-top:6px;">${escapeHtml(company)}</div>
        </td></tr>
        <tr><td style="padding:28px 30px 30px;">
          <p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:rgba(255,255,255,0.82);">
            Hola <strong style="color:#ffffff;">${escapeHtml(firstName)}</strong>,<br/><br/>
            Confirmamos la recepción de tu pago de la <strong style="color:#ffffff;">configuración inicial (${amountLabel})</strong> por <strong style="color:#ffffff;">${methodLabel}</strong>.
            Tu lugar queda confirmado y el flujo de bienvenida y onboarding continúa.
          </p>
          <div style="margin:0 0 18px;padding:16px 18px;background:rgba(132,204,22,0.06);border:1px solid rgba(132,204,22,0.25);border-radius:12px;font-size:13px;line-height:1.75;color:rgba(255,255,255,0.76);">
            <strong style="color:#bef264;">Siguientes pasos</strong><br/>
            · Completa el cuestionario de onboarding con tus datos legales, inventario, precios y accesos.<br/>
            · Al enviarlo, aprovisionamos tu espacio con Hermes + Growth OS + Media Co y te enviamos acceso al portal.<br/>
            · Coordinamos el kickoff de la semana 1 y el reporte semanal.
          </div>
          <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">
            <tr><td align="center">
              <a href="${onboardingUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:linear-gradient(135deg,#C99960,#E9C58F);color:#081018;text-decoration:none;font-size:14px;font-weight:700;padding:12px 26px;border-radius:10px;">${onboardingUrl.includes("/client-onboarding/") ? "Completar mi alta en línea →" : "Iniciar mi onboarding →"}</a>
            </td></tr>
          </table>
          <p style="margin:0;font-size:12px;color:rgba(255,255,255,0.42);text-align:center;line-height:1.6;">
            Conserva este correo como constancia de pago.<br/>
            Pandora's Group · Cliente · Documento confidencial
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
  return {
    subject: `Pago confirmado (${amountLabel}) · ${company}`,
    html,
  };
}

export async function sendClientPaymentConfirmedEmail(input: {
  recipientEmail: string;
  recipientName?: string | null;
  company?: string | null;
  dealPublicId?: string | null;
  clientId?: string | null;
  amountUsd?: number;
  method?: string | null;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const rendered = renderClientPaymentConfirmedEmail({
    dealPublicId: input.dealPublicId ?? "",
    clientId: input.clientId ?? null,
    recipientEmail: input.recipientEmail,
    recipientName: input.recipientName,
    company: input.company,
    amountUsd: input.amountUsd,
    method: input.method ?? null,
  });
  return sendEmail({
    to: input.recipientEmail,
    from: FROM,
    subject: rendered.subject,
    html: rendered.html,
    tags: [
      { name: "flow", value: "client_onboarding" },
      { name: "step", value: "payment_confirmed" },
    ],
  });
}

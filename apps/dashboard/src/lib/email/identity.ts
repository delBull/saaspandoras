/**
 * ✉️ Identidad de envío por tenant — nivel A (sin DNS)
 *
 * Resuelve **desde qué dirección** sale el correo de una organización. Hoy sólo
 * se permite un alias sobre un dominio ya verificado en Resend
 * (`snarai@pandoras.finance`): cero DNS, cero costo.
 *
 * Reglas:
 *  - El dominio debe estar en la lista autorizada (`EMAIL_AUTHORIZED_DOMAINS`,
 *    por defecto el del remitente de plataforma). Un tenant no puede inventarse
 *    un dominio ni heredar el de otro.
 *  - Si la configuración falta o es inválida, se cae al remitente de plataforma
 *    y se marca `NOT_CONFIGURED`. Nunca se envía "como si" estuviera verificado.
 *  - Un fallo de base de datos no se convierte en un remitente inventado.
 */
import { db } from '@saasfly/db';
import { projects } from '@saasfly/db/schema';
import { eq } from '@saasfly/db-core';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';

export type EmailIdentityStatus = 'VERIFIED' | 'NOT_CONFIGURED';
export type EmailIdentitySource = 'tenant' | 'platform';

export interface EmailIdentity {
  /** Cabecera `From` completa, p. ej. `S'Narai <snarai@pandoras.finance>`. */
  from: string;
  /** Dirección sin nombre: `snarai@pandoras.finance`. */
  address: string;
  fromName: string | null;
  replyTo: string | null;
  domain: string;
  source: EmailIdentitySource;
  status: EmailIdentityStatus;
  note?: string;
}

export interface EmailIdentityConfig {
  fromName?: unknown;
  fromLocal?: unknown;
  domain?: unknown;
  replyTo?: unknown;
}

const FALLBACK_FROM = (process.env.RESEND_FROM_EMAIL || 'noreply@pandoras.finance').trim();
const LOCAL_RE = /^[a-z0-9._%+-]+$/i;
const DOMAIN_RE = /^[a-z0-9.-]+\.[a-z]{2,}$/i;

function parseAddress(value: string): { local: string; domain: string } | null {
  const text = String(value || '').trim();
  const at = text.lastIndexOf('@');
  if (at <= 0 || at === text.length - 1) return null;
  const local = text.slice(0, at);
  const domain = text.slice(at + 1).toLowerCase();
  if (!LOCAL_RE.test(local) || !DOMAIN_RE.test(domain)) return null;
  return { local, domain };
}

const FALLBACK_PARSED = parseAddress(FALLBACK_FROM) ?? {
  local: 'noreply',
  domain: 'pandoras.finance',
};

/** Dominios con los que se permite enviar. El de plataforma siempre está. */
export function authorizedDomains(): Set<string> {
  const raw = process.env.EMAIL_AUTHORIZED_DOMAINS || '';
  const list = raw
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return new Set([FALLBACK_PARSED.domain, ...list]);
}

export function platformIdentity(note?: string): EmailIdentity {
  return {
    from: FALLBACK_FROM,
    address: FALLBACK_FROM,
    fromName: null,
    replyTo: null,
    domain: FALLBACK_PARSED.domain,
    source: 'platform',
    status: 'NOT_CONFIGURED',
    ...(note ? { note } : {}),
  };
}

function cleanName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.replace(/[\r\n"<>]/g, ' ').trim().slice(0, 120);
  return text || null;
}

/** Construye la identidad a partir de la configuración del tenant. */
export function buildEmailIdentity(config: unknown): EmailIdentity {
  const cfg = (config ?? {}) as EmailIdentityConfig;
  const local = String(cfg.fromLocal ?? '').trim();
  const domain = String(cfg.domain ?? '').trim().toLowerCase();

  if (!local || !domain) {
    return platformIdentity('emailIdentity incompleto: falta fromLocal o domain');
  }
  if (!LOCAL_RE.test(local)) {
    return platformIdentity('emailIdentity inválido: fromLocal no es una parte local válida');
  }
  if (!DOMAIN_RE.test(domain)) {
    return platformIdentity('emailIdentity inválido: domain no es un dominio válido');
  }
  if (!authorizedDomains().has(domain)) {
    // Un dominio no autorizado no se usa ni se "prueba": se degrada y se dice.
    return platformIdentity(`dominio no autorizado para envío: ${domain}`);
  }

  const address = `${local}@${domain}`;
  const fromName = cleanName(cfg.fromName);
  const replyToRaw = typeof cfg.replyTo === 'string' ? cfg.replyTo.trim() : '';
  const replyTo = replyToRaw && parseAddress(replyToRaw) ? replyToRaw : null;

  return {
    from: fromName ? `${fromName} <${address}>` : address,
    address,
    fromName,
    replyTo,
    domain,
    source: 'tenant',
    status: 'VERIFIED',
  };
}

/**
 * Identidad de envío de una organización. Lee primero `tenantRuntimeConfig`
 * (config canónica de runtime) y cae a `extraConfig` por compatibilidad.
 */
export async function resolveEmailIdentity(orgId: string | null | undefined): Promise<EmailIdentity> {
  const slug = normalizeOrgSlug(orgId);

  try {
    const [row] = await db
      .select({
        tenantRuntimeConfig: projects.tenantRuntimeConfig,
        extraConfig: projects.extraConfig,
      })
      .from(projects)
      .where(eq(projects.slug, slug))
      .limit(1);

    if (!row) return platformIdentity(`sin proyecto para el tenant ${slug}`);

    const runtime = (row.tenantRuntimeConfig as any)?.emailIdentity;
    const extra = (row.extraConfig as any)?.emailIdentity;
    const config = runtime ?? extra;
    if (!config) return platformIdentity(`tenant sin emailIdentity configurado: ${slug}`);

    return buildEmailIdentity(config);
  } catch (error) {
    console.error(
      `[email-identity] no se pudo resolver la identidad de "${slug}":`,
      error instanceof Error ? error.message : error,
    );
    return platformIdentity('no se pudo leer la configuración del tenant');
  }
}

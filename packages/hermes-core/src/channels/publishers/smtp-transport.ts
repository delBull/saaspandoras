/**
 * 📮 Transporte SMTP mínimo para canales Newsletter del tenant.
 *
 * Sin dependencias externas: `node:net` + `node:tls`. Soporta:
 *  - SMTPS (secure=true, p. ej. puerto 465) y STARTTLS obligatorio (587/25).
 *  - AUTH PLAIN o AUTH LOGIN (según lo que anuncie el servidor).
 *  - Verificación de conexión/autenticación sin enviar correo.
 *  - Envío individual por destinatario (sin exponer la lista en `To:`).
 *  - Bloqueo SSRF: el host debe resolver a IP pública (salvo opción explícita
 *    para pruebas locales, nunca usada por el portal).
 */

import net from 'node:net';
import tls from 'node:tls';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';

export type SmtpErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_CREDENTIALS'
  | 'PROVIDER_UNAVAILABLE'
  | 'SMTP_SECURITY_ERROR'
  | 'PROVIDER_PAYLOAD_INVALID';

export class SmtpTransportError extends Error {
  constructor(public readonly code: SmtpErrorCode, message: string) {
    super(message);
    this.name = 'SmtpTransportError';
  }
}

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  username?: string;
  password?: string;
  fromEmail?: string;
  fromName?: string;
}

export interface SmtpTransportOptions {
  timeoutMs?: number;
  /** Sólo para pruebas locales contra un servidor SMTP falso. */
  allowPrivateHost?: boolean;
  allowInsecure?: boolean;
}

export interface SmtpOutboundMessage {
  from: string;
  to: string;
  subject: string;
  html?: string;
  text?: string;
  headers?: Record<string, string>;
}

const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
const HOST_RE = /^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?$/i;

function isPrivateIp(address: string): boolean {
  const addr = address.trim().toLowerCase();
  if (net.isIPv4(addr)) {
    const parts = addr.split('.').map((part) => Number(part));
    const a = parts[0] ?? -1;
    const b = parts[1] ?? -1;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true; // link-local / metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    return false;
  }
  if (net.isIPv6(addr)) {
    if (addr === '::1' || addr === '::') return true;
    if (addr.startsWith('fc') || addr.startsWith('fd')) return true; // ULA
    if (addr.startsWith('fe8') || addr.startsWith('fe9') || addr.startsWith('fea') || addr.startsWith('feb')) {
      return true; // link-local
    }
    const mapped = addr.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIp(mapped[1]!);
    return false;
  }
  return false;
}

export function isSmtpCredentials(credentials: Record<string, unknown> | null | undefined): boolean {
  if (!credentials || typeof credentials !== 'object') return false;
  if (String(credentials.provider || '').toLowerCase() === 'smtp') return true;
  return typeof credentials.host === 'string' && credentials.host.trim().length > 0;
}

export function normalizeSmtpConfig(credentials: Record<string, unknown>): SmtpConfig {
  const host = String(credentials.host ?? '').trim().toLowerCase();
  if (!host || !HOST_RE.test(host) || host.includes('..')) {
    throw new SmtpTransportError('VALIDATION_ERROR', 'Host SMTP inválido.');
  }
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new SmtpTransportError('VALIDATION_ERROR', 'Host SMTP no permitido (red interna).');
  }
  const rawPort = typeof credentials.port === 'number' ? credentials.port : Number(String(credentials.port ?? '').trim());
  if (!Number.isInteger(rawPort) || rawPort < 1 || rawPort > 65535) {
    throw new SmtpTransportError('VALIDATION_ERROR', 'Puerto SMTP inválido (1-65535).');
  }
  const secureRaw = credentials.secure;
  const secure =
    secureRaw === true ||
    String(secureRaw ?? '').toLowerCase() === 'true' ||
    String(secureRaw ?? '') === '1' ||
    (secureRaw === undefined && rawPort === 465);

  const username = String(credentials.username ?? '').trim();
  const password = String(credentials.password ?? '');
  if (username.length > 255 || password.length > 1024) {
    throw new SmtpTransportError('VALIDATION_ERROR', 'Credenciales SMTP inválidas.');
  }
  if (username && !password) {
    throw new SmtpTransportError('VALIDATION_ERROR', 'La contraseña SMTP es obligatoria.');
  }
  if (password && !username) {
    throw new SmtpTransportError('VALIDATION_ERROR', 'El usuario SMTP es obligatorio.');
  }

  const fromEmail = String(credentials.fromEmail ?? '').trim();
  if (fromEmail && !EMAIL_RE.test(fromEmail)) {
    throw new SmtpTransportError('VALIDATION_ERROR', 'fromEmail SMTP inválido.');
  }
  const fromName = String(credentials.fromName ?? '').replace(/[\r\n<>]/g, ' ').trim().slice(0, 120);

  return {
    host,
    port: rawPort,
    secure,
    ...(username ? { username } : {}),
    ...(password ? { password } : {}),
    ...(fromEmail ? { fromEmail } : {}),
    ...(fromName ? { fromName } : {}),
  };
}

export async function assertSafeSmtpHost(config: SmtpConfig, options: SmtpTransportOptions = {}): Promise<void> {
  if (options.allowPrivateHost) return;
  if (isPrivateIp(config.host)) {
    throw new SmtpTransportError('VALIDATION_ERROR', 'Host SMTP no permitido (red privada).');
  }
  if (net.isIP(config.host)) return;
  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await dns.lookup(config.host, { all: true, verbatim: true });
  } catch {
    throw new SmtpTransportError('PROVIDER_UNAVAILABLE', 'No se pudo resolver el host SMTP.');
  }
  if (!addresses.length) {
    throw new SmtpTransportError('PROVIDER_UNAVAILABLE', 'El host SMTP no resolvió direcciones.');
  }
  for (const entry of addresses) {
    if (isPrivateIp(entry.address)) {
      throw new SmtpTransportError('VALIDATION_ERROR', 'Host SMTP no permitido (resuelve a red privada).');
    }
  }
}

class ReplyReader {
  private buffer = '';
  private pending: Array<{
    resolve: (reply: { code: number; lines: string[] }) => void;
    reject: (error: Error) => void;
    timer: NodeJS.Timeout;
  }> = [];
  private failure: Error | null = null;

  constructor(private socket: net.Socket | tls.TLSSocket) {
    socket.on('data', (chunk: Buffer) => {
      this.buffer += chunk.toString('utf8');
      this.pump();
    });
    socket.on('error', (err: Error) => this.fail(err));
    socket.on('close', () => this.fail(new SmtpTransportError('PROVIDER_UNAVAILABLE', 'Conexión SMTP cerrada.')));
  }

  detach(): void {
    this.socket.removeAllListeners('data');
    this.socket.removeAllListeners('error');
    this.socket.removeAllListeners('close');
  }

  private fail(error: Error): void {
    if (!this.failure) this.failure = error;
    for (const waiter of this.pending.splice(0)) {
      clearTimeout(waiter.timer);
      waiter.reject(error);
    }
  }

  private parseReply(): { code: number; lines: string[] } | null {
    let start = 0;
    const lines: string[] = [];
    while (true) {
      const end = this.buffer.indexOf('\r\n', start);
      if (end === -1) return null;
      const line = this.buffer.slice(start, end);
      start = end + 2;
      lines.push(line);
      if (line.length === 3 || line[3] === ' ') {
        this.buffer = this.buffer.slice(start);
        return { code: Number(line.slice(0, 3)), lines };
      }
    }
  }

  private pump(): void {
    while (this.pending.length > 0) {
      const parsed = this.parseReply();
      if (!parsed) return;
      const waiter = this.pending.shift()!;
      clearTimeout(waiter.timer);
      waiter.resolve(parsed);
    }
  }

  readReply(timeoutMs: number): Promise<{ code: number; lines: string[] }> {
    if (this.failure) return Promise.reject(this.failure);
    const parsed = this.parseReply();
    if (parsed) return Promise.resolve(parsed);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.pending.findIndex((item) => item.timer === timer);
        if (idx >= 0) this.pending.splice(idx, 1);
        reject(new SmtpTransportError('PROVIDER_UNAVAILABLE', 'Tiempo de espera agotado con el servidor SMTP.'));
      }, timeoutMs);
      this.pending.push({ resolve, reject, timer });
    });
  }
}

function parseCapabilities(lines: string[]): Set<string> {
  const set = new Set<string>();
  for (const line of lines.slice(1)) {
    const text = line.slice(4).trim().toUpperCase();
    if (!text) continue;
    set.add(text);
    const [first] = text.split(/\s+/);
    if (first) set.add(first);
  }
  return set;
}

function formatFromHeader(email: string, name?: string): string {
  if (!name) return email;
  return `=?UTF-8?B?${Buffer.from(name, 'utf8').toString('base64')}?= <${email}>`;
}

function wrapBase64(value: string): string {
  const encoded = Buffer.from(value, 'utf8').toString('base64');
  return encoded.replace(/.{1,76}/g, '$&\r\n').trimEnd();
}

export function buildSmtpMimeMessage(input: {
  from: string;
  fromName?: string;
  to: string;
  subject: string;
  html?: string;
  text?: string;
  headers?: Record<string, string>;
  messageId?: string;
}): string {
  if (!EMAIL_RE.test(input.from)) {
    throw new SmtpTransportError('VALIDATION_ERROR', 'Remitente SMTP inválido.');
  }
  if (!EMAIL_RE.test(input.to)) {
    throw new SmtpTransportError('VALIDATION_ERROR', 'Destinatario SMTP inválido.');
  }
  const subject = input.subject.replace(/[\r\n]+/g, ' ').trim().slice(0, 240);
  if (!subject) {
    throw new SmtpTransportError('VALIDATION_ERROR', 'Asunto SMTP vacío.');
  }
  const domain = input.from.split('@')[1] || 'localhost';
  const messageId = input.messageId ?? `<${crypto.randomUUID()}@${domain}>`;
  const boundary = `=_pandoras_${crypto.randomBytes(12).toString('hex')}`;
  const text = input.text ?? '';
  const html = input.html ?? text.replace(/\n/g, '<br/>');

  const extraHeaders = Object.entries(input.headers ?? {})
    .filter(([key, value]) => /^[A-Za-z0-9-]+$/.test(key) && !/[\r\n]/.test(String(value)))
    .map(([key, value]) => `${key}: ${String(value).slice(0, 900)}`);

  const headers = [
    `From: ${formatFromHeader(input.from, input.fromName)}`,
    `To: ${input.to}`,
    `Subject: =?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: ${messageId}`,
    'MIME-Version: 1.0',
    ...extraHeaders,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];

  const body = [
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(text || html.replace(/<[^>]+>/g, ' ')),
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(html),
    `--${boundary}--`,
    '',
  ];

  return `${headers.join('\r\n')}\r\n${body.join('\r\n')}`;
}

interface SmtpSession {
  socket: net.Socket | tls.TLSSocket;
  reader: ReplyReader;
  capabilities: Set<string>;
}

function socketHostForTls(host: string): string | undefined {
  return net.isIP(host) ? undefined : host;
}

async function connectSession(config: SmtpConfig, options: SmtpTransportOptions): Promise<SmtpSession> {
  const timeoutMs = options.timeoutMs ?? 8000;
  await assertSafeSmtpHost(config, options);

  const createSocket = (): Promise<net.Socket | tls.TLSSocket> =>
    new Promise((resolve, reject) => {
      let settled = false;
      const fail = (err: Error) => {
        if (settled) return;
        settled = true;
        reject(err);
      };
      const socket = config.secure
        ? tls.connect({
            host: config.host,
            port: config.port,
            servername: socketHostForTls(config.host),
            rejectUnauthorized: true,
          })
        : net.connect({ host: config.host, port: config.port });
      socket.setTimeout(timeoutMs, () => {
        socket.destroy();
        fail(new SmtpTransportError('PROVIDER_UNAVAILABLE', 'Tiempo de espera agotado al conectar SMTP.'));
      });
      socket.once('error', (err: Error) => {
        socket.destroy();
        fail(new SmtpTransportError('PROVIDER_UNAVAILABLE', `No se pudo conectar al SMTP: ${err.message}`));
      });
      socket.once(config.secure ? 'secureConnect' : 'connect', () => {
        if (settled) return;
        settled = true;
        socket.setTimeout(0);
        resolve(socket);
      });
    });

  let socket = await createSocket();
  let reader = new ReplyReader(socket);
  const greeting = await reader.readReply(timeoutMs);
  if (greeting.code !== 220) {
    reader.detach();
    socket.destroy();
    throw new SmtpTransportError('PROVIDER_UNAVAILABLE', `Saludo SMTP rechazado (${greeting.code}).`);
  }

  const ehlo = async (): Promise<Set<string>> => {
    socket.write(`EHLO pandoras.finance\r\n`);
    const reply = await reader.readReply(timeoutMs);
    if (reply.code !== 250) {
      throw new SmtpTransportError('PROVIDER_UNAVAILABLE', `EHLO rechazado (${reply.code}).`);
    }
    return parseCapabilities(reply.lines);
  };

  let capabilities = await ehlo();

  if (!config.secure) {
    const supportsStartTls = capabilities.has('STARTTLS');
    if (supportsStartTls) {
      socket.write('STARTTLS\r\n');
      const startTlsReply = await reader.readReply(timeoutMs);
      if (startTlsReply.code !== 220) {
        throw new SmtpTransportError('PROVIDER_UNAVAILABLE', `STARTTLS rechazado (${startTlsReply.code}).`);
      }
      reader.detach();
      const plainSocket = socket;
      socket = await new Promise<tls.TLSSocket>((resolve, reject) => {
        const secured = tls.connect({
          socket: plainSocket,
          servername: socketHostForTls(config.host),
          rejectUnauthorized: true,
        });
        secured.setTimeout(timeoutMs, () => {
          secured.destroy();
          reject(new SmtpTransportError('PROVIDER_UNAVAILABLE', 'Tiempo de espera agotado en STARTTLS.'));
        });
        secured.once('secureConnect', () => {
          secured.setTimeout(0);
          resolve(secured);
        });
        secured.once('error', (err: Error) => {
          reject(new SmtpTransportError('SMTP_SECURITY_ERROR', `STARTTLS falló: ${err.message}`));
        });
      });
      reader = new ReplyReader(socket);
      capabilities = await ehlo();
    } else if (!options.allowInsecure) {
      reader.detach();
      socket.destroy();
      throw new SmtpTransportError(
        'SMTP_SECURITY_ERROR',
        'El servidor SMTP no ofrece STARTTLS; conexión sin cifrar rechazada.',
      );
    }
  }

  if (config.username || config.password) {
    if (!config.username || !config.password) {
      reader.detach();
      socket.destroy();
      throw new SmtpTransportError('VALIDATION_ERROR', 'Usuario y contraseña SMTP son obligatorios.');
    }
    const authLine = Array.from(capabilities).find((cap) => cap.startsWith('AUTH')) ?? '';
    const mechanisms = new Set(
      (Array.from(capabilities)
        .filter((cap) => cap.startsWith('AUTH'))
        .join(' ')
        .split(/\s+/)
        .slice(1)) as string[],
    );
    if (!mechanisms.size) {
      reader.detach();
      socket.destroy();
      throw new SmtpTransportError('INVALID_CREDENTIALS', 'El servidor SMTP no ofrece AUTH.');
    }
    let authenticated = false;
    if (mechanisms.has('PLAIN')) {
      const token = Buffer.from(`\0${config.username}\0${config.password}`, 'utf8').toString('base64');
      socket.write(`AUTH PLAIN ${token}\r\n`);
      const reply = await reader.readReply(timeoutMs);
      if (reply.code === 235) authenticated = true;
      else if (reply.code >= 500) {
        reader.detach();
        socket.destroy();
        throw new SmtpTransportError('INVALID_CREDENTIALS', 'Credenciales SMTP rechazadas.');
      }
    }
    if (!authenticated && (mechanisms.has('LOGIN') || !mechanisms.has('PLAIN'))) {
      socket.write('AUTH LOGIN\r\n');
      const loginPrompt = await reader.readReply(timeoutMs);
      if (loginPrompt.code !== 334) {
        reader.detach();
        socket.destroy();
        throw new SmtpTransportError('INVALID_CREDENTIALS', 'AUTH LOGIN rechazado por el servidor SMTP.');
      }
      socket.write(`${Buffer.from(config.username, 'utf8').toString('base64')}\r\n`);
      const userReply = await reader.readReply(timeoutMs);
      if (userReply.code !== 334) {
        reader.detach();
        socket.destroy();
        throw new SmtpTransportError('INVALID_CREDENTIALS', 'Usuario SMTP rechazado.');
      }
      socket.write(`${Buffer.from(config.password, 'utf8').toString('base64')}\r\n`);
      const passReply = await reader.readReply(timeoutMs);
      if (passReply.code !== 235) {
        reader.detach();
        socket.destroy();
        throw new SmtpTransportError('INVALID_CREDENTIALS', 'Credenciales SMTP rechazadas.');
      }
    }
    if (!authenticated && authLine) {
      // Si PLAIN se anunció pero devolvió un 4xx, se intenta LOGIN; si no, falla.
      if (!mechanisms.has('LOGIN')) {
        reader.detach();
        socket.destroy();
        throw new SmtpTransportError('INVALID_CREDENTIALS', 'No se pudo autenticar contra el servidor SMTP.');
      }
    }
  }

  return { socket, reader, capabilities };
}

async function closeSession(session: SmtpSession, timeoutMs: number): Promise<void> {
  try {
    session.socket.write('QUIT\r\n');
    await session.reader.readReply(Math.min(timeoutMs, 2000)).catch(() => undefined);
  } finally {
    session.reader.detach();
    session.socket.destroy();
  }
}

/** Verifica conexión, TLS y AUTH contra el servidor SMTP sin enviar correo. */
export async function verifySmtpConnection(
  rawConfig: SmtpConfig | Record<string, unknown>,
  options: SmtpTransportOptions = {},
): Promise<void> {
  const config = normalizeSmtpConfig(rawConfig as Record<string, unknown>);
  const timeoutMs = options.timeoutMs ?? 8000;
  let session: SmtpSession | null = null;
  try {
    session = await connectSession(config, options);
    await closeSession(session, timeoutMs);
    session = null;
  } catch (error) {
    if (session) {
      session.reader.detach();
      session.socket.destroy();
    }
    if (error instanceof SmtpTransportError) throw error;
    throw new SmtpTransportError('PROVIDER_UNAVAILABLE', error instanceof Error ? error.message : 'SMTP error');
  }
}

/**
 * Envía mensajes individuales reutilizando una sola conexión autenticada.
 * Devuelve los Message-ID generados en el mismo orden de `messages`.
 */
export async function sendSmtpMessages(
  rawConfig: SmtpConfig | Record<string, unknown>,
  messages: SmtpOutboundMessage[],
  options: SmtpTransportOptions = {},
): Promise<{ messageIds: string[] }> {
  const config = normalizeSmtpConfig(rawConfig as Record<string, unknown>);
  if (!messages.length) {
    throw new SmtpTransportError('PROVIDER_PAYLOAD_INVALID', 'Sin destinatarios SMTP.');
  }
  const timeoutMs = options.timeoutMs ?? 10000;
  const fromEmail = config.fromEmail || '';
  if (!fromEmail || !EMAIL_RE.test(fromEmail)) {
    throw new SmtpTransportError('VALIDATION_ERROR', 'fromEmail SMTP es obligatorio.');
  }
  const domain = fromEmail.split('@')[1] || 'localhost';
  let session: SmtpSession | null = null;
  const messageIds: string[] = [];

  try {
    session = await connectSession(config, options);
    for (const message of messages) {
      if (!EMAIL_RE.test(message.to)) {
        throw new SmtpTransportError('PROVIDER_PAYLOAD_INVALID', 'Destinatario SMTP inválido.');
      }
      const messageId = `<${crypto.randomUUID()}@${domain}>`;
      const mime = buildSmtpMimeMessage({
        from: fromEmail,
        fromName: config.fromName,
        to: message.to,
        subject: message.subject,
        html: message.html,
        text: message.text,
        headers: message.headers,
        messageId,
      });

      session.socket.write(`MAIL FROM:<${fromEmail}>\r\n`);
      const mailReply = await session.reader.readReply(timeoutMs);
      if (mailReply.code !== 250) {
        throw new SmtpTransportError(
          mailReply.code >= 500 ? 'INVALID_CREDENTIALS' : 'PROVIDER_UNAVAILABLE',
          `MAIL FROM rechazado (${mailReply.code}).`,
        );
      }
      session.socket.write(`RCPT TO:<${message.to}>\r\n`);
      const rcptReply = await session.reader.readReply(timeoutMs);
      if (rcptReply.code !== 250 && rcptReply.code !== 251) {
        throw new SmtpTransportError(
          rcptReply.code >= 500 ? 'PROVIDER_PAYLOAD_INVALID' : 'PROVIDER_UNAVAILABLE',
          `RCPT TO rechazado (${rcptReply.code}).`,
        );
      }
      session.socket.write('DATA\r\n');
      const dataReply = await session.reader.readReply(timeoutMs);
      if (dataReply.code !== 354) {
        throw new SmtpTransportError('PROVIDER_UNAVAILABLE', `DATA rechazado (${dataReply.code}).`);
      }
      const dotStuffed = mime
        .replace(/\r?\n/g, '\r\n')
        .split('\r\n')
        .map((line) => (line.startsWith('.') ? `.${line}` : line))
        .join('\r\n');
      session.socket.write(`${dotStuffed}\r\n.\r\n`);
      const accepted = await session.reader.readReply(timeoutMs);
      if (accepted.code !== 250) {
        throw new SmtpTransportError(
          accepted.code >= 500 ? 'PROVIDER_PAYLOAD_INVALID' : 'PROVIDER_UNAVAILABLE',
          `Servidor SMTP rechazó el mensaje (${accepted.code}).`,
        );
      }
      messageIds.push(messageId);
    }
    await closeSession(session, timeoutMs);
    session = null;
    return { messageIds };
  } catch (error) {
    if (session) {
      session.reader.detach();
      session.socket.destroy();
    }
    if (error instanceof SmtpTransportError) throw error;
    throw new SmtpTransportError('PROVIDER_UNAVAILABLE', error instanceof Error ? error.message : 'SMTP error');
  }
}

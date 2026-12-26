import net from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import {
  SmtpTransportError,
  buildSmtpMimeMessage,
  sendSmtpMessages,
  verifySmtpConnection,
} from '../publishers/smtp-transport';

interface MockSmtpState {
  messages: string[];
  authAttempts: Array<{ user: string; pass: string }>;
}

function startMockSmtp(acceptPassword = 'secret'): Promise<{
  port: number;
  state: MockSmtpState;
  close: () => Promise<void>;
}> {
  const state: MockSmtpState = { messages: [], authAttempts: [] };
  const server = net.createServer((socket) => {
    let buffer = '';
    let inData = false;
    let dataLines: string[] = [];
    let pendingUser = '';
    socket.write('220 mock.smtp ESMTP\r\n');

    const handleLine = (line: string) => {
      if (inData) {
        if (line === '.') {
          inData = false;
          state.messages.push(dataLines.join('\r\n'));
          dataLines = [];
          socket.write('250 2.0.0 queued\r\n');
        } else {
          dataLines.push(line.startsWith('..') ? line.slice(1) : line);
        }
        return;
      }
      if (/^EHLO/i.test(line)) {
        socket.write('250-mock.smtp\r\n250-AUTH PLAIN LOGIN\r\n250 OK\r\n');
        return;
      }
      if (/^AUTH PLAIN (?<token>\S+)/i.test(line)) {
        const token = line.split(' ')[2] ?? '';
        const [, user = '', pass = ''] = Buffer.from(token, 'base64').toString('utf8').split('\0');
        state.authAttempts.push({ user, pass });
        if (pass === acceptPassword) socket.write('235 2.7.0 Authentication successful\r\n');
        else socket.write('535 5.7.8 Authentication credentials invalid\r\n');
        return;
      }
      if (/^AUTH LOGIN/i.test(line)) {
        socket.write('334 VXNlcm5hbWU6\r\n');
        return;
      }
      if (/^MAIL FROM:/i.test(line)) {
        socket.write('250 2.1.0 OK\r\n');
        return;
      }
      if (/^RCPT TO:/i.test(line)) {
        socket.write('250 2.1.5 OK\r\n');
        return;
      }
      if (/^DATA/i.test(line)) {
        inData = true;
        dataLines = [];
        socket.write('354 End data with <CR><LF>.<CR><LF>\r\n');
        return;
      }
      if (/^QUIT/i.test(line)) {
        socket.write('221 2.0.0 Bye\r\n');
        socket.end();
        return;
      }
      socket.write('250 OK\r\n');
    };

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      while (true) {
        const idx = buffer.indexOf('\r\n');
        if (idx === -1) break;
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        handleLine(line);
      }
    });
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      resolve({
        port,
        state,
        close: () =>
          new Promise<void>((done) => {
            server.close(() => done());
          }),
      });
    });
  });
}

const servers: Array<() => Promise<void>> = [];
afterEach(async () => {
  while (servers.length) {
    const close = servers.pop()!;
    await close();
  }
});

function localConfig(port: number, password = 'secret') {
  return {
    provider: 'smtp',
    host: '127.0.0.1',
    port,
    secure: false,
    username: 'news@snarai.mx',
    password,
    fromEmail: 'news@snarai.mx',
    fromName: "S'Narai",
  };
}

describe('SMTP newsletter transport', () => {
  it('bloquea hosts privados por defecto (anti-SSRF) y exige TLS salvo opción local', async () => {
    await expect(
      verifySmtpConnection({
        host: '127.0.0.1',
        port: 2525,
        secure: false,
        fromEmail: 'news@snarai.mx',
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    const mock = await startMockSmtp();
    servers.push(mock.close);
    await expect(
      verifySmtpConnection(localConfig(mock.port), { allowPrivateHost: true, timeoutMs: 3000 }),
    ).rejects.toMatchObject({ code: 'SMTP_SECURITY_ERROR' });
  });

  it('verifica handshake + AUTH PLAIN y rechaza credenciales inválidas con INVALID_CREDENTIALS', async () => {
    const mock = await startMockSmtp('secret');
    servers.push(mock.close);

    await expect(
      verifySmtpConnection(localConfig(mock.port, 'secret'), {
        allowPrivateHost: true,
        allowInsecure: true,
      }),
    ).resolves.toBeUndefined();
    expect(mock.state.authAttempts[0]).toEqual({ user: 'news@snarai.mx', pass: 'secret' });

    await expect(
      verifySmtpConnection(localConfig(mock.port, 'wrong'), {
        allowPrivateHost: true,
        allowInsecure: true,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
  });

  it('envía un mensaje individual por destinatario sin exponer la lista', async () => {
    const mock = await startMockSmtp('secret');
    servers.push(mock.close);

    const result = await sendSmtpMessages(
      localConfig(mock.port),
      [
        {
          from: 'news@snarai.mx',
          to: 'uno@example.com',
          subject: 'Post nuevo',
          html: '<p>Hola uno</p>',
          headers: {
            'List-Unsubscribe': '<https://dash.pandoras.finance/api/email/unsubscribe?c=1&t=2>',
          },
        },
        { from: 'news@snarai.mx', to: 'dos@example.com', subject: 'Post nuevo', html: '<p>Hola dos</p>' },
      ],
      { allowPrivateHost: true, allowInsecure: true },
    );

    expect(result.messageIds).toHaveLength(2);
    expect(mock.state.messages).toHaveLength(2);
    expect(mock.state.messages[0]).toContain('To: uno@example.com');
    expect(mock.state.messages[0]).not.toContain('dos@example.com');
    expect(mock.state.messages[1]).toContain('To: dos@example.com');
    expect(mock.state.messages[0]).toContain('Subject: =?UTF-8?B?');
    expect(mock.state.messages[0]).toContain('List-Unsubscribe: <https://dash.pandoras.finance/api/email/unsubscribe');
  });

  it('construye MIME válido y neutraliza inyección de cabeceras en asunto', () => {
    const mime = buildSmtpMimeMessage({
      from: 'news@snarai.mx',
      fromName: "S'Narai",
      to: 'uno@example.com',
      subject: 'Hola\r\nBcc: atacante@example.com',
      text: 'texto plano',
      html: '<p>html</p>',
      headers: { 'List-Unsubscribe': '<https://dash.pandoras.finance/api/email/unsubscribe?c=1&t=2>' },
    });
    expect(mime).toContain('To: uno@example.com');
    expect(mime).not.toMatch(/\r\nBcc:/);
    expect(mime).toContain('multipart/alternative');
    expect(mime).toContain('List-Unsubscribe:');

    expect(() =>
      buildSmtpMimeMessage({
        from: 'news@snarai.mx',
        to: 'bad\r\nBcc: x@y.com',
        subject: 'x',
        html: 'x',
      }),
    ).toThrow(SmtpTransportError);
  });
});

/**
 * 🧪 Claves de la cuota de magic link
 *
 * Lo que se protege aquí: el correo NUNCA se guarda en claro en la tabla de
 * límites (sólo su hash), y el hash es estable ante mayúsculas/espacios — si no,
 * "Juan@X.com" y "juan@x.com" tendrían cupos distintos y el límite sería eludible.
 */
import { describe, it, expect } from 'vitest';
import { emailLimitKey, ipLimitKey, MAGIC_LINK_EMAIL_DAILY_LIMIT, MAGIC_LINK_IP_DAILY_LIMIT } from '../magic-link-limiter';

describe('claves de cuota de magic link', () => {
  it('normaliza mayúsculas y espacios del correo', () => {
    expect(emailLimitKey('  Juan@Example.COM ')).toBe(emailLimitKey('juan@example.com'));
  });

  it('no expone el correo en claro', () => {
    const key = emailLimitKey('persona@dominio.com');
    expect(key.startsWith('email:')).toBe(true);
    expect(key).not.toContain('persona');
    expect(key).not.toContain('dominio');
    expect(key.length).toBeLessThanOrEqual(120);
  });

  it('correos distintos dan claves distintas', () => {
    expect(emailLimitKey('a@b.com')).not.toBe(emailLimitKey('c@d.com'));
  });

  it('la IP cae en un valor acotado y no vacío', () => {
    expect(ipLimitKey('')).toBe('ip:unknown');
    expect(ipLimitKey('203.0.113.7')).toBe('ip:203.0.113.7');
    expect(ipLimitKey('x'.repeat(300)).length).toBeLessThanOrEqual(120);
  });

  it('los límites son los acordados (3 por correo / 10 por IP al día)', () => {
    expect(MAGIC_LINK_EMAIL_DAILY_LIMIT).toBe(3);
    expect(MAGIC_LINK_IP_DAILY_LIMIT).toBe(10);
  });
});

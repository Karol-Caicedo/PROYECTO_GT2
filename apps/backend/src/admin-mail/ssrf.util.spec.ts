import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import {
  assertAllowedSmtpPort,
  assertNoHeaderInjection,
  isBlockedIp,
  resolveAndValidateSmtpHost,
} from './ssrf.util.js';

describe('ssrf.util', () => {
  it('bloquea direcciones privadas, loopback, link-local y metadatos IPv4/IPv6', () => {
    const blocked = [
      '127.0.0.1',
      '10.0.0.1',
      '172.16.5.4',
      '192.168.1.10',
      '169.254.169.254',
      '::1',
      'fc00::1',
      'fe80::1',
      '::ffff:127.0.0.1',
    ];
    for (const ip of blocked) {
      expect(isBlockedIp(ip)).toBe(true);
    }
    expect(isBlockedIp('142.250.190.109')).toBe(false);
  });

  it('permite solo puertos 465 y 587 y rechaza inyección de encabezados', () => {
    expect(() => assertAllowedSmtpPort(465)).not.toThrow();
    expect(() => assertAllowedSmtpPort(587)).not.toThrow();
    expect(() => assertAllowedSmtpPort(25)).toThrow(BadRequestException);
    expect(() => assertAllowedSmtpPort(2525)).toThrow(BadRequestException);

    expect(() =>
      assertNoHeaderInjection('Asunto\r\nBcc: evil@example.com', 'asunto'),
    ).toThrow(BadRequestException);
  });

  it('resuelve DNS, bloquea DNS rebinding a IP privada y respeta SMTP_ALLOWED_HOSTS', async () => {
    await expect(
      resolveAndValidateSmtpHost('rebind.example.com', [], async () => [
        { address: '169.254.169.254', family: 4 },
      ]),
    ).rejects.toThrow(BadRequestException);

    await expect(
      resolveAndValidateSmtpHost(
        'smtp.otro.com',
        ['smtp.gmail.com'],
        async () => [{ address: '142.250.190.109', family: 4 }],
      ),
    ).rejects.toThrow(BadRequestException);

    const ok = await resolveAndValidateSmtpHost(
      'smtp.gmail.com',
      ['smtp.gmail.com'],
      async () => [{ address: '142.250.190.109', family: 4 }],
    );
    expect(ok).toEqual({
      host: 'smtp.gmail.com',
      resolvedIp: '142.250.190.109',
    });
  });
});

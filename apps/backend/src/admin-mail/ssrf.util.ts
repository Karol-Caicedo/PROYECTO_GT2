import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { BadRequestException } from '@nestjs/common';

export const ALLOWED_SMTP_PORTS = new Set([465, 587]);

export type DnsLookupFn = (
  hostname: string,
) => Promise<Array<{ address: string; family: number }>>;

export function assertNoHeaderInjection(value: string, fieldName: string): void {
  if (/[\r\n\0]/.test(value)) {
    throw new BadRequestException(
      `El campo ${fieldName} contiene caracteres de control no permitidos.`,
    );
  }
}

export function assertAllowedSmtpPort(port: number): void {
  if (!ALLOWED_SMTP_PORTS.has(port)) {
    throw new BadRequestException(
      'Solo se permiten los puertos SMTP seguros 465 o 587.',
    );
  }
}

function parseIpv4(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) {
    return null;
  }

  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) {
      return null;
    }
    const octet = Number.parseInt(part, 10);
    if (octet < 0 || octet > 255) {
      return null;
    }
    value = (value << 8) | octet;
  }

  return value >>> 0;
}

function isBlockedIpv4(ip: string): boolean {
  const num = parseIpv4(ip);
  if (num === null) {
    return true;
  }

  const first = (num >>> 24) & 0xff;
  const second = (num >>> 16) & 0xff;

  // 0.0.0.0/8
  if (first === 0) return true;
  // 10.0.0.0/8
  if (first === 10) return true;
  // 127.0.0.0/8 (loopback)
  if (first === 127) return true;
  // 169.254.0.0/16 (link-local / metadata)
  if (first === 169 && second === 254) return true;
  // 172.16.0.0/12
  if (first === 172 && second >= 16 && second <= 31) return true;
  // 192.168.0.0/16
  if (first === 192 && second === 168) return true;

  return false;
}

export function isBlockedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();
  const version = isIP(ip);

  if (version === 4) {
    return isBlockedIpv4(ip);
  }

  if (version === 6) {
    if (ip === '::' || ip === '::1') {
      return true;
    }

    // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1)
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice('::ffff:'.length);
      if (isIP(mapped) === 4) {
        return isBlockedIpv4(mapped);
      }
    }

    const firstHextet = ip.split(':')[0] || '0';
    const value = Number.parseInt(firstHextet, 16);
    if (Number.isNaN(value)) {
      return true;
    }

    // fc00::/7 (unique local)
    if ((value & 0xfe00) === 0xfc00) {
      return true;
    }

    // fe80::/10 (link-local)
    if ((value & 0xffc0) === 0xfe80) {
      return true;
    }

    return false;
  }

  return true;
}

export async function resolveAndValidateSmtpHost(
  rawHost: string,
  allowedHosts: readonly string[],
  dnsLookup: DnsLookupFn = (hostname) => lookup(hostname, { all: true }),
): Promise<{ host: string; resolvedIp: string }> {
  const host = rawHost.trim().toLowerCase();
  assertNoHeaderInjection(host, 'host');

  if (!host || host.includes('/') || host.includes(':') || /\s/.test(host)) {
    throw new BadRequestException('El host SMTP no tiene un formato válido.');
  }

  if (allowedHosts.length > 0 && !allowedHosts.includes(host)) {
    throw new BadRequestException(
      'El host SMTP no está en la lista de servidores permitidos.',
    );
  }

  if (isIP(host) !== 0) {
    if (isBlockedIp(host)) {
      throw new BadRequestException(
        'El destino SMTP apunta a una dirección privada o restringida.',
      );
    }
    return { host, resolvedIp: host };
  }

  if (host === 'localhost' || host.endsWith('.localhost')) {
    throw new BadRequestException(
      'El destino SMTP apunta a una dirección privada o restringida.',
    );
  }

  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await dnsLookup(host);
  } catch {
    throw new BadRequestException(
      'No se pudo resolver el servidor SMTP indicado.',
    );
  }

  if (addresses.length === 0) {
    throw new BadRequestException(
      'No se pudo resolver el servidor SMTP indicado.',
    );
  }

  for (const entry of addresses) {
    if (isBlockedIp(entry.address)) {
      throw new BadRequestException(
        'El servidor SMTP resuelve a una dirección privada o restringida.',
      );
    }
  }

  return { host, resolvedIp: addresses[0].address };
}

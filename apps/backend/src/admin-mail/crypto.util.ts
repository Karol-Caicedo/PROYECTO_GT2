import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { InternalServerErrorException } from '@nestjs/common';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;

export function parseEncryptionKey(base64Key: string | null): Buffer {
  if (!base64Key) {
    throw new InternalServerErrorException(
      'MAIL_CREDENTIALS_ENCRYPTION_KEY no está configurada.',
    );
  }

  const key = Buffer.from(base64Key, 'base64');
  if (key.length !== 32) {
    throw new InternalServerErrorException(
      'MAIL_CREDENTIALS_ENCRYPTION_KEY debe tener exactamente 32 bytes en base64.',
    );
  }

  return key;
}

export function encryptCredential(plaintext: string, key: Buffer): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${ciphertext.toString('base64')}`;
}

export function decryptCredential(payload: string, key: Buffer): string {
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new InternalServerErrorException(
      'Formato de credencial cifrada inválido.',
    );
  }

  const iv = Buffer.from(parts[1], 'base64');
  const tag = Buffer.from(parts[2], 'base64');
  const ciphertext = Buffer.from(parts[3], 'base64');

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString('utf8');
}

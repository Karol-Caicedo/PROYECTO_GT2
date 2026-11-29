import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  decryptCredential,
  encryptCredential,
  parseEncryptionKey,
} from './crypto.util.js';

describe('crypto.util', () => {
  it('cifra y descifra credenciales con AES-256-GCM', () => {
    const key = randomBytes(32);
    const secret = 'app-password-secreta-1234';
    const encrypted = encryptCredential(secret, key);

    expect(encrypted).toMatch(/^v1:/);
    expect(encrypted).not.toContain(secret);
    expect(decryptCredential(encrypted, key)).toBe(secret);
  });

  it('rechaza clave incorrecta o payload manipulado', () => {
    const keyA = randomBytes(32);
    const keyB = randomBytes(32);
    const encrypted = encryptCredential('mi-clave', keyA);

    expect(() => decryptCredential(encrypted, keyB)).toThrow();
    expect(() => parseEncryptionKey('corta')).toThrow();
  });
});

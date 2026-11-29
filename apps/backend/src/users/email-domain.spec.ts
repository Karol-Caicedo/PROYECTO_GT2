import { describe, expect, it } from 'vitest';
import { emailDomain, isAllowedEmailDomain } from './email-domain.js';

describe('emailDomain', () => {
  it('extrae y normaliza el dominio', () => {
    expect(emailDomain('Ana.Torres@GMAIL.com')).toBe('gmail.com');
    expect(emailDomain('  user@up.edu.pe  ')).toBe('up.edu.pe');
  });

  it('devuelve null para correos sin dominio', () => {
    expect(emailDomain('sin-arroba')).toBeNull();
    expect(emailDomain('@gmail.com')).toBeNull();
    expect(emailDomain('usuario@')).toBeNull();
    expect(emailDomain('')).toBeNull();
  });
});

describe('isAllowedEmailDomain', () => {
  const allowed = ['gmail.com', 'up.edu.pe'];

  it('acepta un dominio permitido sin distinguir mayúsculas', () => {
    expect(isAllowedEmailDomain('ana@gmail.com', allowed)).toBe(true);
    expect(isAllowedEmailDomain('ana@UP.EDU.PE', allowed)).toBe(true);
  });

  it('rechaza dominios no permitidos y subdominios', () => {
    expect(isAllowedEmailDomain('ana@hotmail.com', allowed)).toBe(false);
    expect(isAllowedEmailDomain('ana@mail.up.edu.pe', allowed)).toBe(false);
    expect(isAllowedEmailDomain('ana@notgmail.com', allowed)).toBe(false);
  });

  it('rechaza correos mal formados y listas vacías', () => {
    expect(isAllowedEmailDomain('sin-arroba', allowed)).toBe(false);
    expect(isAllowedEmailDomain('ana@gmail.com', [])).toBe(false);
  });
});

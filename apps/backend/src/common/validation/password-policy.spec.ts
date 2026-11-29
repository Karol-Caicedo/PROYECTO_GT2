import { validatePasswordPolicy } from '@up/shared';

describe('validatePasswordPolicy', () => {
  it('acepta una contraseña con longitud, mayúscula, minúscula y número', () => {
    expect(validatePasswordPolicy('Pasantias2026')).toEqual([]);
  });

  it('rechaza contraseñas demasiado cortas', () => {
    expect(validatePasswordPolicy('Corta1')).toContain(
      'La contraseña debe tener al menos 10 caracteres.',
    );
  });

  it('rechaza contraseñas sin mayúscula, minúscula o número', () => {
    expect(validatePasswordPolicy('todominusculas1')).toContain(
      'La contraseña debe incluir al menos una mayúscula.',
    );
    expect(validatePasswordPolicy('TODOMAYUSCULAS1')).toContain(
      'La contraseña debe incluir al menos una minúscula.',
    );
    expect(validatePasswordPolicy('SinNumeros')).toContain(
      'La contraseña debe incluir al menos un número.',
    );
  });

  it('rechaza contraseñas de más de 128 caracteres', () => {
    expect(validatePasswordPolicy(`Aa1${'x'.repeat(126)}`)).toContain(
      'La contraseña no puede superar los 128 caracteres.',
    );
  });
});

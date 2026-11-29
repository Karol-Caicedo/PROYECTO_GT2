import { describe, expect, it } from 'vitest';
import { validationSchema } from './validation.js';

function baseEnv(overrides: Record<string, string | undefined> = {}) {
  return {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/practicas',
    JWT_ACCESS_SECRET: 'a'.repeat(32),
    JWT_REFRESH_SECRET: 'b'.repeat(32),
    CSRF_SECRET: 'c'.repeat(32),
    MAIL_CREDENTIALS_ENCRYPTION_KEY: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
    ADMIN_BOOTSTRAP_EMAIL: 'bootstrap.test@gmail.com',
    ADMIN_BOOTSTRAP_PASSWORD: 'Bootstrap123!',
    ADMIN_BOOTSTRAP_FULL_NAME: 'Admin Bootstrap Test',
    ADMIN_BOOTSTRAP_CODE: 'ADM-BOOT-01',
    ...overrides,
  };
}

describe('validationSchema', () => {
  it('acepta variables válidas de administrador inicial e incluye el dominio CORS por defecto', () => {
    const result = validationSchema.validate(baseEnv());
    expect(result.error).toBeUndefined();
    expect(result.value.CORS_ORIGIN).toContain('https://proyecto-gt2.pradov.xyz');
  });

  it('exige las cuatro variables de bootstrap fuera de NODE_ENV=test', () => {
    const env = baseEnv({
      ADMIN_BOOTSTRAP_EMAIL: undefined,
      ADMIN_BOOTSTRAP_PASSWORD: undefined,
      ADMIN_BOOTSTRAP_FULL_NAME: undefined,
      ADMIN_BOOTSTRAP_CODE: undefined,
    });

    const result = validationSchema.validate(env, { abortEarly: false });
    expect(result.error).toBeDefined();
    const fields = result.error?.details.map((detail) => detail.path[0]);
    expect(fields).toEqual(
      expect.arrayContaining([
        'ADMIN_BOOTSTRAP_EMAIL',
        'ADMIN_BOOTSTRAP_PASSWORD',
        'ADMIN_BOOTSTRAP_FULL_NAME',
        'ADMIN_BOOTSTRAP_CODE',
      ]),
    );
  });

  it('permite omitir las variables de bootstrap cuando NODE_ENV=test', () => {
    const env = baseEnv({
      NODE_ENV: 'test',
      ADMIN_BOOTSTRAP_EMAIL: undefined,
      ADMIN_BOOTSTRAP_PASSWORD: undefined,
      ADMIN_BOOTSTRAP_FULL_NAME: undefined,
      ADMIN_BOOTSTRAP_CODE: undefined,
    });

    const result = validationSchema.validate(env);
    expect(result.error).toBeUndefined();
  });

  it('rechaza ADMIN_BOOTSTRAP_PASSWORD débil sin filtrar el valor en el mensaje', () => {
    const weakSecret = 'secreto_debil_sin_mayus_ni_num';
    const result = validationSchema.validate(
      baseEnv({ ADMIN_BOOTSTRAP_PASSWORD: weakSecret }),
    );

    expect(result.error).toBeDefined();
    expect(result.error?.message).toContain(
      'ADMIN_BOOTSTRAP_PASSWORD no cumple la política de contraseñas',
    );
    expect(result.error?.message).not.toContain(weakSecret);
  });

  it('rechaza MAIL_CREDENTIALS_ENCRYPTION_KEY si no decodifica a 32 bytes', () => {
    const result = validationSchema.validate(
      baseEnv({ MAIL_CREDENTIALS_ENCRYPTION_KEY: 'dGVzdA==' }),
    );
    expect(result.error).toBeDefined();
    expect(result.error?.message).toContain(
      'MAIL_CREDENTIALS_ENCRYPTION_KEY debe ser una clave de 32 bytes',
    );
  });
});

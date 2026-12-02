import Joi from 'joi';
import { validatePasswordPolicy } from '@up/shared';

const requiredUnlessTest = (schema: Joi.StringSchema): Joi.StringSchema =>
  schema.when('NODE_ENV', {
    is: 'test',
    then: schema.optional().allow(''),
    otherwise: schema.required(),
  });

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),
  PORT: Joi.number().port().default(3000),
  APP_TIMEZONE: Joi.string().default('America/Bogota'),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgresql', 'postgres'] })
    .required(),
  DB_POOL_MAX: Joi.number().integer().min(5).max(500).default(200),
  CORS_ORIGIN: Joi.string().default(
    'http://localhost:4200,https://proyecto-gt2.pradov.xyz',
  ),
  FRONTEND_URL: Joi.string().uri().default('http://localhost:4200'),
  ALLOWED_EMAIL_DOMAINS: Joi.string().default('gmail.com'),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_TTL: Joi.string().default('15m'),
  JWT_REFRESH_TTL_DAYS: Joi.number().integer().min(1).default(7),
  CSRF_SECRET: Joi.string().min(32).required(),
  PASSWORD_RESET_TTL_MINUTES: Joi.number().integer().min(5).max(1440).default(30),
  INVITE_TOKEN_TTL_HOURS: Joi.number().integer().min(1).max(720).default(72),
  RESEND_API_KEY: Joi.string().allow('').optional(),
  MAIL_FROM: Joi.string().default('Pasantías UP <no-reply@example.com>'),
  MAIL_CREDENTIALS_ENCRYPTION_KEY: Joi.string()
    .when('NODE_ENV', {
      is: 'production',
      then: Joi.string().required(),
      otherwise: Joi.string().optional().allow(''),
    })
    .custom((value: string, helpers) => {
      if (!value) {
        return value;
      }
      const decoded = Buffer.from(value, 'base64');
      return decoded.length === 32 ? value : helpers.error('any.invalid');
    })
    .messages({
      'any.invalid':
        'MAIL_CREDENTIALS_ENCRYPTION_KEY debe ser una clave de 32 bytes codificada en base64.',
    }),
  SMTP_ALLOWED_HOSTS: Joi.string().allow('').optional(),
  ADMIN_MAIL_MAX_TOTAL_BYTES: Joi.number()
    .integer()
    .min(1024)
    .max(50 * 1024 * 1024)
    .default(15 * 1024 * 1024),
  STORAGE_DIR: Joi.string().default('./storage'),
  SWAGGER_ENABLED: Joi.boolean().optional(),
  REQUIRE_REJECTION_REASON: Joi.boolean().default(false),
  ADMIN_BOOTSTRAP_EMAIL: requiredUnlessTest(Joi.string().email().max(254)),
  ADMIN_BOOTSTRAP_PASSWORD: requiredUnlessTest(Joi.string().max(128))
    .custom((value: string, helpers) => {
      if (!value) {
        return value;
      }

      return validatePasswordPolicy(value).length > 0
        ? helpers.error('any.invalid')
        : value;
    })
    .messages({
      'any.invalid':
        'ADMIN_BOOTSTRAP_PASSWORD no cumple la política de contraseñas (10–128 caracteres, mayúscula, minúscula y número).',
    }),
  ADMIN_BOOTSTRAP_FULL_NAME: requiredUnlessTest(Joi.string().max(200)),
  ADMIN_BOOTSTRAP_CODE: requiredUnlessTest(Joi.string().max(50)),
  ADMIN_BOOTSTRAP_RESET: Joi.boolean().default(false),
  NOTIFICATIONS_ENABLED: Joi.boolean().default(true),
  CATALOG_CODE_PATTERN: Joi.string()
    .default('^[A-Z0-9-]{2,20}$')
    .custom((value: string, helpers) => {
      try {
        new RegExp(value);
        return value;
      } catch {
        return helpers.error('any.invalid');
      }
    }),
  CSV_MAX_BYTES: Joi.number().integer().min(1024).max(10_485_760).default(1_048_576),
  CSV_MAX_ROWS: Joi.number().integer().min(1).max(10_000).default(1000),
}).unknown(true);

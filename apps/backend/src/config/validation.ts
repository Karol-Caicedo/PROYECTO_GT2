import Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),
  PORT: Joi.number().port().default(3000),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgresql', 'postgres'] })
    .required(),
  CORS_ORIGIN: Joi.string().default('http://localhost:4200'),
  FRONTEND_URL: Joi.string().uri().default('http://localhost:4200'),
  ALLOWED_EMAIL_DOMAINS: Joi.string().default('gmail.com'),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_TTL: Joi.string().default('15m'),
  JWT_REFRESH_TTL_DAYS: Joi.number().integer().min(1).default(7),
  CSRF_SECRET: Joi.string().min(32).required(),
  PASSWORD_RESET_TTL_MINUTES: Joi.number().integer().min(5).max(1440).default(30),
  RESEND_API_KEY: Joi.string().allow('').optional(),
  MAIL_FROM: Joi.string().default('Pasantías UP <no-reply@example.com>'),
  STORAGE_DIR: Joi.string().default('./storage'),
  SWAGGER_ENABLED: Joi.boolean().optional(),
}).unknown(true);

export interface AppConfiguration {
  nodeEnv: string;
  port: number;
  database: {
    url: string;
  };
  cors: {
    origins: string[];
  };
  auth: {
    accessSecret: string;
    refreshSecret: string;
    accessTtl: string;
    refreshTtlDays: number;
    allowedEmailDomains: string[];
    frontendUrl: string;
  };
  mail: {
    resendApiKey: string | null;
    from: string;
  };
  storage: {
    directory: string;
  };
}

function parseList(value: string | undefined, fallback: string[]): string[] {
  const items = (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  return items.length > 0 ? items : fallback;
}

export default function configuration(): AppConfiguration {
  return {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: Number.parseInt(process.env.PORT ?? '3000', 10),
    database: {
      url: process.env.DATABASE_URL ?? '',
    },
    cors: {
      origins: parseList(process.env.CORS_ORIGIN, ['http://localhost:4200']),
    },
    auth: {
      accessSecret: process.env.JWT_ACCESS_SECRET ?? '',
      refreshSecret: process.env.JWT_REFRESH_SECRET ?? '',
      accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
      refreshTtlDays: Number.parseInt(process.env.JWT_REFRESH_TTL_DAYS ?? '7', 10),
      allowedEmailDomains: parseList(process.env.ALLOWED_EMAIL_DOMAINS, [
        'gmail.com',
      ]).map((domain) => domain.toLowerCase()),
      frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:4200',
    },
    mail: {
      resendApiKey: process.env.RESEND_API_KEY || null,
      from: process.env.MAIL_FROM ?? 'Pasantías UP <no-reply@example.com>',
    },
    storage: {
      directory: process.env.STORAGE_DIR ?? './storage',
    },
  };
}

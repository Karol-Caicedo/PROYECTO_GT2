export interface AppConfiguration {
  nodeEnv: string;
  port: number;
  appTimezone: string;
  database: {
    url: string;
    poolMax: number;
  };
  cors: {
    origins: string[];
  };
  auth: {
    accessSecret: string;
    refreshSecret: string;
    accessTtl: string;
    accessTtlSeconds: number;
    refreshTtlDays: number;
    resetTtlMinutes: number;
    inviteTtlHours: number;
    csrfSecret: string;
    cookieSecure: boolean;
    allowedEmailDomains: string[];
    frontendUrl: string;
  };
  mail: {
    resendApiKey: string | null;
    from: string;
  };
  adminMail: {
    encryptionKeyBase64: string | null;
    smtpAllowedHosts: string[];
    maxTotalAttachmentBytes: number;
  };
  storage: {
    directory: string;
  };
  bootstrap: {
    adminEmail: string | null;
    adminPassword: string | null;
    adminFullName: string | null;
    adminCode: string | null;
    reset: boolean;
  };
  swagger: {
    enabled: boolean;
  };
  applications: {
    requireRejectionReason: boolean;
  };
  notifications: {
    enabled: boolean;
  };
  catalog: {
    codePattern: string;
    csvMaxBytes: number;
    csvMaxRows: number;
  };
}

function parseList(value: string | undefined, fallback: string[]): string[] {
  const items = (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  return items.length > 0 ? items : fallback;
}

function parseDurationSeconds(value: string, fallback: number): number {
  const match = /^(\d+)([smhd])$/.exec(value.trim());

  if (!match) {
    return fallback;
  }

  const amount = Number.parseInt(match[1], 10);
  const unit = match[2];
  const multipliers: Record<string, number> = {
    s: 1,
    m: 60,
    h: 60 * 60,
    d: 24 * 60 * 60,
  };

  return amount * (multipliers[unit] ?? 1);
}

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === '') {
    return fallback;
  }

  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
}

export default function configuration(): AppConfiguration {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const accessTtl = process.env.JWT_ACCESS_TTL ?? '15m';
  const corsOrigins = parseList(
    process.env.CORS_ORIGIN,
    ['http://localhost:4200', 'https://proyecto-gt2.pradov.xyz'],
  ).map((origin) => origin.replace(/\/+$/, ''));

  if (corsOrigins.includes('*')) {
    throw new Error(
      'CORS_ORIGIN no debe usar el valor global "*" con credenciales.',
    );
  }

  return {
    nodeEnv,
    port: Number.parseInt(process.env.PORT ?? '3000', 10),
    appTimezone: process.env.APP_TIMEZONE?.trim() || 'America/Bogota',
    database: {
      url: process.env.DATABASE_URL ?? '',
      poolMax: Number.parseInt(process.env.DB_POOL_MAX ?? '200', 10),
    },
    cors: {
      origins: corsOrigins,
    },
    auth: {
      accessSecret: process.env.JWT_ACCESS_SECRET ?? '',
      refreshSecret: process.env.JWT_REFRESH_SECRET ?? '',
      accessTtl,
      accessTtlSeconds: parseDurationSeconds(accessTtl, 15 * 60),
      refreshTtlDays: Number.parseInt(
        process.env.JWT_REFRESH_TTL_DAYS ?? '7',
        10,
      ),
      resetTtlMinutes: Number.parseInt(
        process.env.PASSWORD_RESET_TTL_MINUTES ?? '30',
        10,
      ),
      inviteTtlHours: Number.parseInt(
        process.env.INVITE_TOKEN_TTL_HOURS ?? '72',
        10,
      ),
      csrfSecret: process.env.CSRF_SECRET ?? '',
      cookieSecure: nodeEnv === 'production',
      allowedEmailDomains: parseList(
        process.env.ALLOWED_EMAIL_DOMAINS,
        ['gmail.com'],
      ).map((domain) => domain.toLowerCase()),
      frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:4200',
    },
    mail: {
      resendApiKey: process.env.RESEND_API_KEY || null,
      from: process.env.MAIL_FROM ?? 'Pasantías UP <no-reply@example.com>',
    },
    adminMail: {
      encryptionKeyBase64:
        process.env.MAIL_CREDENTIALS_ENCRYPTION_KEY?.trim() || null,
      smtpAllowedHosts: parseList(process.env.SMTP_ALLOWED_HOSTS, []).map(
        (host) => host.toLowerCase(),
      ),
      maxTotalAttachmentBytes: Number.parseInt(
        process.env.ADMIN_MAIL_MAX_TOTAL_BYTES ?? String(15 * 1024 * 1024),
        10,
      ),
    },
    storage: {
      directory: process.env.STORAGE_DIR ?? './storage',
    },
    bootstrap: {
      adminEmail: process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase() ?? null,
      adminPassword: process.env.ADMIN_BOOTSTRAP_PASSWORD ?? null,
      adminFullName: process.env.ADMIN_BOOTSTRAP_FULL_NAME?.trim() ?? null,
      adminCode: process.env.ADMIN_BOOTSTRAP_CODE?.trim() ?? null,
      reset: parseBoolean(process.env.ADMIN_BOOTSTRAP_RESET, false),
    },
    swagger: {
      enabled: parseBoolean(
        process.env.SWAGGER_ENABLED,
        nodeEnv !== 'production',
      ),
    },
    applications: {
      requireRejectionReason: parseBoolean(
        process.env.REQUIRE_REJECTION_REASON,
        false,
      ),
    },
    notifications: {
      enabled: parseBoolean(process.env.NOTIFICATIONS_ENABLED, true),
    },
    catalog: {
      codePattern:
        process.env.CATALOG_CODE_PATTERN?.trim() || '^[A-Z0-9-]{2,20}$',
      csvMaxBytes: Number.parseInt(
        process.env.CSV_MAX_BYTES ?? '1048576',
        10,
      ),
      csvMaxRows: Number.parseInt(process.env.CSV_MAX_ROWS ?? '1000', 10),
    },
  };
}

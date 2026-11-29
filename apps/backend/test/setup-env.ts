process.env.NODE_ENV ||= 'test';
process.env.DATABASE_URL ||=
  'postgresql://practicas:practicas_dev@localhost:5432/practicas?schema=public';
process.env.JWT_ACCESS_SECRET ||=
  'test-access-secret-with-at-least-32-characters';
process.env.JWT_REFRESH_SECRET ||=
  'test-refresh-secret-with-at-least-32-characters';
process.env.CSRF_SECRET ||= 'test-csrf-secret-with-at-least-32-characters';
process.env.ALLOWED_EMAIL_DOMAINS ||= 'gmail.com';
process.env.SWAGGER_ENABLED ||= 'true';
process.env.MAIL_FROM ||= 'Pasantías UP <no-reply@example.com>';
process.env.MAIL_CREDENTIALS_ENCRYPTION_KEY ||=
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

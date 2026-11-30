-- 1. Evolución segura de enum Role: ADMIN -> SUPER_ADMIN, manteniendo STUDENT y agregando CAREER_ADMIN
CREATE TYPE "Role_new" AS ENUM ('SUPER_ADMIN', 'CAREER_ADMIN', 'STUDENT');

DROP INDEX IF EXISTS "User_role_idx";
DROP INDEX IF EXISTS "User_role_status_createdAt_id_idx";
DROP INDEX IF EXISTS "User_role_code_key";

ALTER TABLE "User"
  ALTER COLUMN "role" TYPE "Role_new"
  USING (
    CASE "role"::text
      WHEN 'ADMIN' THEN 'SUPER_ADMIN'::"Role_new"
      WHEN 'STUDENT' THEN 'STUDENT'::"Role_new"
      ELSE 'STUDENT'::"Role_new"
    END
  );

DROP TYPE "Role";
ALTER TYPE "Role_new" RENAME TO "Role";

CREATE INDEX "User_role_idx" ON "User"("role");
CREATE INDEX "User_role_status_createdAt_id_idx" ON "User"("role", "status", "createdAt" DESC, "id");
CREATE UNIQUE INDEX "User_role_code_key" ON "User"("role", "code");

-- 2. Nuevas acciones de auditoría
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'CAREER_SCOPE_CHANGED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ROLE_CHANGED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'STUDENT_CAREER_CHANGED';

-- 3. Tabla de alcance por carrera para CAREER_ADMIN
CREATE TABLE "AdminCareerScope" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "careerId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID NOT NULL,

  CONSTRAINT "AdminCareerScope_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AdminCareerScope_userId_careerId_key" ON "AdminCareerScope"("userId", "careerId");
CREATE INDEX "AdminCareerScope_userId_idx" ON "AdminCareerScope"("userId");
CREATE INDEX "AdminCareerScope_careerId_idx" ON "AdminCareerScope"("careerId");

ALTER TABLE "AdminCareerScope"
  ADD CONSTRAINT "AdminCareerScope_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AdminCareerScope"
  ADD CONSTRAINT "AdminCareerScope_careerId_fkey"
  FOREIGN KEY ("careerId") REFERENCES "Career"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AdminCareerScope"
  ADD CONSTRAINT "AdminCareerScope_createdBy_fkey"
  FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 4. Vacancy.careerId obligatorio con backfill explícito (Opción A: Carrera de ejemplo A / primera carrera activa)
ALTER TABLE "Vacancy" ADD COLUMN "careerId" UUID;

INSERT INTO "Career" ("id", "code", "name", "isActive", "status", "createdAt", "updatedAt")
SELECT
  gen_random_uuid(),
  'CAR-EJEMPLO-A',
  'Carrera de ejemplo A',
  true,
  'ACTIVE'::"CatalogStatus",
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM "Vacancy" WHERE "careerId" IS NULL)
  AND NOT EXISTS (SELECT 1 FROM "Career");

UPDATE "Vacancy"
SET "careerId" = COALESCE(
  (SELECT id FROM "Career" WHERE name = 'Carrera de ejemplo A' LIMIT 1),
  (SELECT id FROM "Career" WHERE "isActive" = true ORDER BY name ASC LIMIT 1),
  (SELECT id FROM "Career" ORDER BY name ASC LIMIT 1)
)
WHERE "careerId" IS NULL;

ALTER TABLE "Vacancy" ALTER COLUMN "careerId" SET NOT NULL;
CREATE INDEX "Vacancy_careerId_idx" ON "Vacancy"("careerId");

ALTER TABLE "Vacancy"
  ADD CONSTRAINT "Vacancy_careerId_fkey"
  FOREIGN KEY ("careerId") REFERENCES "Career"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 5. Trazabilidad por carrera en eventos, notificaciones y auditoría
ALTER TABLE "ApplicationEvent" ADD COLUMN "careerId" UUID;
ALTER TABLE "Notification" ADD COLUMN "careerId" UUID;
ALTER TABLE "AuditLog" ADD COLUMN "careerId" UUID;
ALTER TABLE "AuditLog" ADD COLUMN "metadata" JSONB;

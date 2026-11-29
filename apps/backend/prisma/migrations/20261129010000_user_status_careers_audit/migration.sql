-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'DISABLED');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('USER_DISABLED', 'USER_ENABLED');

-- CreateTable
CREATE TABLE "Career" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Career_pkey" PRIMARY KEY ("id")
);

-- Backfill careers from the legacy free-text columns before they are dropped.
INSERT INTO "Career" ("id", "name", "isActive", "createdAt", "updatedAt")
SELECT gen_random_uuid(), "name", true, now(), now()
FROM (
    SELECT DISTINCT btrim("career") AS "name"
    FROM "Student"
    WHERE "career" IS NOT NULL AND btrim("career") <> ''
    UNION
    SELECT DISTINCT btrim("career") AS "name"
    FROM "Vacancy"
    WHERE "career" IS NOT NULL AND btrim("career") <> ''
) AS "legacy_careers";

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "targetId" UUID NOT NULL,
    "action" "AuditAction" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- AlterTable: add the new User columns as nullable first so existing rows can be backfilled.
ALTER TABLE "User"
    ADD COLUMN "code" VARCHAR(50),
    ADD COLUMN "disabledAt" TIMESTAMP(3),
    ADD COLUMN "disabledById" UUID,
    ADD COLUMN "fullName" VARCHAR(200),
    ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE';

UPDATE "User" AS u
SET "fullName" = COALESCE(
        NULLIF(btrim(concat_ws(' ', s."firstName", s."lastName")), ''),
        left(split_part(u."email", '@', 1), 200)
    )
FROM "Student" AS s
WHERE s."userId" = u."id";

UPDATE "User"
SET "fullName" = left(split_part("email", '@', 1), 200)
WHERE "fullName" IS NULL;

UPDATE "User"
SET "code" = CASE "role"
        WHEN 'STUDENT' THEN 'EST-'
        ELSE 'ADM-'
    END || "id"::text
WHERE "code" IS NULL;

UPDATE "User"
SET "status" = CASE
        WHEN "isActive" THEN 'ACTIVE'::"UserStatus"
        ELSE 'DISABLED'::"UserStatus"
    END,
    "disabledAt" = CASE
        WHEN "isActive" THEN NULL
        ELSE now()
    END;

ALTER TABLE "User"
    ALTER COLUMN "code" SET NOT NULL,
    ALTER COLUMN "fullName" SET NOT NULL;

-- AlterTable: add Student career relation and backfill from the legacy column.
ALTER TABLE "Student"
    ADD COLUMN "averageVerifiedById" UUID,
    ADD COLUMN "careerId" UUID;

UPDATE "Student" AS s
SET "careerId" = c."id"
FROM "Career" AS c
WHERE c."name" = btrim(s."career");

INSERT INTO "Career" ("id", "name", "isActive", "createdAt", "updatedAt")
SELECT gen_random_uuid(), 'Carrera sin especificar', true, now(), now()
WHERE EXISTS (SELECT 1 FROM "Student" WHERE "careerId" IS NULL)
  AND NOT EXISTS (SELECT 1 FROM "Career" WHERE "name" = 'Carrera sin especificar');

UPDATE "Student"
SET "careerId" = (SELECT "id" FROM "Career" WHERE "name" = 'Carrera sin especificar')
WHERE "careerId" IS NULL;

ALTER TABLE "Student"
    ALTER COLUMN "careerId" SET NOT NULL;

-- AlterTable: add Vacancy career relation and creator audit column.
ALTER TABLE "Vacancy"
    ADD COLUMN "careerId" UUID,
    ADD COLUMN "createdById" UUID;

UPDATE "Vacancy" AS v
SET "careerId" = c."id"
FROM "Career" AS c
WHERE c."name" = btrim(v."career");

INSERT INTO "Career" ("id", "name", "isActive", "createdAt", "updatedAt")
SELECT gen_random_uuid(), 'Carrera sin especificar', true, now(), now()
WHERE EXISTS (SELECT 1 FROM "Vacancy" WHERE "careerId" IS NULL)
  AND NOT EXISTS (SELECT 1 FROM "Career" WHERE "name" = 'Carrera sin especificar');

UPDATE "Vacancy"
SET "careerId" = (SELECT "id" FROM "Career" WHERE "name" = 'Carrera sin especificar')
WHERE "careerId" IS NULL;

ALTER TABLE "Vacancy"
    ALTER COLUMN "careerId" SET NOT NULL;

-- Drop legacy columns now that their data has been migrated.
ALTER TABLE "Student"
    DROP COLUMN "career",
    DROP COLUMN "firstName",
    DROP COLUMN "lastName";

ALTER TABLE "User"
    DROP COLUMN "isActive";

ALTER TABLE "Vacancy"
    DROP COLUMN "career";

-- DropForeignKey
ALTER TABLE "Application" DROP CONSTRAINT "Application_studentId_fkey";

-- DropForeignKey
ALTER TABLE "Document" DROP CONSTRAINT "Document_studentId_fkey";

-- DropForeignKey
ALTER TABLE "PasswordResetToken" DROP CONSTRAINT "PasswordResetToken_userId_fkey";

-- DropForeignKey
ALTER TABLE "RefreshToken" DROP CONSTRAINT "RefreshToken_userId_fkey";

-- DropForeignKey
ALTER TABLE "Student" DROP CONSTRAINT "Student_userId_fkey";

-- The legacy indexes on the dropped career columns are removed automatically by
-- PostgreSQL when the columns are dropped.

-- CreateIndex
CREATE UNIQUE INDEX "Career_name_key" ON "Career"("name");

-- CreateIndex
CREATE INDEX "Career_isActive_idx" ON "Career"("isActive");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_targetId_createdAt_idx" ON "AuditLog"("targetId", "createdAt");

-- CreateIndex
CREATE INDEX "Student_careerId_idx" ON "Student"("careerId");

-- CreateIndex
CREATE INDEX "Student_averageVerifiedById_idx" ON "Student"("averageVerifiedById");

-- CreateIndex
CREATE INDEX "User_status_idx" ON "User"("status");

-- CreateIndex
CREATE INDEX "User_disabledById_idx" ON "User"("disabledById");

-- CreateIndex
CREATE UNIQUE INDEX "User_role_code_key" ON "User"("role", "code");

-- CreateIndex
CREATE INDEX "Vacancy_careerId_isOpen_idx" ON "Vacancy"("careerId", "isOpen");

-- CreateIndex
CREATE INDEX "Vacancy_createdById_idx" ON "Vacancy"("createdById");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_disabledById_fkey" FOREIGN KEY ("disabledById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Student" ADD CONSTRAINT "Student_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Student" ADD CONSTRAINT "Student_careerId_fkey" FOREIGN KEY ("careerId") REFERENCES "Career"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Student" ADD CONSTRAINT "Student_averageVerifiedById_fkey" FOREIGN KEY ("averageVerifiedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vacancy" ADD CONSTRAINT "Vacancy_careerId_fkey" FOREIGN KEY ("careerId") REFERENCES "Career"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vacancy" ADD CONSTRAINT "Vacancy_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

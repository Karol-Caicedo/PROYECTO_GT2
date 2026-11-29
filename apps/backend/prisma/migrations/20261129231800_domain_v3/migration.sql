-- CreateEnum
CREATE TYPE "CriteriaStatus" AS ENUM ('UNREVIEWED', 'MET', 'NOT_MET');

-- CreateEnum
CREATE TYPE "ApplicationEventType" AS ENUM ('SUBMITTED', 'CRITERIA_MET', 'CRITERIA_NOT_MET', 'STATUS_CHANGED');

-- CreateEnum
CREATE TYPE "SmtpPreset" AS ENUM ('GMAIL', 'OUTLOOK', 'CUSTOM');

-- CreateEnum
CREATE TYPE "OutgoingEmailStatus" AS ENUM ('SENT', 'FAILED');

-- AlterEnum
BEGIN;
CREATE TYPE "ApplicationStatus_new" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
ALTER TABLE "public"."Application" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Application" ALTER COLUMN "status" TYPE "ApplicationStatus_new" USING ("status"::text::"ApplicationStatus_new");
ALTER TYPE "ApplicationStatus" RENAME TO "ApplicationStatus_old";
ALTER TYPE "ApplicationStatus_new" RENAME TO "ApplicationStatus";
DROP TYPE "public"."ApplicationStatus_old";
ALTER TABLE "Application" ALTER COLUMN "status" SET DEFAULT 'PENDING';
COMMIT;

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'SMTP_CONNECTION_CREATED';
ALTER TYPE "AuditAction" ADD VALUE 'SMTP_CONNECTION_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE 'SMTP_CONNECTION_DELETED';
ALTER TYPE "AuditAction" ADD VALUE 'OUTGOING_EMAIL_SENT';
ALTER TYPE "AuditAction" ADD VALUE 'OUTGOING_EMAIL_FAILED';

-- AlterEnum
BEGIN;
CREATE TYPE "DocumentType_new" AS ENUM ('EXTENDED_TRANSCRIPT', 'CURRENT_SCHEDULE', 'RESUME');
ALTER TABLE "Document" ALTER COLUMN "type" TYPE "DocumentType_new" USING ("type"::text::"DocumentType_new");
ALTER TYPE "DocumentType" RENAME TO "DocumentType_old";
ALTER TYPE "DocumentType_new" RENAME TO "DocumentType";
DROP TYPE "public"."DocumentType_old";
COMMIT;

-- DropForeignKey
ALTER TABLE "Application" DROP CONSTRAINT "Application_vacancyId_fkey";

-- DropForeignKey
ALTER TABLE "Student" DROP CONSTRAINT "Student_averageVerifiedById_fkey";

-- DropForeignKey
ALTER TABLE "Vacancy" DROP CONSTRAINT "Vacancy_careerId_fkey";

-- DropForeignKey
ALTER TABLE "Vacancy" DROP CONSTRAINT "Vacancy_companyId_fkey";

-- DropIndex
DROP INDEX "Application_vacancyId_status_idx";

-- DropIndex
DROP INDEX "Document_studentId_type_key";

-- DropIndex
DROP INDEX "Student_averageVerifiedById_idx";

-- DropIndex
DROP INDEX "Student_averageVerified_idx";

-- DropIndex
DROP INDEX "Vacancy_careerId_isOpen_idx";

-- DropIndex
DROP INDEX "Vacancy_companyId_isOpen_idx";

-- AlterTable
ALTER TABLE "Application" DROP COLUMN "selectedAt",
ADD COLUMN     "average" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "criteriaReviewedAt" TIMESTAMP(3),
ADD COLUMN     "criteriaReviewedById" UUID,
ADD COLUMN     "criteriaStatus" "CriteriaStatus" NOT NULL DEFAULT 'UNREVIEWED',
ADD COLUMN     "statusUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "statusUpdatedById" UUID;

-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "applicationId" UUID NOT NULL;

-- AlterTable
ALTER TABLE "Student" DROP COLUMN "average",
DROP COLUMN "averageVerified",
DROP COLUMN "averageVerifiedAt",
DROP COLUMN "averageVerifiedById",
DROP COLUMN "dataConsent",
DROP COLUMN "dataConsentAt";

-- AlterTable
ALTER TABLE "Vacancy" ADD COLUMN "companyName" VARCHAR(160);
UPDATE "Vacancy" v SET "companyName" = c."name" FROM "Company" c WHERE v."companyId" = c."id";
UPDATE "Vacancy" SET "companyName" = 'Empresa' WHERE "companyName" IS NULL;
ALTER TABLE "Vacancy" ALTER COLUMN "companyName" SET NOT NULL,
DROP COLUMN "careerId",
DROP COLUMN "companyId",
DROP COLUMN "isOpen",
DROP COLUMN "minAverage",
DROP COLUMN "title",
ADD COLUMN     "archivedAt" TIMESTAMP(3),
ADD COLUMN     "isArchived" BOOLEAN NOT NULL DEFAULT false;

-- DropTable
DROP TABLE "Company";

-- CreateTable
CREATE TABLE "ApplicationEvent" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "eventType" "ApplicationEventType" NOT NULL,
    "fromStatus" VARCHAR(40),
    "toStatus" VARCHAR(40) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SmtpConnection" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "preset" "SmtpPreset" NOT NULL,
    "host" VARCHAR(255) NOT NULL,
    "port" INTEGER NOT NULL,
    "username" VARCHAR(254) NOT NULL,
    "encryptedPassword" TEXT NOT NULL,
    "senderName" VARCHAR(160) NOT NULL,
    "lastVerifiedAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SmtpConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OutgoingEmail" (
    "id" UUID NOT NULL,
    "senderUserId" UUID NOT NULL,
    "recipients" TEXT[],
    "subject" VARCHAR(255) NOT NULL,
    "body" TEXT NOT NULL,
    "status" "OutgoingEmailStatus" NOT NULL,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OutgoingEmail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OutgoingEmailAttachment" (
    "id" UUID NOT NULL,
    "outgoingEmailId" UUID NOT NULL,
    "fileName" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(100) NOT NULL DEFAULT 'application/pdf',
    "sizeBytes" INTEGER NOT NULL,
    "storageKey" VARCHAR(255) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OutgoingEmailAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ApplicationEvent_applicationId_createdAt_idx" ON "ApplicationEvent"("applicationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SmtpConnection_userId_key" ON "SmtpConnection"("userId");

-- CreateIndex
CREATE INDEX "OutgoingEmail_senderUserId_createdAt_idx" ON "OutgoingEmail"("senderUserId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "OutgoingEmailAttachment_storageKey_key" ON "OutgoingEmailAttachment"("storageKey");

-- CreateIndex
CREATE INDEX "OutgoingEmailAttachment_outgoingEmailId_idx" ON "OutgoingEmailAttachment"("outgoingEmailId");

-- CreateIndex
CREATE INDEX "Application_vacancyId_criteriaStatus_status_idx" ON "Application"("vacancyId", "criteriaStatus", "status");

-- CreateIndex
CREATE INDEX "Application_average_idx" ON "Application"("average");

-- CreateIndex
CREATE UNIQUE INDEX "Document_applicationId_type_key" ON "Document"("applicationId", "type");

-- CreateIndex
CREATE INDEX "Vacancy_isArchived_createdAt_idx" ON "Vacancy"("isArchived", "createdAt");

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "Vacancy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_criteriaReviewedById_fkey" FOREIGN KEY ("criteriaReviewedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_statusUpdatedById_fkey" FOREIGN KEY ("statusUpdatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApplicationEvent" ADD CONSTRAINT "ApplicationEvent_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApplicationEvent" ADD CONSTRAINT "ApplicationEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SmtpConnection" ADD CONSTRAINT "SmtpConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutgoingEmail" ADD CONSTRAINT "OutgoingEmail_senderUserId_fkey" FOREIGN KEY ("senderUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutgoingEmailAttachment" ADD CONSTRAINT "OutgoingEmailAttachment_outgoingEmailId_fkey" FOREIGN KEY ("outgoingEmailId") REFERENCES "OutgoingEmail"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- AlterTable
ALTER TABLE "Application" ADD COLUMN "applicantCode" SERIAL NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Application_applicantCode_key" ON "Application"("applicantCode");

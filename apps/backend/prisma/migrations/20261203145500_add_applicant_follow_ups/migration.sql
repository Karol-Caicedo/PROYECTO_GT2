-- CreateTable
CREATE TABLE "ApplicantFollowUp" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "contractNumber" VARCHAR(120) NOT NULL,
    "companyName" VARCHAR(160) NOT NULL,
    "studentCode" VARCHAR(50) NOT NULL,
    "studentName" VARCHAR(200) NOT NULL,
    "hiredAt" DATE NOT NULL,
    "endsAt" DATE NOT NULL,
    "agreementDuration" VARCHAR(120) NOT NULL,
    "companyTutorName" VARCHAR(200) NOT NULL,
    "companyEmail" VARCHAR(254) NOT NULL,
    "facultyTutorName" VARCHAR(200) NOT NULL,
    "facultyEmail" VARCHAR(254) NOT NULL,
    "assignedFunctions" TEXT NOT NULL,
    "performance" TEXT NOT NULL,
    "createdById" UUID,
    "updatedById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApplicantFollowUp_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ApplicantFollowUp_applicationId_key" ON "ApplicantFollowUp"("applicationId");

-- CreateIndex
CREATE INDEX "ApplicantFollowUp_studentCode_idx" ON "ApplicantFollowUp"("studentCode");

-- CreateIndex
CREATE INDEX "ApplicantFollowUp_endsAt_idx" ON "ApplicantFollowUp"("endsAt");

-- CreateIndex
CREATE INDEX "ApplicantFollowUp_createdAt_id_idx" ON "ApplicantFollowUp"("createdAt" DESC, "id");

-- AddForeignKey
ALTER TABLE "ApplicantFollowUp" ADD CONSTRAINT "ApplicantFollowUp_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApplicantFollowUp" ADD CONSTRAINT "ApplicantFollowUp_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApplicantFollowUp" ADD CONSTRAINT "ApplicantFollowUp_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

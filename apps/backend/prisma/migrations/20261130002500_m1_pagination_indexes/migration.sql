-- DropIndex
DROP INDEX "OutgoingEmail_senderUserId_createdAt_idx";

-- DropIndex
DROP INDEX "Vacancy_isArchived_createdAt_idx";

-- CreateIndex
CREATE INDEX "Application_criteriaStatus_status_average_createdAt_id_idx" ON "Application"("criteriaStatus", "status", "average" DESC, "createdAt" DESC, "id");

-- CreateIndex
CREATE INDEX "Application_studentId_average_createdAt_id_idx" ON "Application"("studentId", "average" DESC, "createdAt" DESC, "id");

-- CreateIndex
CREATE INDEX "OutgoingEmail_senderUserId_createdAt_id_idx" ON "OutgoingEmail"("senderUserId", "createdAt" DESC, "id");

-- CreateIndex
CREATE INDEX "User_createdAt_id_idx" ON "User"("createdAt" DESC, "id");

-- CreateIndex
CREATE INDEX "User_role_status_createdAt_id_idx" ON "User"("role", "status", "createdAt" DESC, "id");

-- CreateIndex
CREATE INDEX "Vacancy_isArchived_createdAt_id_idx" ON "Vacancy"("isArchived", "createdAt" DESC, "id");


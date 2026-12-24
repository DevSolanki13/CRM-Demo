-- Non-destructive performance indexes for filtered lists, dashboards, SLA scorecards, and timelines.
CREATE INDEX IF NOT EXISTS "Company_createdAt_idx" ON "Company"("createdAt");
CREATE INDEX IF NOT EXISTS "Contact_createdAt_idx" ON "Contact"("createdAt");
CREATE INDEX IF NOT EXISTS "Lead_archivedAt_createdAt_idx" ON "Lead"("archivedAt", "createdAt");
CREATE INDEX IF NOT EXISTS "Lead_archivedAt_isRecurring_ownerId_idx" ON "Lead"("archivedAt", "isRecurring", "ownerId");
CREATE INDEX IF NOT EXISTS "Deal_ownerId_status_lastActivityDate_idx" ON "Deal"("ownerId", "status", "lastActivityDate");
CREATE INDEX IF NOT EXISTS "Deal_status_actualCloseDate_idx" ON "Deal"("status", "actualCloseDate");
CREATE INDEX IF NOT EXISTS "Task_ownerId_status_dueDate_idx" ON "Task"("ownerId", "status", "dueDate");
CREATE INDEX IF NOT EXISTS "Task_status_dueDate_idx" ON "Task"("status", "dueDate");
CREATE INDEX IF NOT EXISTS "Note_linkedType_linkedId_timestamp_idx" ON "Note"("linkedType", "linkedId", "timestamp");

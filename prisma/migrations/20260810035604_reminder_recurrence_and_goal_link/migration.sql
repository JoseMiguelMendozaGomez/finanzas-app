-- AlterTable
ALTER TABLE "Reminder" ADD COLUMN     "goalId" TEXT,
ADD COLUMN     "isRecurring" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "recurrenceFrequency" "RecurrenceFrequency";

-- CreateIndex
CREATE INDEX "Reminder_goalId_idx" ON "Reminder"("goalId");

-- AddForeignKey
ALTER TABLE "Reminder" ADD CONSTRAINT "Reminder_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "Goal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateEnum
CREATE TYPE "ReminderNotifyOffset" AS ENUM ('DAY_BEFORE', 'SAME_DAY_MORNING');

-- AlterTable
ALTER TABLE "Reminder" ADD COLUMN     "notifiedAt" TIMESTAMP(3),
ADD COLUMN     "notifyOffset" "ReminderNotifyOffset",
ADD COLUMN     "transactionId" TEXT;

-- CreateIndex
CREATE INDEX "Reminder_transactionId_idx" ON "Reminder"("transactionId");

-- AddForeignKey
ALTER TABLE "Reminder" ADD CONSTRAINT "Reminder_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

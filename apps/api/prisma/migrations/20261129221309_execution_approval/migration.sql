-- AlterTable
ALTER TABLE "tool_executions" ADD COLUMN     "approval" TEXT,
ADD COLUMN     "decidedAt" TIMESTAMP(3);

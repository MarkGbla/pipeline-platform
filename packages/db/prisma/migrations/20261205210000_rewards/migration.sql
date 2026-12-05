-- CreateEnum
CREATE TYPE "RewardState" AS ENUM ('PROPOSED', 'COMMITTED', 'EXTERNALLY_RECORDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RewardSource" AS ENUM ('AGREEMENT_RESERVE', 'OWNER_SPONSORED');

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "sponsorshipBudgetMinor" BIGINT,
ADD COLUMN     "sponsorshipCurrency" TEXT;

-- CreateTable
CREATE TABLE "RewardCommitment" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "taskId" UUID NOT NULL,
    "contributorUserId" UUID,
    "amountMinor" BIGINT NOT NULL,
    "currency" TEXT NOT NULL,
    "source" "RewardSource" NOT NULL,
    "milestoneId" UUID,
    "state" "RewardState" NOT NULL DEFAULT 'PROPOSED',
    "createdById" UUID NOT NULL,
    "decidedById" UUID,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RewardCommitment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RewardCommitment_projectId_state_idx" ON "RewardCommitment"("projectId", "state");

-- CreateIndex
CREATE INDEX "RewardCommitment_taskId_state_idx" ON "RewardCommitment"("taskId", "state");

-- CreateIndex
CREATE INDEX "RewardCommitment_milestoneId_state_idx" ON "RewardCommitment"("milestoneId", "state");

-- AddForeignKey
ALTER TABLE "RewardCommitment" ADD CONSTRAINT "RewardCommitment_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- CreateEnum
CREATE TYPE "FundingDraftStatus" AS ENUM ('PENDING', 'DONE', 'FAILED');

-- CreateTable
CREATE TABLE "FundingDraft" (
    "id" UUID NOT NULL,
    "proposalId" UUID NOT NULL,
    "requestedById" UUID NOT NULL,
    "status" "FundingDraftStatus" NOT NULL DEFAULT 'PENDING',
    "currency" TEXT NOT NULL,
    "totalMinor" BIGINT NOT NULL,
    "source" TEXT,
    "milestones" JSONB,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FundingDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FundingDraft_proposalId_createdAt_idx" ON "FundingDraft"("proposalId", "createdAt");


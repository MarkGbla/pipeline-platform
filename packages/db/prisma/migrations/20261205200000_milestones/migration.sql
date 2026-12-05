-- CreateEnum
CREATE TYPE "MilestoneState" AS ENUM ('PLANNED', 'IN_PROGRESS', 'EVIDENCE_SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'CHANGES_REQUESTED');

-- CreateEnum
CREATE TYPE "PaymentRecordStatus" AS ENUM ('NONE', 'RECORDED', 'CONFIRMED_BY_RECIPIENT', 'DISPUTED');

-- CreateEnum
CREATE TYPE "MilestoneDecision" AS ENUM ('APPROVED', 'CHANGES_REQUESTED');

-- CreateEnum
CREATE TYPE "DisbursementState" AS ENUM ('RECORDED', 'CONFIRMED_BY_RECIPIENT', 'DISPUTED');

-- CreateTable
CREATE TABLE "Milestone" (
    "id" UUID NOT NULL,
    "proposalId" UUID NOT NULL,
    "agreementId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "deliverables" TEXT[],
    "acceptanceCriteria" TEXT[],
    "allocationMinor" BIGINT NOT NULL,
    "currency" TEXT NOT NULL,
    "ruleIds" TEXT[],
    "taskIds" TEXT[],
    "public" BOOLEAN NOT NULL DEFAULT false,
    "state" "MilestoneState" NOT NULL DEFAULT 'PLANNED',
    "paymentStatus" "PaymentRecordStatus" NOT NULL DEFAULT 'NONE',
    "removedAt" TIMESTAMP(3),
    "revision" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Milestone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MilestoneEvidence" (
    "id" UUID NOT NULL,
    "milestoneId" UUID NOT NULL,
    "submittedById" UUID NOT NULL,
    "note" TEXT NOT NULL,
    "links" TEXT[],
    "contributionIds" TEXT[],
    "aiReview" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MilestoneEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MilestoneReview" (
    "id" UUID NOT NULL,
    "milestoneId" UUID NOT NULL,
    "evidenceId" UUID,
    "reviewerId" UUID NOT NULL,
    "decision" "MilestoneDecision" NOT NULL,
    "rationale" TEXT NOT NULL,
    "aiShown" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MilestoneReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalDisbursement" (
    "id" UUID NOT NULL,
    "milestoneId" UUID NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "currency" TEXT NOT NULL,
    "paidOn" DATE NOT NULL,
    "reference" TEXT NOT NULL,
    "recordedById" UUID NOT NULL,
    "state" "DisbursementState" NOT NULL DEFAULT 'RECORDED',
    "respondedById" UUID,
    "responseNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExternalDisbursement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Milestone_proposalId_position_key" ON "Milestone"("proposalId", "position");

-- AddForeignKey
ALTER TABLE "Milestone" ADD CONSTRAINT "Milestone_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "FundingProposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MilestoneEvidence" ADD CONSTRAINT "MilestoneEvidence_milestoneId_fkey" FOREIGN KEY ("milestoneId") REFERENCES "Milestone"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MilestoneReview" ADD CONSTRAINT "MilestoneReview_milestoneId_fkey" FOREIGN KEY ("milestoneId") REFERENCES "Milestone"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalDisbursement" ADD CONSTRAINT "ExternalDisbursement_milestoneId_fkey" FOREIGN KEY ("milestoneId") REFERENCES "Milestone"("id") ON DELETE CASCADE ON UPDATE CASCADE;


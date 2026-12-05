-- CreateEnum
CREATE TYPE "FundingState" AS ENUM ('INTEREST', 'PROPOSED', 'NEGOTIATING', 'AGREED', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AgreementParty" AS ENUM ('FUNDER', 'OWNER');

-- CreateTable
CREATE TABLE "FundingProposal" (
    "id" UUID NOT NULL,
    "funderOrgId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "state" "FundingState" NOT NULL DEFAULT 'INTEREST',
    "currency" TEXT,
    "proposedTotalMinor" BIGINT,
    "notes" TEXT NOT NULL DEFAULT '',
    "activeAgreementId" UUID,
    "cancelReason" TEXT,
    "createdById" UUID NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FundingProposal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FundingAgreement" (
    "id" UUID NOT NULL,
    "proposalId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "contentHash" TEXT NOT NULL,
    "terms" TEXT NOT NULL,
    "totalMinor" BIGINT NOT NULL,
    "currency" TEXT NOT NULL,
    "milestones" JSONB NOT NULL,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FundingAgreement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgreementApproval" (
    "id" UUID NOT NULL,
    "agreementId" UUID NOT NULL,
    "party" "AgreementParty" NOT NULL,
    "approverUserId" UUID NOT NULL,
    "contentHash" TEXT NOT NULL,
    "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgreementApproval_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FundingProposal_projectId_state_idx" ON "FundingProposal"("projectId", "state");

-- CreateIndex
CREATE INDEX "FundingProposal_funderOrgId_state_idx" ON "FundingProposal"("funderOrgId", "state");

-- CreateIndex
CREATE UNIQUE INDEX "FundingAgreement_proposalId_version_key" ON "FundingAgreement"("proposalId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "AgreementApproval_agreementId_party_key" ON "AgreementApproval"("agreementId", "party");

-- AddForeignKey
ALTER TABLE "FundingProposal" ADD CONSTRAINT "FundingProposal_funderOrgId_fkey" FOREIGN KEY ("funderOrgId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundingProposal" ADD CONSTRAINT "FundingProposal_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundingAgreement" ADD CONSTRAINT "FundingAgreement_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "FundingProposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgreementApproval" ADD CONSTRAINT "AgreementApproval_agreementId_fkey" FOREIGN KEY ("agreementId") REFERENCES "FundingAgreement"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- CreateEnum
CREATE TYPE "AssessmentRunStatus" AS ENUM ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "AssessmentStatus" AS ENUM ('NOT_ASSESSED', 'NOT_MET', 'PARTIAL', 'MET', 'HUMAN_VERIFICATION_REQUIRED');

-- CreateEnum
CREATE TYPE "Applicability" AS ENUM ('APPLICABLE', 'NOT_APPLICABLE');

-- CreateEnum
CREATE TYPE "EvidenceSource" AS ENUM ('REPO_FILE', 'ATTESTATION', 'MANUAL_UPLOAD', 'URL', 'GITHUB_ACTIVITY', 'PROJECT_PROFILE');

-- CreateEnum
CREATE TYPE "EvidenceVisibility" AS ENUM ('PUBLIC', 'PRIVATE');

-- CreateEnum
CREATE TYPE "EvidenceValidity" AS ENUM ('CURRENT', 'STALE', 'SUPERSEDED', 'INVALIDATED');

-- CreateTable
CREATE TABLE "AssessmentRun" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "standardVersion" TEXT NOT NULL,
    "assessorVersion" TEXT NOT NULL,
    "commitSha" TEXT,
    "trigger" TEXT NOT NULL,
    "status" "AssessmentRunStatus" NOT NULL DEFAULT 'QUEUED',
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "metCount" INTEGER,
    "readiness" INTEGER,
    "aiAvailable" BOOLEAN,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "AssessmentRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IndicatorResult" (
    "id" UUID NOT NULL,
    "runId" UUID NOT NULL,
    "indicator" TEXT NOT NULL,
    "status" "AssessmentStatus" NOT NULL,
    "applicability" "Applicability" NOT NULL DEFAULT 'APPLICABLE',
    "applicabilityRationale" TEXT,
    "isMetCounted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "IndicatorResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RuleResult" (
    "id" UUID NOT NULL,
    "runId" UUID NOT NULL,
    "ruleId" TEXT NOT NULL,
    "indicator" TEXT NOT NULL,
    "ruleType" TEXT NOT NULL,
    "mandatory" BOOLEAN NOT NULL,
    "status" "AssessmentStatus" NOT NULL,
    "applicability" "Applicability" NOT NULL DEFAULT 'APPLICABLE',
    "applicabilityRationale" TEXT,
    "confidence" TEXT,
    "findings" TEXT,
    "gaps" TEXT[],
    "recommendedActions" TEXT[],
    "evidenceFingerprint" TEXT NOT NULL,
    "overrideId" UUID,

    CONSTRAINT "RuleResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Evidence" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "sourceType" "EvidenceSource" NOT NULL,
    "ref" TEXT NOT NULL,
    "commitSha" TEXT,
    "path" TEXT,
    "lineStart" INTEGER,
    "lineEnd" INTEGER,
    "sha" TEXT,
    "excerpt" TEXT,
    "visibility" "EvidenceVisibility" NOT NULL DEFAULT 'PUBLIC',
    "validity" "EvidenceValidity" NOT NULL DEFAULT 'CURRENT',
    "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RuleResultEvidence" (
    "ruleResultId" UUID NOT NULL,
    "evidenceId" UUID NOT NULL,

    CONSTRAINT "RuleResultEvidence_pkey" PRIMARY KEY ("ruleResultId","evidenceId")
);

-- CreateTable
CREATE TABLE "HumanOverride" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "ruleId" TEXT NOT NULL,
    "status" "AssessmentStatus" NOT NULL,
    "rationale" TEXT NOT NULL,
    "evidenceIds" TEXT[],
    "evidenceFingerprint" TEXT NOT NULL,
    "actorUserId" UUID NOT NULL,
    "challengedByRunId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HumanOverride_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttestationAnswer" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "questionId" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "answeredById" UUID NOT NULL,
    "answeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verifiedById" UUID,
    "verifiedAt" TIMESTAMP(3),

    CONSTRAINT "AttestationAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssessmentRun_projectId_createdAt_idx" ON "AssessmentRun"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "AssessmentRun_projectId_isCurrent_idx" ON "AssessmentRun"("projectId", "isCurrent");

-- CreateIndex
CREATE UNIQUE INDEX "IndicatorResult_runId_indicator_key" ON "IndicatorResult"("runId", "indicator");

-- CreateIndex
CREATE UNIQUE INDEX "RuleResult_runId_ruleId_key" ON "RuleResult"("runId", "ruleId");

-- CreateIndex
CREATE INDEX "Evidence_projectId_validity_idx" ON "Evidence"("projectId", "validity");

-- CreateIndex
CREATE INDEX "Evidence_projectId_ref_idx" ON "Evidence"("projectId", "ref");

-- CreateIndex
CREATE INDEX "HumanOverride_projectId_ruleId_idx" ON "HumanOverride"("projectId", "ruleId");

-- CreateIndex
CREATE UNIQUE INDEX "AttestationAnswer_projectId_questionId_key" ON "AttestationAnswer"("projectId", "questionId");

-- AddForeignKey
ALTER TABLE "AssessmentRun" ADD CONSTRAINT "AssessmentRun_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IndicatorResult" ADD CONSTRAINT "IndicatorResult_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AssessmentRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RuleResult" ADD CONSTRAINT "RuleResult_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AssessmentRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidence" ADD CONSTRAINT "Evidence_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RuleResultEvidence" ADD CONSTRAINT "RuleResultEvidence_ruleResultId_fkey" FOREIGN KEY ("ruleResultId") REFERENCES "RuleResult"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RuleResultEvidence" ADD CONSTRAINT "RuleResultEvidence_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "Evidence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HumanOverride" ADD CONSTRAINT "HumanOverride_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttestationAnswer" ADD CONSTRAINT "AttestationAnswer_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;


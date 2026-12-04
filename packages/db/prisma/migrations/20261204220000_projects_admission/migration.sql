-- CreateEnum
CREATE TYPE "ProjectState" AS ENUM ('DRAFT', 'SUBMITTED', 'SCREENING', 'UNDER_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'REJECTED', 'SUSPENDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProjectVisibility" AS ENUM ('PUBLIC', 'UNLISTED');

-- CreateEnum
CREATE TYPE "ProjectCategory" AS ENUM ('OPEN_SOFTWARE', 'OPEN_CONTENT', 'OPEN_DATA', 'OPEN_AI_MODEL');

-- CreateEnum
CREATE TYPE "ProjectMaturity" AS ENUM ('IDEA', 'PROTOTYPE', 'PILOT', 'PRODUCTION', 'SCALING');

-- CreateEnum
CREATE TYPE "ProjectRole" AS ENUM ('OWNER', 'MAINTAINER', 'COLLABORATOR');

-- CreateEnum
CREATE TYPE "ScreeningStatus" AS ENUM ('COMPLETED', 'UNAVAILABLE');

-- CreateEnum
CREATE TYPE "AdmissionDecision" AS ENUM ('APPROVE', 'REJECT', 'REQUEST_CHANGES', 'ESCALATE');

-- CreateTable
CREATE TABLE "Project" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "summary" TEXT,
    "problem" TEXT,
    "intendedUsers" TEXT,
    "category" "ProjectCategory",
    "maturity" "ProjectMaturity",
    "license" TEXT,
    "links" JSONB NOT NULL DEFAULT '{}',
    "contactPreferences" JSONB NOT NULL DEFAULT '{}',
    "state" "ProjectState" NOT NULL DEFAULT 'DRAFT',
    "visibility" "ProjectVisibility" NOT NULL DEFAULT 'PUBLIC',
    "ownerUserId" UUID,
    "ownerOrgId" UUID,
    "sponsorshipEnabled" BOOLEAN NOT NULL DEFAULT false,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "submittedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectMembership" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" "ProjectRole" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectMembership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectSdg" (
    "projectId" UUID NOT NULL,
    "sdgId" INTEGER NOT NULL,
    "rationale" TEXT,

    CONSTRAINT "ProjectSdg_pkey" PRIMARY KEY ("projectId","sdgId")
);

-- CreateTable
CREATE TABLE "OwnerAttestation" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "textVersion" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OwnerAttestation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScreeningReport" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "projectRevision" INTEGER NOT NULL,
    "status" "ScreeningStatus" NOT NULL,
    "findings" JSONB,
    "harmConcern" BOOLEAN NOT NULL DEFAULT false,
    "agentRunId" UUID,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScreeningReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdmissionReview" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "screeningReportId" UUID,
    "reviewerId" UUID NOT NULL,
    "decision" "AdmissionDecision" NOT NULL,
    "rationale" TEXT,
    "evidenceSnapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdmissionReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Project_slug_key" ON "Project"("slug");

-- CreateIndex
CREATE INDEX "Project_state_visibility_idx" ON "Project"("state", "visibility");

-- CreateIndex
CREATE INDEX "Project_ownerUserId_idx" ON "Project"("ownerUserId");

-- CreateIndex
CREATE INDEX "Project_ownerOrgId_idx" ON "Project"("ownerOrgId");

-- CreateIndex
CREATE INDEX "ProjectMembership_userId_idx" ON "ProjectMembership"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectMembership_projectId_userId_key" ON "ProjectMembership"("projectId", "userId");

-- CreateIndex
CREATE INDEX "OwnerAttestation_projectId_idx" ON "OwnerAttestation"("projectId");

-- CreateIndex
CREATE INDEX "ScreeningReport_projectId_createdAt_idx" ON "ScreeningReport"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "AdmissionReview_projectId_createdAt_idx" ON "AdmissionReview"("projectId", "createdAt");

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_ownerOrgId_fkey" FOREIGN KEY ("ownerOrgId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectMembership" ADD CONSTRAINT "ProjectMembership_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectMembership" ADD CONSTRAINT "ProjectMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectSdg" ADD CONSTRAINT "ProjectSdg_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectSdg" ADD CONSTRAINT "ProjectSdg_sdgId_fkey" FOREIGN KEY ("sdgId") REFERENCES "Sdg"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OwnerAttestation" ADD CONSTRAINT "OwnerAttestation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScreeningReport" ADD CONSTRAINT "ScreeningReport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdmissionReview" ADD CONSTRAINT "AdmissionReview_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdmissionReview" ADD CONSTRAINT "AdmissionReview_screeningReportId_fkey" FOREIGN KEY ("screeningReportId") REFERENCES "ScreeningReport"("id") ON DELETE SET NULL ON UPDATE CASCADE;


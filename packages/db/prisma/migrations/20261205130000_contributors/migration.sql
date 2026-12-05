-- CreateEnum
CREATE TYPE "ExperienceLevel" AS ENUM ('NEW', 'SOME', 'EXPERIENCED');

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('REQUESTED', 'APPROVED', 'DECLINED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "ContributionType" AS ENUM ('CODE', 'DOCS', 'DESIGN', 'TRANSLATION', 'RESEARCH', 'COMMUNITY', 'OTHER');

-- CreateEnum
CREATE TYPE "ContributionStatus" AS ENUM ('VERIFIED', 'UNCLAIMED', 'REVOKED');

-- CreateEnum
CREATE TYPE "CorrectionStatus" AS ENUM ('OPEN', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "Skill" (
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Skill_pkey" PRIMARY KEY ("slug")
);

-- CreateTable
CREATE TABLE "ContributorProfile" (
    "userId" UUID NOT NULL,
    "handle" TEXT NOT NULL,
    "headline" TEXT,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sdgInterests" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "experience" "ExperienceLevel",
    "availabilityHours" INTEGER,
    "portfolioLinks" JSONB NOT NULL DEFAULT '[]',
    "publicFields" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "publicAttribution" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContributorProfile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "TaskAssignment" (
    "id" UUID NOT NULL,
    "taskId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'REQUESTED',
    "message" TEXT,
    "decidedById" UUID,
    "decidedAt" TIMESTAMP(3),
    "submissionUrl" TEXT,
    "submissionNote" TEXT,
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contribution" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "taskId" UUID,
    "contributorUserId" UUID,
    "githubUserId" BIGINT,
    "githubLogin" TEXT,
    "githubPrId" BIGINT,
    "type" "ContributionType" NOT NULL,
    "title" TEXT NOT NULL,
    "evidence" JSONB NOT NULL DEFAULT '[]',
    "status" "ContributionStatus" NOT NULL,
    "verifiedById" UUID,
    "verifiedAt" TIMESTAMP(3) NOT NULL,
    "publicAttribution" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Contribution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContributionCorrection" (
    "id" UUID NOT NULL,
    "contributionId" UUID NOT NULL,
    "requestedById" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "proposal" JSONB NOT NULL,
    "status" "CorrectionStatus" NOT NULL DEFAULT 'OPEN',
    "decidedById" UUID,
    "decidedAt" TIMESTAMP(3),
    "decisionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContributionCorrection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateLimitBucket" (
    "key" TEXT NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "RateLimitBucket_pkey" PRIMARY KEY ("key","windowStart")
);

-- CreateIndex
CREATE UNIQUE INDEX "ContributorProfile_handle_key" ON "ContributorProfile"("handle");

-- CreateIndex
CREATE INDEX "ContributorProfile_skills_idx" ON "ContributorProfile" USING GIN ("skills");

-- CreateIndex
CREATE INDEX "TaskAssignment_taskId_status_idx" ON "TaskAssignment"("taskId", "status");

-- CreateIndex
CREATE INDEX "TaskAssignment_userId_createdAt_idx" ON "TaskAssignment"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Contribution_contributorUserId_status_idx" ON "Contribution"("contributorUserId", "status");

-- CreateIndex
CREATE INDEX "Contribution_githubUserId_status_idx" ON "Contribution"("githubUserId", "status");

-- CreateIndex
CREATE INDEX "Contribution_projectId_verifiedAt_idx" ON "Contribution"("projectId", "verifiedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Contribution_projectId_githubPrId_key" ON "Contribution"("projectId", "githubPrId");

-- CreateIndex
CREATE UNIQUE INDEX "Contribution_taskId_contributorUserId_key" ON "Contribution"("taskId", "contributorUserId");

-- CreateIndex
CREATE INDEX "ContributionCorrection_contributionId_idx" ON "ContributionCorrection"("contributionId");

-- CreateIndex
CREATE INDEX "ContributionCorrection_status_createdAt_idx" ON "ContributionCorrection"("status", "createdAt");

-- CreateIndex
CREATE INDEX "RateLimitBucket_windowStart_idx" ON "RateLimitBucket"("windowStart");

-- AddForeignKey
ALTER TABLE "ContributorProfile" ADD CONSTRAINT "ContributorProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContributionCorrection" ADD CONSTRAINT "ContributionCorrection_contributionId_fkey" FOREIGN KEY ("contributionId") REFERENCES "Contribution"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Seed skill taxonomy (admins can add more).
INSERT INTO "Skill" ("slug", "name", "category") VALUES
  ('typescript', 'TypeScript', 'engineering'), ('javascript', 'JavaScript', 'engineering'), ('python', 'Python', 'engineering'),
  ('java', 'Java', 'engineering'), ('go', 'Go', 'engineering'), ('php', 'PHP', 'engineering'), ('ruby', 'Ruby', 'engineering'),
  ('kotlin', 'Kotlin', 'engineering'), ('swift', 'Swift', 'engineering'), ('rust', 'Rust', 'engineering'), ('csharp', 'C#', 'engineering'),
  ('frontend', 'Frontend development', 'engineering'), ('backend', 'Backend development', 'engineering'),
  ('mobile', 'Mobile development', 'engineering'), ('devops', 'DevOps and deployment', 'engineering'),
  ('databases', 'Databases', 'engineering'), ('testing', 'Testing and QA', 'engineering'), ('security', 'Security', 'engineering'),
  ('data-science', 'Data science', 'data'), ('machine-learning', 'Machine learning', 'data'), ('gis', 'GIS and mapping', 'data'),
  ('technical-writing', 'Technical writing', 'documentation'), ('translation', 'Translation and localization', 'documentation'),
  ('ux-design', 'UX design', 'design'), ('accessibility', 'Accessibility', 'design'),
  ('licensing', 'Open source licensing', 'governance'), ('privacy', 'Privacy and data protection', 'governance'),
  ('governance', 'Project governance', 'governance'), ('community', 'Community management', 'community'),
  ('research', 'User research', 'research')
ON CONFLICT ("slug") DO NOTHING;

-- CreateEnum
CREATE TYPE "ApplicationAnswerState" AS ENUM ('MISSING', 'AI_DRAFT', 'OWNER_EDITED', 'OWNER_CONFIRMED');

-- CreateTable
CREATE TABLE "ApplicationFormVersion" (
    "id" UUID NOT NULL,
    "version" TEXT NOT NULL,
    "questions" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationFormVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApplicationDraft" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "formVersionId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApplicationDraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApplicationAnswer" (
    "id" UUID NOT NULL,
    "draftId" UUID NOT NULL,
    "questionId" TEXT NOT NULL,
    "value" JSONB,
    "state" "ApplicationAnswerState" NOT NULL DEFAULT 'MISSING',
    "sources" JSONB NOT NULL DEFAULT '[]',
    "suggestedUpdate" JSONB,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "updatedById" UUID,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApplicationAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApplicationAnswerRevision" (
    "id" UUID NOT NULL,
    "answerId" UUID NOT NULL,
    "value" JSONB,
    "state" "ApplicationAnswerState" NOT NULL,
    "actorKind" TEXT NOT NULL,
    "actorUserId" UUID,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationAnswerRevision_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ApplicationFormVersion_version_key" ON "ApplicationFormVersion"("version");

-- CreateIndex
CREATE UNIQUE INDEX "ApplicationDraft_projectId_key" ON "ApplicationDraft"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "ApplicationAnswer_draftId_questionId_key" ON "ApplicationAnswer"("draftId", "questionId");

-- CreateIndex
CREATE INDEX "ApplicationAnswerRevision_answerId_createdAt_idx" ON "ApplicationAnswerRevision"("answerId", "createdAt");

-- AddForeignKey
ALTER TABLE "ApplicationDraft" ADD CONSTRAINT "ApplicationDraft_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApplicationDraft" ADD CONSTRAINT "ApplicationDraft_formVersionId_fkey" FOREIGN KEY ("formVersionId") REFERENCES "ApplicationFormVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApplicationAnswer" ADD CONSTRAINT "ApplicationAnswer_draftId_fkey" FOREIGN KEY ("draftId") REFERENCES "ApplicationDraft"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApplicationAnswerRevision" ADD CONSTRAINT "ApplicationAnswerRevision_answerId_fkey" FOREIGN KEY ("answerId") REFERENCES "ApplicationAnswer"("id") ON DELETE CASCADE ON UPDATE CASCADE;


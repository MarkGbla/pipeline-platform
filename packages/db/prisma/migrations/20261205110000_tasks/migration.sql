-- CreateEnum
CREATE TYPE "TaskState" AS ENUM ('PROPOSED', 'OPEN', 'ASSIGNED', 'IN_PROGRESS', 'IN_REVIEW', 'ACCEPTED', 'CHANGES_REQUESTED', 'CLOSED', 'DEFERRED');

-- CreateEnum
CREATE TYPE "TaskSource" AS ENUM ('AI', 'MAINTAINER');

-- CreateEnum
CREATE TYPE "TaskPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateTable
CREATE TABLE "Task" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "guidance" JSONB,
    "state" "TaskState" NOT NULL DEFAULT 'PROPOSED',
    "priority" "TaskPriority" NOT NULL DEFAULT 'MEDIUM',
    "labels" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "complexity" INTEGER,
    "dependsOn" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "source" "TaskSource" NOT NULL,
    "dedupeHash" TEXT,
    "duplicateOfId" UUID,
    "githubIssueNumber" INTEGER,
    "githubPrNumbers" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "revision" INTEGER NOT NULL DEFAULT 0,
    "createdByUserId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskIndicator" (
    "taskId" UUID NOT NULL,
    "ruleId" TEXT NOT NULL,
    "indicator" TEXT NOT NULL,

    CONSTRAINT "TaskIndicator_pkey" PRIMARY KEY ("taskId","ruleId")
);

-- CreateTable
CREATE TABLE "TaskEvent" (
    "id" UUID NOT NULL,
    "taskId" UUID NOT NULL,
    "actorUserId" UUID,
    "kind" TEXT NOT NULL,
    "fromState" "TaskState",
    "toState" "TaskState",
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Task_projectId_state_idx" ON "Task"("projectId", "state");

-- CreateIndex
CREATE UNIQUE INDEX "Task_projectId_dedupeHash_key" ON "Task"("projectId", "dedupeHash");

-- CreateIndex
CREATE INDEX "TaskIndicator_ruleId_idx" ON "TaskIndicator"("ruleId");

-- CreateIndex
CREATE INDEX "TaskEvent_taskId_createdAt_idx" ON "TaskEvent"("taskId", "createdAt");

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskIndicator" ADD CONSTRAINT "TaskIndicator_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskEvent" ADD CONSTRAINT "TaskEvent_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;


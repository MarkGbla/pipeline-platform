-- CreateEnum
CREATE TYPE "AssistantRole" AS ENUM ('USER', 'ASSISTANT');

-- CreateEnum
CREATE TYPE "AssistantStatus" AS ENUM ('PENDING', 'DONE', 'FAILED');

-- CreateTable
CREATE TABLE "AssistantMessage" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" "AssistantRole" NOT NULL,
    "content" JSONB NOT NULL,
    "status" "AssistantStatus" NOT NULL DEFAULT 'DONE',
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssistantMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssistantMessage_projectId_userId_createdAt_idx" ON "AssistantMessage"("projectId", "userId", "createdAt");

-- CreateIndex
CREATE INDEX "AssistantMessage_expiresAt_idx" ON "AssistantMessage"("expiresAt");


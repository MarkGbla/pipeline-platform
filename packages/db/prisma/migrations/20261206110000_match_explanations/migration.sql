-- CreateTable
CREATE TABLE "MatchExplanation" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "taskId" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MatchExplanation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MatchExplanation_taskId_idx" ON "MatchExplanation"("taskId");

-- CreateIndex
CREATE UNIQUE INDEX "MatchExplanation_userId_taskId_key" ON "MatchExplanation"("userId", "taskId");

-- AddForeignKey
ALTER TABLE "MatchExplanation" ADD CONSTRAINT "MatchExplanation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchExplanation" ADD CONSTRAINT "MatchExplanation_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;


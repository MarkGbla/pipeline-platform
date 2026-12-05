-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "githubIssueRepositoryId" UUID;

-- CreateTable
CREATE TABLE "ProjectSetting" (
    "projectId" UUID NOT NULL,
    "issuePublishingAuthorizedAt" TIMESTAMP(3),
    "issuePublishingAuthorizedById" UUID,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectSetting_pkey" PRIMARY KEY ("projectId")
);

-- CreateIndex
CREATE INDEX "Task_githubIssueRepositoryId_githubIssueNumber_idx" ON "Task"("githubIssueRepositoryId", "githubIssueNumber");

-- AddForeignKey
ALTER TABLE "ProjectSetting" ADD CONSTRAINT "ProjectSetting_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- AlterTable
ALTER TABLE "Repository" ADD COLUMN     "activity" JSONB,
ADD COLUMN     "activityAt" TIMESTAMP(3);

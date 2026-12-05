-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "DataRequestType" ADD VALUE 'CORRECTION';
ALTER TYPE "DataRequestType" ADD VALUE 'OBJECTION';

-- AlterEnum
ALTER TYPE "UserStatus" ADD VALUE 'DELETED';

-- AlterTable
ALTER TABLE "DataRequest" ADD COLUMN     "dueAt" TIMESTAMP(3),
ADD COLUMN     "handledById" UUID,
ADD COLUMN     "resolution" TEXT,
ADD COLUMN     "verifiedVia" TEXT NOT NULL DEFAULT 'session';


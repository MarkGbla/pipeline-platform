-- CreateEnum
CREATE TYPE "ExternalApplicationState" AS ENUM ('SUBMITTED', 'IN_REVIEW', 'CHANGES_REQUESTED', 'DECLINED', 'RECOGNIZED_PENDING_VERIFICATION');

-- CreateTable
CREATE TABLE "ExternalApplicationStatus" (
    "projectId" UUID NOT NULL,
    "state" "ExternalApplicationState" NOT NULL,
    "submittedOn" DATE NOT NULL,
    "registryUrl" TEXT,
    "note" TEXT,
    "updatedById" UUID NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExternalApplicationStatus_pkey" PRIMARY KEY ("projectId")
);

-- CreateTable
CREATE TABLE "RegistryVerification" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "verifiedById" UUID NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    "revokedById" UUID,

    CONSTRAINT "RegistryVerification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RegistryVerification_projectId_revokedAt_idx" ON "RegistryVerification"("projectId", "revokedAt");

-- AddForeignKey
ALTER TABLE "ExternalApplicationStatus" ADD CONSTRAINT "ExternalApplicationStatus_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistryVerification" ADD CONSTRAINT "RegistryVerification_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;


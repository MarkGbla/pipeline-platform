-- CreateEnum
CREATE TYPE "OrgVerificationState" AS ENUM ('PENDING', 'INFO_REQUESTED', 'VERIFIED', 'REJECTED', 'REVOKED', 'SUPERSEDED');

-- CreateTable
CREATE TABLE "OrgVerification" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "state" "OrgVerificationState" NOT NULL DEFAULT 'PENDING',
    "legalName" TEXT NOT NULL,
    "registrationCountry" TEXT NOT NULL,
    "registrationNumber" TEXT,
    "website" TEXT NOT NULL,
    "officialEmail" TEXT NOT NULL,
    "emailTokenHash" TEXT,
    "emailTokenExpiresAt" TIMESTAMP(3),
    "emailVerifiedAt" TIMESTAMP(3),
    "documents" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "contactName" TEXT NOT NULL,
    "requestedById" UUID NOT NULL,
    "decidedById" UUID,
    "decisionReason" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrgVerification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OrgVerification_emailTokenHash_key" ON "OrgVerification"("emailTokenHash");

-- CreateIndex
CREATE INDEX "OrgVerification_orgId_createdAt_idx" ON "OrgVerification"("orgId", "createdAt");

-- CreateIndex
CREATE INDEX "OrgVerification_state_createdAt_idx" ON "OrgVerification"("state", "createdAt");

-- AddForeignKey
ALTER TABLE "OrgVerification" ADD CONSTRAINT "OrgVerification_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;


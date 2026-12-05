-- Platform staff move from User."platformRoles" to their own table (who granted, when, why, revocation).

-- CreateTable
CREATE TABLE "PlatformAdmin" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" "PlatformRole" NOT NULL DEFAULT 'ADMIN',
    "grantedById" UUID,
    "grantReason" TEXT NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    "revokedById" UUID,
    "revokeReason" TEXT,

    CONSTRAINT "PlatformAdmin_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PlatformAdmin_userId_key" ON "PlatformAdmin"("userId");

-- AddForeignKey
ALTER TABLE "PlatformAdmin" ADD CONSTRAINT "PlatformAdmin_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Copy existing staff (ADMIN wins over MODERATOR).
INSERT INTO "PlatformAdmin" ("id", "userId", "role", "grantReason")
SELECT gen_random_uuid(), "id",
       CASE WHEN 'ADMIN' = ANY("platformRoles") THEN 'ADMIN'::"PlatformRole" ELSE 'MODERATOR'::"PlatformRole" END,
       'Migrated from User.platformRoles'
FROM "User"
WHERE cardinality("platformRoles") > 0;

-- AlterTable
ALTER TABLE "User" DROP COLUMN "platformRoles";

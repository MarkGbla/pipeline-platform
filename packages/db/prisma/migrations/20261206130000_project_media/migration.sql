-- Project showcase: images (re-encoded WebP in object storage) and a demo video link.
CREATE TYPE "MediaKind" AS ENUM ('DESKTOP', 'MOBILE', 'PHOTO');

ALTER TABLE "Project" ADD COLUMN "demoVideoUrl" TEXT;

CREATE TABLE "ProjectMedia" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "kind" "MediaKind" NOT NULL DEFAULT 'DESKTOP',
    "caption" TEXT NOT NULL DEFAULT '',
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "bytes" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProjectMedia_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProjectMedia_key_key" ON "ProjectMedia"("key");
CREATE INDEX "ProjectMedia_projectId_position_idx" ON "ProjectMedia"("projectId", "position");

ALTER TABLE "ProjectMedia" ADD CONSTRAINT "ProjectMedia_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

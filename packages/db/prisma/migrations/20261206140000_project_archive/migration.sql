-- Owners archive and restore their projects; admins' archives stay admin-only to undo.
ALTER TABLE "Project" ADD COLUMN "archivedAt" TIMESTAMP(3),
ADD COLUMN "archivedFrom" "ProjectState",
ADD COLUMN "archivedByAdmin" BOOLEAN NOT NULL DEFAULT false;

-- Before this, only admins could archive.
UPDATE "Project" SET "archivedByAdmin" = true, "archivedAt" = "updatedAt" WHERE "state" = 'ARCHIVED';

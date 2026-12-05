-- Full-text search for public discovery (P1.11). A trigger keeps the vector in step with the source columns
-- (Prisma cannot model generated columns, so a plain column + trigger avoids schema drift).
ALTER TABLE "Project" ADD COLUMN "searchVector" tsvector;

CREATE FUNCTION project_search_vector() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW."searchVector" :=
    setweight(to_tsvector('simple', coalesce(NEW."name", '')), 'A') ||
    setweight(to_tsvector('english', coalesce(NEW."summary", '')), 'B') ||
    setweight(to_tsvector('english', coalesce(NEW."problem", '')), 'C');
  RETURN NEW;
END $$;

CREATE TRIGGER project_search_vector BEFORE INSERT OR UPDATE OF "name", "summary", "problem" ON "Project"
  FOR EACH ROW EXECUTE FUNCTION project_search_vector();

UPDATE "Project" SET "name" = "name";

-- CreateIndex
CREATE INDEX "Project_searchVector_idx" ON "Project" USING GIN ("searchVector");

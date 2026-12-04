-- Runs once, as the superuser, when the Compose volume is first created.
-- pipeline_migrator owns the schema (DDL); pipeline_app gets DML only. Dev passwords; real ones come from secrets.
CREATE ROLE pipeline_migrator LOGIN CREATEDB PASSWORD 'migrator'; -- CREATEDB: prisma migrate dev needs a shadow DB (dev only)
CREATE ROLE pipeline_app LOGIN PASSWORD 'app';
GRANT ALL ON DATABASE pipeline TO pipeline_migrator;
GRANT CONNECT ON DATABASE pipeline TO pipeline_app;
\connect pipeline
ALTER SCHEMA public OWNER TO pipeline_migrator;
GRANT USAGE ON SCHEMA public TO pipeline_app;
ALTER DEFAULT PRIVILEGES FOR ROLE pipeline_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO pipeline_app;
ALTER DEFAULT PRIVILEGES FOR ROLE pipeline_migrator IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO pipeline_app;

-- Mastra workflow state lives in its own schema; tables are created at deploy time by the migrator.
CREATE SCHEMA mastra AUTHORIZATION pipeline_migrator;
GRANT USAGE ON SCHEMA mastra TO pipeline_app;
ALTER DEFAULT PRIVILEGES FOR ROLE pipeline_migrator IN SCHEMA mastra
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO pipeline_app;

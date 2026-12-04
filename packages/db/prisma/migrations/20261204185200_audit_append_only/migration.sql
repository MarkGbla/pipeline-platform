-- AuditEvent is append-only for the runtime role. Skipped where the role does not exist (e.g. test containers).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pipeline_app') THEN
    REVOKE UPDATE, DELETE, TRUNCATE ON "AuditEvent" FROM pipeline_app;
  END IF;
END $$;

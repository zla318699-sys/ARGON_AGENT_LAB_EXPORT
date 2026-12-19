-- Run once as a Postgres superuser, for local development only.
-- ascend_owner owns the schema and runs migrations.
-- ascend_app is what the API connects as: no superuser, no BYPASSRLS.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'ascend_owner') THEN
    CREATE ROLE ascend_owner LOGIN PASSWORD 'ascend_owner_dev' NOSUPERUSER NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'ascend_app') THEN
    CREATE ROLE ascend_app LOGIN PASSWORD 'ascend_app_dev' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
  END IF;
END $$;

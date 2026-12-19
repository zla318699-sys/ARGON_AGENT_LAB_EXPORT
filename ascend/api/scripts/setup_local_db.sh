#!/usr/bin/env bash
# Local development only: create the roles and database, migrate, then seed demo data.
# Needs a Postgres superuser URL in ASCEND_ADMIN_URL (psql format) and a demo password.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ASCEND_ADMIN_URL:?set ASCEND_ADMIN_URL, e.g. postgresql://postgres:postgres@127.0.0.1:5432/postgres}"
: "${ASCEND_DEMO_PASSWORD:?set ASCEND_DEMO_PASSWORD for the demo accounts}"
psql "$ASCEND_ADMIN_URL" -q -v ON_ERROR_STOP=1 -f scripts/bootstrap_roles.sql
psql "$ASCEND_ADMIN_URL" -tAc "SELECT 1 FROM pg_database WHERE datname = 'ascend'" | grep -q 1 \
  || psql "$ASCEND_ADMIN_URL" -q -c "CREATE DATABASE ascend OWNER ascend_owner"
psql "$ASCEND_ADMIN_URL" -q -c "GRANT CONNECT ON DATABASE ascend TO ascend_app"
export ASCEND_MIGRATION_DATABASE_URL="${ASCEND_MIGRATION_DATABASE_URL:-postgresql+psycopg://ascend_owner:ascend_owner_dev@127.0.0.1:5432/ascend}"
python3 -m alembic upgrade head
python3 -m ascend_api.seed

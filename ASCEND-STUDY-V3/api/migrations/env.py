"""Alembic environment. The URL comes from the caller (dbadmin) or ASCEND_MIGRATION_DATABASE_URL, never from alembic.ini."""

from __future__ import annotations

import os

from alembic import context
from sqlalchemy import create_engine, pool

from ascend_api.core.db import normalize_url

config = context.config
url = config.attributes.get("url") or os.environ.get("ASCEND_MIGRATION_DATABASE_URL")
if not url:
    raise RuntimeError("Set ASCEND_MIGRATION_DATABASE_URL to the migration role's connection URL.")
if context.is_offline_mode():
    raise RuntimeError("Offline SQL generation is not supported; run migrations against a database.")

engine = create_engine(normalize_url(url), poolclass=pool.NullPool)
with engine.connect() as connection:
    context.configure(connection=connection, target_metadata=None, transaction_per_migration=True)
    with context.begin_transaction():
        context.run_migrations()
engine.dispose()

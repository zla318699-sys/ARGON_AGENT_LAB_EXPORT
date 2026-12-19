"""Alembic environment. Migrations run as the schema-owner role, never as the app role (section 14)."""

import os

from alembic import context
from sqlalchemy import create_engine, pool

URL_VARIABLE = "ASCEND_MIGRATION_DATABASE_URL"


def run_migrations_online() -> None:
    url = os.environ.get(URL_VARIABLE)
    if not url:
        raise RuntimeError(f"{URL_VARIABLE} is not set: give the SQLAlchemy URL of the schema-owner role.")
    engine = create_engine(url, poolclass=pool.NullPool)
    try:
        with engine.connect() as connection:
            # Phase 1 sets target_metadata to the models' MetaData.
            context.configure(connection=connection, target_metadata=None)
            with context.begin_transaction():
                context.run_migrations()
    finally:
        engine.dispose()


if context.is_offline_mode():
    raise RuntimeError("Offline SQL generation is not set up; run migrations against a database.")
run_migrations_online()

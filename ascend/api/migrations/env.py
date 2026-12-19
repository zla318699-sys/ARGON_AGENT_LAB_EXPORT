import os

from alembic import context
from sqlalchemy import create_engine

from ascend_api.models import Base

# Migrations run as the schema owner role, never as the app role.
url = context.config.get_main_option("sqlalchemy.url") or os.environ["ASCEND_MIGRATION_DATABASE_URL"]


def run() -> None:
    engine = create_engine(url)
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=Base.metadata)
        with context.begin_transaction():
            context.run_migrations()
    engine.dispose()


run()

"""Guards used inside migrations, so `alembic downgrade` run by hand cannot drop real data by accident."""

from __future__ import annotations

import os

from alembic import op
from sqlalchemy import text

TEST_MARKER = "ascend:test-database"


def guard_downgrade() -> None:
    """Allow downgrades on marked test databases, or when ASCEND_ALLOW_DOWNGRADE=1 is set on purpose."""
    marker = (
        op.get_bind()
        .execute(text("SELECT shobj_description(oid, 'pg_database') FROM pg_database WHERE datname = current_database()"))
        .scalar()
    )
    if marker != TEST_MARKER and os.environ.get("ASCEND_ALLOW_DOWNGRADE") != "1":
        raise RuntimeError(
            "Refusing to downgrade a database without the test marker. "
            "Back it up, then set ASCEND_ALLOW_DOWNGRADE=1 if you really mean it."
        )


def run(statements: list[str]) -> None:
    for statement in statements:
        op.execute(text(statement))

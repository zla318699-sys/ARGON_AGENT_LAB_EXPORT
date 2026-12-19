import uuid
from collections.abc import Iterator
from contextlib import contextmanager

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.orm import Session, sessionmaker


def make_engine(url: str) -> Engine:
    return create_engine(url, pool_pre_ping=True)


def make_session_factory(engine: Engine) -> sessionmaker[Session]:
    return sessionmaker(bind=engine, expire_on_commit=False)


@contextmanager
def tenant_scope(factory: sessionmaker[Session], tenant_id: uuid.UUID) -> Iterator[Session]:
    """A transaction in which row-level security only shows one tenant's rows."""
    with factory() as session, session.begin():
        session.execute(text("SELECT set_config('app.tenant_id', :tid, true)"), {"tid": str(tenant_id)})
        yield session


@contextmanager
def system_scope(factory: sessionmaker[Session]) -> Iterator[Session]:
    """A transaction with no tenant set: RLS hides every tenant-owned row."""
    with factory() as session, session.begin():
        yield session

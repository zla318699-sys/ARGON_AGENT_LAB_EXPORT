# Fixture for no-sql-string-building: values reach SQL only as bound parameters or psycopg.sql objects.
from psycopg import sql
from sqlalchemy import text


def bad(conn, session, name, table):
    # ruleid: no-sql-string-building
    conn.execute(f"select * from users where name = '{name}'")
    # ruleid: no-sql-string-building
    conn.execute("select * from users where name = '%s'" % name)
    # ruleid: no-sql-string-building
    conn.execute("select * from {}".format(table))
    # ruleid: no-sql-string-building
    conn.execute("select * from users where name = '" + name + "'")
    # ruleid: no-sql-string-building
    session.execute(text(f"select * from {table}"))
    query = f"delete from {table}"
    # ruleid: no-sql-string-building
    conn.execute(query)
    # ruleid: no-sql-string-building
    conn.execute(sql.SQL(f"drop table {table}"))


def good(conn, session, name, table):
    # ok: no-sql-string-building
    conn.execute("select * from users where name = %s", (name,))
    # ok: no-sql-string-building
    session.execute(text("select * from users where name = :name"), {"name": name})
    # ok: no-sql-string-building
    conn.execute(sql.SQL("create database {}").format(sql.Identifier(table)))


def unrelated(logger, name):
    # ok: no-sql-string-building
    logger.info(f"looked up {name}")

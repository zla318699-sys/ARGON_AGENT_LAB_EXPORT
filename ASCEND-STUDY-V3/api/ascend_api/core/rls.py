"""SQL builders for row-level security, used by every migration that adds tenant tables.

Policies apply to every role (no TO clause) and tables use FORCE ROW LEVEL SECURITY,
so even the migrator must set a tenant context to read or write tenant rows.
(SELECT fn()) wraps make Postgres evaluate the context once per statement.
"""

from __future__ import annotations

from collections.abc import Iterable

from ascend_api.core.permissions import Role

TENANT = "(SELECT public.app_current_tenant())"
USER = "(SELECT public.app_current_user())"
ROLE = "(SELECT public.app_current_role())"


def tenant_table(table: str, *, writers: Iterable[Role | str], grants: str = "SELECT, INSERT, UPDATE, DELETE") -> list[str]:
    """Rows every member of the current tenant reads; only the roles in `writers` add, change or delete them.

    The roles are required so each table states who writes it in the database as well as in the API (SEC-017).
    """
    roles = sorted({Role(role).value for role in writers})
    if not roles:
        raise ValueError(f"{table}: name at least one role that writes it")
    inside = f"tenant_id = {TENANT}"
    may_write = f"{inside} AND {ROLE} IN ({', '.join(repr(role) for role in roles)})"
    return [
        f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY",
        f"ALTER TABLE public.{table} FORCE ROW LEVEL SECURITY",
        f"CREATE POLICY {table}_read ON public.{table} FOR SELECT USING ({inside})",
        f"CREATE POLICY {table}_insert ON public.{table} FOR INSERT WITH CHECK ({may_write})",
        f"CREATE POLICY {table}_update ON public.{table} FOR UPDATE USING ({may_write}) WITH CHECK ({may_write})",
        f"CREATE POLICY {table}_delete ON public.{table} FOR DELETE USING ({may_write})",
        f"GRANT {grants} ON public.{table} TO ascend_app",
    ]


def private_table(table: str, *, grants: str = "SELECT, INSERT, UPDATE, DELETE") -> list[str]:
    """Rows visible only to their own user inside the current tenant (notes, highlights, drafts)."""
    condition = f"tenant_id = {TENANT} AND user_id = {USER}"
    return [
        f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY",
        f"ALTER TABLE public.{table} FORCE ROW LEVEL SECURITY",
        f"CREATE POLICY {table}_owner ON public.{table} USING ({condition}) WITH CHECK ({condition})",
        f"GRANT {grants} ON public.{table} TO ascend_app",
    ]


def learner_table(table: str, *, grants: str = "SELECT, INSERT, UPDATE, DELETE") -> list[str]:
    """Learning records: the learner reads and writes their own; staff allowed by
    public.app_can_view_learner() (owner, institution admin, the learner's teachers) may read."""
    return [
        f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY",
        f"ALTER TABLE public.{table} FORCE ROW LEVEL SECURITY",
        f"CREATE POLICY {table}_read ON public.{table} FOR SELECT "
        f"USING (tenant_id = {TENANT} AND public.app_can_view_learner(user_id))",
        f"CREATE POLICY {table}_write ON public.{table} FOR INSERT WITH CHECK (tenant_id = {TENANT} AND user_id = {USER})",
        f"CREATE POLICY {table}_update ON public.{table} FOR UPDATE "
        f"USING (tenant_id = {TENANT} AND user_id = {USER}) WITH CHECK (tenant_id = {TENANT} AND user_id = {USER})",
        f"CREATE POLICY {table}_delete ON public.{table} FOR DELETE USING (tenant_id = {TENANT} AND user_id = {USER})",
        f"GRANT {grants} ON public.{table} TO ascend_app",
    ]


def tenant_index(table: str, *columns: str) -> str:
    cols = ", ".join(("tenant_id", *columns))
    name = "_".join((table, "tenant", *columns))[:60]
    return f"CREATE INDEX {name}_idx ON public.{table} ({cols})"

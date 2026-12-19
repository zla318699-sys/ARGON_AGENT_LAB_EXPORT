"""Phase 1: tenants, users, sessions, subjects, tasks, row-level security.

Revision ID: 0001
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

APP_ROLE = "ascend_app"
TENANT_TABLES = ("users", "auth_sessions", "subjects", "study_tasks")


def upgrade() -> None:
    uuid = postgresql.UUID(as_uuid=True)
    now = sa.text("now()")

    op.create_table(
        "tenants",
        sa.Column("id", uuid, primary_key=True),
        sa.Column("slug", sa.String(64), nullable=False, unique=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=now, nullable=False),
    )
    role_enum = postgresql.ENUM("owner", "student", "teacher", "institution_admin", name="user_role")
    op.create_table(
        "users",
        sa.Column("id", uuid, primary_key=True),
        sa.Column("tenant_id", uuid, sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("email", sa.String(320), nullable=False, unique=True),
        sa.Column("display_name", sa.String(200), nullable=False),
        sa.Column("role", role_enum, nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=now, nullable=False),
    )
    op.create_table(
        "auth_sessions",
        sa.Column("id", uuid, primary_key=True),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("user_id", uuid, sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("tenant_id", uuid, sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=now, nullable=False),
    )
    op.create_table(
        "subjects",
        sa.Column("id", uuid, primary_key=True),
        sa.Column("tenant_id", uuid, sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("code", sa.String(64), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("position", sa.Integer, nullable=False),
        sa.UniqueConstraint("tenant_id", "code"),
    )
    op.create_table(
        "study_tasks",
        sa.Column("id", uuid, primary_key=True),
        sa.Column("tenant_id", uuid, sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("user_id", uuid, sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("subject_id", uuid, sa.ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False),
        sa.Column("kind", sa.String(32), nullable=False),
        sa.Column("title", sa.String(300), nullable=False),
        sa.Column("minutes", sa.Integer, nullable=False),
        sa.Column("due_on", sa.Date, nullable=False),
        sa.Column("done", sa.Boolean, nullable=False, server_default=sa.false()),
    )

    # Tenant isolation is enforced by Postgres, not only by application filters.
    # The app role is not the table owner, so it cannot bypass these policies.
    for table in TENANT_TABLES:
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
        op.execute(
            f"CREATE POLICY {table}_tenant_isolation ON {table} "
            "USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid) "
            "WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)"
        )
    op.execute("ALTER TABLE tenants ENABLE ROW LEVEL SECURITY")
    op.execute(
        "CREATE POLICY tenants_self ON tenants "
        "USING (id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)"
    )

    # Sign-in has to find a user before the tenant is known. These two narrow
    # functions run as the schema owner and return only what sign-in needs.
    op.execute(
        """
        CREATE FUNCTION ascend_auth_find_user(p_email text)
        RETURNS TABLE (id uuid, tenant_id uuid, role text, password_hash text)
        LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
            SELECT u.id, u.tenant_id, u.role::text, u.password_hash
            FROM users u WHERE u.email = lower(p_email)
        $$
        """
    )
    op.execute(
        """
        CREATE FUNCTION ascend_auth_resolve_session(p_hash text)
        RETURNS TABLE (user_id uuid, tenant_id uuid, role text, expires_at timestamptz)
        LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
            SELECT s.user_id, s.tenant_id, u.role::text, s.expires_at
            FROM auth_sessions s JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = p_hash
        $$
        """
    )
    for fn in ("ascend_auth_find_user(text)", "ascend_auth_resolve_session(text)"):
        op.execute(f"REVOKE ALL ON FUNCTION {fn} FROM PUBLIC")
        op.execute(f"GRANT EXECUTE ON FUNCTION {fn} TO {APP_ROLE}")

    op.execute(f"GRANT SELECT ON tenants TO {APP_ROLE}")
    op.execute(f"GRANT SELECT ON users, subjects TO {APP_ROLE}")
    op.execute(f"GRANT SELECT, INSERT, DELETE ON auth_sessions TO {APP_ROLE}")
    op.execute(f"GRANT SELECT, UPDATE ON study_tasks TO {APP_ROLE}")


def downgrade() -> None:
    op.execute("DROP FUNCTION IF EXISTS ascend_auth_resolve_session(text)")
    op.execute("DROP FUNCTION IF EXISTS ascend_auth_find_user(text)")
    for table in ("study_tasks", "subjects", "auth_sessions", "users", "tenants"):
        op.drop_table(table)
    op.execute("DROP TYPE IF EXISTS user_role")

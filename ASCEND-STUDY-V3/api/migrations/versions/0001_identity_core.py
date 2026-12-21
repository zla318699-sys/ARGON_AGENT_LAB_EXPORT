"""Identity core: tenants, users, memberships, sessions, auth events, rate limits, audit and personal settings.

Security model
- Tenant tables use ENABLE + FORCE row-level security; policies read the transaction-local
  settings app.tenant_id / app.user_id through public.app_current_tenant() / app_current_user().
- sessions, auth_events and rate_limits have no grants for ascend_app at all: the API reaches
  them only through the narrow SECURITY DEFINER functions below (search_path pinned,
  EXECUTE revoked from PUBLIC, granted to ascend_app).
- The definer functions run as ascend_migrator, so ascend_migrator gets USING (true)
  policies on the three tables those functions read: tenants, users, tenant_memberships.
- users.password_hash and users.auth_version are not readable by ascend_app.

Revision ID: 0001
Revises:
Create Date: 2026-12-21
"""

from __future__ import annotations

from ascend_api.core.migration_safety import guard_downgrade, run

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

TENANT = "(SELECT public.app_current_tenant())"
USER = "(SELECT public.app_current_user())"
ROLE = "(SELECT public.app_current_role())"
MANAGERS = "('owner', 'institution_admin')"
DEFINER = "LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp"


def fill(sql: str) -> str:
    return sql.replace("@TENANT@", TENANT).replace("@USER@", USER).replace("@ROLE@", ROLE).replace("@MANAGERS@", MANAGERS)


TABLES = [
    "ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC",
    """
    CREATE TABLE public.tenants (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
        slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
        status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
    )
    """,
    """
    CREATE TABLE public.users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email text NOT NULL UNIQUE CHECK (email = lower(email) AND char_length(email) BETWEEN 3 AND 254),
        display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 120),
        password_hash text NOT NULL CHECK (starts_with(password_hash, '$argon2id$')),
        status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
        locale text NOT NULL DEFAULT 'ar' CHECK (locale IN ('ar', 'en')),
        auth_version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
    )
    """,
    """
    CREATE TABLE public.tenant_memberships (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
        role text NOT NULL CHECK (role IN ('owner', 'institution_admin', 'teacher', 'student')),
        status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (tenant_id, user_id),
        UNIQUE (tenant_id, id)
    )
    """,
    "CREATE INDEX tenant_memberships_user_idx ON public.tenant_memberships (user_id)",
    """
    CREATE TABLE public.sessions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        token_hash bytea NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
        user_id uuid NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
        tenant_id uuid REFERENCES public.tenants (id) ON DELETE CASCADE,
        auth_version integer NOT NULL,
        membership_version integer,
        created_at timestamptz NOT NULL DEFAULT now(),
        last_seen_at timestamptz NOT NULL DEFAULT now(),
        idle_expires_at timestamptz NOT NULL,
        absolute_expires_at timestamptz NOT NULL,
        revoked_at timestamptz,
        revoke_reason text,
        user_agent text,
        ip inet
    )
    """,
    "CREATE INDEX sessions_user_idx ON public.sessions (user_id) WHERE revoked_at IS NULL",
    "CREATE INDEX sessions_tenant_idx ON public.sessions (tenant_id)",
    """
    CREATE TABLE public.auth_events (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        kind text NOT NULL,
        user_id uuid REFERENCES public.users (id) ON DELETE SET NULL,
        email_fingerprint bytea,
        ip inet,
        user_agent text,
        detail jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now()
    )
    """,
    "CREATE INDEX auth_events_user_idx ON public.auth_events (user_id, created_at)",
    "CREATE INDEX auth_events_created_idx ON public.auth_events (created_at)",
    """
    CREATE TABLE public.rate_limits (
        key text PRIMARY KEY CHECK (char_length(key) <= 200),
        window_start timestamptz NOT NULL,
        hits integer NOT NULL
    )
    """,
    """
    CREATE TABLE public.audit_events (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
        actor_user_id uuid REFERENCES public.users (id) ON DELETE SET NULL,
        action text NOT NULL CHECK (char_length(action) BETWEEN 3 AND 80),
        target_type text,
        target_id text,
        details jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp()
    )
    """,
    "CREATE INDEX audit_events_tenant_created_idx ON public.audit_events (tenant_id, created_at DESC)",
    """
    CREATE TABLE public.user_settings (
        tenant_id uuid NOT NULL,
        user_id uuid NOT NULL,
        settings jsonb NOT NULL DEFAULT '{}'::jsonb,
        updated_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (tenant_id, user_id),
        FOREIGN KEY (tenant_id, user_id) REFERENCES public.tenant_memberships (tenant_id, user_id) ON DELETE CASCADE
    )
    """,
]

CONTEXT_FUNCTIONS = [
    """
    CREATE FUNCTION public.app_current_tenant() RETURNS uuid
    LANGUAGE sql STABLE PARALLEL SAFE
    AS $$ SELECT NULLIF(pg_catalog.current_setting('app.tenant_id', true), '')::uuid $$
    """,
    """
    CREATE FUNCTION public.app_current_user() RETURNS uuid
    LANGUAGE sql STABLE PARALLEL SAFE
    AS $$ SELECT NULLIF(pg_catalog.current_setting('app.user_id', true), '')::uuid $$
    """,
    # plpgsql (never inlined): the caller's active role in the current tenant, read under the caller's own policies.
    """
    CREATE FUNCTION public.app_current_role() RETURNS text
    LANGUAGE plpgsql STABLE
    SET search_path = pg_catalog, pg_temp
    AS $$
    DECLARE
        v_role text;
    BEGIN
        SELECT m.role INTO v_role
          FROM public.tenant_memberships m
         WHERE m.tenant_id = public.app_current_tenant()
           AND m.user_id = public.app_current_user()
           AND m.status = 'active';
        RETURN v_role;
    END
    $$
    """,
]

POLICIES = [
    # tenants: a member sees only the current tenant; only an owner renames it.
    "ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY",
    "ALTER TABLE public.tenants FORCE ROW LEVEL SECURITY",
    "CREATE POLICY tenants_read ON public.tenants FOR SELECT USING (id = @TENANT@)",
    "CREATE POLICY tenants_owner_update ON public.tenants FOR UPDATE "
    "USING (id = @TENANT@ AND @ROLE@ = 'owner') WITH CHECK (id = @TENANT@)",
    "CREATE POLICY tenants_migrator ON public.tenants TO ascend_migrator USING (true) WITH CHECK (true)",
    # users: visible when they belong to the current tenant (or are the caller); managers add, a user edits self.
    "ALTER TABLE public.users ENABLE ROW LEVEL SECURITY",
    "ALTER TABLE public.users FORCE ROW LEVEL SECURITY",
    """
    CREATE POLICY users_read ON public.users FOR SELECT USING (
        id = @USER@
        OR EXISTS (SELECT 1 FROM public.tenant_memberships m WHERE m.user_id = users.id AND m.tenant_id = @TENANT@)
    )
    """,
    "CREATE POLICY users_managers_insert ON public.users FOR INSERT WITH CHECK (@ROLE@ IN @MANAGERS@)",
    "CREATE POLICY users_self_update ON public.users FOR UPDATE USING (id = @USER@) WITH CHECK (id = @USER@)",
    "CREATE POLICY users_migrator ON public.users TO ascend_migrator USING (true) WITH CHECK (true)",
    # memberships: read inside the tenant; only managers write.
    "ALTER TABLE public.tenant_memberships ENABLE ROW LEVEL SECURITY",
    "ALTER TABLE public.tenant_memberships FORCE ROW LEVEL SECURITY",
    "CREATE POLICY memberships_read ON public.tenant_memberships FOR SELECT USING (tenant_id = @TENANT@)",
    "CREATE POLICY memberships_managers_insert ON public.tenant_memberships FOR INSERT "
    "WITH CHECK (tenant_id = @TENANT@ AND @ROLE@ IN @MANAGERS@)",
    "CREATE POLICY memberships_managers_update ON public.tenant_memberships FOR UPDATE "
    "USING (tenant_id = @TENANT@ AND @ROLE@ IN @MANAGERS@) WITH CHECK (tenant_id = @TENANT@)",
    "CREATE POLICY memberships_migrator ON public.tenant_memberships TO ascend_migrator USING (true) WITH CHECK (true)",
    # audit: append inside the tenant; managers read.
    "ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY",
    "ALTER TABLE public.audit_events FORCE ROW LEVEL SECURITY",
    "CREATE POLICY audit_insert ON public.audit_events FOR INSERT WITH CHECK (tenant_id = @TENANT@)",
    "CREATE POLICY audit_managers_read ON public.audit_events FOR SELECT USING (tenant_id = @TENANT@ AND @ROLE@ IN @MANAGERS@)",
    # personal settings: the owner only.
    "ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY",
    "ALTER TABLE public.user_settings FORCE ROW LEVEL SECURITY",
    "CREATE POLICY user_settings_owner ON public.user_settings "
    "USING (tenant_id = @TENANT@ AND user_id = @USER@) WITH CHECK (tenant_id = @TENANT@ AND user_id = @USER@)",
]

AUTH_FUNCTIONS = [
    """
    CREATE FUNCTION public.auth_lookup_credentials(p_email text)
    RETURNS TABLE (user_id uuid, password_hash text, status text, auth_version integer)
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
    AS $$
        SELECT u.id, u.password_hash, u.status, u.auth_version
          FROM public.users u
         WHERE u.email = lower(btrim(p_email))
    $$
    """,
    f"""
    CREATE FUNCTION public.auth_create_session(
        p_token_hash bytea, p_user_id uuid, p_auth_version integer,
        p_idle_seconds integer, p_absolute_seconds integer, p_user_agent text, p_ip inet)
    RETURNS uuid {DEFINER}
    AS $$
    DECLARE
        v_id uuid;
    BEGIN
        IF octet_length(p_token_hash) <> 32 THEN
            RAISE EXCEPTION 'invalid token hash';
        END IF;
        IF p_idle_seconds < 60 OR p_absolute_seconds < p_idle_seconds OR p_absolute_seconds > 400 * 86400 THEN
            RAISE EXCEPTION 'invalid session lifetime';
        END IF;
        PERFORM 1 FROM public.users u
         WHERE u.id = p_user_id AND u.status = 'active' AND u.auth_version = p_auth_version;
        IF NOT FOUND THEN
            RETURN NULL;
        END IF;
        INSERT INTO public.sessions (token_hash, user_id, auth_version, idle_expires_at, absolute_expires_at, user_agent, ip)
        VALUES (p_token_hash, p_user_id, p_auth_version,
                now() + make_interval(secs => p_idle_seconds),
                now() + make_interval(secs => p_absolute_seconds),
                left(p_user_agent, 300), p_ip)
        RETURNING id INTO v_id;
        RETURN v_id;
    END
    $$
    """,
    """
    CREATE FUNCTION public.auth_session_memberships(p_token_hash bytea)
    RETURNS TABLE (tenant_id uuid, tenant_name text, tenant_slug text, role text)
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
    AS $$
        SELECT t.id, t.name, t.slug, m.role
          FROM public.sessions s
          JOIN public.users u ON u.id = s.user_id AND u.status = 'active' AND u.auth_version = s.auth_version
          JOIN public.tenant_memberships m ON m.user_id = s.user_id AND m.status = 'active'
          JOIN public.tenants t ON t.id = m.tenant_id AND t.status = 'active'
         WHERE s.token_hash = p_token_hash
           AND s.revoked_at IS NULL
           AND s.idle_expires_at > now()
           AND s.absolute_expires_at > now()
         ORDER BY t.name
    $$
    """,
    f"""
    CREATE FUNCTION public.auth_select_tenant(p_old_hash bytea, p_new_hash bytea, p_tenant_id uuid, p_idle_seconds integer)
    RETURNS uuid {DEFINER}
    AS $$
    DECLARE
        v_session record;
        v_version integer;
        v_id uuid;
    BEGIN
        IF octet_length(p_new_hash) <> 32 THEN
            RAISE EXCEPTION 'invalid token hash';
        END IF;
        SELECT s.id, s.user_id, s.auth_version, s.absolute_expires_at, s.user_agent, s.ip INTO v_session
          FROM public.sessions s
         WHERE s.token_hash = p_old_hash
           AND s.revoked_at IS NULL
           AND s.idle_expires_at > now()
           AND s.absolute_expires_at > now()
           FOR UPDATE;
        IF NOT FOUND THEN
            RETURN NULL;
        END IF;
        SELECT m.version INTO v_version
          FROM public.tenant_memberships m
          JOIN public.tenants t ON t.id = m.tenant_id AND t.status = 'active'
          JOIN public.users u ON u.id = m.user_id AND u.status = 'active' AND u.auth_version = v_session.auth_version
         WHERE m.tenant_id = p_tenant_id AND m.user_id = v_session.user_id AND m.status = 'active';
        IF NOT FOUND THEN
            RETURN NULL;
        END IF;
        UPDATE public.sessions SET revoked_at = now(), revoke_reason = 'rotated' WHERE id = v_session.id;
        INSERT INTO public.sessions (token_hash, user_id, tenant_id, auth_version, membership_version,
                                     idle_expires_at, absolute_expires_at, user_agent, ip)
        VALUES (p_new_hash, v_session.user_id, p_tenant_id, v_session.auth_version, v_version,
                LEAST(now() + make_interval(secs => p_idle_seconds), v_session.absolute_expires_at),
                v_session.absolute_expires_at, v_session.user_agent, v_session.ip)
        RETURNING id INTO v_id;
        RETURN v_id;
    END
    $$
    """,
    f"""
    CREATE FUNCTION public.auth_resolve_session(p_token_hash bytea, p_idle_seconds integer)
    RETURNS TABLE (status text, session_id uuid, user_id uuid, tenant_id uuid, tenant_name text, tenant_slug text,
                   role text, email text, display_name text, locale text,
                   idle_expires_at timestamptz, absolute_expires_at timestamptz)
    {DEFINER}
    AS $$
    #variable_conflict use_column
    DECLARE
        v_s record;
        v_u record;
        v_m record;
        v_idle timestamptz;
    BEGIN
        SELECT s.id, s.user_id, s.tenant_id, s.auth_version, s.membership_version, s.last_seen_at,
               s.idle_expires_at, s.absolute_expires_at, s.revoked_at
          INTO v_s
          FROM public.sessions s
         WHERE s.token_hash = p_token_hash;
        IF NOT FOUND THEN
            RETURN;
        END IF;
        IF v_s.revoked_at IS NOT NULL THEN
            status := 'revoked';
            RETURN NEXT;
            RETURN;
        END IF;
        IF v_s.idle_expires_at <= now() OR v_s.absolute_expires_at <= now() THEN
            UPDATE public.sessions SET revoked_at = now(), revoke_reason = 'expired' WHERE id = v_s.id;
            status := 'expired';
            RETURN NEXT;
            RETURN;
        END IF;
        SELECT u.email, u.display_name, u.locale, u.status, u.auth_version INTO v_u
          FROM public.users u WHERE u.id = v_s.user_id;
        IF NOT FOUND OR v_u.status <> 'active' OR v_u.auth_version <> v_s.auth_version THEN
            UPDATE public.sessions SET revoked_at = now(), revoke_reason = 'credentials_changed' WHERE id = v_s.id;
            status := 'revoked';
            RETURN NEXT;
            RETURN;
        END IF;
        IF v_s.tenant_id IS NOT NULL THEN
            SELECT m.role AS m_role, m.version AS m_version, m.status AS m_status, t.status AS t_status,
                   t.name AS t_name, t.slug AS t_slug
              INTO v_m
              FROM public.tenant_memberships m
              JOIN public.tenants t ON t.id = m.tenant_id
             WHERE m.tenant_id = v_s.tenant_id AND m.user_id = v_s.user_id;
            IF NOT FOUND OR v_m.m_status <> 'active' OR v_m.t_status <> 'active'
               OR v_m.m_version IS DISTINCT FROM v_s.membership_version THEN
                UPDATE public.sessions SET revoked_at = now(), revoke_reason = 'membership_changed' WHERE id = v_s.id;
                status := 'revoked';
                RETURN NEXT;
                RETURN;
            END IF;
            tenant_id := v_s.tenant_id;
            tenant_name := v_m.t_name;
            tenant_slug := v_m.t_slug;
            role := v_m.m_role;
        END IF;
        IF v_s.last_seen_at < now() - interval '60 seconds' THEN
            UPDATE public.sessions AS s
               SET last_seen_at = now(),
                   idle_expires_at = LEAST(now() + make_interval(secs => p_idle_seconds), v_s.absolute_expires_at)
             WHERE s.id = v_s.id
            RETURNING s.idle_expires_at INTO v_idle;
        ELSE
            v_idle := v_s.idle_expires_at;
        END IF;
        status := 'ok';
        session_id := v_s.id;
        user_id := v_s.user_id;
        email := v_u.email;
        display_name := v_u.display_name;
        locale := v_u.locale;
        idle_expires_at := v_idle;
        absolute_expires_at := v_s.absolute_expires_at;
        RETURN NEXT;
    END
    $$
    """,
    """
    CREATE FUNCTION public.auth_revoke_session(p_token_hash bytea) RETURNS void
    LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
    AS $$
        UPDATE public.sessions SET revoked_at = now(), revoke_reason = 'logout'
         WHERE token_hash = p_token_hash AND revoked_at IS NULL
    $$
    """,
    f"""
    CREATE FUNCTION public.auth_set_password(p_token_hash bytea, p_new_hash text, p_new_token_hash bytea, p_idle_seconds integer)
    RETURNS uuid {DEFINER}
    AS $$
    DECLARE
        v_s record;
        v_version integer;
        v_id uuid;
    BEGIN
        IF NOT starts_with(p_new_hash, '$argon2id$') OR octet_length(p_new_token_hash) <> 32 THEN
            RAISE EXCEPTION 'invalid input';
        END IF;
        SELECT s.id, s.user_id, s.tenant_id, s.membership_version, s.absolute_expires_at, s.user_agent, s.ip INTO v_s
          FROM public.sessions s
         WHERE s.token_hash = p_token_hash
           AND s.revoked_at IS NULL
           AND s.idle_expires_at > now()
           AND s.absolute_expires_at > now()
           FOR UPDATE;
        IF NOT FOUND THEN
            RETURN NULL;
        END IF;
        UPDATE public.users AS u
           SET password_hash = p_new_hash, auth_version = u.auth_version + 1, updated_at = now()
         WHERE u.id = v_s.user_id
        RETURNING u.auth_version INTO v_version;
        UPDATE public.sessions SET revoked_at = now(), revoke_reason = 'password_changed'
         WHERE user_id = v_s.user_id AND revoked_at IS NULL;
        INSERT INTO public.sessions (token_hash, user_id, tenant_id, auth_version, membership_version,
                                     idle_expires_at, absolute_expires_at, user_agent, ip)
        VALUES (p_new_token_hash, v_s.user_id, v_s.tenant_id, v_version, v_s.membership_version,
                LEAST(now() + make_interval(secs => p_idle_seconds), v_s.absolute_expires_at),
                v_s.absolute_expires_at, v_s.user_agent, v_s.ip)
        RETURNING id INTO v_id;
        RETURN v_id;
    END
    $$
    """,
    f"""
    CREATE FUNCTION public.auth_record_event(
        p_kind text, p_user_id uuid, p_email_fingerprint bytea, p_ip inet, p_user_agent text, p_detail jsonb)
    RETURNS void {DEFINER}
    AS $$
    BEGIN
        IF p_kind NOT IN ('login_success', 'login_failed', 'login_denied', 'logout', 'tenant_selected',
                          'password_changed', 'password_change_failed', 'rate_limited') THEN
            RAISE EXCEPTION 'unknown auth event kind';
        END IF;
        INSERT INTO public.auth_events (kind, user_id, email_fingerprint, ip, user_agent, detail)
        VALUES (p_kind, p_user_id, p_email_fingerprint, p_ip, left(p_user_agent, 300), COALESCE(p_detail, '{{}}'::jsonb));
    END
    $$
    """,
    f"""
    CREATE FUNCTION public.rl_hit(p_key text, p_window_seconds integer, p_limit integer)
    RETURNS TABLE (allowed boolean, retry_after integer)
    {DEFINER}
    AS $$
    #variable_conflict use_column
    DECLARE
        v_hits integer;
        v_start timestamptz;
    BEGIN
        IF p_window_seconds < 1 OR p_limit < 1 OR char_length(p_key) > 200 THEN
            RAISE EXCEPTION 'invalid rate limit';
        END IF;
        INSERT INTO public.rate_limits AS r (key, window_start, hits)
        VALUES (p_key, clock_timestamp(), 1)
        ON CONFLICT (key) DO UPDATE SET
            window_start = CASE WHEN r.window_start + make_interval(secs => p_window_seconds) <= clock_timestamp()
                                THEN clock_timestamp() ELSE r.window_start END,
            hits = CASE WHEN r.window_start + make_interval(secs => p_window_seconds) <= clock_timestamp()
                        THEN 1 ELSE r.hits + 1 END
        RETURNING r.hits, r.window_start INTO v_hits, v_start;
        allowed := v_hits <= p_limit;
        retry_after := CASE WHEN v_hits <= p_limit THEN 0
                            ELSE GREATEST(1, ceil(extract(epoch FROM
                                 v_start + make_interval(secs => p_window_seconds) - clock_timestamp()))::integer)
                       END;
        IF random() < 0.01 THEN
            DELETE FROM public.rate_limits WHERE window_start < clock_timestamp() - interval '2 days';
        END IF;
        RETURN NEXT;
    END
    $$
    """,
]

FUNCTION_SIGNATURES = [
    "public.auth_lookup_credentials(text)",
    "public.auth_create_session(bytea, uuid, integer, integer, integer, text, inet)",
    "public.auth_session_memberships(bytea)",
    "public.auth_select_tenant(bytea, bytea, uuid, integer)",
    "public.auth_resolve_session(bytea, integer)",
    "public.auth_revoke_session(bytea)",
    "public.auth_set_password(bytea, text, bytea, integer)",
    "public.auth_record_event(text, uuid, bytea, inet, text, jsonb)",
    "public.rl_hit(text, integer, integer)",
]
HELPER_SIGNATURES = ["public.app_current_tenant()", "public.app_current_user()", "public.app_current_role()"]

GRANTS = [
    *[f"REVOKE ALL ON FUNCTION {sig} FROM PUBLIC" for sig in FUNCTION_SIGNATURES + HELPER_SIGNATURES],
    *[f"GRANT EXECUTE ON FUNCTION {sig} TO ascend_app" for sig in FUNCTION_SIGNATURES + HELPER_SIGNATURES],
    "GRANT SELECT ON public.tenants TO ascend_app",
    "GRANT UPDATE (name, updated_at) ON public.tenants TO ascend_app",
    "GRANT SELECT (id, email, display_name, status, locale, created_at, updated_at) ON public.users TO ascend_app",
    "GRANT INSERT (id, email, display_name, password_hash, status, locale, created_at, updated_at) ON public.users TO ascend_app",
    "GRANT UPDATE (display_name, locale, updated_at) ON public.users TO ascend_app",
    "GRANT SELECT, INSERT ON public.tenant_memberships TO ascend_app",
    "GRANT UPDATE (role, status, version, updated_at) ON public.tenant_memberships TO ascend_app",
    "GRANT SELECT, INSERT ON public.audit_events TO ascend_app",
    "GRANT SELECT, INSERT, UPDATE ON public.user_settings TO ascend_app",
]

DOWNGRADE = [
    *[f"DROP FUNCTION IF EXISTS {sig}" for sig in FUNCTION_SIGNATURES],
    "DROP POLICY IF EXISTS users_read ON public.users",  # it reads tenant_memberships
    "DROP TABLE IF EXISTS public.user_settings",
    "DROP TABLE IF EXISTS public.audit_events",
    "DROP TABLE IF EXISTS public.rate_limits",
    "DROP TABLE IF EXISTS public.auth_events",
    "DROP TABLE IF EXISTS public.sessions",
    "DROP TABLE IF EXISTS public.tenant_memberships",
    "DROP TABLE IF EXISTS public.users",
    "DROP TABLE IF EXISTS public.tenants",
    *[f"DROP FUNCTION IF EXISTS {sig}" for sig in reversed(HELPER_SIGNATURES)],
    "ALTER DEFAULT PRIVILEGES GRANT EXECUTE ON FUNCTIONS TO PUBLIC",
]


def upgrade() -> None:
    run(TABLES + CONTEXT_FUNCTIONS + [fill(p) for p in POLICIES] + AUTH_FUNCTIONS + GRANTS)


def downgrade() -> None:
    guard_downgrade()
    run(DOWNGRADE)

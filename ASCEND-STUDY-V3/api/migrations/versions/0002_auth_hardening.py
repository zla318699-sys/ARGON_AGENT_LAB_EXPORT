"""Sign-in and database hardening (security audit 2026-12-21: SEC-002, 003, 004, 009, 015, 017, 019).

Security model after this revision
- The application role never receives a password hash. auth_login_challenge returns only the Argon2id
  parameters and salt (for an unknown address, a stable fake salt derived from a secret the app cannot
  read); the API computes the Argon2id result itself and auth_login compares it inside the database.
  A session exists only after such a proof, and the database caps failed proofs per account
  (ACCOUNT_FAILURE_LIMIT per ACCOUNT_WINDOW_SECONDS) whatever the API does.
- The tenant context is the session. Policies read app_current_tenant() / app_current_user() /
  app_current_role(), which resolve the live session named by the transaction-local setting app.session
  (the hex SHA-256 of the session token). Setting app.tenant_id or app.user_id opens nothing.
- users.password_must_change: a password an administrator chose must be replaced before the session can
  open a tenant. The application role cannot write the column, so every account it creates starts flagged.
- A trigger keeps an active owner in every tenant; membership policies apply the owner rules; audit rows
  must name the caller; members see other members and users only if they manage the tenant.
- Hashes have one stored format: Argon2id v19 with a 16-byte salt and a 32-byte digest.

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-21
"""

from __future__ import annotations

import importlib.util
from pathlib import Path
from types import ModuleType

from ascend_api.core.migration_safety import guard_downgrade, run

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

TENANT = "(SELECT public.app_current_tenant())"
USER = "(SELECT public.app_current_user())"
ROLE = "(SELECT public.app_current_role())"
MANAGERS = "('owner', 'institution_admin')"
DEFINER = "LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp"
PRIVATE = "LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp"

ACCOUNT_FAILURE_LIMIT = 200
ACCOUNT_WINDOW_SECONDS = 900
HASH_FORMAT = r"^\$argon2id\$v=19\$m=[0-9]+,t=[0-9]+,p=[0-9]+\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$"
CHALLENGE_OF_HASH = r"^(\$argon2id\$v=19\$m=[0-9]+,t=[0-9]+,p=[0-9]+\$[A-Za-z0-9+/]{22})\$"
SAME_PROOF = "sha256(convert_to({stored}, 'UTF8')) = sha256(convert_to(COALESCE({proof}, ''), 'UTF8'))"
LIVE_SESSION = "s.revoked_at IS NULL AND s.idle_expires_at > now() AND s.absolute_expires_at > now()"
OWNER_RULE = f"(role <> 'owner' OR {ROLE} = 'owner')"


def fill(sql: str) -> str:
    return sql.replace("@TENANT@", TENANT).replace("@USER@", USER).replace("@ROLE@", ROLE).replace("@MANAGERS@", MANAGERS)


SCHEMA = [
    # A secret only definer functions read: it turns an unknown address into a stable, unguessable fake salt.
    """
    CREATE TABLE public.auth_secrets (
        id boolean PRIMARY KEY DEFAULT true CHECK (id),
        salt_key bytea NOT NULL CHECK (octet_length(salt_key) = 32)
    )
    """,
    "INSERT INTO public.auth_secrets (salt_key) VALUES (sha256(uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid())))",
    # Existing accounts start unflagged; every account created from now on starts flagged (see DATA below).
    "ALTER TABLE public.users ADD COLUMN password_must_change boolean NOT NULL DEFAULT false",
    "ALTER TABLE public.users ALTER COLUMN password_must_change SET DEFAULT true",
    "ALTER TABLE public.users DROP CONSTRAINT users_password_hash_check",
    f"ALTER TABLE public.users ADD CONSTRAINT users_password_hash_format CHECK (password_hash ~ '{HASH_FORMAT}')",
]

POLICIES = [
    # The admin CLI writes audit rows as the migrator, outside any session.
    "CREATE POLICY audit_migrator ON public.audit_events TO ascend_migrator USING (true) WITH CHECK (true)",
    "DROP POLICY audit_insert ON public.audit_events",
    "CREATE POLICY audit_insert ON public.audit_events FOR INSERT WITH CHECK (tenant_id = @TENANT@ AND actor_user_id = @USER@)",
    "DROP POLICY memberships_read ON public.tenant_memberships",
    "CREATE POLICY memberships_read ON public.tenant_memberships FOR SELECT "
    "USING (tenant_id = @TENANT@ AND (user_id = @USER@ OR @ROLE@ IN @MANAGERS@))",
    "DROP POLICY memberships_managers_insert ON public.tenant_memberships",
    "CREATE POLICY memberships_managers_insert ON public.tenant_memberships FOR INSERT "
    f"WITH CHECK (tenant_id = @TENANT@ AND @ROLE@ IN @MANAGERS@ AND {OWNER_RULE})",
    "DROP POLICY memberships_managers_update ON public.tenant_memberships",
    "CREATE POLICY memberships_managers_update ON public.tenant_memberships FOR UPDATE "
    f"USING (tenant_id = @TENANT@ AND @ROLE@ IN @MANAGERS@ AND {OWNER_RULE}) "
    f"WITH CHECK (tenant_id = @TENANT@ AND {OWNER_RULE})",
    "DROP POLICY users_read ON public.users",
    """
    CREATE POLICY users_read ON public.users FOR SELECT USING (
        id = @USER@
        OR (@ROLE@ IN @MANAGERS@
            AND EXISTS (SELECT 1 FROM public.tenant_memberships m WHERE m.user_id = users.id AND m.tenant_id = @TENANT@))
    )
    """,
]

# Flag accounts an administrator created through the API and whose password was never changed since.
DATA = [
    """
    UPDATE public.users u SET password_must_change = true
     WHERE EXISTS (
         SELECT 1
           FROM public.tenant_memberships m
           JOIN public.audit_events a
             ON a.action = 'member.created' AND a.target_type = 'membership' AND a.target_id = m.id::text
          WHERE m.user_id = u.id
            AND a.actor_user_id IS NOT NULL
            AND NOT EXISTS (SELECT 1 FROM public.auth_events e
                             WHERE e.user_id = u.id AND e.kind = 'password_changed' AND e.created_at > a.created_at))
    """,
    """
    UPDATE public.sessions SET revoked_at = now(), revoke_reason = 'password_change_required'
     WHERE revoked_at IS NULL
       AND user_id IN (SELECT u.id FROM public.users u WHERE u.password_must_change)
    """,
]

CONTEXT = [
    f"""
    CREATE FUNCTION public.app_session()
    RETURNS TABLE (user_id uuid, tenant_id uuid, role text)
    LANGUAGE plpgsql STABLE PARALLEL RESTRICTED SECURITY DEFINER SET search_path = pg_catalog, pg_temp
    AS $$
    #variable_conflict use_column
    DECLARE
        v_setting text := pg_catalog.current_setting('app.session', true);
    BEGIN
        IF v_setting IS NULL OR v_setting = '' THEN
            RETURN;
        END IF;
        -- decode() rejects anything that is not hex: a malformed setting fails the statement.
        RETURN QUERY
        SELECT s.user_id,
               CASE WHEN m.id IS NULL THEN NULL ELSE s.tenant_id END,
               m.role
          FROM public.sessions s
          JOIN public.users u
            ON u.id = s.user_id AND u.status = 'active' AND u.auth_version = s.auth_version
          LEFT JOIN public.tenant_memberships m
            ON m.tenant_id = s.tenant_id AND m.user_id = s.user_id AND m.status = 'active'
           AND m.version = s.membership_version AND NOT u.password_must_change
           AND EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = s.tenant_id AND t.status = 'active')
         WHERE s.token_hash = decode(v_setting, 'hex') AND {LIVE_SESSION};
    END
    $$
    """,
    """
    CREATE OR REPLACE FUNCTION public.app_current_tenant() RETURNS uuid
    LANGUAGE sql STABLE PARALLEL RESTRICTED SET search_path = pg_catalog, pg_temp
    AS $$ SELECT c.tenant_id FROM public.app_session() c $$
    """,
    """
    CREATE OR REPLACE FUNCTION public.app_current_user() RETURNS uuid
    LANGUAGE sql STABLE PARALLEL RESTRICTED SET search_path = pg_catalog, pg_temp
    AS $$ SELECT c.user_id FROM public.app_session() c $$
    """,
    """
    CREATE OR REPLACE FUNCTION public.app_current_role() RETURNS text
    LANGUAGE sql STABLE PARALLEL RESTRICTED SET search_path = pg_catalog, pg_temp
    AS $$ SELECT c.role FROM public.app_session() c $$
    """,
]

# Private helpers: owned by the migrator, called only from the definer functions below, never granted.
HELPERS = [
    f"""
    CREATE FUNCTION public.auth_write_event(
        p_kind text, p_user_id uuid, p_fingerprint bytea, p_ip inet, p_user_agent text, p_detail jsonb)
    RETURNS void {PRIVATE}
    AS $$
    BEGIN
        INSERT INTO public.auth_events (kind, user_id, email_fingerprint, ip, user_agent, detail)
        VALUES (p_kind, p_user_id, p_fingerprint, p_ip, left(p_user_agent, 300), COALESCE(p_detail, jsonb_build_object()));
    END
    $$
    """,
    f"""
    CREATE FUNCTION public.auth_account_state(p_user_id uuid, OUT blocked boolean, OUT retry_after integer)
    {PRIVATE}
    AS $$
    DECLARE
        v_row record;
        v_end timestamptz;
    BEGIN
        blocked := false;
        retry_after := 0;
        SELECT r.window_start, r.hits INTO v_row FROM public.rate_limits r WHERE r.key = 'account:' || p_user_id::text;
        IF NOT FOUND THEN
            RETURN;
        END IF;
        v_end := v_row.window_start + make_interval(secs => {ACCOUNT_WINDOW_SECONDS});
        IF v_end > clock_timestamp() AND v_row.hits >= {ACCOUNT_FAILURE_LIMIT} THEN
            blocked := true;
            retry_after := GREATEST(1, ceil(extract(epoch FROM v_end - clock_timestamp()))::integer);
        END IF;
    END
    $$
    """,
    f"""
    CREATE FUNCTION public.auth_account_failed(p_user_id uuid, p_fingerprint bytea, p_ip inet, p_user_agent text)
    RETURNS void {PRIVATE}
    AS $$
    DECLARE
        v_hits integer;
    BEGIN
        INSERT INTO public.rate_limits AS r (key, window_start, hits)
        VALUES ('account:' || p_user_id::text, clock_timestamp(), 1)
        ON CONFLICT (key) DO UPDATE SET
            window_start = CASE WHEN r.window_start + make_interval(secs => {ACCOUNT_WINDOW_SECONDS}) <= clock_timestamp()
                                THEN clock_timestamp() ELSE r.window_start END,
            hits = CASE WHEN r.window_start + make_interval(secs => {ACCOUNT_WINDOW_SECONDS}) <= clock_timestamp()
                        THEN 1 ELSE r.hits + 1 END
        RETURNING r.hits INTO v_hits;
        IF v_hits = {ACCOUNT_FAILURE_LIMIT} THEN
            PERFORM public.auth_write_event('rate_limited', p_user_id, p_fingerprint, p_ip, p_user_agent,
                                            jsonb_build_object('bucket', 'account'));
        END IF;
    END
    $$
    """,
]

AUTH = [
    f"""
    CREATE FUNCTION public.auth_login_challenge(p_email text, p_memory integer, p_time integer, p_parallelism integer)
    RETURNS text
    LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
    AS $$
    DECLARE
        v_email text := lower(btrim(p_email));
        v_hash text;
        v_key bytea;
    BEGIN
        IF p_memory NOT BETWEEN 8 AND 4194304 OR p_time NOT BETWEEN 1 AND 64 OR p_parallelism NOT BETWEEN 1 AND 64 THEN
            RAISE EXCEPTION 'invalid parameters';
        END IF;
        SELECT u.password_hash INTO v_hash FROM public.users u WHERE u.email = v_email;
        IF FOUND THEN
            RETURN substring(v_hash FROM '{CHALLENGE_OF_HASH}');
        END IF;
        SELECT a.salt_key INTO v_key FROM public.auth_secrets a;
        RETURN '$argon2id$v=19$m=' || p_memory || ',t=' || p_time || ',p=' || p_parallelism || '$'
               || rtrim(encode(substr(sha256(v_key || convert_to(v_email, 'UTF8')), 1, 16), 'base64'), '=');
    END
    $$
    """,
    f"""
    CREATE FUNCTION public.auth_login(
        p_email text, p_proof text, p_token_hash bytea, p_idle_seconds integer, p_absolute_seconds integer,
        p_fingerprint bytea, p_ip inet, p_user_agent text)
    RETURNS TABLE (status text, user_id uuid, retry_after integer)
    {DEFINER}
    AS $$
    #variable_conflict use_column
    DECLARE
        v_user record;
        v_state record;
    BEGIN
        IF octet_length(p_token_hash) <> 32 THEN
            RAISE EXCEPTION 'invalid token hash';
        END IF;
        IF p_idle_seconds < 60 OR p_absolute_seconds < p_idle_seconds OR p_absolute_seconds > 400 * 86400 THEN
            RAISE EXCEPTION 'invalid session lifetime';
        END IF;
        SELECT u.id, u.password_hash, u.status, u.auth_version INTO v_user
          FROM public.users u WHERE u.email = lower(btrim(p_email));
        IF NOT FOUND THEN
            PERFORM public.auth_write_event('login_failed', NULL, p_fingerprint, p_ip, p_user_agent, NULL);
            status := 'invalid';
            retry_after := 0;
            RETURN NEXT;
            RETURN;
        END IF;
        SELECT * INTO v_state FROM public.auth_account_state(v_user.id);
        IF v_state.blocked THEN
            status := 'locked';
            retry_after := v_state.retry_after;
            RETURN NEXT;
            RETURN;
        END IF;
        IF NOT ({SAME_PROOF.format(stored="v_user.password_hash", proof="p_proof")}) OR v_user.status <> 'active' THEN
            PERFORM public.auth_account_failed(v_user.id, p_fingerprint, p_ip, p_user_agent);
            PERFORM public.auth_write_event('login_failed', v_user.id, p_fingerprint, p_ip, p_user_agent, NULL);
            status := 'invalid';
            retry_after := 0;
            RETURN NEXT;
            RETURN;
        END IF;
        PERFORM 1
          FROM public.tenant_memberships m
          JOIN public.tenants t ON t.id = m.tenant_id AND t.status = 'active'
         WHERE m.user_id = v_user.id AND m.status = 'active';
        IF NOT FOUND THEN
            PERFORM public.auth_write_event('login_denied', v_user.id, p_fingerprint, p_ip, p_user_agent,
                                            jsonb_build_object('reason', 'no_membership'));
            status := 'no_membership';
            user_id := v_user.id;
            retry_after := 0;
            RETURN NEXT;
            RETURN;
        END IF;
        INSERT INTO public.sessions (token_hash, user_id, auth_version, idle_expires_at, absolute_expires_at, user_agent, ip)
        VALUES (p_token_hash, v_user.id, v_user.auth_version,
                now() + make_interval(secs => p_idle_seconds),
                now() + make_interval(secs => p_absolute_seconds),
                left(p_user_agent, 300), p_ip);
        PERFORM public.auth_write_event('login_success', v_user.id, p_fingerprint, p_ip, p_user_agent, NULL);
        status := 'ok';
        user_id := v_user.id;
        retry_after := 0;
        RETURN NEXT;
    END
    $$
    """,
    f"""
    CREATE FUNCTION public.auth_password_challenge(p_token_hash bytea) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
    AS $$
        SELECT substring(u.password_hash FROM '{CHALLENGE_OF_HASH}')
          FROM public.sessions s
          JOIN public.users u ON u.id = s.user_id AND u.status = 'active' AND u.auth_version = s.auth_version
         WHERE s.token_hash = p_token_hash AND {LIVE_SESSION}
    $$
    """,
    f"""
    CREATE FUNCTION public.auth_change_password(
        p_token_hash bytea, p_current_proof text, p_new_hash text, p_new_token_hash bytea, p_idle_seconds integer,
        p_ip inet, p_user_agent text)
    RETURNS TABLE (status text, retry_after integer)
    {DEFINER}
    AS $$
    #variable_conflict use_column
    DECLARE
        v_s record;
        v_u record;
        v_state record;
        v_version integer;
    BEGIN
        IF octet_length(p_new_token_hash) <> 32 OR p_new_hash !~ '{HASH_FORMAT}' OR p_idle_seconds < 60 THEN
            RAISE EXCEPTION 'invalid input';
        END IF;
        SELECT s.id, s.user_id, s.tenant_id, s.auth_version, s.membership_version, s.absolute_expires_at, s.user_agent, s.ip
          INTO v_s
          FROM public.sessions s
         WHERE s.token_hash = p_token_hash AND {LIVE_SESSION}
           FOR UPDATE;
        IF NOT FOUND THEN
            status := 'no_session';
            retry_after := 0;
            RETURN NEXT;
            RETURN;
        END IF;
        SELECT u.id, u.password_hash INTO v_u
          FROM public.users u
         WHERE u.id = v_s.user_id AND u.status = 'active' AND u.auth_version = v_s.auth_version
           FOR UPDATE;
        IF NOT FOUND THEN
            status := 'no_session';
            retry_after := 0;
            RETURN NEXT;
            RETURN;
        END IF;
        SELECT * INTO v_state FROM public.auth_account_state(v_u.id);
        IF v_state.blocked THEN
            status := 'locked';
            retry_after := v_state.retry_after;
            RETURN NEXT;
            RETURN;
        END IF;
        IF NOT ({SAME_PROOF.format(stored="v_u.password_hash", proof="p_current_proof")}) THEN
            PERFORM public.auth_account_failed(v_u.id, NULL, p_ip, p_user_agent);
            PERFORM public.auth_write_event('password_change_failed', v_u.id, NULL, p_ip, p_user_agent, NULL);
            status := 'invalid';
            retry_after := 0;
            RETURN NEXT;
            RETURN;
        END IF;
        UPDATE public.users AS u
           SET password_hash = p_new_hash, auth_version = u.auth_version + 1, password_must_change = false, updated_at = now()
         WHERE u.id = v_u.id
        RETURNING u.auth_version INTO v_version;
        UPDATE public.sessions AS s SET revoked_at = now(), revoke_reason = 'password_changed'
         WHERE s.user_id = v_u.id AND s.revoked_at IS NULL;
        INSERT INTO public.sessions (token_hash, user_id, tenant_id, auth_version, membership_version,
                                     idle_expires_at, absolute_expires_at, user_agent, ip)
        VALUES (p_new_token_hash, v_u.id, v_s.tenant_id, v_version, v_s.membership_version,
                LEAST(now() + make_interval(secs => p_idle_seconds), v_s.absolute_expires_at),
                v_s.absolute_expires_at, v_s.user_agent, v_s.ip);
        PERFORM public.auth_write_event('password_changed', v_u.id, NULL, p_ip, p_user_agent, NULL);
        status := 'ok';
        retry_after := 0;
        RETURN NEXT;
    END
    $$
    """,
    # After a successful sign-in with an outdated hash, the API stores a fresh one. It must prove the
    # password again: without the proof this would be a way to set any signed-in user's password.
    f"""
    CREATE FUNCTION public.auth_upgrade_hash(p_token_hash bytea, p_proof text, p_new_hash text) RETURNS boolean
    {DEFINER}
    AS $$
    DECLARE
        v_u record;
        v_state record;
    BEGIN
        IF p_new_hash !~ '{HASH_FORMAT}' THEN
            RAISE EXCEPTION 'invalid input';
        END IF;
        SELECT u.id, u.password_hash INTO v_u
          FROM public.sessions s
          JOIN public.users u ON u.id = s.user_id AND u.status = 'active' AND u.auth_version = s.auth_version
         WHERE s.token_hash = p_token_hash AND {LIVE_SESSION}
           FOR UPDATE OF u;
        IF NOT FOUND THEN
            RETURN false;
        END IF;
        SELECT * INTO v_state FROM public.auth_account_state(v_u.id);
        IF v_state.blocked THEN
            RETURN false;
        END IF;
        IF NOT ({SAME_PROOF.format(stored="v_u.password_hash", proof="p_proof")}) THEN
            PERFORM public.auth_account_failed(v_u.id, NULL, NULL, '');
            RETURN false;
        END IF;
        UPDATE public.users SET password_hash = p_new_hash, updated_at = now() WHERE id = v_u.id;
        RETURN true;
    END
    $$
    """,
    # As in 0001, plus: an account still on an administrator's password cannot open a tenant.
    f"""
    CREATE OR REPLACE FUNCTION public.auth_select_tenant(p_old_hash bytea, p_new_hash bytea, p_tenant_id uuid, p_idle_seconds integer)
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
         WHERE s.token_hash = p_old_hash AND {LIVE_SESSION}
           FOR UPDATE;
        IF NOT FOUND THEN
            RETURN NULL;
        END IF;
        SELECT m.version INTO v_version
          FROM public.tenant_memberships m
          JOIN public.tenants t ON t.id = m.tenant_id AND t.status = 'active'
          JOIN public.users u ON u.id = m.user_id AND u.status = 'active' AND u.auth_version = v_session.auth_version
                             AND NOT u.password_must_change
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
    "DROP FUNCTION public.auth_resolve_session(bytea, integer)",
    f"""
    CREATE FUNCTION public.auth_resolve_session(p_token_hash bytea, p_idle_seconds integer)
    RETURNS TABLE (status text, session_id uuid, user_id uuid, tenant_id uuid, tenant_name text, tenant_slug text,
                   role text, email text, display_name text, locale text,
                   idle_expires_at timestamptz, absolute_expires_at timestamptz, password_change_required boolean)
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
        SELECT u.email, u.display_name, u.locale, u.status, u.auth_version, u.password_must_change INTO v_u
          FROM public.users u WHERE u.id = v_s.user_id;
        IF NOT FOUND OR v_u.status <> 'active' OR v_u.auth_version <> v_s.auth_version THEN
            UPDATE public.sessions SET revoked_at = now(), revoke_reason = 'credentials_changed' WHERE id = v_s.id;
            status := 'revoked';
            RETURN NEXT;
            RETURN;
        END IF;
        IF v_s.tenant_id IS NOT NULL AND NOT v_u.password_must_change THEN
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
        password_change_required := v_u.password_must_change;
        RETURN NEXT;
    END
    $$
    """,
    # Sign-in and password events are written by the functions above; the API may add only these.
    f"""
    CREATE OR REPLACE FUNCTION public.auth_record_event(
        p_kind text, p_user_id uuid, p_email_fingerprint bytea, p_ip inet, p_user_agent text, p_detail jsonb)
    RETURNS void {DEFINER}
    AS $$
    BEGIN
        IF p_kind NOT IN ('logout', 'tenant_selected', 'rate_limited') THEN
            RAISE EXCEPTION 'unknown auth event kind';
        END IF;
        PERFORM public.auth_write_event(p_kind, p_user_id, p_email_fingerprint, p_ip, p_user_agent, p_detail);
    END
    $$
    """,
]

RATE_LIMITS = [
    "DROP FUNCTION public.rl_hit(text, integer, integer)",
    f"""
    CREATE FUNCTION public.rl_hit(p_key text, p_window_seconds integer, p_limit integer)
    RETURNS TABLE (allowed boolean, retry_after integer, hits integer)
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
        IF starts_with(p_key, 'account:') THEN
            RAISE EXCEPTION 'reserved rate limit key';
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
        hits := v_hits;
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
    f"""
    CREATE FUNCTION public.rl_peek(p_key text, p_window_seconds integer, p_limit integer)
    RETURNS TABLE (allowed boolean, retry_after integer, hits integer)
    {DEFINER}
    AS $$
    #variable_conflict use_column
    DECLARE
        v_row record;
        v_end timestamptz;
    BEGIN
        IF p_window_seconds < 1 OR p_limit < 1 OR char_length(p_key) > 200 THEN
            RAISE EXCEPTION 'invalid rate limit';
        END IF;
        IF starts_with(p_key, 'account:') THEN
            RAISE EXCEPTION 'reserved rate limit key';
        END IF;
        allowed := true;
        retry_after := 0;
        hits := 0;
        SELECT r.window_start, r.hits INTO v_row FROM public.rate_limits r WHERE r.key = p_key;
        IF NOT FOUND THEN
            RETURN NEXT;
            RETURN;
        END IF;
        v_end := v_row.window_start + make_interval(secs => p_window_seconds);
        IF v_end > clock_timestamp() THEN
            allowed := v_row.hits < p_limit;
            hits := v_row.hits;
            retry_after := CASE WHEN v_row.hits < p_limit THEN 0
                                ELSE GREATEST(1, ceil(extract(epoch FROM v_end - clock_timestamp()))::integer) END;
        END IF;
        RETURN NEXT;
    END
    $$
    """,
    f"""
    CREATE FUNCTION public.rl_reset(p_key text) RETURNS void
    {DEFINER}
    AS $$
    BEGIN
        IF starts_with(p_key, 'account:') THEN
            RAISE EXCEPTION 'reserved rate limit key';
        END IF;
        DELETE FROM public.rate_limits WHERE key = p_key;
    END
    $$
    """,
]

# SEC-009: an UPDATE that would leave a tenant without an active owner fails. The other owners' rows are
# locked in id order, so two transactions demoting each other serialise: the second sees the first's result.
OWNER_GUARD = [
    f"""
    CREATE FUNCTION public.memberships_keep_an_owner() RETURNS trigger
    {DEFINER}
    AS $$
    BEGIN
        IF OLD.role = 'owner' AND OLD.status = 'active' AND (NEW.role <> 'owner' OR NEW.status <> 'active') THEN
            PERFORM 1
               FROM public.tenant_memberships m
              WHERE m.tenant_id = OLD.tenant_id AND m.role = 'owner' AND m.status = 'active' AND m.id <> OLD.id
              ORDER BY m.id
                FOR UPDATE;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'a tenant must keep an active owner' USING ERRCODE = 'check_violation';
            END IF;
        END IF;
        RETURN NULL;
    END
    $$
    """,
    "CREATE TRIGGER tenant_memberships_keep_an_owner AFTER UPDATE OF role, status ON public.tenant_memberships "
    "FOR EACH ROW EXECUTE FUNCTION public.memberships_keep_an_owner()",
]

APP_FUNCTIONS = [
    "public.app_session()",
    "public.auth_login_challenge(text, integer, integer, integer)",
    "public.auth_login(text, text, bytea, integer, integer, bytea, inet, text)",
    "public.auth_password_challenge(bytea)",
    "public.auth_change_password(bytea, text, text, bytea, integer, inet, text)",
    "public.auth_upgrade_hash(bytea, text, text)",
    "public.auth_resolve_session(bytea, integer)",
    "public.rl_hit(text, integer, integer)",
    "public.rl_peek(text, integer, integer)",
    "public.rl_reset(text)",
]
PRIVATE_FUNCTIONS = [
    "public.auth_write_event(text, uuid, bytea, inet, text, jsonb)",
    "public.auth_account_state(uuid)",
    "public.auth_account_failed(uuid, bytea, inet, text)",
    "public.memberships_keep_an_owner()",
]
GRANTS = [
    *[f"REVOKE ALL ON FUNCTION {sig} FROM PUBLIC" for sig in APP_FUNCTIONS + PRIVATE_FUNCTIONS],
    *[f"GRANT EXECUTE ON FUNCTION {sig} TO ascend_app" for sig in APP_FUNCTIONS],
    "DROP FUNCTION public.auth_lookup_credentials(text)",
    "DROP FUNCTION public.auth_create_session(bytea, uuid, integer, integer, integer, text, inet)",
    "DROP FUNCTION public.auth_set_password(bytea, text, bytea, integer)",
]


def upgrade() -> None:
    # CONTEXT before POLICIES: the new membership policy calls app_current_role(), which must already read
    # memberships through the definer app_session() rather than under the caller's own policies (recursion).
    run(SCHEMA + CONTEXT + [fill(p) for p in POLICIES] + DATA + HELPERS + AUTH + RATE_LIMITS + OWNER_GUARD + GRANTS)


# --- downgrade: back to exactly what 0001 created ------------------------------------------------------


def _revision_0001() -> ModuleType:
    """0001's own statements, so the downgrade restores its definitions verbatim."""
    path = Path(__file__).with_name("0001_identity_core.py")
    spec = importlib.util.spec_from_file_location("ascend_revision_0001", path)
    if spec is None or spec.loader is None:
        raise RuntimeError("revision 0001 not found next to 0002")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _named(statements: list[str], prefix: str) -> str:
    matches = [s for s in statements if s.strip().startswith(prefix)]
    if len(matches) != 1:
        raise RuntimeError(f"expected one statement starting with {prefix!r} in revision 0001")
    return matches[0]


def downgrade() -> None:
    guard_downgrade()
    old = _revision_0001()

    def function(name: str, replace: bool = False) -> str:
        statement = _named(old.AUTH_FUNCTIONS + old.CONTEXT_FUNCTIONS, f"CREATE FUNCTION public.{name}(")
        return statement.replace("CREATE FUNCTION", "CREATE OR REPLACE FUNCTION", 1) if replace else statement

    def policy(name: str) -> str:
        return str(old.fill(_named(old.POLICIES, f"CREATE POLICY {name} ")))

    restored = [
        "public.auth_lookup_credentials(text)",
        "public.auth_create_session(bytea, uuid, integer, integer, integer, text, inet)",
        "public.auth_set_password(bytea, text, bytea, integer)",
        "public.auth_resolve_session(bytea, integer)",
        "public.rl_hit(text, integer, integer)",
    ]
    run(
        [
            "DROP POLICY users_read ON public.users",
            policy("users_read"),
            "DROP POLICY memberships_read ON public.tenant_memberships",
            policy("memberships_read"),
            "DROP POLICY memberships_managers_insert ON public.tenant_memberships",
            policy("memberships_managers_insert"),
            "DROP POLICY memberships_managers_update ON public.tenant_memberships",
            policy("memberships_managers_update"),
            "DROP POLICY audit_insert ON public.audit_events",
            policy("audit_insert"),
            "DROP POLICY audit_migrator ON public.audit_events",
            "DROP TRIGGER tenant_memberships_keep_an_owner ON public.tenant_memberships",
            *[f"DROP FUNCTION {sig}" for sig in APP_FUNCTIONS if sig != "public.app_session()"],
            *[
                f"DROP FUNCTION {sig}"
                for sig in PRIVATE_FUNCTIONS
                if sig != "public.auth_write_event(text, uuid, bytea, inet, text, jsonb)"
            ],
            function("auth_lookup_credentials"),
            function("auth_create_session"),
            function("auth_set_password"),
            function("auth_resolve_session"),
            function("rl_hit"),
            function("auth_select_tenant", replace=True),
            function("auth_record_event", replace=True),
            "DROP FUNCTION public.auth_write_event(text, uuid, bytea, inet, text, jsonb)",
            function("app_current_tenant", replace=True),
            function("app_current_user", replace=True),
            function("app_current_role", replace=True),
            "DROP FUNCTION public.app_session()",
            *[f"REVOKE ALL ON FUNCTION {sig} FROM PUBLIC" for sig in restored],
            *[f"GRANT EXECUTE ON FUNCTION {sig} TO ascend_app" for sig in restored],
            "ALTER TABLE public.users DROP CONSTRAINT users_password_hash_format",
            "ALTER TABLE public.users ADD CONSTRAINT users_password_hash_check CHECK (starts_with(password_hash, '$argon2id$'))",
            "ALTER TABLE public.users DROP COLUMN password_must_change",
            "DROP TABLE public.auth_secrets",
        ]
    )

"""Identity service: tenant profile, members, audit log, personal settings and profile.

Every function receives a tenant-scoped Session (row-level security already
limits it to the caller's tenant) and the caller's RequestContext. Other
modules may import this file only (tests/test_boundaries.py).
"""

from __future__ import annotations

import uuid
from typing import Any

from pydantic import ValidationError
from sqlalchemy import func, select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ascend_api.core import audit
from ascend_api.core.db import utcnow
from ascend_api.core.errors import AppError
from ascend_api.core.pagination import Page, PageParams
from ascend_api.core.permissions import Role
from ascend_api.core.tenancy import RequestContext
from ascend_api.modules.identity.models import AuditEvent, Membership, Tenant, User, UserSettingsRow
from ascend_api.modules.identity.schemas import (
    AuditOut,
    MemberCreate,
    MemberOut,
    MemberPatch,
    PersonalSettings,
    ProfileOut,
    ProfilePatch,
    TenantOut,
)

MANAGERS = frozenset({Role.OWNER, Role.INSTITUTION_ADMIN})
CHECK_VIOLATION = "23514"


# --- tenant ------------------------------------------------------------------------------


def _tenant(db: Session, ctx: RequestContext) -> Tenant:
    tenant = db.get(Tenant, ctx.tenant_id)
    if tenant is None:
        raise AppError("not_found", 404)
    return tenant


def get_tenant(db: Session, ctx: RequestContext) -> TenantOut:
    return TenantOut.model_validate(_tenant(db, ctx), from_attributes=True)


def rename_tenant(db: Session, ctx: RequestContext, name: str) -> TenantOut:
    tenant = _tenant(db, ctx)
    previous = tenant.name
    tenant.name = name
    tenant.updated_at = utcnow()
    db.flush()
    audit.record(db, ctx, "tenant.updated", target_type="tenant", target_id=tenant.id, details={"from": previous, "to": name})
    return TenantOut.model_validate(tenant, from_attributes=True)


# --- members -----------------------------------------------------------------------------


def _member_out(membership: Membership, user: User) -> MemberOut:
    return MemberOut(
        id=membership.id,
        user_id=membership.user_id,
        email=user.email,
        display_name=user.display_name,
        role=Role(membership.role),
        status="disabled" if membership.status == "disabled" else "active",
        created_at=membership.created_at,
    )


def list_members(db: Session, page: PageParams) -> Page[MemberOut]:
    total = db.scalar(select(func.count()).select_from(Membership)) or 0
    rows = db.execute(
        select(Membership, User)
        .join(User, User.id == Membership.user_id)
        .order_by(Membership.created_at, Membership.id)
        .limit(page.limit)
        .offset(page.offset)
    ).all()
    return Page[MemberOut](items=[_member_out(m, u) for m, u in rows], total=total, limit=page.limit, offset=page.offset)


def create_member(db: Session, ctx: RequestContext, data: MemberCreate, password_hash: str) -> MemberOut:
    if data.role == Role.OWNER and ctx.role != Role.OWNER:
        raise AppError("forbidden", 403)
    user_id, membership_id, now = uuid.uuid4(), uuid.uuid4(), utcnow()
    try:
        with db.begin_nested():
            # Core insert without RETURNING: the new user is not visible to the caller until the membership exists.
            db.execute(
                text(
                    "INSERT INTO public.users (id, email, display_name, password_hash, status, locale, created_at, updated_at) "
                    "VALUES (:id, :email, :name, :hash, 'active', 'ar', :now, :now)"
                ),
                {"id": user_id, "email": data.email, "name": data.display_name, "hash": password_hash, "now": now},
            )
    except IntegrityError:
        # Same answer whether the address belongs to this tenant or another one.
        raise AppError("email_unavailable", 409) from None
    membership = Membership(
        id=membership_id,
        tenant_id=ctx.tenant_id,
        user_id=user_id,
        role=data.role.value,
        status="active",
        version=1,
        created_at=now,
        updated_at=now,
    )
    db.add(membership)
    db.flush()
    audit.record(db, ctx, "member.created", target_type="membership", target_id=membership_id, details={"role": data.role.value})
    user = db.get(User, user_id)
    if user is None:  # pragma: no cover - visible once the membership exists
        raise AppError("not_found", 404)
    return _member_out(membership, user)


def update_member(db: Session, ctx: RequestContext, membership_id: uuid.UUID, data: MemberPatch) -> MemberOut:
    membership = db.get(Membership, membership_id)
    if membership is None:
        raise AppError("not_found", 404)
    caller_is_owner = ctx.role == Role.OWNER
    if not caller_is_owner and (membership.role == Role.OWNER or data.role == Role.OWNER):
        raise AppError("forbidden", 403)
    new_role = data.role.value if data.role is not None else membership.role
    new_status = data.status or membership.status
    if new_role == membership.role and new_status == membership.status:
        return _member_out(membership, _user(db, membership.user_id))
    if _stops_being_owner(membership, new_role, new_status):
        _keep_an_owner(db, membership)
    if membership.user_id == ctx.user_id:
        raise AppError("cannot_change_self", 409)
    changes: dict[str, Any] = {}
    if new_role != membership.role:
        changes["role"] = {"from": membership.role, "to": new_role}
    if new_status != membership.status:
        changes["status"] = {"from": membership.status, "to": new_status}
    membership.role = new_role
    membership.status = new_status
    membership.version = Membership.version + 1  # in SQL, so no change is lost; ends the member's sessions here
    membership.updated_at = utcnow()
    try:
        db.flush()
    except IntegrityError as error:
        # The database's own guard (migration 0002) refused to leave the tenant without an active owner.
        if getattr(error.orig, "sqlstate", None) == CHECK_VIOLATION:
            raise AppError("last_owner", 409) from None
        raise
    audit.record(db, ctx, "member.updated", target_type="membership", target_id=membership.id, details=changes)
    return _member_out(membership, _user(db, membership.user_id))


def _stops_being_owner(membership: Membership, new_role: str, new_status: str) -> bool:
    return membership.role == Role.OWNER and membership.status == "active" and (new_role != Role.OWNER or new_status != "active")


def _keep_an_owner(db: Session, membership: Membership) -> None:
    """Refuse a change that would leave the tenant without an active owner (SEC-009).

    The active owner rows are locked in id order, so two owners demoting each other queue up instead of
    both counting two owners. The locked list is read after any wait, so it already reflects a competing
    change that committed first.
    """
    owners = db.scalars(
        select(Membership.id)
        .where(Membership.role == Role.OWNER.value, Membership.status == "active")
        .order_by(Membership.id)
        .with_for_update()
    ).all()
    if membership.id not in owners:
        raise AppError("conflict", 409)  # no longer an active owner: changed while this request waited
    if len(owners) <= 1:
        raise AppError("last_owner", 409)


def _user(db: Session, user_id: uuid.UUID) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise AppError("not_found", 404)
    return user


# --- audit -------------------------------------------------------------------------------


def list_audit(db: Session, page: PageParams) -> Page[AuditOut]:
    total = db.scalar(select(func.count()).select_from(AuditEvent)) or 0
    rows = db.scalars(select(AuditEvent).order_by(AuditEvent.id.desc()).limit(page.limit).offset(page.offset)).all()
    return Page[AuditOut](
        items=[AuditOut.model_validate(r, from_attributes=True) for r in rows], total=total, limit=page.limit, offset=page.offset
    )


# --- personal settings and profile -------------------------------------------------------


def get_settings(db: Session, ctx: RequestContext) -> PersonalSettings:
    row = db.get(UserSettingsRow, (ctx.tenant_id, ctx.user_id))
    if row is None:
        return PersonalSettings()
    try:
        return PersonalSettings.model_validate(row.settings)
    except ValidationError:
        # Stored settings from an older schema: keep what is still valid, default the rest.
        defaults = PersonalSettings().model_dump()
        merged = {**defaults, **{k: v for k, v in row.settings.items() if k in defaults}}
        try:
            return PersonalSettings.model_validate(merged)
        except ValidationError:
            return PersonalSettings()


def put_settings(db: Session, ctx: RequestContext, data: PersonalSettings) -> PersonalSettings:
    payload = data.model_dump(mode="json")
    statement = insert(UserSettingsRow).values(
        tenant_id=ctx.tenant_id, user_id=ctx.user_id, settings=payload, updated_at=utcnow()
    )
    db.execute(
        statement.on_conflict_do_update(
            index_elements=[UserSettingsRow.tenant_id, UserSettingsRow.user_id],
            set_={"settings": statement.excluded.settings, "updated_at": statement.excluded.updated_at},
        )
    )
    return data


def update_profile(db: Session, ctx: RequestContext, data: ProfilePatch) -> ProfileOut:
    user = _user(db, ctx.user_id)
    if data.display_name is not None:
        user.display_name = data.display_name
    if data.locale is not None:
        user.locale = data.locale
    user.updated_at = utcnow()
    db.flush()
    return ProfileOut(id=user.id, email=user.email, display_name=user.display_name, locale=user.locale)

"""Request and response models for sign-in, tenants, members, audit and personal settings."""

from __future__ import annotations

import re
import uuid
from datetime import datetime
from functools import cache
from itertools import pairwise
from typing import Annotated, Any, Literal
from zoneinfo import available_timezones

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints, field_validator

from ascend_api.core.permissions import Role

_CONTROL_CHARACTERS = re.compile(r"[\x00-\x1f\x7f]")


def _no_control_characters(value: str) -> str:
    """NUL and other control characters are refused at the edge: PostgreSQL cannot store NUL in text,
    and the others have no place in a name or an address (SEC-008)."""
    if _CONTROL_CHARACTERS.search(value):
        raise ValueError("control characters are not allowed")
    return value


NoControlCharacters = AfterValidator(_no_control_characters)

Email = Annotated[
    str,
    StringConstraints(strip_whitespace=True, to_lower=True, min_length=3, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"),
    NoControlCharacters,
]
Secret = Annotated[str, StringConstraints(min_length=1, max_length=1024)]
NewPassword = Annotated[str, StringConstraints(min_length=12, max_length=1024)]
DisplayName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120), NoControlCharacters]
TenantName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120), NoControlCharacters]
ClockTime = Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]
MemberStatus = Literal["active", "disabled"]


class Body(BaseModel):
    model_config = ConfigDict(extra="forbid")


# --- sign-in and session ---------------------------------------------------------------


class LoginIn(Body):
    email: Email
    password: Secret


class SelectTenantIn(Body):
    tenant_id: uuid.UUID


class PasswordChangeIn(Body):
    current_password: Secret
    new_password: NewPassword


class UserOut(BaseModel):
    id: uuid.UUID
    email: str
    display_name: str
    locale: str


class TenantRef(BaseModel):
    id: uuid.UUID
    name: str
    slug: str


class MembershipChoiceOut(BaseModel):
    tenant_id: uuid.UUID
    tenant_name: str
    tenant_slug: str
    role: Role


class SessionOut(BaseModel):
    user: UserOut
    tenant: TenantRef | None
    role: Role | None
    permissions: list[str]
    memberships: list[MembershipChoiceOut]
    idle_expires_at: datetime | None
    absolute_expires_at: datetime | None
    # True while the password is one an administrator chose: the session can only change it or sign out.
    password_change_required: bool


class CsrfOut(BaseModel):
    csrf_token: str


class MetaOut(BaseModel):
    api_version: str
    server_time: datetime
    demo_content_notice: str
    session_idle_days: int
    session_absolute_days: int


# --- tenant, members, audit --------------------------------------------------------------


class TenantOut(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    status: str
    created_at: datetime


class TenantPatch(Body):
    name: TenantName


class MemberOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    email: str
    display_name: str
    role: Role
    status: MemberStatus
    created_at: datetime


class MemberCreate(Body):
    email: Email
    display_name: DisplayName
    role: Role
    temporary_password: NewPassword


class MemberPatch(Body):
    role: Role | None = None
    status: MemberStatus | None = None


class AuditOut(BaseModel):
    id: int
    tenant_id: uuid.UUID
    actor_user_id: uuid.UUID | None
    action: str
    target_type: str | None
    target_id: str | None
    details: dict[str, Any]
    created_at: datetime


# --- personal settings and profile -------------------------------------------------------

_INTERVAL = re.compile(r"^([1-9]\d{0,2})([dwM])$")
_UNIT_DAYS = {"d": 1, "w": 7, "M": 30}
DEFAULT_REVIEW_SCHEDULE = ("1d", "4d", "7d", "14d", "1M", "2M")


def interval_days(value: str) -> int:
    """'4d' -> 4, '2w' -> 14, '1M' -> 30."""
    match = _INTERVAL.fullmatch(value)
    if match is None:
        raise ValueError("interval must look like 1d, 2w or 1M")
    return int(match.group(1)) * _UNIT_DAYS[match.group(2)]


@cache
def known_timezones() -> frozenset[str]:
    return frozenset(available_timezones())


class StudyWindow(Body):
    start: ClockTime
    end: ClockTime


class PersonalSettings(Body):
    numerals: Literal["latn", "arab"] = "latn"
    timezone: str = "Africa/Cairo"
    review_schedule: list[str] = Field(default_factory=lambda: list(DEFAULT_REVIEW_SCHEDULE), min_length=1, max_length=12)
    daily_goal_minutes: int = Field(default=60, ge=15, le=600)
    study_windows: list[StudyWindow] = Field(default_factory=list, max_length=8)
    sleep_start: ClockTime = "23:30"
    sleep_end: ClockTime = "07:00"
    focus_block_minutes: int = Field(default=25, ge=10, le=120)
    break_minutes: int = Field(default=5, ge=3, le=30)
    low_performance_mode: bool = False
    reduce_motion: Literal["system", "on", "off"] = "system"
    draft_storage_consent: bool = False
    explanation_style: Literal["egyptian_simple", "formal"] = "egyptian_simple"

    @field_validator("timezone")
    @classmethod
    def _known_timezone(cls, value: str) -> str:
        if value not in known_timezones():
            raise ValueError("unknown timezone")
        return value

    @field_validator("review_schedule")
    @classmethod
    def _increasing_schedule(cls, value: list[str]) -> list[str]:
        days = [interval_days(v) for v in value]
        if any(later <= earlier for earlier, later in pairwise(days)):
            raise ValueError("review intervals must grow")
        if days[-1] > 365:
            raise ValueError("review intervals stop at one year")
        return value


class ProfilePatch(Body):
    display_name: DisplayName | None = None
    locale: Literal["ar", "en"] | None = None


class ProfileOut(BaseModel):
    id: uuid.UUID
    email: str
    display_name: str
    locale: str

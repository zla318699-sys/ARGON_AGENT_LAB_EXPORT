"""Roles, permissions and the role-permission table. Every /api/v1 route declares one permission."""

from __future__ import annotations

from enum import StrEnum
from typing import Any, Final


class Role(StrEnum):
    OWNER = "owner"
    INSTITUTION_ADMIN = "institution_admin"
    TEACHER = "teacher"
    STUDENT = "student"


class Permission(StrEnum):
    TENANT_READ = "tenant:read"
    TENANT_MANAGE = "tenant:manage"
    MEMBERS_READ = "members:read"
    MEMBERS_MANAGE = "members:manage"
    AUDIT_READ = "audit:read"
    SETTINGS_SELF = "settings:self"
    CONTENT_READ = "content:read"
    CONTENT_MANAGE = "content:manage"
    DOCUMENTS_READ = "documents:read"
    DOCUMENTS_MANAGE = "documents:manage"
    NOTES_SELF = "notes:self"
    LEARNING_SELF = "learning:self"
    EXAMS_TAKE = "exams:take"
    EXAMS_MANAGE = "exams:manage"
    PLANNER_SELF = "planner:self"
    MEMORY_SELF = "memory:self"
    SIMULATION_RUN = "simulation:run"
    CORTEX_SELF = "cortex:self"
    ASSIGNMENTS_SELF = "assignments:self"
    ASSIGNMENTS_MANAGE = "assignments:manage"
    LEARNERS_READ_ASSIGNED = "learners:read_assigned"
    LEARNERS_READ_ALL = "learners:read_all"
    TEACHERS_MANAGE = "teachers:manage"
    ANALYTICS_READ = "analytics:read"


PUBLIC: Final = "public"  # no session needed
SESSION: Final = "session"  # any signed-in user, tenant not required

_LEARNER = {
    Permission.TENANT_READ,
    Permission.SETTINGS_SELF,
    Permission.CONTENT_READ,
    Permission.DOCUMENTS_READ,
    Permission.NOTES_SELF,
    Permission.LEARNING_SELF,
    Permission.EXAMS_TAKE,
    Permission.PLANNER_SELF,
    Permission.MEMORY_SELF,
    Permission.SIMULATION_RUN,
    Permission.CORTEX_SELF,
    Permission.ASSIGNMENTS_SELF,
}
_TEACHER = {
    Permission.TENANT_READ,
    Permission.SETTINGS_SELF,
    Permission.CONTENT_READ,
    Permission.CONTENT_MANAGE,
    Permission.DOCUMENTS_READ,
    Permission.DOCUMENTS_MANAGE,
    Permission.NOTES_SELF,
    Permission.SIMULATION_RUN,
    Permission.EXAMS_MANAGE,
    Permission.ASSIGNMENTS_MANAGE,
    Permission.LEARNERS_READ_ASSIGNED,
}
_INSTITUTION_ADMIN = {
    Permission.TENANT_READ,
    Permission.SETTINGS_SELF,
    Permission.MEMBERS_READ,
    Permission.MEMBERS_MANAGE,
    Permission.AUDIT_READ,
    Permission.CONTENT_READ,
    Permission.CONTENT_MANAGE,
    Permission.DOCUMENTS_READ,
    Permission.DOCUMENTS_MANAGE,
    Permission.NOTES_SELF,
    Permission.SIMULATION_RUN,
    Permission.EXAMS_MANAGE,
    Permission.ASSIGNMENTS_MANAGE,
    Permission.LEARNERS_READ_ASSIGNED,
    Permission.LEARNERS_READ_ALL,
    Permission.TEACHERS_MANAGE,
    Permission.ANALYTICS_READ,
}

ROLE_PERMISSIONS: dict[str, frozenset[Permission]] = {
    Role.STUDENT: frozenset(_LEARNER),
    Role.TEACHER: frozenset(_TEACHER),
    Role.INSTITUTION_ADMIN: frozenset(_INSTITUTION_ADMIN),
    Role.OWNER: frozenset(Permission),
}


def permissions_for(role: str | None) -> list[str]:
    if role is None:
        return []
    return sorted(p.value for p in ROLE_PERMISSIONS.get(role, frozenset()))


def route_permission(route: Any) -> Any:
    """The permission a route declares through its dependencies, or None."""
    found: list[Any] = []

    def walk(dependant: Any) -> None:
        call = getattr(dependant, "call", None)
        marker = getattr(call, "__ascend_permission__", None)
        if marker is not None:
            found.append(marker)
        for sub in getattr(dependant, "dependencies", []):
            walk(sub)

    walk(route.dependant)
    unique = {str(p) for p in found}
    if len(unique) != 1:
        return None
    return found[0]

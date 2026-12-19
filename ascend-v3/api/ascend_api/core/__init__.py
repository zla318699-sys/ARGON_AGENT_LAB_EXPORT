"""Cross-cutting foundations shared by every module.

Planned parts, each arriving with the phase that needs it: config, db, security, sessions, csrf,
rate_limit, audit, errors, tenancy (Phase 1). Core never imports from ``ascend_api.modules``.
"""

"""Sign-in limits (SEC-002, SEC-015): fair to people who share a network, firm against guessing.

Buckets for one attempt, each over settings.login_window_seconds:
- login_network           every attempt from the client's network (an IPv4 address or an IPv6 /64)
- login_network_failures  failed attempts from that network, whatever the email
- login_email_network     failed attempts for this email from this network; a correct password clears it
- login_email             failed attempts for this email from every network: the ceiling on guessing
                          from many networks at once

The failure buckets are read before any Argon2 work and counted only when the password is wrong. Someone
guessing from another network can therefore lock an account only by filling the account ceiling, which
is far higher. Each bucket is logged once per window, when it fills. The database keeps its own ceiling
per account (migration 0002) whatever the API does.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass

from ascend_api.core.config import Settings
from ascend_api.core.rate_limit import RateLimiter, network_of, rate_limited
from ascend_api.core.security import email_fingerprint
from ascend_api.core.sessions import SessionStore


@dataclass(frozen=True)
class Bucket:
    name: str  # what the rate_limited event records
    key: str
    limit: int
    about_email: bool  # whether the event should carry the email's fingerprint


class SignInLimits:
    def __init__(
        self, limiter: RateLimiter, store: SessionStore, settings: Settings, *, email: str, ip: str, user_agent: str
    ) -> None:
        self.limiter = limiter
        self.store = store
        self.email = email
        self.ip = ip
        self.user_agent = user_agent
        self.window = settings.login_window_seconds
        network = network_of(ip)
        email_key = email_fingerprint(email, settings.fingerprint_secret).hex()
        self.attempts = Bucket("login_network", f"login:net:{network}", settings.login_network_limit, False)
        self.network_failures = Bucket(
            "login_network_failures", f"login:netfail:{network}", settings.login_network_failure_limit, False
        )
        self.email_network = Bucket("login_email_network", f"login:pair:{email_key}:{network}", settings.login_email_limit, True)
        self.email_anywhere = Bucket("login_email", f"login:email:{email_key}", settings.login_account_limit, True)

    @property
    def failure_buckets(self) -> tuple[Bucket, ...]:
        return (self.network_failures, self.email_network, self.email_anywhere)

    @property
    def local_failure_buckets(self) -> tuple[Bucket, ...]:
        """The buckets of this network only: what a signed-in password change is held to."""
        return (self.network_failures, self.email_network)

    def count_attempt(self) -> None:
        """Count the attempt against its network; refuse it once the network has made too many."""
        outcome = self.limiter.hit(self.attempts.key, self.attempts.limit, self.window)
        if not outcome.allowed:
            if outcome.hits == self.attempts.limit + 1:
                self._log(self.attempts)
            raise rate_limited(outcome.retry_after)

    def check(self, buckets: Iterable[Bucket]) -> None:
        """Refuse, before any password work, when one of these failure buckets is full."""
        waits = [
            outcome.retry_after
            for outcome in (self.limiter.peek(bucket.key, bucket.limit, self.window) for bucket in buckets)
            if not outcome.allowed
        ]
        if waits:
            raise rate_limited(max(waits))

    def failed(self) -> None:
        for bucket in self.failure_buckets:
            if self.limiter.hit(bucket.key, bucket.limit, self.window).hits == bucket.limit:
                self._log(bucket)

    def succeeded(self) -> None:
        self.limiter.reset(self.email_network.key)

    def _log(self, bucket: Bucket) -> None:
        self.store.record_event(
            "rate_limited",
            email=self.email if bucket.about_email else None,
            ip=self.ip,
            user_agent=self.user_agent,
            detail={"bucket": bucket.name},
        )

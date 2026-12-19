from hypothesis import given
from hypothesis import strategies as st

from ascend_api.ratelimit import SlidingWindowLimiter
from ascend_api.security import token_digest, tokens_match


@given(st.text(), st.text())
def test_tokens_match_only_equal_non_empty(a, b):
    assert tokens_match(a, b) == (a == b and a != "")


@given(st.text())
def test_digest_is_stable_hex(token):
    digest = token_digest(token)
    assert digest == token_digest(token)
    assert len(digest) == 64
    assert set(digest) <= set("0123456789abcdef")


@given(st.lists(st.floats(min_value=0, max_value=100), max_size=30), st.integers(1, 5))
def test_limiter_never_allows_more_than_max_in_a_window(times, max_hits):
    now = [0.0]
    limiter = SlidingWindowLimiter(max_hits, 10, clock=lambda: now[0])
    allowed: list[float] = []
    for t in sorted(times):
        now[0] = t
        if not limiter.blocked("k"):
            limiter.hit("k")
            allowed.append(t)
    for t in allowed:
        assert sum(1 for x in allowed if t <= x < t + 10) <= max_hits

from ascend_api.ratelimit import SlidingWindowLimiter
from ascend_api.security import hash_password, token_digest, tokens_match, verify_password


def test_argon2id_hash_round_trip():
    h = hash_password("correct horse")
    assert h.startswith("$argon2id$")
    assert verify_password(h, "correct horse")
    assert not verify_password(h, "wrong")
    assert not verify_password(None, "anything")
    assert not verify_password("not-a-hash", "anything")


def test_token_helpers():
    assert len(token_digest("abc")) == 64
    assert tokens_match("a", "a")
    assert not tokens_match("a", "b")
    assert not tokens_match(None, None)
    assert not tokens_match("", "")


def test_limiter_window_reopens():
    now = [0.0]
    limiter = SlidingWindowLimiter(2, 10, clock=lambda: now[0])
    limiter.hit("k")
    limiter.hit("k")
    assert limiter.blocked("k")
    now[0] = 10.0
    assert not limiter.blocked("k")
    limiter.hit("k")
    limiter.reset("k")
    assert not limiter.blocked("k")

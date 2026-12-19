from conftest import csrf, sign_in


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_student_signs_in_and_gets_secure_cookie(client):
    res = sign_in(client, "Student@Ascend.Demo")
    assert res.status_code == 200
    user = res.json()["user"]
    assert user["role"] == "student"
    assert user["tenant"]["slug"] == "ascend-demo"
    # The session token never appears in the body, only in an HttpOnly cookie.
    assert "token" not in res.text.lower()
    cookie = next(h for h in res.headers.get_list("set-cookie") if h.startswith("ascend_session="))
    assert "HttpOnly" in cookie and "Secure" in cookie and "SameSite=lax" in cookie
    assert client.get("/api/auth/me").json()["user"]["email"] == "student@ascend.demo"


def test_wrong_password_and_unknown_email_look_the_same(client):
    wrong = sign_in(client, "student@ascend.demo", "nope")
    unknown = sign_in(client, "nobody@ascend.demo", "nope")
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json() == {"error": "invalid_credentials"}


def test_login_without_csrf_is_rejected(client):
    res = client.post("/api/auth/login", json={"email": "student@ascend.demo", "password": "x"})
    assert res.status_code == 403
    assert res.json() == {"error": "csrf_failed"}


def test_foreign_origin_is_rejected(client):
    headers = {**csrf(client), "origin": "https://evil.example"}
    res = client.post("/api/auth/login", json={"email": "a@b.c", "password": "x"}, headers=headers)
    assert res.status_code == 403
    assert res.json() == {"error": "origin_not_allowed"}


def test_login_is_rate_limited(client):
    for _ in range(5):
        assert sign_in(client, "owner@ascend.demo", "wrong").status_code == 401
    # Even the right password is refused while the window is closed.
    assert sign_in(client, "owner@ascend.demo").status_code == 429


def test_logout_ends_the_session(client):
    assert sign_in(client, "student@ascend.demo").status_code == 200
    assert client.post("/api/auth/logout", headers=csrf(client)).status_code == 204
    assert client.get("/api/auth/me").status_code == 401


def test_me_requires_sign_in(client):
    assert client.get("/api/auth/me").status_code == 401

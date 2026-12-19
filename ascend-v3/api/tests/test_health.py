from fastapi.testclient import TestClient

from ascend_api.main import create_app


def test_health_returns_ok() -> None:
    response = TestClient(create_app()).get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_unknown_path_is_404() -> None:
    assert TestClient(create_app()).get("/api/v1/no-such-endpoint").status_code == 404


def test_openapi_is_served_under_api_v1() -> None:
    client = TestClient(create_app())
    assert client.get("/api/v1/openapi.json").status_code == 200
    assert client.get("/openapi.json").status_code == 404

import importlib

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app import database
from app.auth import create_access_token
from app.database import User
from app.main import app


CONTENT_PAYLOAD = {
    "productName": "女装高腰阔腿裤",
    "category": "女装",
    "sellingPoints": "高腰显腿长，垂感好，通勤日常都能穿",
    "targetAudience": "小个子女生、通勤上班族",
    "contentType": "article",
    "template": "痛点种草",
    "tone": "种草",
    "ctaStrength": "中",
    "count": 1,
}


def register(client: TestClient, email: str) -> dict:
    response = client.post(
        "/api/auth/register",
        json={"email": email, "password": "demo123456", "name": email.split("@")[0], "inviteCode": "TEST2026"},
    )
    assert response.status_code == 200
    return response.json()


def test_register_success() -> None:
    client = TestClient(app)

    body = register(client, "new-user@douhuo.local")

    assert body["access_token"]
    assert body["user"]["email"] == "new-user@douhuo.local"
    assert body["user"]["ai_quota_total"] == 10
    assert "password" not in body["user"]


def test_invite_only_register_without_invite_code_fails(monkeypatch) -> None:
    monkeypatch.setenv("REGISTRATION_MODE", "invite_only")
    monkeypatch.setenv("INVITE_CODES", "TEST2026,DOUHUOAI")
    client = TestClient(app)

    response = client.post(
        "/api/auth/register",
        json={"email": "no-code@douhuo.local", "password": "demo123456", "name": "no-code"},
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "邀请码无效"


def test_invite_only_register_with_wrong_invite_code_fails(monkeypatch) -> None:
    monkeypatch.setenv("REGISTRATION_MODE", "invite_only")
    monkeypatch.setenv("INVITE_CODES", "TEST2026,DOUHUOAI")
    client = TestClient(app)

    response = client.post(
        "/api/auth/register",
        json={
            "email": "wrong-code@douhuo.local",
            "password": "demo123456",
            "name": "wrong-code",
            "inviteCode": "WRONG",
        },
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "邀请码无效"


def test_invite_only_register_with_valid_invite_code_succeeds(monkeypatch) -> None:
    monkeypatch.setenv("REGISTRATION_MODE", "invite_only")
    monkeypatch.setenv("INVITE_CODES", "TEST2026,DOUHUOAI")
    client = TestClient(app)

    response = client.post(
        "/api/auth/register",
        json={
            "email": "valid-code@douhuo.local",
            "password": "demo123456",
            "name": "valid-code",
            "inviteCode": "DOUHUOAI",
        },
    )

    assert response.status_code == 200
    assert response.json()["user"]["email"] == "valid-code@douhuo.local"


def test_open_registration_does_not_require_invite_code(monkeypatch) -> None:
    monkeypatch.setenv("REGISTRATION_MODE", "open")
    client = TestClient(app)

    response = client.post(
        "/api/auth/register",
        json={"email": "open-register@douhuo.local", "password": "demo123456", "name": "open-register"},
    )

    assert response.status_code == 200
    assert response.json()["user"]["email"] == "open-register@douhuo.local"


def test_login_success() -> None:
    client = TestClient(app)
    register(client, "login-user@douhuo.local")

    response = client.post(
        "/api/auth/login",
        json={"email": "login-user@douhuo.local", "password": "demo123456"},
    )

    assert response.status_code == 200
    assert response.json()["access_token"]


def test_ai_endpoint_requires_login() -> None:
    client = TestClient(app)

    response = client.post("/api/content/generate", json=CONTENT_PAYLOAD, headers={})

    assert response.status_code == 401


def test_logged_in_user_can_generate_and_quota_increments(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    auth = register(client, "quota-user@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    response = client.post("/api/content/generate", json=CONTENT_PAYLOAD, headers=headers)
    me_response = client.get("/api/auth/me", headers=headers)

    assert response.status_code == 200
    assert me_response.json()["ai_quota_used"] == 1


def test_fallback_mock_generation_also_increments_quota(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "deepseek")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    client = TestClient(app)
    auth = register(client, "fallback-quota@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    response = client.post("/api/content/generate", json=CONTENT_PAYLOAD, headers=headers)
    me_response = client.get("/api/auth/me", headers=headers)

    assert response.status_code == 200
    assert response.json()["mode"] == "fallback_mock"
    assert me_response.json()["ai_quota_used"] == 1


def test_failed_generation_after_response_is_not_charged(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app, raise_server_exceptions=False)
    auth = register(client, "failed-not-charged@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    import app.main as main_module

    def fail_to_save(*_args, **_kwargs) -> None:
        raise RuntimeError("history unavailable")

    monkeypatch.setattr(main_module, "save_generation_history", fail_to_save)

    response = client.post("/api/content/generate", json=CONTENT_PAYLOAD, headers=headers)
    me_response = client.get("/api/auth/me", headers=headers)

    assert response.status_code == 500
    assert me_response.json()["ai_quota_used"] == 0


def test_history_only_returns_current_user_records(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    user_a = register(client, "history-a@douhuo.local")
    user_b = register(client, "history-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}

    assert client.post("/api/content/generate", json=CONTENT_PAYLOAD, headers=headers_a).status_code == 200
    assert client.post(
        "/api/content/generate",
        json={**CONTENT_PAYLOAD, "productName": "男装通勤夹克", "category": "男装"},
        headers=headers_b,
    ).status_code == 200

    history_a = client.get("/api/content/history", headers=headers_a).json()["records"]
    history_b = client.get("/api/content/history", headers=headers_b).json()["records"]

    assert len(history_a) == 1
    assert len(history_b) == 1
    assert "user_id" not in history_a[0]
    assert "user_id" not in history_b[0]
    assert history_a[0]["input_payload"]["productName"] == "女装高腰阔腿裤"
    assert history_b[0]["input_payload"]["productName"] == "男装通勤夹克"


def test_rate_limit_returns_429(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    auth = register(client, "limit-user@douhuo.local")
    user_id = auth["user"]["id"]
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    with database.SessionLocal() as session:
        user = session.scalar(select(User).where(User.id == user_id))
        assert user is not None
        user.ai_quota_total = 30
        session.commit()

    for _ in range(20):
        assert client.post("/api/content/generate", json=CONTENT_PAYLOAD, headers=headers).status_code == 200

    response = client.post("/api/content/generate", json=CONTENT_PAYLOAD, headers=headers)

    assert response.status_code == 429
    assert "请求太频繁" in response.json()["detail"]


def test_invalid_token_returns_401() -> None:
    client = TestClient(app)
    headers = {"Authorization": f"Bearer {create_access_token('missing-user')}"}

    response = client.get("/api/auth/me", headers=headers)

    assert response.status_code == 401


def test_quota_exhausted_returns_403(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    auth = register(client, "quota-exhausted@douhuo.local")
    user_id = auth["user"]["id"]
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    with database.SessionLocal() as session:
        user = session.scalar(select(User).where(User.id == user_id))
        assert user is not None
        user.ai_quota_total = 1
        user.ai_quota_used = 1
        session.commit()

    response = client.post("/api/content/generate", json=CONTENT_PAYLOAD, headers=headers)

    assert response.status_code == 403
    assert "AI额度已用完" in response.json()["detail"]


def test_production_rejects_default_jwt_secret(monkeypatch) -> None:
    import app.auth as auth_module

    monkeypatch.setenv("ENV", "production")
    monkeypatch.delenv("JWT_SECRET", raising=False)

    with pytest.raises(RuntimeError):
        auth_module.validate_jwt_secret_for_environment()


def test_production_rejects_empty_jwt_secret(monkeypatch) -> None:
    import app.auth as auth_module

    monkeypatch.setenv("ENV", "production")
    monkeypatch.setenv("JWT_SECRET", "")

    with pytest.raises(RuntimeError):
        auth_module.validate_jwt_secret_for_environment()


def test_cors_uses_frontend_origin(monkeypatch) -> None:
    import app.main as main_module

    monkeypatch.setenv("FRONTEND_ORIGIN", "https://trial.example.com")

    assert main_module.get_frontend_origins() == ["https://trial.example.com"]


def test_main_import_rejects_default_jwt_secret_in_production(monkeypatch) -> None:
    import app.main as main_module

    monkeypatch.setenv("ENV", "production")
    monkeypatch.delenv("JWT_SECRET", raising=False)

    with pytest.raises(RuntimeError):
        importlib.reload(main_module)

    monkeypatch.setenv("ENV", "local")
    importlib.reload(main_module)

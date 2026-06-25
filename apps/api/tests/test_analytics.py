from fastapi.testclient import TestClient

from app.main import app


def register(client: TestClient, email: str) -> dict:
    response = client.post(
        "/api/auth/register",
        json={"email": email, "password": "demo123456", "name": email.split("@")[0], "inviteCode": "TEST2026"},
    )
    assert response.status_code == 200
    return response.json()


def test_analytics_event_requires_login() -> None:
    client = TestClient(app)

    response = client.post("/api/analytics/event", json={"eventName": "page_view", "page": "/dashboard"}, headers={})

    assert response.status_code == 401


def test_create_event_and_summary_for_current_user() -> None:
    client = TestClient(app)
    auth = register(client, "analytics-owner@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    create_response = client.post(
        "/api/analytics/event",
        json={"eventName": "content_generate", "page": "/content-factory", "metadata": {"mode": "ai"}},
        headers=headers,
    )
    summary_response = client.get("/api/analytics/summary", headers=headers)

    assert create_response.status_code == 200
    body = create_response.json()
    assert body["eventName"] == "content_generate"
    assert body["page"] == "/content-factory"
    assert body["metadata"]["mode"] == "ai"

    summary = summary_response.json()
    assert summary["totalEventsLast7Days"] >= 2
    assert summary["generationCounts"][0]["name"] == "content_generate"


def test_analytics_summary_is_user_isolated() -> None:
    client = TestClient(app)
    user_a = register(client, "analytics-a@douhuo.local")
    user_b = register(client, "analytics-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}

    client.post("/api/analytics/event", json={"eventName": "asset_save", "page": "/assets"}, headers=headers_a)

    summary_a = client.get("/api/analytics/summary", headers=headers_a).json()
    summary_b = client.get("/api/analytics/summary", headers=headers_b).json()

    assert summary_a["assetSaveCount"] == 1
    assert summary_b["assetSaveCount"] == 0


def test_analytics_metadata_redacts_secrets_and_base64() -> None:
    client = TestClient(app)
    auth = register(client, "analytics-redact@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    response = client.post(
        "/api/analytics/event",
        json={
            "eventName": "page_view",
            "page": "/prompt-engine",
            "metadata": {
                "DEEPSEEK_API_KEY": "sk-real-secret",
                "referenceImageBase64": "data:image/png;base64,aGVsbG8=",
                "nested": {"JWT_SECRET": "jwt-secret-value"},
            },
        },
        headers=headers,
    )
    summary = client.get("/api/analytics/summary", headers=headers).json()

    body_text = response.text + str(summary)
    assert response.status_code == 200
    assert "sk-real-secret" not in body_text
    assert "jwt-secret-value" not in body_text
    assert "data:image/png;base64,aGVsbG8=" not in body_text
    assert response.json()["metadata"]["DEEPSEEK_API_KEY"] == "[redacted_secret]"
    assert response.json()["metadata"]["referenceImageBase64"] == "[redacted_base64]"

from fastapi.testclient import TestClient

from app.main import app


PLAN_PAYLOAD = {
    "goal": "我想做小个子女装带货，帮我规划今天发什么",
    "category": "女装",
    "targetAudience": "18-24 女生",
    "budgetRange": "79-159",
    "preferredContentType": "图文",
}


def register(client: TestClient, email: str) -> dict:
    response = client.post(
        "/api/auth/register",
        json={"email": email, "password": "demo123456", "name": email.split("@")[0], "inviteCode": "TEST2026"},
    )
    assert response.status_code == 200
    return response.json()


def test_ai_hub_plan_requires_login() -> None:
    client = TestClient(app)

    response = client.post("/api/ai-hub/plan", json=PLAN_PAYLOAD, headers={})

    assert response.status_code == 401


def test_ai_hub_plan_mock_returns_shape_and_increments_quota(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    auth = register(client, "ai-hub-plan@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    response = client.post("/api/ai-hub/plan", json=PLAN_PAYLOAD, headers=headers)
    me = client.get("/api/auth/me", headers=headers).json()

    assert response.status_code == 200
    body = response.json()
    assert body["summary"]
    assert body["productDirection"]
    assert body["contentPlan"]
    assert body["recommendedActions"][0]["targetPage"]
    assert body["riskTips"]
    assert body["nextSteps"]
    assert me["ai_quota_used"] == 1


def test_ai_hub_deepseek_missing_key_fallback(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "deepseek")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    client = TestClient(app)
    auth = register(client, "ai-hub-fallback@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    response = client.post("/api/ai-hub/plan", json=PLAN_PAYLOAD, headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "fallback_mock"
    assert body["usage"]["fallbackReason"] == "missing_deepseek_api_key"


def test_ai_hub_history_is_user_isolated(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    user_a = register(client, "ai-hub-a@douhuo.local")
    user_b = register(client, "ai-hub-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}

    assert client.post("/api/ai-hub/plan", json=PLAN_PAYLOAD, headers=headers_a).status_code == 200
    assert client.post(
        "/api/ai-hub/plan",
        json={**PLAN_PAYLOAD, "goal": "帮我做男装衬衫从选品到内容生成"},
        headers=headers_b,
    ).status_code == 200

    history_a = client.get("/api/ai-hub/history", headers=headers_a).json()["records"]
    history_b = client.get("/api/ai-hub/history", headers=headers_b).json()["records"]

    assert len(history_a) == 1
    assert len(history_b) == 1
    assert history_a[0]["input_payload"]["goal"] == PLAN_PAYLOAD["goal"]
    assert history_b[0]["input_payload"]["goal"] == "帮我做男装衬衫从选品到内容生成"


def test_ai_hub_delete_only_deletes_current_user_history(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    user_a = register(client, "ai-hub-delete-a@douhuo.local")
    user_b = register(client, "ai-hub-delete-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}
    client.post("/api/ai-hub/plan", json=PLAN_PAYLOAD, headers=headers_a)
    record = client.get("/api/ai-hub/history", headers=headers_a).json()["records"][0]

    delete_by_b = client.delete(f"/api/ai-hub/history/{record['id']}", headers=headers_b)
    still_exists = client.get("/api/ai-hub/history", headers=headers_a).json()["records"]
    delete_by_a = client.delete(f"/api/ai-hub/history/{record['id']}", headers=headers_a)
    after_delete = client.get("/api/ai-hub/history", headers=headers_a).json()["records"]

    assert delete_by_b.json()["deleted"] is False
    assert len(still_exists) == 1
    assert delete_by_a.json()["deleted"] is True
    assert after_delete == []

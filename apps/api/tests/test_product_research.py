from fastapi.testclient import TestClient

from app.main import app


RECOMMEND_PAYLOAD = {
    "category": "女装",
    "shopPositioning": "小个子通勤女装",
    "targetAudience": "18-24 女生",
    "priceRange": "79-159",
}

ANALYZE_PAYLOAD = {
    "source": "高腰阔腿裤，主打显腿长、遮胯、通勤日常都能穿，适合小个子女生。",
}


def register(client: TestClient, email: str) -> dict:
    response = client.post(
        "/api/auth/register",
        json={"email": email, "password": "demo123456", "name": email.split("@")[0], "inviteCode": "TEST2026"},
    )
    assert response.status_code == 200
    return response.json()


def test_product_research_requires_login() -> None:
    client = TestClient(app)

    response = client.post("/api/product-research/recommend", json=RECOMMEND_PAYLOAD, headers={})

    assert response.status_code == 401


def test_product_recommend_mock_returns_shape_and_increments_quota(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    auth = register(client, "research-recommend@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    response = client.post("/api/product-research/recommend", json=RECOMMEND_PAYLOAD, headers=headers)
    me = client.get("/api/auth/me", headers=headers).json()

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "mock"
    assert body["provider"] == "mock"
    assert len(body["recommendations"]) >= 5
    assert body["recommendations"][0]["productName"]
    assert body["recommendations"][0]["riskReminder"]
    assert me["ai_quota_used"] == 1


def test_product_analyze_mock_returns_shape_and_increments_quota(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    auth = register(client, "research-analyze@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    response = client.post("/api/product-research/analyze", json=ANALYZE_PAYLOAD, headers=headers)
    me = client.get("/api/auth/me", headers=headers).json()

    assert response.status_code == 200
    body = response.json()
    assert body["analysis"]["coreSellingPoints"]
    assert body["analysis"]["differentiationAdvice"]
    assert me["ai_quota_used"] == 1


def test_product_research_deepseek_missing_key_fallback(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "deepseek")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    client = TestClient(app)
    auth = register(client, "research-fallback@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    response = client.post("/api/product-research/recommend", json=RECOMMEND_PAYLOAD, headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "fallback_mock"
    assert body["usage"]["fallbackReason"] == "missing_deepseek_api_key"


def test_product_research_history_is_user_isolated(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    user_a = register(client, "research-a@douhuo.local")
    user_b = register(client, "research-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}

    assert client.post("/api/product-research/recommend", json=RECOMMEND_PAYLOAD, headers=headers_a).status_code == 200
    assert client.post("/api/product-research/analyze", json=ANALYZE_PAYLOAD, headers=headers_b).status_code == 200

    history_a = client.get("/api/product-research/history", headers=headers_a).json()["records"]
    history_b = client.get("/api/product-research/history", headers=headers_b).json()["records"]

    assert len(history_a) == 1
    assert len(history_b) == 1
    assert history_a[0]["mode"] == "recommend"
    assert history_b[0]["mode"] == "analyze"


def test_product_research_delete_only_deletes_current_user_history(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    user_a = register(client, "research-delete-a@douhuo.local")
    user_b = register(client, "research-delete-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}
    client.post("/api/product-research/recommend", json=RECOMMEND_PAYLOAD, headers=headers_a)
    record = client.get("/api/product-research/history", headers=headers_a).json()["records"][0]

    delete_by_b = client.delete(f"/api/product-research/history/{record['id']}", headers=headers_b)
    still_exists = client.get("/api/product-research/history", headers=headers_a).json()["records"]
    delete_by_a = client.delete(f"/api/product-research/history/{record['id']}", headers=headers_a)
    after_delete = client.get("/api/product-research/history", headers=headers_a).json()["records"]

    assert delete_by_b.json()["deleted"] is False
    assert len(still_exists) == 1
    assert delete_by_a.json()["deleted"] is True
    assert after_delete == []

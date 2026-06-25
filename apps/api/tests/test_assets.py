from fastapi.testclient import TestClient

from app.main import app


ASSET_PAYLOAD = {
    "title": "高腰阔腿裤种草图文",
    "assetType": "content",
    "category": "女装",
    "tags": ["小个子", "通勤"],
    "source": "内容工厂",
    "contentPayload": {"title": "高腰阔腿裤种草图文", "pages": ["显腿长", "遮胯"]},
    "summary": "适合小个子女生的通勤裤图文素材",
}


def register(client: TestClient, email: str) -> dict:
    response = client.post(
        "/api/auth/register",
        json={"email": email, "password": "demo123456", "name": email.split("@")[0], "inviteCode": "TEST2026"},
    )
    assert response.status_code == 200
    return response.json()


def test_asset_create_and_list_own_records() -> None:
    client = TestClient(app)
    auth = register(client, "asset-owner@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    create_response = client.post("/api/assets", json=ASSET_PAYLOAD, headers=headers)
    list_response = client.get("/api/assets?type=content&keyword=阔腿裤", headers=headers)

    assert create_response.status_code == 200
    created = create_response.json()
    assert created["title"] == ASSET_PAYLOAD["title"]
    assert created["assetType"] == "content"
    assert created["tags"] == ["小个子", "通勤"]

    assets = list_response.json()["assets"]
    assert len(assets) == 1
    assert assets[0]["id"] == created["id"]


def test_asset_access_is_user_isolated() -> None:
    client = TestClient(app)
    user_a = register(client, "asset-a@douhuo.local")
    user_b = register(client, "asset-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}
    created = client.post("/api/assets", json=ASSET_PAYLOAD, headers=headers_a).json()

    get_by_b = client.get(f"/api/assets/{created['id']}", headers=headers_b)
    list_by_b = client.get("/api/assets", headers=headers_b)

    assert get_by_b.status_code == 404
    assert list_by_b.json()["assets"] == []


def test_asset_delete_only_deletes_own_record() -> None:
    client = TestClient(app)
    user_a = register(client, "asset-delete-a@douhuo.local")
    user_b = register(client, "asset-delete-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}
    created = client.post("/api/assets", json=ASSET_PAYLOAD, headers=headers_a).json()

    delete_by_b = client.delete(f"/api/assets/{created['id']}", headers=headers_b)
    still_exists = client.get("/api/assets", headers=headers_a).json()["assets"]
    delete_by_a = client.delete(f"/api/assets/{created['id']}", headers=headers_a)
    after_delete = client.get("/api/assets", headers=headers_a).json()["assets"]

    assert delete_by_b.json()["deleted"] is False
    assert len(still_exists) == 1
    assert delete_by_a.json()["deleted"] is True
    assert after_delete == []


def test_asset_payload_redacts_secrets_and_base64() -> None:
    client = TestClient(app)
    auth = register(client, "asset-redact@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}
    payload = {
        **ASSET_PAYLOAD,
        "contentPayload": {
            **ASSET_PAYLOAD["contentPayload"],
            "referenceImageBase64": "data:image/png;base64,aGVsbG8=",
            "WECHAT_API_V3_KEY": "wechat-secret-value",
        },
    }

    created = client.post("/api/assets", json=payload, headers=headers).json()
    listed = client.get("/api/assets", headers=headers).json()["assets"][0]
    body_text = str(created) + str(listed)

    assert "data:image/png;base64,aGVsbG8=" not in body_text
    assert "wechat-secret-value" not in body_text
    assert created["contentPayload"]["referenceImageBase64"] == "[redacted_base64]"
    assert created["contentPayload"]["WECHAT_API_V3_KEY"] == "[redacted_secret]"

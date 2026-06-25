from fastapi.testclient import TestClient

from app.main import app


FEEDBACK_PAYLOAD = {
    "module": "AI提示词",
    "inputText": "女装高腰阔腿裤，通勤场景，生成图文提示词",
    "outputSummary": "输出了封面、分页结构和作图提示词",
    "score": 7,
    "usableStatus": "需修改",
    "issueType": "提示词不可用",
    "suggestion": "图片提示词需要更具体，增加镜头角度和材质细节。",
}


def register(client: TestClient, email: str) -> dict:
    response = client.post(
        "/api/auth/register",
        json={"email": email, "password": "demo123456", "name": email.split("@")[0], "inviteCode": "TEST2026"},
    )
    assert response.status_code == 200
    return response.json()


def test_feedback_requires_login() -> None:
    client = TestClient(app)

    response = client.post("/api/feedback", json=FEEDBACK_PAYLOAD, headers={})

    assert response.status_code == 401


def test_create_feedback_success() -> None:
    client = TestClient(app)

    response = client.post("/api/feedback", json=FEEDBACK_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["id"]
    assert body["module"] == "AI提示词"
    assert body["score"] == 7
    assert body["usableStatus"] == "需修改"
    assert body["createdAt"]


def test_feedback_history_only_returns_current_user_records() -> None:
    client = TestClient(app)
    user_a = register(client, "feedback-a@douhuo.local")
    user_b = register(client, "feedback-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}

    assert client.post("/api/feedback", json=FEEDBACK_PAYLOAD, headers=headers_a).status_code == 200
    assert client.post(
        "/api/feedback",
        json={**FEEDBACK_PAYLOAD, "module": "内容工厂", "score": 5},
        headers=headers_b,
    ).status_code == 200

    feedback_a = client.get("/api/feedback", headers=headers_a).json()["records"]
    feedback_b = client.get("/api/feedback", headers=headers_b).json()["records"]

    assert len(feedback_a) == 1
    assert len(feedback_b) == 1
    assert feedback_a[0]["module"] == "AI提示词"
    assert feedback_b[0]["module"] == "内容工厂"


def test_delete_feedback_only_deletes_current_user_record() -> None:
    client = TestClient(app)
    user_a = register(client, "delete-feedback-a@douhuo.local")
    user_b = register(client, "delete-feedback-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}

    created = client.post("/api/feedback", json=FEEDBACK_PAYLOAD, headers=headers_a).json()

    delete_by_b = client.delete(f"/api/feedback/{created['id']}", headers=headers_b)
    still_exists = client.get("/api/feedback", headers=headers_a).json()["records"]
    delete_by_a = client.delete(f"/api/feedback/{created['id']}", headers=headers_a)

    assert delete_by_b.status_code == 200
    assert delete_by_b.json()["deleted"] is False
    assert len(still_exists) == 1
    assert delete_by_a.json()["deleted"] is True
    assert client.get("/api/feedback", headers=headers_a).json()["records"] == []

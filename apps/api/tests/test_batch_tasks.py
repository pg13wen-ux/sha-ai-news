from fastapi.testclient import TestClient
from sqlalchemy import select

from app import database
from app.database import User
from app.main import app


BATCH_PAYLOAD = {
    "taskType": "content-factory",
    "requestedCount": 2,
    "inputPayload": {
        "productName": "女装高腰阔腿裤",
        "category": "女装",
        "sellingPoints": "显腿长、遮胯、通勤日常都能穿",
        "targetAudience": "小个子女生",
        "style": "通勤",
        "scene": "办公室",
    },
}


def register(client: TestClient, email: str) -> dict:
    response = client.post(
        "/api/auth/register",
        json={"email": email, "password": "demo123456", "name": email.split("@")[0], "inviteCode": "TEST2026"},
    )
    assert response.status_code == 200
    return response.json()


def test_batch_task_requires_login() -> None:
    client = TestClient(app)

    response = client.post("/api/batch-tasks", json=BATCH_PAYLOAD, headers={})

    assert response.status_code == 401


def test_batch_task_create_executes_items_and_increments_quota(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    auth = register(client, "batch-create@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    response = client.post("/api/batch-tasks", json=BATCH_PAYLOAD, headers=headers)
    me = client.get("/api/auth/me", headers=headers).json()

    assert response.status_code == 200
    body = response.json()
    assert body["taskType"] == "content-factory"
    assert body["requestedCount"] == 2
    assert body["status"] == "completed"
    assert body["successCount"] == 2
    assert body["failedCount"] == 0
    assert len(body["items"]) == 2
    assert body["items"][0]["outputPayload"]["generatedItems"][0]["title"]
    assert me["ai_quota_used"] == 2


def test_batch_task_rejects_when_quota_is_insufficient(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    auth = register(client, "batch-quota@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    with database.SessionLocal() as session:
        user = session.scalar(select(User).where(User.email == "batch-quota@douhuo.local"))
        assert user
        user.ai_quota_total = 1
        user.ai_quota_used = 0
        session.commit()

    response = client.post("/api/batch-tasks", json=BATCH_PAYLOAD, headers=headers)

    assert response.status_code == 403
    assert response.json()["detail"] == "AI额度不足，无法创建该批量任务。"


def test_batch_task_history_is_user_isolated(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    user_a = register(client, "batch-a@douhuo.local")
    user_b = register(client, "batch-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}

    assert client.post("/api/batch-tasks", json=BATCH_PAYLOAD, headers=headers_a).status_code == 200

    history_a = client.get("/api/batch-tasks", headers=headers_a).json()["tasks"]
    history_b = client.get("/api/batch-tasks", headers=headers_b).json()["tasks"]

    assert len(history_a) == 1
    assert history_b == []


def test_batch_task_delete_only_deletes_current_user_task(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    user_a = register(client, "batch-delete-a@douhuo.local")
    user_b = register(client, "batch-delete-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}
    created = client.post("/api/batch-tasks", json=BATCH_PAYLOAD, headers=headers_a).json()

    delete_by_b = client.delete(f"/api/batch-tasks/{created['id']}", headers=headers_b)
    still_exists = client.get("/api/batch-tasks", headers=headers_a).json()["tasks"]
    delete_by_a = client.delete(f"/api/batch-tasks/{created['id']}", headers=headers_a)
    after_delete = client.get("/api/batch-tasks", headers=headers_a).json()["tasks"]

    assert delete_by_b.json()["deleted"] is False
    assert len(still_exists) == 1
    assert delete_by_a.json()["deleted"] is True
    assert after_delete == []


def test_batch_task_export_txt_and_csv(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    auth = register(client, "batch-export@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}
    created = client.post("/api/batch-tasks", json=BATCH_PAYLOAD, headers=headers).json()

    txt_response = client.get(f"/api/batch-tasks/{created['id']}/export?format=txt", headers=headers)
    csv_response = client.get(f"/api/batch-tasks/{created['id']}/export?format=csv", headers=headers)

    assert txt_response.status_code == 200
    assert txt_response.headers["content-type"].startswith("text/plain")
    assert "内容工厂批量任务" in txt_response.text
    assert "第 1 条" in txt_response.text
    assert "女装高腰阔腿裤" in txt_response.text
    assert "attachment; filename=batch-task-" in txt_response.headers["content-disposition"]

    assert csv_response.status_code == 200
    assert csv_response.headers["content-type"].startswith("text/csv")
    assert "item_index,status,output_summary,error_message" in csv_response.text
    assert "completed" in csv_response.text
    assert "女装高腰阔腿裤" in csv_response.text


def test_batch_task_export_rejects_other_users_and_bad_format(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    user_a = register(client, "batch-export-a@douhuo.local")
    user_b = register(client, "batch-export-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}
    created = client.post("/api/batch-tasks", json=BATCH_PAYLOAD, headers=headers_a).json()

    forbidden = client.get(f"/api/batch-tasks/{created['id']}/export?format=txt", headers=headers_b)
    bad_format = client.get(f"/api/batch-tasks/{created['id']}/export?format=xlsx", headers=headers_a)

    assert forbidden.status_code == 404
    assert bad_format.status_code == 400

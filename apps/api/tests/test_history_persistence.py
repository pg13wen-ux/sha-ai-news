from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.database import reset_database_for_tests
from app.history_repository import reset_history_repository_for_tests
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

REWRITE_PAYLOAD = {
    "originalTitle": "小个子阔腿裤爆款图文",
    "originalStructure": "痛点开场 -> 错误示范 -> 商品解决方案 -> 身材适配 -> 收藏 CTA",
    "targetProduct": "女装高腰阔腿裤",
    "targetCategory": "女装",
    "targetAudience": "小个子女生、梨形身材女生",
    "rewriteMode": "保留结构，替换商品",
    "contentType": "article",
    "rewriteStrength": "中度",
    "style": "小个子",
    "scene": "通勤",
    "persona": "穿搭博主",
}

VIRAL_PAYLOAD = {
    "sourceType": "video",
    "sourceText": "小个子女生穿阔腿裤显矮，先展示错误穿法，再用高腰阔腿裤做前后对比。",
    "sourceUrl": "https://douyin.com/video/xxx",
    "category": "女装",
    "targetUseCase": "为女装高腰阔腿裤生成可复用的图文和短视频结构",
}

OUTFIT_PAYLOAD = {
    "productName": "女装高腰阔腿裤",
    "category": "女装",
    "sellingPoints": "高腰显腿长，垂感好，遮胯不拖沓",
    "price": "89",
    "gender": "女",
    "heightRange": "150-160",
    "bodyType": "小个子",
    "style": "通勤",
    "scene": "上班",
    "generationMode": "一衣多穿",
}


@pytest.fixture()
def history_database(monkeypatch, tmp_path: Path):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'history.db'}")
    reset_database_for_tests()
    reset_history_repository_for_tests()

    yield

    reset_database_for_tests()
    reset_history_repository_for_tests()


def test_content_generation_is_saved_and_history_returns_latest(history_database, monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)

    generate_response = client.post("/api/content/generate", json=CONTENT_PAYLOAD)
    history_response = client.get("/api/content/history")

    assert generate_response.status_code == 200
    assert history_response.status_code == 200
    records = history_response.json()["records"]
    assert len(records) == 1
    assert records[0]["provider"] == "mock"
    assert records[0]["mode"] == "mock"
    assert records[0]["input_payload"]["productName"] == CONTENT_PAYLOAD["productName"]
    assert records[0]["output_payload"]["generatedItems"][0]["title"]


def test_fallback_generation_is_saved(history_database, monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "deepseek")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    client = TestClient(app)

    response = client.post("/api/rewrite/generate", json=REWRITE_PAYLOAD)
    history_response = client.get("/api/rewrite/history")

    assert response.status_code == 200
    assert response.json()["mode"] == "fallback_mock"
    records = history_response.json()["records"]
    assert len(records) == 1
    assert records[0]["mode"] == "fallback_mock"
    assert records[0]["provider"] == "mock"
    assert records[0]["output_payload"]["usage"]["fallbackReason"] == "missing_deepseek_api_key"


def test_viral_and_outfit_history_records_can_be_queried_and_deleted(
    history_database,
    monkeypatch,
) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)

    assert client.post("/api/viral-analysis/analyze", json=VIRAL_PAYLOAD).status_code == 200
    assert client.post("/api/outfit/generate", json=OUTFIT_PAYLOAD).status_code == 200

    viral_records = client.get("/api/viral-analysis/history").json()["records"]
    outfit_records = client.get("/api/outfit/history").json()["records"]

    assert len(viral_records) == 1
    assert viral_records[0]["output_payload"]["analysis"]["reusableTemplates"]
    assert len(outfit_records) == 1
    assert outfit_records[0]["output_payload"]["outfits"]

    delete_response = client.delete(f"/api/outfit/history/{outfit_records[0]['id']}")
    assert delete_response.status_code == 200
    assert delete_response.json()["deleted"] is True
    assert client.get("/api/outfit/history").json()["records"] == []

import json

from fastapi.testclient import TestClient

from app.main import app


REQUEST_PAYLOAD = {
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


def test_rewrite_generate_returns_mock_article(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)

    response = client.post("/api/rewrite/generate", json=REQUEST_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "mock"
    assert body["provider"] == "mock"
    assert body["model"] == "mock"
    assert body["usage"]["provider"] == "mock"
    assert len(body["generatedItems"]) == 1
    item = body["generatedItems"][0]
    assert item["title"]
    assert item["coverTitle"]
    assert len(item["pages"]) >= 3
    assert item["cta"]
    assert item["differences"]
    assert item["complianceTips"]
    assert "女装高腰阔腿裤" in " ".join(item["pages"])


def test_rewrite_generate_returns_mock_video(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    payload = {**REQUEST_PAYLOAD, "contentType": "video"}

    response = client.post("/api/rewrite/generate", json=payload)

    assert response.status_code == 200
    body = response.json()
    item = body["generatedItems"][0]
    assert body["mode"] == "mock"
    assert item["title"]
    assert item["hook"]
    assert len(item["shots"]) >= 3
    assert item["voiceover"]
    assert item["subtitles"]
    assert item["cta"]
    assert item["differences"]
    assert item["complianceTips"]


def test_rewrite_deepseek_without_key_falls_back_to_mock(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "deepseek")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    client = TestClient(app)

    response = client.post("/api/rewrite/generate", json=REQUEST_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "fallback_mock"
    assert body["provider"] == "mock"
    assert body["model"] == "mock"
    assert body["usage"]["fallbackReason"] == "missing_deepseek_api_key"
    assert body["generatedItems"][0]["coverTitle"]


def test_rewrite_deepseek_provider_returns_article(monkeypatch) -> None:
    deepseek_body = {
        "choices": [
            {
                "message": {
                    "content": json.dumps(
                        {
                            "generatedItems": [
                                {
                                    "title": "小个子通勤高腰阔腿裤图文",
                                    "coverTitle": "小个子女生这样选阔腿裤",
                                    "pages": ["痛点重写", "卖点迁移", "通勤场景", "尺码提醒"],
                                    "cta": "可以点进商品页看看尺码。",
                                    "differences": ["只保留结构", "替换商品和场景"],
                                    "complianceTips": ["避免绝对化用语"],
                                }
                            ]
                        },
                        ensure_ascii=False,
                    )
                }
            }
        ],
        "usage": {"prompt_tokens": 12, "completion_tokens": 34, "total_tokens": 46},
    }

    class FakeResponse:
        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, traceback):
            return False

        def read(self) -> bytes:
            return json.dumps(deepseek_body).encode("utf-8")

    monkeypatch.setenv("AI_PROVIDER", "deepseek")
    monkeypatch.setenv("DEEPSEEK_API_KEY", "test-key")
    monkeypatch.setattr("app.rewrite_generator.urllib.request.urlopen", lambda *_args, **_kwargs: FakeResponse())
    client = TestClient(app)

    response = client.post("/api/rewrite/generate", json=REQUEST_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "ai"
    assert body["provider"] == "deepseek"
    assert body["model"] == "deepseek-chat"
    assert body["usage"]["totalTokens"] == 46
    assert body["generatedItems"][0]["pages"] == ["痛点重写", "卖点迁移", "通勤场景", "尺码提醒"]


def test_rewrite_invalid_content_type_returns_validation_error() -> None:
    client = TestClient(app)
    payload = {**REQUEST_PAYLOAD, "contentType": "audio"}

    response = client.post("/api/rewrite/generate", json=payload)

    assert response.status_code == 422

from fastapi.testclient import TestClient

from app.main import app


REQUEST_PAYLOAD = {
    "productName": "女装高腰阔腿裤",
    "category": "女装",
    "sellingPoints": "高腰显腿长，垂感好，通勤日常都能穿",
    "targetAudience": "小个子女生、通勤上班族",
    "contentType": "article",
    "template": "痛点种草",
    "tone": "种草",
    "ctaStrength": "中",
    "count": 3,
}


def assert_common_fields(item: dict, payload: dict) -> None:
    assert item["id"]
    assert item["title"]
    assert item["contentType"] == payload["contentType"]
    assert item["template"] == payload["template"]
    assert item["tone"] == payload["tone"]
    assert item["ctaStrength"] == payload["ctaStrength"]


def test_article_generate_returns_structured_mock_items(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)

    response = client.post("/api/content/generate", json=REQUEST_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "mock"
    assert len(body["generatedItems"]) == 3
    item = body["generatedItems"][0]
    assert_common_fields(item, REQUEST_PAYLOAD)
    assert item["coverTitle"]
    assert len(item["pages"]) >= 3
    assert "女装高腰阔腿裤" in " ".join(item["pages"])
    assert item["cta"]
    assert item["complianceTips"]
    assert body["usage"]["provider"] == "mock"


def test_video_generate_returns_structured_mock_items(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    payload = {**REQUEST_PAYLOAD, "contentType": "video", "category": "数码", "count": 2}

    response = client.post("/api/content/generate", json=payload)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "mock"
    assert len(body["generatedItems"]) == 2
    item = body["generatedItems"][0]
    assert_common_fields(item, payload)
    assert item["hook"]
    assert len(item["shots"]) >= 3
    assert item["voiceover"]
    assert item["subtitles"]
    assert item["cta"]
    assert item["complianceTips"]


def test_content_generate_falls_back_to_mock_without_openai_key(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "openai")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    client = TestClient(app)

    response = client.post("/api/content/generate", json=REQUEST_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "fallback_mock"
    assert len(body["generatedItems"]) == 3
    assert body["usage"]["fallbackReason"] == "missing_openai_api_key"


def test_openai_invalid_json_falls_back_to_mock(monkeypatch) -> None:
    class FakeResponse:
        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, traceback):
            return False

        def read(self) -> bytes:
            return b'{"output_text":"not valid json","usage":{"input_tokens":12,"output_tokens":4,"total_tokens":16}}'

    monkeypatch.setenv("AI_PROVIDER", "openai")
    monkeypatch.setenv("OPENAI_API_KEY", "test-key")
    monkeypatch.setattr("app.content_generator.urllib.request.urlopen", lambda *_args, **_kwargs: FakeResponse())
    client = TestClient(app)

    response = client.post("/api/content/generate", json=REQUEST_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "fallback_mock"
    assert len(body["generatedItems"]) == 3
    assert body["usage"]["fallbackReason"] == "openai_invalid_json"


def test_count_over_limit_returns_validation_error() -> None:
    client = TestClient(app)
    payload = {**REQUEST_PAYLOAD, "count": 11}

    response = client.post("/api/content/generate", json=payload)

    assert response.status_code == 422


def test_invalid_content_type_returns_validation_error() -> None:
    client = TestClient(app)
    payload = {**REQUEST_PAYLOAD, "contentType": "audio"}

    response = client.post("/api/content/generate", json=payload)

    assert response.status_code == 422


def test_overlong_product_name_returns_validation_error() -> None:
    client = TestClient(app)
    payload = {**REQUEST_PAYLOAD, "productName": "长" * 121}

    response = client.post("/api/content/generate", json=payload)

    assert response.status_code == 422


def test_invalid_tone_returns_validation_error() -> None:
    client = TestClient(app)
    payload = {**REQUEST_PAYLOAD, "tone": "黑产话术"}

    response = client.post("/api/content/generate", json=payload)

    assert response.status_code == 422


def test_openai_http_status_errors_fall_back_to_mock(monkeypatch) -> None:
    class FakeHttpError(Exception):
        code = 429

    monkeypatch.setenv("AI_PROVIDER", "openai")
    monkeypatch.setenv("OPENAI_API_KEY", "test-key")
    monkeypatch.setattr(
        "app.content_generator.urllib.request.urlopen",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(FakeHttpError()),
    )
    client = TestClient(app)

    response = client.post("/api/content/generate", json=REQUEST_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "fallback_mock"
    assert body["usage"]["fallbackReason"] == "openai_rate_limited"


def test_deepseek_generate_falls_back_to_mock_without_key(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "deepseek")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    client = TestClient(app)

    response = client.post("/api/content/generate", json=REQUEST_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "fallback_mock"
    assert len(body["generatedItems"]) == 3
    assert body["usage"]["fallbackReason"] == "missing_deepseek_api_key"


def test_deepseek_invalid_response_falls_back_to_mock(monkeypatch) -> None:
    class FakeResponse:
        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, traceback):
            return False

        def read(self) -> bytes:
            return b'{"choices":[{"message":{"content":"not valid json"}}]}'

    monkeypatch.setenv("AI_PROVIDER", "deepseek")
    monkeypatch.setenv("DEEPSEEK_API_KEY", "test-key")
    monkeypatch.setattr("app.content_generator.urllib.request.urlopen", lambda *_args, **_kwargs: FakeResponse())
    client = TestClient(app)

    response = client.post("/api/content/generate", json=REQUEST_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "fallback_mock"
    assert len(body["generatedItems"]) == 3
    assert body["usage"]["fallbackReason"] == "deepseek_invalid_json"


def test_deepseek_provider_returns_structured_items(monkeypatch) -> None:
    payload = {**REQUEST_PAYLOAD, "count": 1}
    deepseek_body = {
        "choices": [
            {
                "message": {
                    "content": """
                    {
                      "generatedItems": [
                        {
                          "id": "deepseek-article-1",
                          "title": "女装高腰阔腿裤图文内容",
                          "contentType": "article",
                          "template": "痛点种草",
                          "tone": "种草",
                          "ctaStrength": "中",
                          "coverTitle": "小个子通勤裤这样选",
                          "pages": ["先讲痛点", "再讲卖点", "最后给场景"],
                          "cta": "可以点进商品页看看尺码。",
                          "complianceTips": ["避免绝对化表达"]
                        }
                      ]
                    }
                    """
                }
            }
        ],
        "usage": {"prompt_tokens": 11, "completion_tokens": 22, "total_tokens": 33},
    }

    class FakeResponse:
        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, traceback):
            return False

        def read(self) -> bytes:
            import json

            return json.dumps(deepseek_body).encode("utf-8")

    monkeypatch.setenv("AI_PROVIDER", "deepseek")
    monkeypatch.setenv("DEEPSEEK_API_KEY", "test-key")
    monkeypatch.setattr("app.content_generator.urllib.request.urlopen", lambda *_args, **_kwargs: FakeResponse())
    client = TestClient(app)

    response = client.post("/api/content/generate", json=payload)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "ai"
    assert body["usage"]["provider"] == "deepseek"
    assert body["usage"]["model"] == "deepseek-chat"
    assert len(body["generatedItems"]) == 1
    assert_common_fields(body["generatedItems"][0], payload)
    assert body["generatedItems"][0]["coverTitle"] == "小个子通勤裤这样选"


def test_deepseek_provider_normalizes_live_response_shape(monkeypatch) -> None:
    payload = {**REQUEST_PAYLOAD, "count": 1}
    deepseek_body = {
        "choices": [
            {
                "message": {
                    "content": """
                    {
                      "generatedItems": [
                        {
                          "id": 1,
                          "title": "小个子梨形身材的高腰阔腿裤图文",
                          "contentType": "article",
                          "template": "痛点种草",
                          "tone": "种草",
                          "ctaStrength": "中",
                          "coverTitle": "高腰阔腿裤显腿长遮胯",
                          "pages": [
                            {
                              "imageDescription": "正面展示高腰比例",
                              "text": "小个子女生可以优先看高腰线和垂感。"
                            },
                            {
                              "imageDescription": "侧面展示裤腿版型",
                              "text": "梨形身材可以用直筒阔腿遮胯。"
                            }
                          ],
                          "cta": "可以点进商品页看看尺码和细节。",
                          "complianceTips": "避免绝对化用语，不编造销量或价格。"
                        }
                      ]
                    }
                    """
                }
            }
        ],
        "usage": {"prompt_tokens": 11, "completion_tokens": 22, "total_tokens": 33},
    }

    class FakeResponse:
        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, traceback):
            return False

        def read(self) -> bytes:
            import json

            return json.dumps(deepseek_body).encode("utf-8")

    monkeypatch.setenv("AI_PROVIDER", "deepseek")
    monkeypatch.setenv("DEEPSEEK_API_KEY", "test-key")
    monkeypatch.setattr("app.content_generator.urllib.request.urlopen", lambda *_args, **_kwargs: FakeResponse())
    client = TestClient(app)

    response = client.post("/api/content/generate", json=payload)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "ai"
    item = body["generatedItems"][0]
    assert item["id"] == "1"
    assert item["pages"] == [
        "正面展示高腰比例：小个子女生可以优先看高腰线和垂感。",
        "侧面展示裤腿版型：梨形身材可以用直筒阔腿遮胯。",
    ]
    assert item["complianceTips"] == ["避免绝对化用语，不编造销量或价格。"]

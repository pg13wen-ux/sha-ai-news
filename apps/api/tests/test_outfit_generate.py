import json

from fastapi.testclient import TestClient

from app.main import app


REQUEST_PAYLOAD = {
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


def assert_outfit_shape(body: dict) -> None:
    assert body["outfits"]
    item = body["outfits"][0]
    assert item["title"]
    assert item["coreItem"]
    assert item["recommendedItems"]
    assert item["targetPeople"]
    assert item["scenario"]
    assert item["outfitReason"]
    assert item["sellingPoints"]
    assert item["articleCoverText"]
    assert item["videoHook"]
    assert item["cta"]
    assert item["complianceTips"]
    assert body["fitAdvice"]["fit"]
    assert body["fitAdvice"]["length"]
    assert body["fitAdvice"]["color"]
    assert body["fitAdvice"]["avoidTips"]


def test_outfit_generate_returns_mock(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)

    response = client.post("/api/outfit/generate", json=REQUEST_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "mock"
    assert body["provider"] == "mock"
    assert body["model"] == "mock"
    assert body["usage"]["provider"] == "mock"
    assert_outfit_shape(body)


def test_outfit_deepseek_without_key_falls_back_to_mock(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "deepseek")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    client = TestClient(app)

    response = client.post("/api/outfit/generate", json=REQUEST_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "fallback_mock"
    assert body["provider"] == "mock"
    assert body["model"] == "mock"
    assert body["usage"]["fallbackReason"] == "missing_deepseek_api_key"
    assert_outfit_shape(body)


def test_outfit_deepseek_provider_returns_structured_result(monkeypatch) -> None:
    deepseek_body = {
        "choices": [
            {
                "message": {
                    "content": json.dumps(
                        {
                            "outfits": [
                                {
                                    "title": "小个子通勤显高 Look",
                                    "coreItem": "女装高腰阔腿裤",
                                    "recommendedItems": ["短款针织衫", "尖头平底鞋"],
                                    "targetPeople": "150-160 小个子女生",
                                    "scenario": "上班 / 日常",
                                    "outfitReason": "高腰线拉长比例，垂感裤腿修饰腿型。",
                                    "sellingPoints": "显高、遮胯、通勤可穿。",
                                    "articleCoverText": "小个子穿阔腿裤，腰线比鞋跟更重要",
                                    "videoHook": "小个子穿裤子显矮？先看腰线有没有选对。",
                                    "cta": "可以点进商品页看看尺码。",
                                    "complianceTips": ["避免绝对化显高承诺"],
                                }
                            ],
                            "fitAdvice": {
                                "fit": "优先高腰直线条版型。",
                                "length": "裤长轻盖脚背即可。",
                                "color": "通勤可选黑白灰和燕麦色。",
                                "avoidTips": ["避免拖地裤长", "避免全身过松"],
                            },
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
    monkeypatch.setattr("app.outfit_generator.urllib.request.urlopen", lambda *_args, **_kwargs: FakeResponse())
    client = TestClient(app)

    response = client.post("/api/outfit/generate", json=REQUEST_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "ai"
    assert body["provider"] == "deepseek"
    assert body["model"] == "deepseek-chat"
    assert body["usage"]["totalTokens"] == 46
    assert body["outfits"][0]["recommendedItems"] == ["短款针织衫", "尖头平底鞋"]
    assert body["fitAdvice"]["avoidTips"] == ["避免拖地裤长", "避免全身过松"]


def test_outfit_invalid_category_returns_validation_error() -> None:
    client = TestClient(app)
    payload = {**REQUEST_PAYLOAD, "category": "数码"}

    response = client.post("/api/outfit/generate", json=payload)

    assert response.status_code == 422

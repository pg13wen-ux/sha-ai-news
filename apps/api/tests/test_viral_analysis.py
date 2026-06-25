import json

from fastapi.testclient import TestClient

from app.main import app


REQUEST_PAYLOAD = {
    "sourceType": "video",
    "sourceText": "小个子女生穿阔腿裤显矮，先展示错误穿法，再用高腰阔腿裤做前后对比。",
    "sourceUrl": "https://douyin.com/video/xxx",
    "category": "女装",
    "targetUseCase": "为女装高腰阔腿裤生成可复用的图文和短视频结构",
}


def assert_common_analysis(analysis: dict) -> None:
    assert analysis["score"] >= 0
    assert analysis["conversionPotential"]
    assert analysis["contentType"]
    assert analysis["reusableDirection"]
    assert analysis["mainHooks"]
    assert analysis["reusableTemplates"]
    assert analysis["complianceTips"]


def test_viral_analysis_returns_mock_video(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)

    response = client.post("/api/viral-analysis/analyze", json=REQUEST_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "mock"
    assert body["provider"] == "mock"
    assert body["model"] == "mock"
    assert body["usage"]["provider"] == "mock"
    analysis = body["analysis"]
    assert_common_analysis(analysis)
    assert analysis["timeline"]
    assert analysis["hookAnalysis"]
    assert analysis["shotSuggestions"]
    assert analysis["voiceoverStructure"]


def test_viral_analysis_returns_mock_article(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    payload = {**REQUEST_PAYLOAD, "sourceType": "article"}

    response = client.post("/api/viral-analysis/analyze", json=payload)

    assert response.status_code == 200
    body = response.json()
    analysis = body["analysis"]
    assert_common_analysis(analysis)
    assert analysis["coverTitleStructure"]
    assert analysis["pageStructure"]
    assert analysis["titleFormula"]
    assert analysis["emotionPath"]
    assert analysis["ctaAnalysis"]


def test_viral_analysis_returns_mock_outfit(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    payload = {**REQUEST_PAYLOAD, "sourceType": "outfit"}

    response = client.post("/api/viral-analysis/analyze", json=payload)

    assert response.status_code == 200
    body = response.json()
    analysis = body["analysis"]
    assert_common_analysis(analysis)
    assert analysis["timeline"]
    assert analysis["beforeAfterContrast"]
    assert analysis["bodyFitPoints"]
    assert analysis["outfitScenario"]
    assert analysis["movementSuggestions"]
    assert analysis["genderReuseDirection"]


def test_viral_analysis_deepseek_without_key_falls_back_to_mock(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "deepseek")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    client = TestClient(app)

    response = client.post("/api/viral-analysis/analyze", json=REQUEST_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "fallback_mock"
    assert body["provider"] == "mock"
    assert body["model"] == "mock"
    assert body["usage"]["fallbackReason"] == "missing_deepseek_api_key"
    assert body["analysis"]["timeline"]


def test_viral_analysis_deepseek_provider_returns_article(monkeypatch) -> None:
    deepseek_body = {
        "choices": [
            {
                "message": {
                    "content": json.dumps(
                        {
                            "analysis": {
                                "score": 88,
                                "conversionPotential": "高",
                                "contentType": "图文",
                                "reusableDirection": "复用痛点开场和分页递进结构。",
                                "mainHooks": ["小个子别乱买阔腿裤"],
                                "reusableTemplates": ["人群痛点 + 判断标准 + 选品提醒"],
                                "complianceTips": ["不要搬运原文"],
                                "coverTitleStructure": "人群 + 痛点 + 判断标准",
                                "pageStructure": ["封面抛痛点", "分页讲误区", "产品解决方案", "CTA"],
                                "titleFormula": "人群 + 别乱买 + 标准",
                                "emotionPath": "焦虑共鸣 -> 误区解释 -> 行动建议",
                                "ctaAnalysis": "收藏选购公式，引导查看商品细节。",
                            }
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
    monkeypatch.setattr("app.viral_analysis_generator.urllib.request.urlopen", lambda *_args, **_kwargs: FakeResponse())
    client = TestClient(app)
    payload = {**REQUEST_PAYLOAD, "sourceType": "article"}

    response = client.post("/api/viral-analysis/analyze", json=payload)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "ai"
    assert body["provider"] == "deepseek"
    assert body["model"] == "deepseek-chat"
    assert body["usage"]["totalTokens"] == 46
    assert body["analysis"]["pageStructure"] == ["封面抛痛点", "分页讲误区", "产品解决方案", "CTA"]


def test_viral_analysis_invalid_source_type_returns_validation_error() -> None:
    client = TestClient(app)
    payload = {**REQUEST_PAYLOAD, "sourceType": "audio"}

    response = client.post("/api/viral-analysis/analyze", json=payload)

    assert response.status_code == 422

import json

from fastapi.testclient import TestClient

from app.main import app


GENERATE_PAYLOAD = {
    "mode": "generate",
    "category": "女装",
    "productName": "女装高腰阔腿裤",
    "sellingPoints": "显腿长、遮胯、通勤日常都能穿",
    "targetAudience": "小个子女生、梨形身材女生",
    "visualStyle": "清爽通勤",
    "scene": "办公室与周末咖啡店",
    "imageDescription": "",
    "referenceText": "",
    "outputCount": 1,
}

REVERSE_PAYLOAD = {
    "mode": "reverse",
    "category": "女装",
    "productName": "女装高腰阔腿裤",
    "sellingPoints": "显腿长、遮胯、通勤日常都能穿",
    "targetAudience": "小个子女生、梨形身材女生",
    "visualStyle": "自然日常",
    "scene": "通勤",
    "imageDescription": "爆款图文展示小个子女生用高腰裤改善比例，封面是前后对比。",
    "referenceText": "小个子穿裤子别只看裤长，腰线和垂感更重要。",
    "outputCount": 1,
}

IMAGE_PAYLOAD = {
    **REVERSE_PAYLOAD,
    "referenceImageBase64": "data:image/png;base64,aGVsbG8=",
}


def contains_cjk(value: str) -> bool:
    return any("\u4e00" <= char <= "\u9fff" for char in value)


def is_long_pure_english(value: str) -> bool:
    letters = [char for char in value if char.isalpha()]
    if len(value.strip()) < 40 or not letters:
        return False
    ascii_letters = [char for char in letters if char.isascii()]
    return not contains_cjk(value) and len(ascii_letters) / len(letters) > 0.9


def assert_prompt_shape(body: dict) -> None:
    assert body["prompts"]
    item = body["prompts"][0]
    assert item["title"]
    assert item["imagePrompt"]
    assert item["negativePrompt"]
    assert item["coverText"]
    assert item["pageStructure"]
    assert item["styleKeywords"]
    assert item["shootingAngle"]
    assert item["composition"]
    assert item["colorTone"]
    assert item["visualAnalysis"]["visualStyle"]
    assert item["visualAnalysis"]["textLayout"]
    assert item["suitableFor"]
    assert item["complianceTips"]
    assert contains_cjk(item["imagePrompt"])
    assert not is_long_pure_english(item["imagePrompt"])
    assert "logo" in item["negativePrompt"].lower()
    assert all(contains_cjk(page) for page in item["pageStructure"])
    for key in ["visualStyle", "composition", "colorTone", "shootingAngle", "textLayout"]:
        assert contains_cjk(item["visualAnalysis"][key])
    assert body["usage"]["provider"]
    assert body["provider"]
    assert body["model"]


def test_prompt_generate_requires_login() -> None:
    client = TestClient(app)

    response = client.post("/api/prompts/generate", json=GENERATE_PAYLOAD, headers={})

    assert response.status_code == 401


def test_prompt_generate_mock_returns_structured_result(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)

    response = client.post("/api/prompts/generate", json=GENERATE_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "mock"
    assert body["provider"] == "mock"
    assert body["model"] == "mock"
    assert_prompt_shape(body)


def test_prompt_reverse_mock_returns_structured_result(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)

    response = client.post("/api/prompts/generate", json=REVERSE_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "mock"
    assert "反推" in body["prompts"][0]["title"]
    assert_prompt_shape(body)


def test_prompt_deepseek_without_key_falls_back_to_mock(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "deepseek")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    client = TestClient(app)

    response = client.post("/api/prompts/generate", json=GENERATE_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "fallback_mock"
    assert body["provider"] == "mock"
    assert body["model"] == "mock"
    assert body["usage"]["fallbackReason"] == "missing_deepseek_api_key"
    assert_prompt_shape(body)


def test_prompt_image_without_vision_provider_falls_back_without_crashing(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    monkeypatch.setenv("VISION_PROVIDER", "none")
    client = TestClient(app)

    response = client.post("/api/prompts/generate", json=IMAGE_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "fallback_mock"
    assert body["provider"] == "mock"
    assert body["usage"]["fallbackReason"] == "provider_vision_unsupported"
    assert_prompt_shape(body)


def test_prompt_deepseek_provider_returns_structured_result(monkeypatch) -> None:
    deepseek_body = {
        "choices": [
            {
                "message": {
                    "content": json.dumps(
                        {
                            "prompts": [
                                {
                                    "title": "通勤显高高腰阔腿裤图文方案",
                                    "imagePrompt": "Chinese petite woman wearing high waist wide leg pants, office commute, clean light, realistic fashion editorial",
                                    "negativePrompt": "低俗姿势、夸张变形、品牌 logo、明星脸、医疗承诺",
                                    "coverText": "小个子通勤裤，先看腰线和垂感",
                                    "pageStructure": ["封面：前后比例对比", "第2页：腰线细节", "第3页：通勤场景"],
                                    "styleKeywords": ["清爽通勤", "显高比例", "自然光"],
                                    "shootingAngle": "三分之二侧身，全身构图",
                                    "composition": "人物居中，裤装线条完整露出，留出封面文字空间",
                                    "colorTone": "米白、灰蓝、低饱和",
                                    "suitableFor": "抖音图文封面与分页种草",
                                    "complianceTips": ["不承诺绝对显瘦显高", "不盗用品牌或人物肖像"],
                                }
                            ]
                        },
                        ensure_ascii=False,
                    )
                }
            }
        ],
        "usage": {"prompt_tokens": 10, "completion_tokens": 20, "total_tokens": 30},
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
    monkeypatch.setattr("app.prompt_generator.urllib.request.urlopen", lambda *_args, **_kwargs: FakeResponse())
    client = TestClient(app)

    response = client.post("/api/prompts/generate", json=GENERATE_PAYLOAD)

    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "ai"
    assert body["provider"] == "deepseek"
    assert body["model"] == "deepseek-chat"
    assert body["usage"]["totalTokens"] == 30
    assert body["prompts"][0]["coverText"] == "小个子通勤裤，先看腰线和垂感"
    assert_prompt_shape(body)


def register(client: TestClient, email: str) -> dict:
    response = client.post(
        "/api/auth/register",
        json={"email": email, "password": "demo123456", "name": email.split("@")[0], "inviteCode": "TEST2026"},
    )
    assert response.status_code == 200
    return response.json()


def test_prompt_history_only_returns_current_user_records(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    client = TestClient(app)
    user_a = register(client, "prompt-a@douhuo.local")
    user_b = register(client, "prompt-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}

    assert client.post("/api/prompts/generate", json=GENERATE_PAYLOAD, headers=headers_a).status_code == 200
    assert client.post(
        "/api/prompts/generate",
        json={**GENERATE_PAYLOAD, "productName": "男装通勤夹克", "category": "男装"},
        headers=headers_b,
    ).status_code == 200

    history_a = client.get("/api/prompts/history", headers=headers_a).json()["records"]
    history_b = client.get("/api/prompts/history", headers=headers_b).json()["records"]

    assert len(history_a) == 1
    assert len(history_b) == 1
    assert history_a[0]["input_payload"]["productName"] == "女装高腰阔腿裤"
    assert history_b[0]["input_payload"]["productName"] == "男装通勤夹克"


def test_prompt_history_does_not_save_reference_image_base64(monkeypatch) -> None:
    monkeypatch.setenv("AI_PROVIDER", "mock")
    monkeypatch.setenv("VISION_PROVIDER", "none")
    client = TestClient(app)

    response = client.post("/api/prompts/generate", json=IMAGE_PAYLOAD)
    history = client.get("/api/prompts/history").json()["records"]

    assert response.status_code == 200
    assert len(history) == 1
    input_payload = history[0]["input_payload"]
    assert "referenceImageBase64" not in input_payload
    assert input_payload["hasReferenceImage"] is True
    assert input_payload["imageInputType"] == "base64"
    assert input_payload["imageMimeType"] == "image/png"
    assert input_payload["imageSizeKb"] > 0

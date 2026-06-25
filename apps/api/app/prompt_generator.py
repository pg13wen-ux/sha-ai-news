import json
import os
import socket
import urllib.error
import urllib.request
import base64
from abc import ABC, abstractmethod
from typing import Any, Literal

from pydantic import BaseModel, Field

from app.quality_rules import FASHION_QUALITY_RULES, PROMPT_ENGINE_QUALITY_RULES, quality_rules, sanitize_quality_text


PromptMode = Literal["generate", "reverse"]
PromptCategory = Literal["女装", "男装", "美妆", "家居", "数码", "鞋包配饰"]
ProviderMode = Literal["mock", "ai", "fallback_mock"]

ENGLISH_NEGATIVE_PROMPT = (
    "low quality, blurry, distorted body, exaggerated pose, brand logo, celebrity face, "
    "copied portrait, watermark, medical claim, false promise, vulgar content"
)
IMAGE_PROMPT_ENGLISH_KEYWORDS = "clean background, cinematic lighting, photorealistic, natural light, high detail"


class PromptGenerateRequest(BaseModel):
    mode: PromptMode
    category: PromptCategory
    productName: str = Field(default="", max_length=160)
    sellingPoints: str = Field(default="", max_length=800)
    targetAudience: str = Field(default="", max_length=300)
    visualStyle: str = Field(default="", max_length=120)
    scene: str = Field(default="", max_length=120)
    imageDescription: str = Field(default="", max_length=1200)
    referenceText: str = Field(default="", max_length=1200)
    referenceImageBase64: str = Field(default="", max_length=8_000_000)
    referenceImageUrl: str = Field(default="", max_length=1200)
    outputCount: int = Field(default=1, ge=1, le=5)


class VisualAnalysis(BaseModel):
    visualStyle: str
    composition: str
    colorTone: str
    shootingAngle: str
    textLayout: str


class PromptItem(BaseModel):
    title: str
    imagePrompt: str
    negativePrompt: str
    coverText: str
    pageStructure: list[str]
    styleKeywords: list[str]
    shootingAngle: str
    composition: str
    colorTone: str
    visualAnalysis: VisualAnalysis
    suitableFor: str
    complianceTips: list[str]


class PromptGenerateResponse(BaseModel):
    prompts: list[PromptItem]
    usage: dict[str, int | str]
    mode: ProviderMode
    provider: str
    model: str


class PromptGenerator(ABC):
    @abstractmethod
    def generate(self, request: PromptGenerateRequest) -> PromptGenerateResponse:
        raise NotImplementedError


class MockPromptGenerator(PromptGenerator):
    def __init__(self, fallback_reason: str | None = None) -> None:
        self.fallback_reason = fallback_reason

    def generate(self, request: PromptGenerateRequest) -> PromptGenerateResponse:
        fallback_reason = self.fallback_reason
        if request_has_reference_image(request) and not vision_provider_supports_images():
            fallback_reason = "provider_vision_unsupported"

        usage: dict[str, int | str] = {
            "provider": "mock",
            "promptTokens": 0,
            "completionTokens": 0,
            "totalTokens": 0,
        }
        if fallback_reason:
            usage["fallbackReason"] = fallback_reason

        return PromptGenerateResponse(
            prompts=[self._build_prompt_item(request, index) for index in range(1, request.outputCount + 1)],
            usage=usage,
            mode="fallback_mock" if fallback_reason else "mock",
            provider="mock",
            model="mock",
        )

    def _build_prompt_item(self, request: PromptGenerateRequest, index: int) -> PromptItem:
        product_name = request.productName or "目标商品"
        scene = request.scene or self._default_scene(request.category)
        visual_style = request.visualStyle or self._default_style(request.category)
        title_prefix = "反推提示词" if request.mode == "reverse" else "图文提示词"
        image_source = request.imageDescription or request.referenceText
        image_context = f"，参考画面重点：{image_source[:80]}" if request.mode == "reverse" and image_source else ""

        return PromptItem(
            title=f"{title_prefix} {index}：{product_name}{scene}视觉方案",
            imagePrompt=build_chinese_first_image_prompt(request, image_context),
            negativePrompt=ENGLISH_NEGATIVE_PROMPT,
            coverText=f"{product_name}，先看{self._category_angle(request.category)}",
            pageStructure=[
                f"封面：用{scene}场景展示商品第一眼价值，标题突出可复用痛点。",
                f"第2页：展示{product_name}关键细节，解释{request.sellingPoints or '核心卖点'}。",
                f"第3页：给出{request.targetAudience or '目标人群'}的搭配/使用建议。",
                "第4页：总结适合人群和理性购买提醒，引导查看商品详情。",
            ],
            styleKeywords=[visual_style, scene, self._category_angle(request.category), "真实场景", "图文带货"],
            shootingAngle="三分之二侧身或45度视角，保留商品主体完整轮廓和封面文字留白。",
            composition="主体居中偏下，背景干净，前景展示商品细节，右上或左上留出封面文案空间。",
            colorTone=self._color_tone(request.category),
            visualAnalysis=VisualAnalysis(
                visualStyle=visual_style,
                composition="主体清晰，商品细节和使用场景同时出现，封面留白明确。",
                colorTone=self._color_tone(request.category),
                shootingAngle="45度或三分之二视角，优先展示商品完整轮廓。",
                textLayout="封面文字放在上方或侧边留白区，避免遮挡商品主体。",
            ),
            suitableFor="抖音图文封面、分页种草、商品详情引流、内容工厂二次生成",
            complianceTips=self._compliance_tips(request),
        )

    def _default_scene(self, category: str) -> str:
        return {
            "女装": "通勤与周末出街",
            "男装": "通勤与Cityboy日常",
            "美妆": "晨间上妆台",
            "家居": "小户型真实使用",
            "数码": "办公桌面与通勤包",
            "鞋包配饰": "日常穿搭细节",
        }.get(category, "日常使用")

    def _default_style(self, category: str) -> str:
        return {
            "女装": "清爽通勤、身材友好",
            "男装": "Clean Fit、干净利落",
            "美妆": "干净自然、近景质感",
            "家居": "明亮整洁、前后对比",
            "数码": "高效办公、简洁科技感",
            "鞋包配饰": "质感细节、穿搭点缀",
        }.get(category, "清爽真实")

    def _category_angle(self, category: str) -> str:
        return {
            "女装": "腰线、版型和场景穿搭",
            "男装": "精神感、廓形和日常搭配",
            "美妆": "妆效质感和真实上脸氛围",
            "家居": "使用前后变化和收纳效率",
            "数码": "功能场景和桌面效率",
            "鞋包配饰": "细节质感和搭配完整度",
        }.get(category, "场景价值")

    def _color_tone(self, category: str) -> str:
        return {
            "女装": "米白、浅灰、低饱和蓝，干净柔和",
            "男装": "黑白灰、海军蓝、卡其，利落克制",
            "美妆": "奶油白、裸粉、自然肤色，柔和近景",
            "家居": "暖白、原木、浅绿，明亮有生活感",
            "数码": "冷白、银灰、深灰，简洁科技感",
            "鞋包配饰": "中性色为主，局部高光突出材质",
        }.get(category, "低饱和、自然光、干净背景")

    def _compliance_tips(self, request: PromptGenerateRequest) -> list[str]:
        tips = [
            "只借鉴结构和视觉表达，不照搬原图、原文或他人肖像。",
            "不使用最、第一、全网唯一等绝对化广告语。",
            "不盗用品牌、明星、达人形象或受版权保护的图片风格。",
        ]
        if request.category == "美妆":
            tips.append("美妆内容避免医疗功效、治疗暗示和夸大前后对比。")
        if request.category in {"女装", "男装", "鞋包配饰"}:
            tips.append("服饰表达强调适配建议，避免身材羞辱或绝对显瘦显高承诺。")
        if request.category == "家居":
            tips.append("家居前后对比应基于真实使用场景，不夸大功能效果。")
        return tips


class DeepSeekPromptGenerator(PromptGenerator):
    def __init__(self, api_key: str, base_url: str, model: str) -> None:
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.model = model

    def generate(self, request: PromptGenerateRequest) -> PromptGenerateResponse:
        if request_has_reference_image(request) and not vision_provider_supports_images():
            return MockPromptGenerator(fallback_reason="provider_vision_unsupported").generate(request)

        payload = json.dumps(
            {
                "model": vision_model_or_default(self.model) if request_has_reference_image(request) else self.model,
                "messages": build_deepseek_messages(request),
                "response_format": {"type": "json_object"},
                "temperature": 0.7,
            }
        ).encode("utf-8")

        http_request = urllib.request.Request(
            f"{self.base_url}/chat/completions",
            data=payload,
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json",
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(http_request, timeout=30) as response:
                raw_body = response.read().decode("utf-8")
        except Exception as exc:
            return MockPromptGenerator(fallback_reason=fallback_reason_for_error("deepseek", exc)).generate(request)

        try:
            body = json.loads(raw_body)
            prompts = parse_deepseek_body(body, request)
        except (json.JSONDecodeError, TypeError, ValueError):
            return MockPromptGenerator(fallback_reason="deepseek_invalid_json").generate(request)

        usage = body.get("usage") or {}
        return PromptGenerateResponse(
            prompts=prompts,
            usage={
                "provider": "deepseek",
                "model": vision_model_or_default(self.model) if request_has_reference_image(request) else self.model,
                "promptTokens": usage.get("prompt_tokens", 0),
                "completionTokens": usage.get("completion_tokens", 0),
                "totalTokens": usage.get("total_tokens", 0),
            },
            mode="ai",
            provider="deepseek",
            model=vision_model_or_default(self.model) if request_has_reference_image(request) else self.model,
        )


class OpenAIPromptGenerator(PromptGenerator):
    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model

    def generate(self, request: PromptGenerateRequest) -> PromptGenerateResponse:
        if request_has_reference_image(request) and os.getenv("VISION_PROVIDER", "none").lower() != "openai":
            return MockPromptGenerator(fallback_reason="provider_vision_unsupported").generate(request)

        payload = json.dumps(
            {
                "model": self.model,
                "input": f"{system_prompt()}\n\n{build_prompt_request(request)}",
                "text": {
                    "format": {
                        "type": "json_schema",
                        "name": "prompt_generation",
                        "strict": True,
                        "schema": prompt_response_schema(),
                    }
                },
            }
        ).encode("utf-8")

        http_request = urllib.request.Request(
            "https://api.openai.com/v1/responses",
            data=payload,
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json",
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(http_request, timeout=30) as response:
                raw_body = response.read().decode("utf-8")
        except Exception as exc:
            return MockPromptGenerator(fallback_reason=fallback_reason_for_error("openai", exc)).generate(request)

        try:
            body = json.loads(raw_body)
            prompts = parse_openai_body(body, request)
        except (json.JSONDecodeError, TypeError, ValueError):
            return MockPromptGenerator(fallback_reason="openai_invalid_json").generate(request)

        usage = body.get("usage") or {}
        return PromptGenerateResponse(
            prompts=prompts,
            usage={
                "provider": "openai",
                "model": self.model,
                "promptTokens": usage.get("input_tokens", 0),
                "completionTokens": usage.get("output_tokens", 0),
                "totalTokens": usage.get("total_tokens", 0),
            },
            mode="ai",
            provider="openai",
            model=self.model,
        )


def system_prompt() -> str:
    return (
        "你是抖音图文带货视觉策划师。只输出合法中文 JSON，不要输出 Markdown。"
        "目标是为中文电商/抖音用户生成 AI 作图提示词、封面文案和分页结构。"
        "所有解释字段必须使用中文，包括 pageStructure、visualAnalysis、visualStyle、composition、colorTone、shootingAngle、textLayout。"
        "imagePrompt 可以中英混合，但必须中文主描述在前，英文关键词只作为末尾补充，禁止整段纯英文输出。"
        "negativePrompt 必须使用英文关键词格式，用英文逗号分隔。"
        "禁止生成违规、低俗、虚假承诺内容；不建议盗用品牌、明星、他人肖像。"
        "服饰类目突出穿搭、身材友好、场景和质感；美妆避免医疗功效承诺；家居突出使用场景和前后对比。"
        "反推模式只做结构分析和提示词提炼，不能鼓励照搬原图。"
        f"{quality_rules(FASHION_QUALITY_RULES, PROMPT_ENGINE_QUALITY_RULES)}"
    )


def build_prompt_request(request: PromptGenerateRequest) -> str:
    mode_goal = (
        "根据商品信息生成 AI 作图提示词和图文内容结构。"
        if request.mode == "generate"
        else "根据爆款图文描述/参考文案，反推可复用的图片提示词和图文结构，强调结构迁移，不照搬原图。"
    )
    return (
        f"任务模式：{request.mode}。目标：{mode_goal}\n"
        "请返回 JSON：{\"prompts\":[...]}。\n"
        "prompts 每项必须包含：title, imagePrompt, negativePrompt, coverText, pageStructure, styleKeywords, "
        "shootingAngle, composition, colorTone, suitableFor, complianceTips。\n"
        "语言规则：面向中文用户，除 negativePrompt 和 imagePrompt 末尾英文关键词外，所有解释字段必须中文。\n"
        "imagePrompt 格式：中文主描述 + 英文关键词补充，例如“小个子女生，通勤穿搭，高腰阔腿裤显腿长，自然光，clean background, cinematic lighting”。\n"
        "negativePrompt 使用英文关键词，不要输出中文负面提示词；不要输出整段纯英文 imagePrompt。\n"
        "coverText 不要写显高10cm、显瘦10斤、必入、神裤、闭眼入；要写成“高腰线更利落”“梨形通勤这样看版型”。\n"
        f"{quality_rules(FASHION_QUALITY_RULES, PROMPT_ENGINE_QUALITY_RULES)}\n"
        f"输出数量：{request.outputCount}\n"
        f"类目：{request.category}\n"
        f"商品名称：{request.productName}\n"
        f"卖点：{request.sellingPoints}\n"
        f"目标人群：{request.targetAudience}\n"
        f"视觉风格：{request.visualStyle}\n"
        f"使用场景：{request.scene}\n"
        f"图文描述：{request.imageDescription}\n"
        f"参考文案：{request.referenceText}\n"
    )


def parse_deepseek_body(body: dict[str, Any], request: PromptGenerateRequest) -> list[PromptItem]:
    content = body.get("choices", [{}])[0].get("message", {}).get("content", "")
    if not content:
        raise ValueError("deepseek_empty_response")
    return parse_payload(json.loads(content), request)


def parse_openai_body(body: dict[str, Any], request: PromptGenerateRequest) -> list[PromptItem]:
    text = body.get("output_text")
    if not text:
        for output in body.get("output", []):
            for content in output.get("content", []):
                if content.get("type") in {"output_text", "text"} and content.get("text"):
                    text = content["text"]
                    break
            if text:
                break
    if not text:
        raise ValueError("openai_empty_response")
    return parse_payload(json.loads(text), request)


def parse_payload(payload: dict[str, Any], request: PromptGenerateRequest) -> list[PromptItem]:
    raw_prompts = payload.get("prompts")
    if not isinstance(raw_prompts, list) or not raw_prompts:
        raise ValueError("prompt_empty_items")

    prompts = [PromptItem(**normalize_prompt_item(item, request)) for item in raw_prompts[: request.outputCount] if isinstance(item, dict)]
    if not prompts:
        raise ValueError("prompt_invalid_items")
    return prompts


def normalize_prompt_item(item: dict[str, Any], request: PromptGenerateRequest) -> dict[str, Any]:
    normalized = dict(item)
    product_name = request.productName or "目标商品"
    normalized.setdefault("title", f"{product_name}图文提示词方案")
    normalized.setdefault("imagePrompt", build_chinese_first_image_prompt(request))
    normalized.setdefault("negativePrompt", ENGLISH_NEGATIVE_PROMPT)
    normalized.setdefault("coverText", f"{product_name}图文封面")
    normalized["pageStructure"] = normalize_text_list(normalized.get("pageStructure", []))
    if not normalized["pageStructure"]:
        normalized["pageStructure"] = ["封面展示核心场景", "细节展示卖点", "人群适配建议", "理性购买提醒"]
    normalized["styleKeywords"] = normalize_text_list(normalized.get("styleKeywords", []))
    if not normalized["styleKeywords"]:
        normalized["styleKeywords"] = [request.visualStyle or "真实场景", request.scene or "日常使用"]
    normalized.setdefault("shootingAngle", "45度视角，主体完整，保留文字留白")
    normalized.setdefault("composition", "主体居中，背景干净，商品细节清晰")
    normalized.setdefault("colorTone", "低饱和、自然光、干净背景")
    visual_analysis = normalized.get("visualAnalysis")
    if not isinstance(visual_analysis, dict):
        visual_analysis = {}
    normalized["visualAnalysis"] = {
        "visualStyle": normalize_text(visual_analysis.get("visualStyle")) or normalize_text(normalized.get("styleKeywords", [])),
        "composition": normalize_text(visual_analysis.get("composition")) or normalize_text(normalized.get("composition")),
        "colorTone": normalize_text(visual_analysis.get("colorTone")) or normalize_text(normalized.get("colorTone")),
        "shootingAngle": normalize_text(visual_analysis.get("shootingAngle")) or normalize_text(normalized.get("shootingAngle")),
        "textLayout": normalize_text(visual_analysis.get("textLayout")) or "封面文字放在上方或侧边留白区，避免遮挡商品主体。",
    }
    normalized.setdefault("suitableFor", "抖音图文封面和分页种草")
    normalized["complianceTips"] = normalize_text_list(normalized.get("complianceTips", []))
    if not normalized["complianceTips"]:
        normalized["complianceTips"] = ["不照搬原图原文，不使用绝对化或虚假承诺表达。"]
    for key in ["title", "imagePrompt", "negativePrompt", "coverText", "shootingAngle", "composition", "colorTone", "suitableFor"]:
        normalized[key] = sanitize_quality_text(normalize_text(normalized.get(key)))
    normalized["imagePrompt"] = normalize_image_prompt(normalized.get("imagePrompt"), request)
    normalized["negativePrompt"] = normalize_negative_prompt(normalized.get("negativePrompt"))
    normalized["pageStructure"] = ensure_chinese_list(normalized["pageStructure"], default_page_structure(request))
    normalized["shootingAngle"] = ensure_chinese_text(normalized["shootingAngle"], "45度视角，主体完整，保留文字留白。")
    normalized["composition"] = ensure_chinese_text(normalized["composition"], "主体居中，背景干净，商品细节清晰。")
    normalized["colorTone"] = ensure_chinese_text(normalized["colorTone"], "低饱和、自然光、干净背景。")
    normalized["visualAnalysis"] = {
        "visualStyle": ensure_chinese_text(normalized["visualAnalysis"]["visualStyle"], request.visualStyle or "真实自然的抖音图文带货风格"),
        "composition": ensure_chinese_text(normalized["visualAnalysis"]["composition"], normalized["composition"]),
        "colorTone": ensure_chinese_text(normalized["visualAnalysis"]["colorTone"], normalized["colorTone"]),
        "shootingAngle": ensure_chinese_text(normalized["visualAnalysis"]["shootingAngle"], normalized["shootingAngle"]),
        "textLayout": ensure_chinese_text(
            normalized["visualAnalysis"]["textLayout"], "封面文字放在上方或侧边留白区，避免遮挡商品主体。"
        ),
    }
    return normalized


def normalize_text_list(value: Any) -> list[str]:
    if isinstance(value, list):
        return [item for item in (normalize_text(item) for item in value) if item]
    if isinstance(value, str):
        return [value]
    if isinstance(value, dict):
        text = normalize_text(value)
        return [text] if text else []
    return []


def normalize_text(value: Any) -> str:
    if isinstance(value, str):
        return sanitize_quality_text(value)
    if isinstance(value, list):
        return " / ".join(normalize_text(item) for item in value if normalize_text(item))
    if isinstance(value, dict):
        pieces = []
        for key in ("title", "text", "content", "description", "reason"):
            if value.get(key):
                pieces.append(str(value[key]))
        if pieces:
            return sanitize_quality_text(" / ".join(pieces))
    return sanitize_quality_text(str(value)) if value is not None else ""


def contains_cjk(value: str) -> bool:
    return any("\u4e00" <= char <= "\u9fff" for char in value)


def is_long_pure_english(value: str) -> bool:
    letters = [char for char in value if char.isalpha()]
    if len(value.strip()) < 40 or not letters:
        return False
    ascii_letters = [char for char in letters if char.isascii()]
    return not contains_cjk(value) and len(ascii_letters) / len(letters) > 0.9


def build_chinese_first_image_prompt(request: PromptGenerateRequest, extra_context: str = "") -> str:
    product_name = request.productName or "目标商品"
    scene = request.scene or "真实使用场景"
    visual_style = request.visualStyle or "干净自然"
    target_audience = request.targetAudience or "目标消费人群"
    selling_points = request.sellingPoints or "商品细节和使用价值"
    return (
        f"{target_audience}，{scene}，{product_name}，{visual_style}，突出卖点：{selling_points}，"
        f"适合抖音图文带货封面{extra_context}，自然光，{IMAGE_PROMPT_ENGLISH_KEYWORDS}"
    )


def normalize_image_prompt(value: Any, request: PromptGenerateRequest) -> str:
    text = normalize_text(value).strip()
    first_cjk_index = next((index for index, char in enumerate(text) if "\u4e00" <= char <= "\u9fff"), -1)
    if not text or is_long_pure_english(text) or first_cjk_index > 20:
        return build_chinese_first_image_prompt(request)
    return text


def normalize_negative_prompt(value: Any) -> str:
    text = normalize_text(value).strip()
    if not text or contains_cjk(text):
        return ENGLISH_NEGATIVE_PROMPT
    return text


def default_page_structure(request: PromptGenerateRequest) -> list[str]:
    product_name = request.productName or "目标商品"
    return [
        f"封面：用场景和人群痛点引出{product_name}，标题突出可复用卖点。",
        "第1页：展示商品核心细节，解释卖点和适用场景。",
        "第2页：给出目标人群的使用建议或搭配建议。",
        "第3页：总结适合人群和理性购买提醒，引导查看商品详情。",
    ]


def ensure_chinese_text(value: Any, fallback: str) -> str:
    text = normalize_text(value).strip()
    if not text or not contains_cjk(text) or is_long_pure_english(text):
        return fallback
    return text


def ensure_chinese_list(value: Any, fallback: list[str]) -> list[str]:
    items = normalize_text_list(value)
    if not items or any(not contains_cjk(item) or is_long_pure_english(item) for item in items):
        return fallback
    return items


def fallback_reason_for_error(provider: str, exc: Exception) -> str:
    status = getattr(exc, "code", None)
    if status in {401, 403}:
        return f"{provider}_config_error"
    if status == 429:
        return f"{provider}_rate_limited"
    if isinstance(exc, (TimeoutError, socket.timeout)):
        return f"{provider}_timeout"
    if status and 500 <= int(status) < 600:
        return f"{provider}_service_unavailable"
    if isinstance(exc, urllib.error.URLError):
        reason = getattr(exc, "reason", None)
        if isinstance(reason, (TimeoutError, socket.timeout)):
            return f"{provider}_timeout"
        return f"{provider}_request_failed"
    return f"{provider}_request_failed"


def request_has_reference_image(request: PromptGenerateRequest) -> bool:
    return bool(request.referenceImageBase64 or request.referenceImageUrl)


def vision_provider_supports_images() -> bool:
    return os.getenv("VISION_PROVIDER", "none").lower() in {"deepseek", "openai"}


def vision_model_or_default(default_model: str) -> str:
    return os.getenv("VISION_MODEL", "").strip() or default_model


def build_deepseek_messages(request: PromptGenerateRequest) -> list[dict[str, Any]]:
    if not request_has_reference_image(request):
        return [
            {"role": "system", "content": system_prompt()},
            {"role": "user", "content": build_prompt_request(request)},
        ]

    image_url = request.referenceImageUrl.strip() or request.referenceImageBase64.strip()
    return [
        {"role": "system", "content": vision_system_prompt()},
        {
            "role": "user",
            "content": [
                {"type": "text", "text": build_prompt_request(request)},
                {"type": "image_url", "image_url": {"url": image_url}},
            ],
        },
    ]


def vision_system_prompt() -> str:
    return (
        "你是抖音图文带货视觉拆解师。只输出合法中文 JSON，不要输出 Markdown。"
        "任务是分析参考图的视觉风格、构图、色调、镜头角度、文案布局、商品展示方式、情绪氛围，"
        "并提炼可复用作图提示词和图文结构。visualAnalysis、pageStructure、composition、colorTone、shootingAngle、textLayout 必须中文。"
        "imagePrompt 必须中文主描述在前，英文关键词只作为末尾补充；negativePrompt 使用英文关键词。禁止整段纯英文输出。"
        "不能鼓励照搬原图、品牌、明星或他人肖像。"
        f"{quality_rules(FASHION_QUALITY_RULES, PROMPT_ENGINE_QUALITY_RULES)}"
    )


def image_metadata_from_request(request: PromptGenerateRequest) -> dict[str, Any]:
    if request.referenceImageBase64:
        mime_type = "image/unknown"
        raw_value = request.referenceImageBase64
        if raw_value.startswith("data:") and ";base64," in raw_value:
            header, raw_value = raw_value.split(";base64,", 1)
            mime_type = header.removeprefix("data:") or mime_type
        try:
            image_size_kb = max(1, round(len(base64.b64decode(raw_value, validate=False)) / 1024))
        except ValueError:
            image_size_kb = 0
        return {
            "hasReferenceImage": True,
            "imageInputType": "base64",
            "imageSizeKb": image_size_kb,
            "imageMimeType": mime_type,
        }

    if request.referenceImageUrl:
        return {
            "hasReferenceImage": True,
            "imageInputType": "url",
            "imageSizeKb": 0,
            "imageMimeType": "",
        }

    return {
        "hasReferenceImage": False,
        "imageInputType": "",
        "imageSizeKb": 0,
        "imageMimeType": "",
    }


def get_prompt_generator() -> PromptGenerator:
    provider = os.getenv("AI_PROVIDER", "mock").lower()
    openai_api_key = os.getenv("OPENAI_API_KEY", "")
    openai_model = os.getenv("OPENAI_MODEL", "gpt-4.1-mini")
    deepseek_api_key = os.getenv("DEEPSEEK_API_KEY", "")
    deepseek_base_url = os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com")
    deepseek_model = os.getenv("DEEPSEEK_MODEL", "deepseek-chat")

    if provider == "deepseek":
        if not deepseek_api_key:
            return MockPromptGenerator(fallback_reason="missing_deepseek_api_key")
        return DeepSeekPromptGenerator(api_key=deepseek_api_key, base_url=deepseek_base_url, model=deepseek_model)
    if provider == "openai":
        if not openai_api_key:
            return MockPromptGenerator(fallback_reason="missing_openai_api_key")
        return OpenAIPromptGenerator(api_key=openai_api_key, model=openai_model)
    return MockPromptGenerator()


def prompt_response_schema() -> dict[str, Any]:
    properties = {
        "title": {"type": "string"},
        "imagePrompt": {"type": "string"},
        "negativePrompt": {"type": "string"},
        "coverText": {"type": "string"},
        "pageStructure": {"type": "array", "items": {"type": "string"}},
        "styleKeywords": {"type": "array", "items": {"type": "string"}},
        "shootingAngle": {"type": "string"},
        "composition": {"type": "string"},
        "colorTone": {"type": "string"},
        "visualAnalysis": {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "visualStyle": {"type": "string"},
                "composition": {"type": "string"},
                "colorTone": {"type": "string"},
                "shootingAngle": {"type": "string"},
                "textLayout": {"type": "string"},
            },
            "required": ["visualStyle", "composition", "colorTone", "shootingAngle", "textLayout"],
        },
        "suitableFor": {"type": "string"},
        "complianceTips": {"type": "array", "items": {"type": "string"}},
    }
    return {
        "type": "object",
        "additionalProperties": False,
        "properties": {
            "prompts": {
                "type": "array",
                "items": {
                    "type": "object",
                    "additionalProperties": False,
                    "properties": properties,
                    "required": list(properties.keys()),
                },
            }
        },
        "required": ["prompts"],
    }

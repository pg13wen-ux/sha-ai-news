import json
import os
import socket
import urllib.error
import urllib.request
from abc import ABC, abstractmethod
from typing import Any, Literal

from pydantic import BaseModel, Field

from app.quality_rules import BEAUTY_QUALITY_RULES, FASHION_QUALITY_RULES, quality_rules, sanitize_quality_text


Category = Literal["女装", "男装", "美妆", "家居", "数码"]
ContentType = Literal["article", "video"]
ProviderMode = Literal["mock", "ai", "fallback_mock"]
Tone = Literal["种草", "促单", "测评", "情绪共鸣", "专业推荐"]
CtaStrength = Literal["弱", "中", "强"]


class ContentGenerateRequest(BaseModel):
    productName: str = Field(min_length=1, max_length=120)
    category: Category
    sellingPoints: str = Field(min_length=1, max_length=500)
    targetAudience: str = Field(min_length=1, max_length=200)
    contentType: ContentType
    template: str = Field(min_length=1, max_length=80)
    tone: Tone
    ctaStrength: CtaStrength
    count: int = Field(default=1, ge=1, le=10)


class GeneratedItem(BaseModel):
    id: str
    title: str
    contentType: ContentType
    template: str
    tone: str
    ctaStrength: str
    coverTitle: str | None = None
    pages: list[str] | None = None
    hook: str | None = None
    shots: list[str] | None = None
    voiceover: str | None = None
    subtitles: list[str] | None = None
    cta: str
    complianceTips: list[str]


class ContentGenerateResponse(BaseModel):
    generatedItems: list[GeneratedItem]
    usage: dict[str, int | str]
    mode: ProviderMode


class ContentGenerator(ABC):
    @abstractmethod
    def generate(self, request: ContentGenerateRequest) -> ContentGenerateResponse:
        raise NotImplementedError


class MockContentGenerator(ContentGenerator):
    def __init__(self, fallback_reason: str | None = None) -> None:
        self.fallback_reason = fallback_reason

    def generate(self, request: ContentGenerateRequest) -> ContentGenerateResponse:
        items = [
            self._build_video_item(request, index)
            if request.contentType == "video"
            else self._build_article_item(request, index)
            for index in range(1, request.count + 1)
        ]
        usage: dict[str, int | str] = {
            "provider": "mock",
            "promptTokens": 0,
            "completionTokens": 0,
            "totalTokens": 0,
        }
        if self.fallback_reason:
            usage["fallbackReason"] = self.fallback_reason

        mode: ProviderMode = "fallback_mock" if self.fallback_reason else "mock"
        return ContentGenerateResponse(generatedItems=items, usage=usage, mode=mode)

    def _build_title(self, request: ContentGenerateRequest, index: int) -> str:
        if request.contentType == "video":
            return f"{request.productName}短视频脚本 {index}"
        return f"{request.productName}图文内容 {index}"

    def _build_article_item(self, request: ContentGenerateRequest, index: int) -> GeneratedItem:
        scene = self._category_scene(request.category)
        angle = self._template_angle(request.template)
        cover_title = f"{request.productName}，{angle}"
        pages = [
            f"别只看价格，{request.targetAudience}选{request.category}更要看使用场景。",
            f"这款{request.productName}的重点是：{request.sellingPoints}。",
            f"放到{scene}里，它解决的是“想要好用，又不想踩雷”的问题。",
            f"用{request.tone}语气讲清楚体验边界，不夸大效果，只给真实选购理由。",
        ]

        return GeneratedItem(
            id=f"mock-article-{index}",
            title=f"{request.productName}图文内容 {index}",
            contentType="article",
            template=request.template,
            tone=request.tone,
            ctaStrength=request.ctaStrength,
            coverTitle=cover_title,
            pages=pages,
            cta=self._build_cta(request),
            complianceTips=self._build_compliance_tips(request),
        )

    def _build_video_item(self, request: ContentGenerateRequest, index: int) -> GeneratedItem:
        scene = self._category_scene(request.category)
        hook = f"{request.targetAudience}先别急着买{request.category}，这款{request.productName}可以这样看。"
        shots = [
            f"镜头1：3秒展示{request.productName}外观或核心使用场景，字幕点出{request.template}。",
            f"镜头2：近景展示卖点：{request.sellingPoints}。",
            f"镜头3：放到{scene}里演示，突出适合{request.targetAudience}。",
            f"镜头4：用{request.tone}语气总结购买理由，避免绝对化承诺。",
        ]
        voiceover = (
            f"如果你正在找适合{request.targetAudience}的{request.category}，可以重点看这款"
            f"{request.productName}。它的核心卖点是{request.sellingPoints}，更适合{scene}，"
            f"按「{request.template}」结构讲，用户更容易理解为什么值得点进去看看。"
        )
        subtitles = [
            f"{request.category}别乱选",
            f"重点看：{request.sellingPoints}",
            f"适合：{request.targetAudience}",
            "理性种草，不夸大效果",
        ]

        return GeneratedItem(
            id=f"mock-video-{index}",
            title=f"{request.productName}短视频脚本 {index}",
            contentType="video",
            template=request.template,
            tone=request.tone,
            ctaStrength=request.ctaStrength,
            hook=hook,
            shots=shots,
            voiceover=voiceover,
            subtitles=subtitles,
            cta=self._build_cta(request),
            complianceTips=self._build_compliance_tips(request),
        )

    def _build_cta(self, request: ContentGenerateRequest) -> str:
        cta_map = {
            "弱": "喜欢这个思路可以先收藏，慢慢对比再决定。",
            "中": "想要同款效果，可以点进商品页看看尺码和活动。",
            "强": "库存和活动都有限，现在点进商品页直接拿下更划算。",
        }
        return cta_map.get(request.ctaStrength, "感兴趣的话，可以点进商品页继续了解。")

    def _category_scene(self, category: str) -> str:
        scene_map = {
            "女装": "通勤、约会和日常穿搭",
            "男装": "通勤、周末出门和 Clean Fit 搭配",
            "美妆": "上班前快速出门、补妆和日常淡妆",
            "家居": "小户型收纳、日常清洁和居家效率",
            "数码": "通勤办公、学习记录和移动使用",
        }
        return scene_map.get(category, "日常使用场景")

    def _template_angle(self, template: str) -> str:
        if "测评" in template or "对比" in template:
            return "真实对比后再决定"
        if "情绪" in template:
            return "把日常体验感拉满"
        if "成交" in template or "转化" in template:
            return "看完就知道适不适合你"
        return "适合人群和卖点一次讲清"

    def _build_compliance_tips(self, request: ContentGenerateRequest) -> list[str]:
        tips = [
            "避免使用“最、第一、全网唯一”等绝对化表达。",
            "不要承诺无法验证的效果，所有体验描述保持克制。",
        ]
        if request.category == "美妆":
            tips.append("美妆内容避免医疗功效、治疗暗示和夸大前后对比。")
        if request.category == "数码":
            tips.append("数码参数以商品页真实信息为准，不虚构性能数据。")
        return tips


class OpenAIContentGenerator(ContentGenerator):
    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model

    def generate(self, request: ContentGenerateRequest) -> ContentGenerateResponse:
        prompt = self._build_prompt(request)
        payload = json.dumps(
            {
                "model": self.model,
                "input": prompt,
                "text": {
                    "format": {
                        "type": "json_schema",
                        "name": "content_generation",
                        "strict": True,
                        "schema": {
                            "type": "object",
                            "additionalProperties": False,
                            "properties": {"generatedItems": {"type": "array", "items": item_schema()}},
                            "required": ["generatedItems"],
                        },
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
            return MockContentGenerator(fallback_reason=self._fallback_reason_for_error(exc)).generate(request)

        try:
            body = json.loads(raw_body)
            generated_items = self._parse_generated_items(body, request)
        except (json.JSONDecodeError, TypeError, ValueError):
            return MockContentGenerator(fallback_reason="openai_invalid_json").generate(request)

        usage = body.get("usage") or {}

        return ContentGenerateResponse(
            generatedItems=generated_items,
            usage={
                "provider": "openai",
                "model": self.model,
                "promptTokens": usage.get("input_tokens", 0),
                "completionTokens": usage.get("output_tokens", 0),
                "totalTokens": usage.get("total_tokens", 0),
            },
            mode="ai",
        )

    def _build_prompt(self, request: ContentGenerateRequest) -> str:
        return (
            "角色：你是抖音图文/短视频带货内容策划，擅长高转化但合规的中文内容。\n"
            "目标：基于商品信息生成可直接用于内容工厂展示的带货内容。\n"
            "禁止：虚假承诺、绝对化用语、医疗效果承诺、搬运原文、编造价格/认证/销量。\n"
            "输出：必须是合法 JSON，且必须符合系统提供的统一 JSON Schema。\n"
            f"{quality_rules(FASHION_QUALITY_RULES, BEAUTY_QUALITY_RULES)}\n"
            "要求：generatedItems 数量必须等于请求数量；contentType 必须与请求一致；"
            "article 填写 coverTitle/pages/cta/complianceTips；video 填写 hook/shots/voiceover/subtitles/cta/complianceTips。\n"
            f"商品名称：{request.productName}\n"
            f"类目：{request.category}\n"
            f"核心卖点：{request.sellingPoints}\n"
            f"目标人群：{request.targetAudience}\n"
            f"内容类型：{request.contentType}\n"
            f"模板：{request.template}\n"
            f"语气：{request.tone}\n"
            f"CTA强度：{request.ctaStrength}\n"
            f"数量：{request.count}\n"
        )

    def _parse_generated_items(self, body: dict, request: ContentGenerateRequest) -> list[GeneratedItem]:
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

        parsed = json.loads(text)
        items = parsed.get("generatedItems", [])
        generated_items = [GeneratedItem(**item) for item in items[: request.count]]
        if len(generated_items) != request.count:
            raise ValueError("openai_count_mismatch")
        return generated_items

    def _fallback_reason_for_error(self, exc: Exception) -> str:
        status = getattr(exc, "code", None)
        if status in {401, 403}:
            return "openai_config_error"
        if status == 429:
            return "openai_rate_limited"
        if isinstance(exc, (TimeoutError, socket.timeout)):
            return "openai_timeout"
        if status and 500 <= int(status) < 600:
            return "openai_service_unavailable"
        if isinstance(exc, urllib.error.URLError):
            reason = getattr(exc, "reason", None)
            if isinstance(reason, (TimeoutError, socket.timeout)):
                return "openai_timeout"
            return "openai_request_failed"
        return "openai_request_failed"


class DeepSeekContentGenerator(ContentGenerator):
    def __init__(self, api_key: str, base_url: str, model: str) -> None:
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.model = model

    def generate(self, request: ContentGenerateRequest) -> ContentGenerateResponse:
        payload = json.dumps(
            {
                "model": self.model,
                "messages": [
                    {
                        "role": "system",
                        "content": (
                            "你是抖音图文/短视频带货内容策划。只输出合法 JSON，不要输出 Markdown。"
                            "内容必须中文、合规、避免绝对化和虚假承诺。"
                            f"{quality_rules(FASHION_QUALITY_RULES, BEAUTY_QUALITY_RULES)}"
                        ),
                    },
                    {"role": "user", "content": self._build_prompt(request)},
                ],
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
            return MockContentGenerator(fallback_reason=self._fallback_reason_for_error(exc)).generate(request)

        try:
            body = json.loads(raw_body)
            generated_items = self._parse_generated_items(body, request)
        except (json.JSONDecodeError, TypeError, ValueError):
            return MockContentGenerator(fallback_reason="deepseek_invalid_json").generate(request)

        usage = body.get("usage") or {}

        return ContentGenerateResponse(
            generatedItems=generated_items,
            usage={
                "provider": "deepseek",
                "model": self.model,
                "promptTokens": usage.get("prompt_tokens", 0),
                "completionTokens": usage.get("completion_tokens", 0),
                "totalTokens": usage.get("total_tokens", 0),
            },
            mode="ai",
        )

    def _build_prompt(self, request: ContentGenerateRequest) -> str:
        return (
            "请按以下统一结构生成内容，返回 JSON：\n"
            '{"generatedItems":[...]}。\n'
            "每条必须包含通用字段：id,title,contentType,template,tone,ctaStrength,cta,complianceTips。\n"
            "article 还必须包含 coverTitle,pages；video 还必须包含 hook,shots,voiceover,subtitles。\n"
            "不要编造销量、认证、价格、医疗功效，不要使用绝对化用语。\n"
            f"{quality_rules(FASHION_QUALITY_RULES, BEAUTY_QUALITY_RULES)}\n"
            f"商品名称：{request.productName}\n"
            f"类目：{request.category}\n"
            f"核心卖点：{request.sellingPoints}\n"
            f"目标人群：{request.targetAudience}\n"
            f"内容类型：{request.contentType}\n"
            f"模板：{request.template}\n"
            f"语气：{request.tone}\n"
            f"CTA强度：{request.ctaStrength}\n"
            f"数量：{request.count}\n"
        )

    def _parse_generated_items(self, body: dict, request: ContentGenerateRequest) -> list[GeneratedItem]:
        content = (
            body.get("choices", [{}])[0]
            .get("message", {})
            .get("content", "")
        )
        if not content:
            raise ValueError("deepseek_empty_response")

        parsed = json.loads(content)
        items = parsed.get("generatedItems", [])
        generated_items = [GeneratedItem(**self._normalize_item(item)) for item in items[: request.count]]
        if len(generated_items) != request.count:
            raise ValueError("deepseek_count_mismatch")
        return generated_items

    def _normalize_item(self, item: dict[str, Any]) -> dict[str, Any]:
        normalized = dict(item)
        if "id" in normalized:
            normalized["id"] = str(normalized["id"])

        for key in ("title", "coverTitle", "hook", "voiceover", "cta"):
            if isinstance(normalized.get(key), str):
                normalized[key] = sanitize_quality_text(normalized[key])

        if "pages" in normalized:
            normalized["pages"] = self._normalize_text_list(normalized["pages"])

        if "shots" in normalized:
            normalized["shots"] = self._normalize_text_list(normalized["shots"])

        if "subtitles" in normalized:
            normalized["subtitles"] = self._normalize_text_list(normalized["subtitles"])

        if "complianceTips" in normalized:
            normalized["complianceTips"] = self._normalize_text_list(normalized["complianceTips"])

        return normalized

    def _normalize_text_list(self, value: Any) -> list[str]:
        if isinstance(value, list):
            normalized_items = [self._normalize_text(item) for item in value]
            return [item for item in normalized_items if item]
        if isinstance(value, str):
            return [sanitize_quality_text(value)]
        return []

    def _normalize_text(self, value: Any) -> str:
        text = ""
        if isinstance(value, str):
            text = value
        elif isinstance(value, dict):
            image_description = value.get("imageDescription")
            text = value.get("text")
            if image_description and text:
                text = f"{image_description}：{text}"
            elif text:
                text = str(text)
            elif image_description:
                text = str(image_description)
            else:
                text = ""
        else:
            text = str(value) if value is not None else ""
        return sanitize_quality_text(text)

    def _fallback_reason_for_error(self, exc: Exception) -> str:
        status = getattr(exc, "code", None)
        if status == 429:
            return "deepseek_rate_limited"
        if isinstance(exc, (TimeoutError, socket.timeout)):
            return "deepseek_timeout"
        if status and 500 <= int(status) < 600:
            return "deepseek_service_unavailable"
        if isinstance(exc, urllib.error.URLError):
            reason = getattr(exc, "reason", None)
            if isinstance(reason, (TimeoutError, socket.timeout)):
                return "deepseek_timeout"
            return "deepseek_request_failed"
        return "deepseek_request_failed"


def get_content_generator() -> ContentGenerator:
    provider = os.getenv("AI_PROVIDER", "mock").lower()
    api_key = os.getenv("OPENAI_API_KEY", "")
    model = os.getenv("OPENAI_MODEL", "gpt-4.1-mini")
    deepseek_api_key = os.getenv("DEEPSEEK_API_KEY", "")
    deepseek_base_url = os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com")
    deepseek_model = os.getenv("DEEPSEEK_MODEL", "deepseek-chat")

    if provider == "openai":
        if not api_key:
            return MockContentGenerator(fallback_reason="missing_openai_api_key")
        return OpenAIContentGenerator(api_key=api_key, model=model)

    if provider == "deepseek":
        if not deepseek_api_key:
            return MockContentGenerator(fallback_reason="missing_deepseek_api_key")
        return DeepSeekContentGenerator(
            api_key=deepseek_api_key,
            base_url=deepseek_base_url,
            model=deepseek_model,
        )

    return MockContentGenerator()


def item_schema() -> dict:
    return {
        "type": "object",
        "additionalProperties": False,
        "properties": {
            "id": {"type": "string"},
            "title": {"type": "string"},
            "contentType": {"type": "string", "enum": ["article", "video"]},
            "template": {"type": "string"},
            "tone": {"type": "string"},
            "ctaStrength": {"type": "string"},
            "coverTitle": {"type": "string"},
            "pages": {"type": "array", "items": {"type": "string"}},
            "hook": {"type": "string"},
            "shots": {"type": "array", "items": {"type": "string"}},
            "voiceover": {"type": "string"},
            "subtitles": {"type": "array", "items": {"type": "string"}},
            "cta": {"type": "string"},
            "complianceTips": {"type": "array", "items": {"type": "string"}},
        },
        "required": [
            "id",
            "title",
            "contentType",
            "template",
            "tone",
            "ctaStrength",
            "coverTitle",
            "pages",
            "hook",
            "shots",
            "voiceover",
            "subtitles",
            "cta",
            "complianceTips",
        ],
    }

import json
import os
import socket
import urllib.error
import urllib.request
from abc import ABC, abstractmethod
from typing import Any, Literal

from pydantic import BaseModel, Field

from app.quality_rules import FASHION_QUALITY_RULES, quality_rules, sanitize_quality_text


RewriteContentType = Literal["article", "video"]
ProviderMode = Literal["mock", "ai", "fallback_mock"]


class RewriteGenerateRequest(BaseModel):
    originalTitle: str = Field(min_length=1, max_length=160)
    originalStructure: str = Field(min_length=1, max_length=1200)
    targetProduct: str = Field(min_length=1, max_length=160)
    targetCategory: str = Field(min_length=1, max_length=80)
    targetAudience: str = Field(min_length=1, max_length=240)
    rewriteMode: str = Field(min_length=1, max_length=120)
    contentType: RewriteContentType
    rewriteStrength: str = Field(min_length=1, max_length=80)
    style: str = Field(min_length=1, max_length=80)
    scene: str = Field(min_length=1, max_length=80)
    persona: str = Field(min_length=1, max_length=80)


class RewriteGeneratedItem(BaseModel):
    title: str
    coverTitle: str | None = None
    pages: list[str] | None = None
    hook: str | None = None
    shots: list[str] | None = None
    voiceover: str | None = None
    subtitles: list[str] | None = None
    cta: str
    differences: list[str]
    complianceTips: list[str]


class RewriteGenerateResponse(BaseModel):
    generatedItems: list[RewriteGeneratedItem]
    usage: dict[str, int | str]
    mode: ProviderMode
    provider: str
    model: str


class RewriteGenerator(ABC):
    @abstractmethod
    def generate(self, request: RewriteGenerateRequest) -> RewriteGenerateResponse:
        raise NotImplementedError


class MockRewriteGenerator(RewriteGenerator):
    def __init__(self, fallback_reason: str | None = None) -> None:
        self.fallback_reason = fallback_reason

    def generate(self, request: RewriteGenerateRequest) -> RewriteGenerateResponse:
        item = (
            self._build_video_item(request)
            if request.contentType == "video"
            else self._build_article_item(request)
        )
        usage: dict[str, int | str] = {
            "provider": "mock",
            "promptTokens": 0,
            "completionTokens": 0,
            "totalTokens": 0,
        }
        if self.fallback_reason:
            usage["fallbackReason"] = self.fallback_reason

        return RewriteGenerateResponse(
            generatedItems=[item],
            usage=usage,
            mode="fallback_mock" if self.fallback_reason else "mock",
            provider="mock",
            model="mock",
        )

    def _build_article_item(self, request: RewriteGenerateRequest) -> RewriteGeneratedItem:
        pages = [
            f"先保留原结构里的痛点入口，但把表达换成{request.targetAudience}真实会遇到的穿搭困扰。",
            f"把解决方案迁移到{request.targetProduct}：重点讲高腰线、遮胯和{request.scene}可穿。",
            f"用{request.style}风格展开搭配建议，避免复用原文句式和达人标志性表达。",
            f"最后用{request.persona}口吻提醒尺码、面料和场景边界，让种草更可信。",
        ]
        return RewriteGeneratedItem(
            title=f"{request.targetProduct}结构迁移图文",
            coverTitle=f"{request.targetAudience}选{request.targetProduct}看这几点",
            pages=pages,
            cta="感兴趣可以点进商品页看看尺码、颜色和上身细节。",
            differences=[
                "只保留原内容的转化结构，不复用原文句式。",
                f"已替换为{request.targetProduct}、{request.scene}和{request.style}风格表达。",
                "加入合规提醒，避免绝对化效果承诺。",
            ],
            complianceTips=[
                "避免照搬原文、达人口头禅和镜头创意。",
                "不要承诺绝对显高、显瘦或无法验证的效果。",
            ],
        )

    def _build_video_item(self, request: RewriteGenerateRequest) -> RewriteGeneratedItem:
        return RewriteGeneratedItem(
            title=f"{request.targetProduct}结构迁移短视频脚本",
            hook=f"{request.targetAudience}穿{request.targetCategory}别只看流行，先看版型和场景。",
            shots=[
                f"镜头1：展示{request.targetAudience}常见穿搭痛点，字幕点出{request.rewriteMode}。",
                f"镜头2：切到{request.targetProduct}上身或细节，强调{request.scene}适配。",
                f"镜头3：用{request.style}搭配展示身材比例和日常可穿性。",
                "镜头4：总结适合人群和选购提醒，避免夸大承诺。",
            ],
            voiceover=(
                f"这条不是复制原文，而是把原来的转化节奏迁移到{request.targetProduct}。"
                f"如果你是{request.targetAudience}，重点看高腰线、胯部余量和{request.scene}搭配空间。"
            ),
            subtitles=[
                "结构迁移，不复制原文",
                f"适合：{request.targetAudience}",
                f"场景：{request.scene}",
                "理性种草，看清细节",
            ],
            cta="想看同款上身效果，可以进商品页对比尺码和颜色。",
            differences=[
                "保留原结构节奏，重写口播和字幕表达。",
                f"替换为{request.targetCategory}类目的穿搭、身材和场景信息。",
                "删除可能构成洗稿的原文表达。",
            ],
            complianceTips=[
                "不照搬原文、镜头创意和达人识别性表达。",
                "避免绝对化显高显瘦承诺，以真实商品信息为准。",
            ],
        )


class DeepSeekRewriteGenerator(RewriteGenerator):
    def __init__(self, api_key: str, base_url: str, model: str) -> None:
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.model = model

    def generate(self, request: RewriteGenerateRequest) -> RewriteGenerateResponse:
        payload = json.dumps(
            {
                "model": self.model,
                "messages": [
                    {"role": "system", "content": self._system_prompt()},
                    {"role": "user", "content": build_rewrite_prompt(request)},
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
            return MockRewriteGenerator(fallback_reason=fallback_reason_for_error("deepseek", exc)).generate(request)

        try:
            body = json.loads(raw_body)
            generated_items = parse_deepseek_items(body, request)
        except (json.JSONDecodeError, TypeError, ValueError):
            return MockRewriteGenerator(fallback_reason="deepseek_invalid_json").generate(request)

        usage = body.get("usage") or {}
        return RewriteGenerateResponse(
            generatedItems=generated_items,
            usage={
                "provider": "deepseek",
                "model": self.model,
                "promptTokens": usage.get("prompt_tokens", 0),
                "completionTokens": usage.get("completion_tokens", 0),
                "totalTokens": usage.get("total_tokens", 0),
            },
            mode="ai",
            provider="deepseek",
            model=self.model,
        )

    def _system_prompt(self) -> str:
        return (
            "你是抖音带货内容策划。只输出合法 JSON，不要输出 Markdown。"
            "目标是做结构迁移，不复制原文、不洗稿。输出中文，适合图文带货和短视频带货。"
            "禁止照搬原文、虚假承诺、绝对化用语、编造销量/价格/认证。"
            "标题和 hook 不要只写“怎么穿出某种感觉”，必须带具体痛点、场景或人群，比如上班穿白衬衫不想油腻。"
            f"{quality_rules(FASHION_QUALITY_RULES)}"
        )


class OpenAIRewriteGenerator(RewriteGenerator):
    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model

    def generate(self, request: RewriteGenerateRequest) -> RewriteGenerateResponse:
        payload = json.dumps(
            {
                "model": self.model,
                "input": f"{self._system_prompt()}\n\n{build_rewrite_prompt(request)}",
                "text": {
                    "format": {
                        "type": "json_schema",
                        "name": "rewrite_generation",
                        "strict": True,
                        "schema": rewrite_response_schema(request.contentType),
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
            return MockRewriteGenerator(fallback_reason=fallback_reason_for_error("openai", exc)).generate(request)

        try:
            body = json.loads(raw_body)
            generated_items = parse_openai_items(body, request)
        except (json.JSONDecodeError, TypeError, ValueError):
            return MockRewriteGenerator(fallback_reason="openai_invalid_json").generate(request)

        usage = body.get("usage") or {}
        return RewriteGenerateResponse(
            generatedItems=generated_items,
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

    def _system_prompt(self) -> str:
        return (
            "你是抖音带货内容策划。你的任务是结构迁移，不复制原文、不洗稿。"
            "只输出中文 JSON，禁止照搬原文、虚假承诺、绝对化用语。"
            "标题和 hook 必须有具体人群、痛点或场景，不要输出泛泛的“怎么穿出XX感”。"
            f"{quality_rules(FASHION_QUALITY_RULES)}"
        )


def build_rewrite_prompt(request: RewriteGenerateRequest) -> str:
    if request.contentType == "article":
        output_shape = (
            "generatedItems[0] 必须包含：title, coverTitle, pages, cta, differences, complianceTips。"
            "pages/differences/complianceTips 必须是字符串数组。"
        )
    else:
        output_shape = (
            "generatedItems[0] 必须包含：title, hook, shots, voiceover, subtitles, cta, differences, complianceTips。"
            "shots/subtitles/differences/complianceTips 必须是字符串数组。"
        )

    return (
        "请基于以下信息做抖音带货内容仿写，但只迁移结构，不复制原文。\n"
        "角色：抖音带货内容策划。\n"
        "目标：结构迁移，不复制原文；把原内容的转化逻辑迁移到新商品。\n"
        "禁止：照搬原文、洗稿、虚假承诺、绝对化用语、编造销量/价格/认证。\n"
        "输出：中文，合法 JSON，只返回 {\"generatedItems\":[...]}。\n"
        "内容要求：适合图文带货和短视频带货；服饰类目要突出穿搭、身材、场景、风格。\n"
        "标题要求：不要泛泛写“怎么穿出XX感”，要写成具体场景痛点，例如“上班穿白衬衫怕油腻？先看版型和裤子”。\n"
        f"{quality_rules(FASHION_QUALITY_RULES)}\n"
        f"{output_shape}\n"
        f"原内容标题：{request.originalTitle}\n"
        f"原内容结构：{request.originalStructure}\n"
        f"目标商品：{request.targetProduct}\n"
        f"目标类目：{request.targetCategory}\n"
        f"目标人群：{request.targetAudience}\n"
        f"仿写模式：{request.rewriteMode}\n"
        f"内容类型：{request.contentType}\n"
        f"改写强度：{request.rewriteStrength}\n"
        f"风格：{request.style}\n"
        f"场景：{request.scene}\n"
        f"人设：{request.persona}\n"
    )


def parse_deepseek_items(body: dict[str, Any], request: RewriteGenerateRequest) -> list[RewriteGeneratedItem]:
    content = body.get("choices", [{}])[0].get("message", {}).get("content", "")
    if not content:
        raise ValueError("deepseek_empty_response")
    parsed = json.loads(content)
    return parse_items_payload(parsed, request)


def parse_openai_items(body: dict[str, Any], request: RewriteGenerateRequest) -> list[RewriteGeneratedItem]:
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
    return parse_items_payload(parsed, request)


def parse_items_payload(payload: dict[str, Any], request: RewriteGenerateRequest) -> list[RewriteGeneratedItem]:
    items = payload.get("generatedItems", [])
    if not items:
        raise ValueError("rewrite_empty_items")
    return [RewriteGeneratedItem(**normalize_rewrite_item(items[0], request))]


def normalize_rewrite_item(item: dict[str, Any], request: RewriteGenerateRequest) -> dict[str, Any]:
    normalized = dict(item)
    for key in ("pages", "shots", "subtitles", "differences", "complianceTips"):
        if key in normalized:
            normalized[key] = normalize_text_list(normalized[key])

    if request.contentType == "article":
        normalized.pop("hook", None)
        normalized.pop("shots", None)
        normalized.pop("voiceover", None)
        normalized.pop("subtitles", None)
        normalized.setdefault("coverTitle", normalized.get("title", request.targetProduct))
        normalized.setdefault("pages", [])
    else:
        normalized.pop("coverTitle", None)
        normalized.pop("pages", None)
        normalized.setdefault("hook", normalized.get("title", request.targetProduct))
        normalized.setdefault("shots", [])
        normalized.setdefault("voiceover", "")
        normalized.setdefault("subtitles", [])

    normalized.setdefault("title", f"{request.targetProduct}仿写内容")
    normalized["title"] = sanitize_quality_text(str(normalized.get("title", f"{request.targetProduct}仿写内容")))
    for key in ("coverTitle", "hook", "voiceover", "cta"):
        if isinstance(normalized.get(key), str):
            normalized[key] = sanitize_quality_text(normalized[key])
    normalized.setdefault("cta", "可以点进商品页查看真实信息。")
    normalized.setdefault("differences", ["结构迁移，不复制原文。"])
    normalized.setdefault("complianceTips", ["避免照搬原文和绝对化表达。"])
    return normalized


def normalize_text_list(value: Any) -> list[str]:
    if isinstance(value, list):
        normalized_items = [normalize_text(item) for item in value]
        return [item for item in normalized_items if item]
    if isinstance(value, str):
        return [value]
    return []


def normalize_text(value: Any) -> str:
    if isinstance(value, str):
        return sanitize_quality_text(value)
    if isinstance(value, dict):
        text = value.get("text") or value.get("content") or value.get("description")
        if text:
            return sanitize_quality_text(str(text))
    return sanitize_quality_text(str(value)) if value is not None else ""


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


def get_rewrite_generator() -> RewriteGenerator:
    provider = os.getenv("AI_PROVIDER", "mock").lower()
    openai_api_key = os.getenv("OPENAI_API_KEY", "")
    openai_model = os.getenv("OPENAI_MODEL", "gpt-4.1-mini")
    deepseek_api_key = os.getenv("DEEPSEEK_API_KEY", "")
    deepseek_base_url = os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com")
    deepseek_model = os.getenv("DEEPSEEK_MODEL", "deepseek-chat")

    if provider == "deepseek":
        if not deepseek_api_key:
            return MockRewriteGenerator(fallback_reason="missing_deepseek_api_key")
        return DeepSeekRewriteGenerator(
            api_key=deepseek_api_key,
            base_url=deepseek_base_url,
            model=deepseek_model,
        )

    if provider == "openai":
        if not openai_api_key:
            return MockRewriteGenerator(fallback_reason="missing_openai_api_key")
        return OpenAIRewriteGenerator(api_key=openai_api_key, model=openai_model)

    return MockRewriteGenerator()


def rewrite_response_schema(content_type: RewriteContentType) -> dict[str, Any]:
    properties: dict[str, Any] = {
        "title": {"type": "string"},
        "cta": {"type": "string"},
        "differences": {"type": "array", "items": {"type": "string"}},
        "complianceTips": {"type": "array", "items": {"type": "string"}},
    }
    required = ["title", "cta", "differences", "complianceTips"]

    if content_type == "article":
        properties.update(
            {
                "coverTitle": {"type": "string"},
                "pages": {"type": "array", "items": {"type": "string"}},
            }
        )
        required.extend(["coverTitle", "pages"])
    else:
        properties.update(
            {
                "hook": {"type": "string"},
                "shots": {"type": "array", "items": {"type": "string"}},
                "voiceover": {"type": "string"},
                "subtitles": {"type": "array", "items": {"type": "string"}},
            }
        )
        required.extend(["hook", "shots", "voiceover", "subtitles"])

    return {
        "type": "object",
        "additionalProperties": False,
        "properties": {
            "generatedItems": {
                "type": "array",
                "items": {
                    "type": "object",
                    "additionalProperties": False,
                    "properties": properties,
                    "required": required,
                },
            }
        },
        "required": ["generatedItems"],
    }

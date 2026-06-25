import json
import os
import socket
import urllib.error
import urllib.request
from abc import ABC, abstractmethod
from typing import Any, Literal

from pydantic import BaseModel, Field

from app.quality_rules import FASHION_QUALITY_RULES, quality_rules, sanitize_quality_text


OutfitCategory = Literal["女装", "男装", "鞋包配饰"]
ProviderMode = Literal["mock", "ai", "fallback_mock"]


class OutfitGenerateRequest(BaseModel):
    productName: str = Field(min_length=1, max_length=160)
    category: OutfitCategory
    sellingPoints: str = Field(min_length=1, max_length=600)
    price: str = Field(min_length=1, max_length=80)
    gender: str = Field(min_length=1, max_length=40)
    heightRange: str = Field(min_length=1, max_length=80)
    bodyType: str = Field(min_length=1, max_length=80)
    style: str = Field(min_length=1, max_length=80)
    scene: str = Field(min_length=1, max_length=80)
    generationMode: str = Field(min_length=1, max_length=120)


class OutfitItem(BaseModel):
    title: str
    coreItem: str
    recommendedItems: list[str]
    targetPeople: str
    scenario: str
    outfitReason: str
    sellingPoints: str
    articleCoverText: str
    videoHook: str
    cta: str
    complianceTips: list[str]


class FitAdvice(BaseModel):
    fit: str
    length: str
    color: str
    avoidTips: list[str]


class OutfitGenerateResponse(BaseModel):
    outfits: list[OutfitItem]
    fitAdvice: FitAdvice
    usage: dict[str, int | str]
    mode: ProviderMode
    provider: str
    model: str


class OutfitGenerator(ABC):
    @abstractmethod
    def generate(self, request: OutfitGenerateRequest) -> OutfitGenerateResponse:
        raise NotImplementedError


class MockOutfitGenerator(OutfitGenerator):
    def __init__(self, fallback_reason: str | None = None) -> None:
        self.fallback_reason = fallback_reason

    def generate(self, request: OutfitGenerateRequest) -> OutfitGenerateResponse:
        usage: dict[str, int | str] = {
            "provider": "mock",
            "promptTokens": 0,
            "completionTokens": 0,
            "totalTokens": 0,
        }
        if self.fallback_reason:
            usage["fallbackReason"] = self.fallback_reason

        return OutfitGenerateResponse(
            outfits=self._build_outfits(request),
            fitAdvice=self._build_fit_advice(request),
            usage=usage,
            mode="fallback_mock" if self.fallback_reason else "mock",
            provider="mock",
            model="mock",
        )

    def _build_outfits(self, request: OutfitGenerateRequest) -> list[OutfitItem]:
        return [
            OutfitItem(
                title=f"{request.bodyType}{request.scene}{request.style} Look",
                coreItem=request.productName,
                recommendedItems=self._recommended_items(request),
                targetPeople=f"{request.heightRange} / {request.bodyType} / {request.gender}",
                scenario=f"{request.scene} / 日常",
                outfitReason=(
                    f"围绕{request.productName}做搭配，重点把{request.sellingPoints}讲清楚，"
                    f"让{request.bodyType}人群在{request.scene}里更容易判断是否适合。"
                ),
                sellingPoints=f"{request.sellingPoints}；适合做{request.generationMode}内容。",
                articleCoverText=f"{request.bodyType}穿{request.productName}，先看这套{request.style}公式",
                videoHook=f"{request.bodyType}穿搭总踩雷？这件{request.productName}可以这样搭。",
                cta="可以点进商品页查看尺码、颜色和真实细节。",
                complianceTips=[
                    "不要承诺绝对显高、显瘦或改变身材。",
                    "材质、品牌、销量以商品真实信息为准，不要编造。",
                ],
            )
        ]

    def _recommended_items(self, request: OutfitGenerateRequest) -> list[str]:
        if request.category == "男装":
            return ["直筒牛仔裤", "德训鞋", "极简皮带"]
        if request.category == "鞋包配饰":
            return ["基础白 T", "直筒裤", "同色系小包"]
        return ["短款针织衫", "尖头平底鞋", "小号腋下包"]

    def _build_fit_advice(self, request: OutfitGenerateRequest) -> FitAdvice:
        return FitAdvice(
            fit=f"优先选择能突出{request.style}风格的清晰线条，避免全身都过松。",
            length=f"{request.heightRange} 人群要关注上衣长度和下装落点，避免压低比例。",
            color=f"{request.scene}场景建议使用低饱和基础色，再用一处配饰或上衣颜色提亮。",
            avoidTips=[
                "避免身材羞辱表达，用适配建议替代负面评价。",
                "不要虚构面料、品牌、销量或达人背书。",
            ],
        )


class DeepSeekOutfitGenerator(OutfitGenerator):
    def __init__(self, api_key: str, base_url: str, model: str) -> None:
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.model = model

    def generate(self, request: OutfitGenerateRequest) -> OutfitGenerateResponse:
        payload = json.dumps(
            {
                "model": self.model,
                "messages": [
                    {"role": "system", "content": system_prompt()},
                    {"role": "user", "content": build_outfit_prompt(request)},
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
            return MockOutfitGenerator(fallback_reason=fallback_reason_for_error("deepseek", exc)).generate(request)

        try:
            body = json.loads(raw_body)
            outfits, fit_advice = parse_deepseek_body(body, request)
        except (json.JSONDecodeError, TypeError, ValueError):
            return MockOutfitGenerator(fallback_reason="deepseek_invalid_json").generate(request)

        usage = body.get("usage") or {}
        return OutfitGenerateResponse(
            outfits=outfits,
            fitAdvice=fit_advice,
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


class OpenAIOutfitGenerator(OutfitGenerator):
    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model

    def generate(self, request: OutfitGenerateRequest) -> OutfitGenerateResponse:
        payload = json.dumps(
            {
                "model": self.model,
                "input": f"{system_prompt()}\n\n{build_outfit_prompt(request)}",
                "text": {
                    "format": {
                        "type": "json_schema",
                        "name": "outfit_generation",
                        "strict": True,
                        "schema": outfit_response_schema(),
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
            return MockOutfitGenerator(fallback_reason=fallback_reason_for_error("openai", exc)).generate(request)

        try:
            body = json.loads(raw_body)
            outfits, fit_advice = parse_openai_body(body, request)
        except (json.JSONDecodeError, TypeError, ValueError):
            return MockOutfitGenerator(fallback_reason="openai_invalid_json").generate(request)

        usage = body.get("usage") or {}
        return OutfitGenerateResponse(
            outfits=outfits,
            fitAdvice=fit_advice,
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
        "你是服饰带货穿搭策划师。只输出中文 JSON，不要输出 Markdown。"
        "目标是基于单品、身材、人设、场景生成可带货穿搭方案。"
        "女装突出小个子、梨形、通勤、显瘦、显高、场景穿搭；"
        "男装突出 Clean Fit、通勤、Cityboy、日系、显精神、不油腻。"
        "不能虚假承诺，不能编造材质、品牌、销量，不做医疗或身材羞辱表达。"
        "标题、videoHook 和 articleCoverText 要像真实穿搭博主，但不要用神裤、闭眼入、必入、显高10cm。"
        f"{quality_rules(FASHION_QUALITY_RULES)}"
    )


def build_outfit_prompt(request: OutfitGenerateRequest) -> str:
    return (
        "请生成服饰带货穿搭方案，输出 JSON：{\"outfits\":[...],\"fitAdvice\":{...}}。\n"
        "outfits 每项必须包含：title, coreItem, recommendedItems, targetPeople, scenario, "
        "outfitReason, sellingPoints, articleCoverText, videoHook, cta, complianceTips。\n"
        "fitAdvice 必须包含：fit, length, color, avoidTips。\n"
        "要求：输出中文；适合图文带货和短视频带货；不能虚假承诺；"
        "不能编造材质、品牌、销量；不做医疗/身材羞辱表达。\n"
        "每套搭配必须写清楚：上衣/鞋包组合、适合人群、为什么这样搭、哪些场景别这样穿。\n"
        f"{quality_rules(FASHION_QUALITY_RULES)}\n"
        f"商品名称：{request.productName}\n"
        f"类目：{request.category}\n"
        f"卖点：{request.sellingPoints}\n"
        f"价格：{request.price}\n"
        f"性别：{request.gender}\n"
        f"身高区间：{request.heightRange}\n"
        f"体型：{request.bodyType}\n"
        f"风格：{request.style}\n"
        f"场景：{request.scene}\n"
        f"生成模式：{request.generationMode}\n"
    )


def parse_deepseek_body(body: dict[str, Any], request: OutfitGenerateRequest) -> tuple[list[OutfitItem], FitAdvice]:
    content = body.get("choices", [{}])[0].get("message", {}).get("content", "")
    if not content:
        raise ValueError("deepseek_empty_response")
    return parse_payload(json.loads(content), request)


def parse_openai_body(body: dict[str, Any], request: OutfitGenerateRequest) -> tuple[list[OutfitItem], FitAdvice]:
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


def parse_payload(payload: dict[str, Any], request: OutfitGenerateRequest) -> tuple[list[OutfitItem], FitAdvice]:
    raw_outfits = payload.get("outfits")
    raw_fit_advice = payload.get("fitAdvice")
    if not isinstance(raw_outfits, list) or not raw_outfits:
        raise ValueError("outfit_empty_items")
    if not isinstance(raw_fit_advice, dict):
        raise ValueError("outfit_missing_fit_advice")
    outfits = [OutfitItem(**normalize_outfit_item(item, request)) for item in raw_outfits[:3] if isinstance(item, dict)]
    if not outfits:
        raise ValueError("outfit_invalid_items")
    return outfits, FitAdvice(**normalize_fit_advice(raw_fit_advice))


def normalize_outfit_item(item: dict[str, Any], request: OutfitGenerateRequest) -> dict[str, Any]:
    normalized = dict(item)
    normalized.setdefault("title", f"{request.productName}搭配方案")
    normalized["title"] = sanitize_quality_text(str(normalized["title"]))
    normalized.setdefault("coreItem", request.productName)
    normalized["coreItem"] = normalize_text(normalized["coreItem"]) or request.productName
    normalized["recommendedItems"] = normalize_text_list(normalized.get("recommendedItems", []))
    if not normalized["recommendedItems"]:
        normalized["recommendedItems"] = ["基础上衣", "同色系鞋包"]
    normalized.setdefault("targetPeople", f"{request.heightRange} / {request.bodyType}")
    normalized["targetPeople"] = normalize_text(normalized["targetPeople"])
    normalized.setdefault("scenario", request.scene)
    normalized["scenario"] = normalize_text(normalized["scenario"])
    normalized.setdefault("outfitReason", f"围绕{request.productName}和{request.scene}场景组织搭配。")
    normalized["outfitReason"] = normalize_text(normalized["outfitReason"])
    normalized.setdefault("sellingPoints", request.sellingPoints)
    normalized["sellingPoints"] = normalize_text(normalized["sellingPoints"])
    normalized.setdefault("articleCoverText", f"{request.productName}这样搭更适合{request.scene}")
    normalized["articleCoverText"] = normalize_text(normalized["articleCoverText"])
    normalized.setdefault("videoHook", f"{request.productName}怎么搭？先看这套方案。")
    normalized["videoHook"] = normalize_text(normalized["videoHook"])
    normalized.setdefault("cta", "可以点进商品页查看真实尺码和细节。")
    normalized["cta"] = normalize_text(normalized["cta"])
    normalized["complianceTips"] = normalize_text_list(normalized.get("complianceTips", []))
    if not normalized["complianceTips"]:
        normalized["complianceTips"] = ["不虚构材质、品牌、销量，不做身材羞辱表达。"]
    return normalized


def normalize_fit_advice(value: dict[str, Any]) -> dict[str, Any]:
    normalized = dict(value)
    normalized.setdefault("fit", "优先选择线条清晰、适合目标场景的版型。")
    normalized.setdefault("length", "注意上衣和下装长度比例，避免压低视觉重心。")
    normalized.setdefault("color", "优先基础色，局部点缀即可。")
    normalized["avoidTips"] = normalize_text_list(normalized.get("avoidTips", []))
    if not normalized["avoidTips"]:
        normalized["avoidTips"] = ["避免虚假承诺和身材羞辱表达。"]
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
        return sanitize_quality_text(" / ".join(normalize_text(item) for item in value if normalize_text(item)))
    if isinstance(value, dict):
        pieces = []
        for key in ("name", "title", "color", "reason", "text", "content"):
            if value.get(key):
                pieces.append(str(value[key]))
        if pieces:
            return sanitize_quality_text(" / ".join(pieces))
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


def get_outfit_generator() -> OutfitGenerator:
    provider = os.getenv("AI_PROVIDER", "mock").lower()
    openai_api_key = os.getenv("OPENAI_API_KEY", "")
    openai_model = os.getenv("OPENAI_MODEL", "gpt-4.1-mini")
    deepseek_api_key = os.getenv("DEEPSEEK_API_KEY", "")
    deepseek_base_url = os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com")
    deepseek_model = os.getenv("DEEPSEEK_MODEL", "deepseek-chat")

    if provider == "deepseek":
        if not deepseek_api_key:
            return MockOutfitGenerator(fallback_reason="missing_deepseek_api_key")
        return DeepSeekOutfitGenerator(
            api_key=deepseek_api_key,
            base_url=deepseek_base_url,
            model=deepseek_model,
        )
    if provider == "openai":
        if not openai_api_key:
            return MockOutfitGenerator(fallback_reason="missing_openai_api_key")
        return OpenAIOutfitGenerator(api_key=openai_api_key, model=openai_model)
    return MockOutfitGenerator()


def outfit_response_schema() -> dict[str, Any]:
    outfit_properties = {
        "title": {"type": "string"},
        "coreItem": {"type": "string"},
        "recommendedItems": {"type": "array", "items": {"type": "string"}},
        "targetPeople": {"type": "string"},
        "scenario": {"type": "string"},
        "outfitReason": {"type": "string"},
        "sellingPoints": {"type": "string"},
        "articleCoverText": {"type": "string"},
        "videoHook": {"type": "string"},
        "cta": {"type": "string"},
        "complianceTips": {"type": "array", "items": {"type": "string"}},
    }
    return {
        "type": "object",
        "additionalProperties": False,
        "properties": {
            "outfits": {
                "type": "array",
                "items": {
                    "type": "object",
                    "additionalProperties": False,
                    "properties": outfit_properties,
                    "required": list(outfit_properties.keys()),
                },
            },
            "fitAdvice": {
                "type": "object",
                "additionalProperties": False,
                "properties": {
                    "fit": {"type": "string"},
                    "length": {"type": "string"},
                    "color": {"type": "string"},
                    "avoidTips": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["fit", "length", "color", "avoidTips"],
            },
        },
        "required": ["outfits", "fitAdvice"],
    }

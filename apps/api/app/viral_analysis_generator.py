import json
import os
import socket
import urllib.error
import urllib.request
from abc import ABC, abstractmethod
from typing import Any, Literal

from pydantic import BaseModel, Field

from app.quality_rules import FASHION_QUALITY_RULES, VIRAL_ANALYSIS_QUALITY_RULES, quality_rules, sanitize_quality_text


SourceType = Literal["video", "article", "outfit", "review"]
ProviderMode = Literal["mock", "ai", "fallback_mock"]


class ViralAnalysisRequest(BaseModel):
    sourceType: SourceType
    sourceText: str = Field(default="", max_length=4000)
    sourceUrl: str = Field(default="", max_length=500)
    category: str = Field(min_length=1, max_length=80)
    targetUseCase: str = Field(min_length=1, max_length=240)


class TimelineItem(BaseModel):
    timeRange: str
    purpose: str
    script: str
    visualSuggestion: str


class ViralAnalysis(BaseModel):
    score: int = Field(ge=0, le=100)
    conversionPotential: str
    contentType: str
    reusableDirection: str
    mainHooks: list[str]
    reusableTemplates: list[str]
    complianceTips: list[str]
    timeline: list[TimelineItem] | None = None
    hookAnalysis: str | None = None
    painPointAnalysis: str | None = None
    productShowcaseAnalysis: str | None = None
    ctaAnalysis: str
    shotSuggestions: list[str] | None = None
    subtitleStyle: str | None = None
    voiceoverStructure: str | None = None
    coverTitleStructure: str | None = None
    pageStructure: list[str] | None = None
    titleFormula: str | None = None
    emotionPath: str | None = None
    beforeAfterContrast: str | None = None
    bodyFitPoints: list[str] | None = None
    outfitScenario: list[str] | None = None
    movementSuggestions: list[str] | None = None
    genderReuseDirection: str | None = None


class ViralAnalysisResponse(BaseModel):
    analysis: ViralAnalysis
    usage: dict[str, int | str]
    mode: ProviderMode
    provider: str
    model: str


class ViralAnalysisGenerator(ABC):
    @abstractmethod
    def analyze(self, request: ViralAnalysisRequest) -> ViralAnalysisResponse:
        raise NotImplementedError


class MockViralAnalysisGenerator(ViralAnalysisGenerator):
    def __init__(self, fallback_reason: str | None = None) -> None:
        self.fallback_reason = fallback_reason

    def analyze(self, request: ViralAnalysisRequest) -> ViralAnalysisResponse:
        usage: dict[str, int | str] = {
            "provider": "mock",
            "promptTokens": 0,
            "completionTokens": 0,
            "totalTokens": 0,
        }
        if self.fallback_reason:
            usage["fallbackReason"] = self.fallback_reason

        return ViralAnalysisResponse(
            analysis=self._build_analysis(request),
            usage=usage,
            mode="fallback_mock" if self.fallback_reason else "mock",
            provider="mock",
            model="mock",
        )

    def _build_analysis(self, request: ViralAnalysisRequest) -> ViralAnalysis:
        base = {
            "score": 88 if request.sourceType == "article" else 91,
            "conversionPotential": "高",
            "contentType": source_type_label(request.sourceType),
            "reusableDirection": f"适合迁移到{request.category}的图文带货、短视频种草和服饰试穿内容。",
            "mainHooks": [
                "人群痛点开场",
                "错误示范对比",
                "商品解决方案承接",
            ],
            "reusableTemplates": [
                "痛点提问 -> 误区拆解 -> 商品解决方案 -> CTA",
                "人群标签 -> 场景问题 -> 细节判断标准 -> 收藏理由",
            ],
            "complianceTips": [
                "只复用结构和转化逻辑，不搬运原文表达。",
                "不要承诺绝对显高、显瘦、第一或唯一等无法验证效果。",
            ],
            "ctaAnalysis": "CTA 使用收藏、查看商品细节和尺码对比，降低决策压力。",
        }

        if request.sourceType == "article":
            return ViralAnalysis(
                **base,
                coverTitleStructure="目标人群 + 核心痛点 + 判断标准",
                pageStructure=[
                    "封面抛出痛点和结果预期",
                    "第 1 页解释常见误区",
                    "第 2-3 页给出商品或场景解决方案",
                    "结尾用收藏/查看细节 CTA 收束",
                ],
                titleFormula="人群 + 别乱买/别踩坑 + 具体判断标准",
                emotionPath="焦虑共鸣 -> 误区解释 -> 解决方案 -> 行动建议",
            )

        timeline = [
            TimelineItem(
                timeRange="0-3 秒",
                purpose="Hook",
                script="直接指出目标人群痛点，制造继续看的理由。",
                visualSuggestion="用错误穿搭或问题场景做快速开场。",
            ),
            TimelineItem(
                timeRange="4-12 秒",
                purpose="痛点拆解",
                script="拆出 2-3 个常见误区，每个误区对应一个判断标准。",
                visualSuggestion="用字幕标出关键词，镜头切换保持快节奏。",
            ),
            TimelineItem(
                timeRange="13-24 秒",
                purpose="商品展示",
                script="展示商品如何解决痛点，重点说细节和适用场景。",
                visualSuggestion="全身、侧面、细节特写各给一组镜头。",
            ),
            TimelineItem(
                timeRange="25-30 秒",
                purpose="CTA",
                script="总结适合人群，引导收藏或查看商品细节。",
                visualSuggestion="用尺码、颜色或搭配公式作为收尾画面。",
            ),
        ]
        analysis = ViralAnalysis(
            **base,
            timeline=timeline,
            hookAnalysis="Hook 用具体人群痛点开场，比泛泛种草更容易形成停留。",
            painPointAnalysis="痛点围绕身材、场景和选品误区展开，适合迁移到服饰类目。",
            productShowcaseAnalysis="商品展示承接痛点，重点应落到版型、面料、上身和场景。",
            shotSuggestions=["正面全身对比", "侧面线条展示", "走动 3 秒", "腰头和裤脚细节"],
            subtitleStyle="短句、强对比、关键词突出：显高 / 遮胯 / 通勤",
            voiceoverStructure="痛点提问 -> 错误示范 -> 商品方案 -> 人群确认 -> CTA",
        )
        if request.sourceType == "outfit":
            analysis.beforeAfterContrast = "先展示普通穿搭压身高，再切换优化穿搭形成视觉差。"
            analysis.bodyFitPoints = ["小个子看腰线", "梨形身材看胯部余量", "微胖用户看面料垂感"]
            analysis.outfitScenario = ["通勤", "约会", "日常出门"]
            analysis.movementSuggestions = ["转身看侧面线条", "走两步看裤脚摆动", "手指腰线强调比例"]
            analysis.genderReuseDirection = "女装侧重显高遮胯，男装可迁移为腿型修饰和 Clean Fit 对比。"
        return analysis


class DeepSeekViralAnalysisGenerator(ViralAnalysisGenerator):
    def __init__(self, api_key: str, base_url: str, model: str) -> None:
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.model = model

    def analyze(self, request: ViralAnalysisRequest) -> ViralAnalysisResponse:
        payload = json.dumps(
            {
                "model": self.model,
                "messages": [
                    {"role": "system", "content": system_prompt()},
                    {"role": "user", "content": build_analysis_prompt(request)},
                ],
                "response_format": {"type": "json_object"},
                "temperature": 0.6,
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
            return MockViralAnalysisGenerator(fallback_reason=fallback_reason_for_error("deepseek", exc)).analyze(request)

        try:
            body = json.loads(raw_body)
            analysis = parse_deepseek_analysis(body, request)
        except (json.JSONDecodeError, TypeError, ValueError):
            return MockViralAnalysisGenerator(fallback_reason="deepseek_invalid_json").analyze(request)

        usage = body.get("usage") or {}
        return ViralAnalysisResponse(
            analysis=analysis,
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


class OpenAIViralAnalysisGenerator(ViralAnalysisGenerator):
    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model

    def analyze(self, request: ViralAnalysisRequest) -> ViralAnalysisResponse:
        payload = json.dumps(
            {
                "model": self.model,
                "input": f"{system_prompt()}\n\n{build_analysis_prompt(request)}",
                "text": {
                    "format": {
                        "type": "json_schema",
                        "name": "viral_analysis",
                        "strict": True,
                        "schema": analysis_response_schema(request.sourceType),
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
            return MockViralAnalysisGenerator(fallback_reason=fallback_reason_for_error("openai", exc)).analyze(request)

        try:
            body = json.loads(raw_body)
            analysis = parse_openai_analysis(body, request)
        except (json.JSONDecodeError, TypeError, ValueError):
            return MockViralAnalysisGenerator(fallback_reason="openai_invalid_json").analyze(request)

        usage = body.get("usage") or {}
        return ViralAnalysisResponse(
            analysis=analysis,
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
        "你是抖音带货爆款内容分析师。只输出中文 JSON，不要输出 Markdown。"
        "目标是拆解结构、套路、Hook、CTA 和可复用方向，不复制原文。"
        "重点服务图文带货、短视频带货、服饰试穿。"
        "必须给出可复用方向和合规提醒。禁止鼓励搬运、洗稿、虚假承诺和绝对化用语。"
        "每个分析字段都要写清楚“为什么”：为什么停留、为什么共鸣、为什么想点商品、哪里不能照搬。"
        f"{quality_rules(FASHION_QUALITY_RULES, VIRAL_ANALYSIS_QUALITY_RULES)}"
    )


def build_analysis_prompt(request: ViralAnalysisRequest) -> str:
    type_shape = type_specific_shape(request.sourceType)
    return (
        "请分析以下抖音带货爆款案例，输出 {\"analysis\": {...}}。\n"
        "通用字段必须包含：score, conversionPotential, contentType, reusableDirection, "
        "mainHooks, reusableTemplates, complianceTips。\n"
        f"{type_shape}\n"
        "要求：拆解结构、套路、Hook、CTA，不复制原文；输出中文 JSON；"
        "重点服务图文带货、短视频带货、服饰试穿；必须给出可复用方向和合规提醒；"
        "禁止鼓励搬运、洗稿、虚假承诺。\n"
        "禁止只复述案例内容；timeline 每段都要给出 purpose、script、visualSuggestion 的可复用原因。"
        "hookAnalysis/painPointAnalysis/productShowcaseAnalysis/ctaAnalysis 必须具体到画面和用户心理，不要写促进转化、完成转化这类泛词。\n"
        f"{quality_rules(FASHION_QUALITY_RULES, VIRAL_ANALYSIS_QUALITY_RULES)}\n"
        f"案例类型：{request.sourceType}\n"
        f"案例文本：{request.sourceText}\n"
        f"案例链接：{request.sourceUrl}\n"
        f"类目：{request.category}\n"
        f"目标用途：{request.targetUseCase}\n"
    )


def type_specific_shape(source_type: SourceType) -> str:
    if source_type == "article":
        return (
            "article 额外字段必须包含：coverTitleStructure, pageStructure, titleFormula, "
            "emotionPath, ctaAnalysis。pageStructure 必须是字符串数组。"
        )

    shape = (
        "video/outfit/review 额外字段必须包含：timeline, hookAnalysis, painPointAnalysis, "
        "productShowcaseAnalysis, ctaAnalysis, shotSuggestions, subtitleStyle, voiceoverStructure。"
        "timeline 每项包含 timeRange, purpose, script, visualSuggestion。"
    )
    if source_type == "outfit":
        shape += (
            " outfit 还必须包含：beforeAfterContrast, bodyFitPoints, outfitScenario, "
            "movementSuggestions, genderReuseDirection。"
        )
    return shape


def parse_deepseek_analysis(body: dict[str, Any], request: ViralAnalysisRequest) -> ViralAnalysis:
    content = body.get("choices", [{}])[0].get("message", {}).get("content", "")
    if not content:
        raise ValueError("deepseek_empty_response")
    parsed = json.loads(content)
    return parse_analysis_payload(parsed, request)


def parse_openai_analysis(body: dict[str, Any], request: ViralAnalysisRequest) -> ViralAnalysis:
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
    return parse_analysis_payload(parsed, request)


def parse_analysis_payload(payload: dict[str, Any], request: ViralAnalysisRequest) -> ViralAnalysis:
    analysis = payload.get("analysis")
    if not isinstance(analysis, dict):
        raise ValueError("viral_analysis_missing")
    return ViralAnalysis(**normalize_analysis(analysis, request))


def normalize_analysis(analysis: dict[str, Any], request: ViralAnalysisRequest) -> dict[str, Any]:
    normalized = dict(analysis)
    normalized["score"] = int(normalized.get("score", 0) or 0)
    normalized.setdefault("conversionPotential", "中")
    normalized["conversionPotential"] = sanitize_quality_text(str(normalized["conversionPotential"]))
    normalized.setdefault("contentType", source_type_label(request.sourceType))
    normalized["contentType"] = sanitize_quality_text(str(normalized["contentType"]))
    normalized.setdefault("reusableDirection", "复用结构和转化逻辑，不复制原文。")
    normalized["reusableDirection"] = sanitize_quality_text(str(normalized["reusableDirection"]))
    normalized["mainHooks"] = normalize_text_list(normalized.get("mainHooks", []))
    if not normalized["mainHooks"]:
        normalized["mainHooks"] = ["人群痛点开场", "场景问题放大"]
    normalized["reusableTemplates"] = normalize_text_list(normalized.get("reusableTemplates", []))
    if not normalized["reusableTemplates"]:
        normalized["reusableTemplates"] = ["痛点开场 -> 误区拆解 -> 解决方案 -> CTA"]
    normalized["complianceTips"] = normalize_text_list(normalized.get("complianceTips", []))
    if not normalized["complianceTips"]:
        normalized["complianceTips"] = ["只复用结构，不搬运原文或承诺无法验证效果。"]
    normalized.setdefault("ctaAnalysis", "使用收藏、查看详情或对比尺码作为行动引导。")
    normalized["ctaAnalysis"] = sanitize_quality_text(str(normalized["ctaAnalysis"]))

    if request.sourceType == "article":
        normalized.setdefault("coverTitleStructure", "人群 + 痛点 + 判断标准")
        normalized["coverTitleStructure"] = sanitize_quality_text(str(normalized["coverTitleStructure"]))
        normalized["pageStructure"] = normalize_text_list(normalized.get("pageStructure", []))
        if not normalized["pageStructure"]:
            normalized["pageStructure"] = [
                "封面抛出目标人群痛点",
                "分页解释常见误区或判断标准",
                "分页承接商品/场景解决方案",
                "结尾用收藏或查看详情 CTA 收束",
            ]
        normalized.setdefault("titleFormula", "人群 + 问题 + 解决方向")
        normalized["titleFormula"] = sanitize_quality_text(str(normalized["titleFormula"]))
        normalized.setdefault("emotionPath", "痛点共鸣 -> 解决方案 -> 行动建议")
        normalized["emotionPath"] = sanitize_quality_text(str(normalized["emotionPath"]))
        return normalized

    normalized["timeline"] = normalize_timeline(normalized.get("timeline", []))
    if not normalized["timeline"]:
        normalized["timeline"] = [
            {
                "timeRange": "0-3 秒",
                "purpose": "Hook",
                "script": "用目标人群痛点开场。",
                "visualSuggestion": "快速展示问题场景。",
            }
        ]
    normalized.setdefault("hookAnalysis", "用目标人群痛点开场。")
    normalized["hookAnalysis"] = sanitize_quality_text(str(normalized["hookAnalysis"]))
    normalized.setdefault("painPointAnalysis", "围绕具体场景和选品误区展开。")
    normalized["painPointAnalysis"] = sanitize_quality_text(str(normalized["painPointAnalysis"]))
    normalized.setdefault("productShowcaseAnalysis", "展示商品如何承接痛点。")
    normalized["productShowcaseAnalysis"] = sanitize_quality_text(str(normalized["productShowcaseAnalysis"]))
    normalized["shotSuggestions"] = normalize_text_list(normalized.get("shotSuggestions", []))
    normalized.setdefault("subtitleStyle", "短句强对比，突出关键词。")
    normalized["subtitleStyle"] = sanitize_quality_text(str(normalized["subtitleStyle"]))
    normalized.setdefault("voiceoverStructure", "痛点 -> 误区 -> 解决方案 -> CTA")
    normalized["voiceoverStructure"] = sanitize_quality_text(str(normalized["voiceoverStructure"]))

    if request.sourceType == "outfit":
        normalized.setdefault("beforeAfterContrast", "通过上身前后对比建立视觉差。")
        normalized["beforeAfterContrast"] = sanitize_quality_text(str(normalized["beforeAfterContrast"]))
        normalized["bodyFitPoints"] = normalize_text_list(normalized.get("bodyFitPoints", []))
        if not normalized["bodyFitPoints"]:
            normalized["bodyFitPoints"] = ["腰线", "胯部余量", "面料垂感"]
        normalized["outfitScenario"] = normalize_text_list(normalized.get("outfitScenario", []))
        if not normalized["outfitScenario"]:
            normalized["outfitScenario"] = ["通勤", "日常", "约会"]
        normalized["movementSuggestions"] = normalize_text_list(normalized.get("movementSuggestions", []))
        if not normalized["movementSuggestions"]:
            normalized["movementSuggestions"] = ["转身展示侧面线条", "走动展示垂感"]
        normalized.setdefault("genderReuseDirection", "女装讲身材适配，男装讲版型和场景。")
        normalized["genderReuseDirection"] = sanitize_quality_text(str(normalized["genderReuseDirection"]))
    return normalized


def normalize_timeline(value: Any) -> list[dict[str, str]]:
    if not isinstance(value, list):
        return []
    timeline = []
    for item in value:
        if isinstance(item, dict):
            timeline.append(
                {
                    "timeRange": str(item.get("timeRange") or item.get("time") or ""),
                    "purpose": sanitize_quality_text(str(item.get("purpose") or "")),
                    "script": sanitize_quality_text(str(item.get("script") or item.get("content") or "")),
                    "visualSuggestion": sanitize_quality_text(str(item.get("visualSuggestion") or item.get("visual") or "")),
                }
            )
        elif item is not None:
            text = str(item)
            timeline.append(
                {
                    "timeRange": "",
                    "purpose": "内容节奏",
                    "script": text,
                    "visualSuggestion": text,
                }
            )
    return timeline


def normalize_text_list(value: Any) -> list[str]:
    if isinstance(value, list):
        return [item for item in (normalize_text(item) for item in value) if item]
    if isinstance(value, str):
        return [value]
    return []


def normalize_text(value: Any) -> str:
    if isinstance(value, str):
        return sanitize_quality_text(value)
    if isinstance(value, dict):
        text = value.get("text") or value.get("content") or value.get("title")
        if text:
            return sanitize_quality_text(str(text))
    return sanitize_quality_text(str(value)) if value is not None else ""


def source_type_label(source_type: SourceType) -> str:
    return {
        "video": "短视频",
        "article": "图文",
        "outfit": "服饰试穿",
        "review": "商品测评",
    }[source_type]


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


def get_viral_analysis_generator() -> ViralAnalysisGenerator:
    provider = os.getenv("AI_PROVIDER", "mock").lower()
    openai_api_key = os.getenv("OPENAI_API_KEY", "")
    openai_model = os.getenv("OPENAI_MODEL", "gpt-4.1-mini")
    deepseek_api_key = os.getenv("DEEPSEEK_API_KEY", "")
    deepseek_base_url = os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com")
    deepseek_model = os.getenv("DEEPSEEK_MODEL", "deepseek-chat")

    if provider == "deepseek":
        if not deepseek_api_key:
            return MockViralAnalysisGenerator(fallback_reason="missing_deepseek_api_key")
        return DeepSeekViralAnalysisGenerator(
            api_key=deepseek_api_key,
            base_url=deepseek_base_url,
            model=deepseek_model,
        )

    if provider == "openai":
        if not openai_api_key:
            return MockViralAnalysisGenerator(fallback_reason="missing_openai_api_key")
        return OpenAIViralAnalysisGenerator(api_key=openai_api_key, model=openai_model)

    return MockViralAnalysisGenerator()


def analysis_response_schema(source_type: SourceType) -> dict[str, Any]:
    properties: dict[str, Any] = {
        "score": {"type": "integer"},
        "conversionPotential": {"type": "string"},
        "contentType": {"type": "string"},
        "reusableDirection": {"type": "string"},
        "mainHooks": {"type": "array", "items": {"type": "string"}},
        "reusableTemplates": {"type": "array", "items": {"type": "string"}},
        "complianceTips": {"type": "array", "items": {"type": "string"}},
        "ctaAnalysis": {"type": "string"},
    }
    required = [
        "score",
        "conversionPotential",
        "contentType",
        "reusableDirection",
        "mainHooks",
        "reusableTemplates",
        "complianceTips",
        "ctaAnalysis",
    ]
    if source_type == "article":
        properties.update(
            {
                "coverTitleStructure": {"type": "string"},
                "pageStructure": {"type": "array", "items": {"type": "string"}},
                "titleFormula": {"type": "string"},
                "emotionPath": {"type": "string"},
            }
        )
        required.extend(["coverTitleStructure", "pageStructure", "titleFormula", "emotionPath"])
    else:
        properties.update(
            {
                "timeline": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "additionalProperties": False,
                        "properties": {
                            "timeRange": {"type": "string"},
                            "purpose": {"type": "string"},
                            "script": {"type": "string"},
                            "visualSuggestion": {"type": "string"},
                        },
                        "required": ["timeRange", "purpose", "script", "visualSuggestion"],
                    },
                },
                "hookAnalysis": {"type": "string"},
                "painPointAnalysis": {"type": "string"},
                "productShowcaseAnalysis": {"type": "string"},
                "shotSuggestions": {"type": "array", "items": {"type": "string"}},
                "subtitleStyle": {"type": "string"},
                "voiceoverStructure": {"type": "string"},
            }
        )
        required.extend(
            [
                "timeline",
                "hookAnalysis",
                "painPointAnalysis",
                "productShowcaseAnalysis",
                "shotSuggestions",
                "subtitleStyle",
                "voiceoverStructure",
            ]
        )
    if source_type == "outfit":
        properties.update(
            {
                "beforeAfterContrast": {"type": "string"},
                "bodyFitPoints": {"type": "array", "items": {"type": "string"}},
                "outfitScenario": {"type": "array", "items": {"type": "string"}},
                "movementSuggestions": {"type": "array", "items": {"type": "string"}},
                "genderReuseDirection": {"type": "string"},
            }
        )
        required.extend(
            [
                "beforeAfterContrast",
                "bodyFitPoints",
                "outfitScenario",
                "movementSuggestions",
                "genderReuseDirection",
            ]
        )

    return {
        "type": "object",
        "additionalProperties": False,
        "properties": {
            "analysis": {
                "type": "object",
                "additionalProperties": False,
                "properties": properties,
                "required": required,
            }
        },
        "required": ["analysis"],
    }

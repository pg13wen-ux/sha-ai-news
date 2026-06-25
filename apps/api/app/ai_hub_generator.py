import json
import os
import socket
import urllib.error
import urllib.request
from abc import ABC, abstractmethod
from typing import Any, Literal

from pydantic import BaseModel, Field

from app.quality_rules import FASHION_QUALITY_RULES, quality_rules, sanitize_quality_text


ProviderMode = Literal["mock", "ai", "fallback_mock"]


class AiHubPlanRequest(BaseModel):
    goal: str = Field(min_length=1, max_length=800)
    category: str = Field(default="", max_length=80)
    targetAudience: str = Field(default="", max_length=160)
    budgetRange: str = Field(default="", max_length=80)
    preferredContentType: str = Field(default="", max_length=80)


class RecommendedAction(BaseModel):
    title: str
    description: str
    targetPage: str
    actionType: str


class AiHubPlanResponse(BaseModel):
    summary: str
    productDirection: str
    contentPlan: str
    recommendedActions: list[RecommendedAction]
    riskTips: list[str]
    nextSteps: list[str]
    usage: dict[str, int | str]
    mode: ProviderMode
    provider: str
    model: str


class AiHubGenerator(ABC):
    @abstractmethod
    def plan(self, request: AiHubPlanRequest) -> AiHubPlanResponse:
        raise NotImplementedError


class MockAiHubGenerator(AiHubGenerator):
    def __init__(self, fallback_reason: str | None = None) -> None:
        self.fallback_reason = fallback_reason

    def plan(self, request: AiHubPlanRequest) -> AiHubPlanResponse:
        category = request.category or "目标类目"
        audience = request.targetAudience or "目标人群"
        content_type = request.preferredContentType or "图文/短视频"
        return AiHubPlanResponse(
            summary=f"围绕“{request.goal}”，先用选品判断确定商品方向，再生成{content_type}内容，并保留人工审核。",
            productDirection=f"优先选择适合{audience}、价格带清晰、卖点能被短内容快速解释的{category}商品。",
            contentPlan="今天建议先做 1 条爆款结构拆解、1 版内容工厂脚本、1 组 AI 图文提示词，再小范围发布测试。",
            recommendedActions=[
                RecommendedAction(
                    title="去选品中心",
                    description="先确认商品方向、价格带和内容适配度。",
                    targetPage="/product-research",
                    actionType="product_research",
                ),
                RecommendedAction(
                    title="去爆款拆解",
                    description="拆出 Hook、痛点、展示顺序和 CTA。",
                    targetPage="/viral-analysis",
                    actionType="viral_analysis",
                ),
                RecommendedAction(
                    title="去内容工厂",
                    description="把选品方向转成图文文案或短视频脚本。",
                    targetPage="/content-factory",
                    actionType="content_factory",
                ),
                RecommendedAction(
                    title="去AI提示词",
                    description="为图文封面和分页面生成视觉提示词。",
                    targetPage="/prompt-engine",
                    actionType="prompt_engine",
                ),
            ],
            riskTips=["不要直接搬运他人内容。", "不要编造销量、功效、材质或价格。", "发布前人工审核合规表达和商品信息。"],
            nextSteps=["确定一个主推商品方向。", "拆解 1 个参考案例。", "生成 1 套内容方案。", "复制结果后人工微调发布。"],
            usage=self._usage(),
            mode="fallback_mock" if self.fallback_reason else "mock",
            provider="mock",
            model="mock",
        )

    def _usage(self) -> dict[str, int | str]:
        usage: dict[str, int | str] = {
            "provider": "mock",
            "promptTokens": 0,
            "completionTokens": 0,
            "totalTokens": 0,
        }
        if self.fallback_reason:
            usage["fallbackReason"] = self.fallback_reason
        return usage


class DeepSeekAiHubGenerator(AiHubGenerator):
    def __init__(self, api_key: str, base_url: str, model: str) -> None:
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.model = model

    def plan(self, request: AiHubPlanRequest) -> AiHubPlanResponse:
        body = self._chat(build_plan_prompt(request))
        try:
            data = extract_json_payload(body)
            response = parse_plan_response(data)
        except (json.JSONDecodeError, TypeError, ValueError):
            return MockAiHubGenerator("deepseek_invalid_json").plan(request)
        usage = body.get("usage") or {}
        return response_with_meta(response, usage_payload("deepseek", self.model, usage), "ai", "deepseek", self.model)

    def _chat(self, prompt: str) -> dict[str, Any]:
        payload = json.dumps(
            {
                "model": self.model,
                "messages": [{"role": "system", "content": system_prompt()}, {"role": "user", "content": prompt}],
                "response_format": {"type": "json_object"},
                "temperature": 0.7,
            }
        ).encode("utf-8")
        request = urllib.request.Request(
            f"{self.base_url}/chat/completions",
            data=payload,
            headers={"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return json.loads(response.read().decode("utf-8"))
        except json.JSONDecodeError:
            raise ValueError("invalid_json") from None
        except Exception as exc:
            raise AiHubProviderError(fallback_reason_for_error("deepseek", exc)) from exc


class OpenAIAiHubGenerator(AiHubGenerator):
    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model

    def plan(self, request: AiHubPlanRequest) -> AiHubPlanResponse:
        body = self._responses(build_plan_prompt(request))
        try:
            data = extract_json_payload(body)
            response = parse_plan_response(data)
        except (json.JSONDecodeError, TypeError, ValueError):
            return MockAiHubGenerator("openai_invalid_json").plan(request)
        usage = body.get("usage") or {}
        return response_with_meta(response, usage_payload("openai", self.model, usage), "ai", "openai", self.model)

    def _responses(self, prompt: str) -> dict[str, Any]:
        payload = json.dumps({"model": self.model, "input": f"{system_prompt()}\n\n{prompt}"}).encode("utf-8")
        request = urllib.request.Request(
            "https://api.openai.com/v1/responses",
            data=payload,
            headers={"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return json.loads(response.read().decode("utf-8"))
        except json.JSONDecodeError:
            raise ValueError("invalid_json") from None
        except Exception as exc:
            raise AiHubProviderError(fallback_reason_for_error("openai", exc)) from exc


class AiHubProviderError(Exception):
    pass


class SafeAiHubGenerator(AiHubGenerator):
    def __init__(self, inner: AiHubGenerator, provider: str) -> None:
        self.inner = inner
        self.provider = provider

    def plan(self, request: AiHubPlanRequest) -> AiHubPlanResponse:
        try:
            return self.inner.plan(request)
        except AiHubProviderError as exc:
            return MockAiHubGenerator(str(exc) or f"{self.provider}_request_failed").plan(request)


def get_ai_hub_generator() -> AiHubGenerator:
    provider = os.getenv("AI_PROVIDER", "mock").lower()
    if provider == "deepseek":
        api_key = os.getenv("DEEPSEEK_API_KEY", "")
        if not api_key:
            return MockAiHubGenerator("missing_deepseek_api_key")
        return SafeAiHubGenerator(
            DeepSeekAiHubGenerator(
                api_key=api_key,
                base_url=os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com"),
                model=os.getenv("DEEPSEEK_MODEL", "deepseek-chat"),
            ),
            "deepseek",
        )
    if provider == "openai":
        api_key = os.getenv("OPENAI_API_KEY", "")
        if not api_key:
            return MockAiHubGenerator("missing_openai_api_key")
        return SafeAiHubGenerator(OpenAIAiHubGenerator(api_key=api_key, model=os.getenv("OPENAI_MODEL", "gpt-4.1-mini")), "openai")
    return MockAiHubGenerator()


def system_prompt() -> str:
    return (
        "你是抖音带货 AI 运营中枢，负责把选品、爆款拆解、内容生成、仿写、穿搭和提示词工具串联成执行方案。"
        "不要自动调用其它接口，不要编造真实抖音数据，不做复杂多轮 agent。输出中文 JSON，建议具体、合规、可执行。"
        "不要写精准触达、快速启动带货、爆款公式、限流、退货率等泛营销或无依据平台判断。"
        "推荐操作的 description 要写用户下一步具体填什么、看什么、生成什么。"
        f"{quality_rules(FASHION_QUALITY_RULES)}"
    )


def build_plan_prompt(request: AiHubPlanRequest) -> str:
    return (
        "任务：根据用户自然语言目标生成运营方案。JSON 格式："
        '{"summary":"","productDirection":"","contentPlan":"","recommendedActions":[{"title":"","description":"","targetPage":"","actionType":""}],'
        '"riskTips":[],"nextSteps":[]}。推荐操作只能指向这些页面：/product-research、/content-factory、/rewrite、'
        "/viral-analysis、/outfit-assistant、/prompt-engine、/feedback-lab。"
        "summary/contentPlan/nextSteps 不要写快速启动带货、精准触达、爆款公式；要写成今天可以执行的具体步骤。"
        f"\n{quality_rules(FASHION_QUALITY_RULES)}"
        f"\n目标：{request.goal}\n类目：{request.category}\n目标人群：{request.targetAudience}\n"
        f"预算/价格带：{request.budgetRange}\n偏好内容形式：{request.preferredContentType}"
    )


def parse_plan_response(data: dict[str, Any]) -> AiHubPlanResponse:
    return AiHubPlanResponse(
        summary=safe_text(data.get("summary"), "先明确商品方向，再生成内容并人工审核。"),
        productDirection=safe_text(data.get("productDirection"), "选择卖点清晰、适合短内容表达的商品。"),
        contentPlan=safe_text(data.get("contentPlan"), "先拆解参考案例，再生成图文或短视频脚本。"),
        recommendedActions=parse_actions(data.get("recommendedActions")),
        riskTips=safe_text_list(data.get("riskTips"), "发布前人工审核，不做虚假宣传。"),
        nextSteps=safe_text_list(data.get("nextSteps"), "进入内容工厂生成第一版内容。"),
        usage={"provider": "mock", "promptTokens": 0, "completionTokens": 0, "totalTokens": 0},
        mode="mock",
        provider="mock",
        model="mock",
    )


def parse_actions(value: Any) -> list[RecommendedAction]:
    if not isinstance(value, list):
        value = []
    actions = [RecommendedAction(**normalize_action(item)) for item in value if isinstance(item, dict)]
    if actions:
        return actions[:6]
    return MockAiHubGenerator().plan(AiHubPlanRequest(goal="生成运营方案")).recommendedActions


def normalize_action(item: dict[str, Any]) -> dict[str, str]:
    target_page = text(item.get("targetPage"), "/content-factory")
    allowed_pages = {
        "/product-research",
        "/content-factory",
        "/rewrite",
        "/viral-analysis",
        "/outfit-assistant",
        "/prompt-engine",
        "/feedback-lab",
    }
    if target_page not in allowed_pages:
        target_page = "/content-factory"
    return {
        "title": safe_text(item.get("title"), "去内容工厂"),
        "description": safe_text(item.get("description"), "生成第一版内容方案。"),
        "targetPage": target_page,
        "actionType": text(item.get("actionType"), "content_factory"),
    }


def response_with_meta(
    response: AiHubPlanResponse,
    usage: dict[str, int | str],
    mode: ProviderMode,
    provider: str,
    model: str,
) -> AiHubPlanResponse:
    response.usage = usage
    response.mode = mode
    response.provider = provider
    response.model = model
    return response


def extract_json_payload(body: dict[str, Any]) -> dict[str, Any]:
    if "summary" in body:
        return body
    choices = body.get("choices")
    if isinstance(choices, list) and choices:
        content = choices[0].get("message", {}).get("content")
        if isinstance(content, str):
            return json.loads(content)
    output_text = body.get("output_text")
    if isinstance(output_text, str):
        return json.loads(output_text)
    output = body.get("output")
    if isinstance(output, list):
        for item in output:
            for content in item.get("content", []):
                text_value = content.get("text")
                if isinstance(text_value, str):
                    return json.loads(text_value)
    raise ValueError("missing_payload")


def text(value: Any, fallback: str) -> str:
    return value.strip() if isinstance(value, str) and value.strip() else fallback


def safe_text(value: Any, fallback: str) -> str:
    return sanitize_quality_text(text(value, fallback))


def text_list(value: Any, fallback: str) -> list[str]:
    if isinstance(value, list):
        items = [item.strip() for item in value if isinstance(item, str) and item.strip()]
        if items:
            return items
    if isinstance(value, str) and value.strip():
        return [value.strip()]
    return [fallback]


def safe_text_list(value: Any, fallback: str) -> list[str]:
    return [sanitize_quality_text(item) for item in text_list(value, fallback)]


def usage_payload(provider: str, model: str, usage: dict[str, Any]) -> dict[str, int | str]:
    return {
        "provider": provider,
        "model": model,
        "promptTokens": usage.get("prompt_tokens") or usage.get("input_tokens") or 0,
        "completionTokens": usage.get("completion_tokens") or usage.get("output_tokens") or 0,
        "totalTokens": usage.get("total_tokens") or usage.get("totalTokens") or 0,
    }


def fallback_reason_for_error(provider: str, exc: Exception) -> str:
    if isinstance(exc, urllib.error.HTTPError):
        if exc.code in {401, 403}:
            return f"{provider}_config_error"
        if exc.code == 429:
            return f"{provider}_rate_limited"
        if exc.code >= 500:
            return f"{provider}_service_unavailable"
    if isinstance(exc, urllib.error.URLError):
        reason = getattr(exc, "reason", None)
        if isinstance(reason, (TimeoutError, socket.timeout)):
            return f"{provider}_timeout"
    return f"{provider}_request_failed"

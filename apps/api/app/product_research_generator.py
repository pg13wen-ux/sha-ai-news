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
ResearchCategory = Literal["女装", "男装", "美妆", "家居", "零食", "母婴"]


class ProductRecommendRequest(BaseModel):
    category: ResearchCategory
    shopPositioning: str = Field(min_length=1, max_length=160)
    targetAudience: str = Field(min_length=1, max_length=160)
    priceRange: str = Field(min_length=1, max_length=60)


class ProductAnalyzeRequest(BaseModel):
    source: str = Field(min_length=1, max_length=1600)


class ProductRecommendation(BaseModel):
    productName: str
    recommendationReason: str
    targetCustomers: str
    suggestedPriceRange: str
    contentDirection: str
    riskReminder: str


class ProductResearchAnalysis(BaseModel):
    coreSellingPoints: list[str]
    suitableAudience: str
    contentPlaybook: list[str]
    potentialHooks: list[str]
    differentiationAdvice: list[str]
    riskTips: list[str]


class ProductRecommendResponse(BaseModel):
    recommendations: list[ProductRecommendation]
    usage: dict[str, int | str]
    mode: ProviderMode
    provider: str
    model: str


class ProductAnalyzeResponse(BaseModel):
    analysis: ProductResearchAnalysis
    usage: dict[str, int | str]
    mode: ProviderMode
    provider: str
    model: str


class ProductResearchGenerator(ABC):
    @abstractmethod
    def recommend(self, request: ProductRecommendRequest) -> ProductRecommendResponse:
        raise NotImplementedError

    @abstractmethod
    def analyze(self, request: ProductAnalyzeRequest) -> ProductAnalyzeResponse:
        raise NotImplementedError


class MockProductResearchGenerator(ProductResearchGenerator):
    def __init__(self, fallback_reason: str | None = None) -> None:
        self.fallback_reason = fallback_reason

    def recommend(self, request: ProductRecommendRequest) -> ProductRecommendResponse:
        names_by_category = {
            "女装": ["高腰阔腿裤", "冰感防晒衣", "通勤短袖衬衫", "垂感半身裙", "轻薄针织开衫"],
            "男装": ["Clean Fit 短袖", "通勤轻薄夹克", "日系直筒裤", "基础款衬衫", "休闲乐福鞋"],
            "美妆": ["控油粉底液", "通勤伪素颜唇泥", "便携补妆粉饼", "清透防晒乳", "新手眉笔"],
            "家居": ["厨房收纳盒", "桌面理线器", "衣柜分层架", "浴室置物架", "小户型折叠凳"],
            "零食": ["低糖坚果包", "办公室饼干", "即食燕麦杯", "便携果干", "夜宵魔芋面"],
            "母婴": ["婴儿湿巾", "分龄辅食碗", "便携妈咪包", "儿童防滑袜", "宝宝安抚玩具"],
        }
        names = names_by_category.get(request.category, names_by_category["女装"])
        recommendations = [
            ProductRecommendation(
                productName=name,
                recommendationReason=f"适合{request.shopPositioning}定位，能用明确场景承接{request.targetAudience}的日常需求。",
                targetCustomers=request.targetAudience,
                suggestedPriceRange=request.priceRange,
                contentDirection=f"围绕痛点开场、真实使用场景和价格带对比，输出{request.category}种草图文或短视频。",
                riskReminder="避免夸大效果、编造销量和绝对化承诺，实际材质和规格以商品页为准。",
            )
            for name in names
        ]
        return ProductRecommendResponse(
            recommendations=recommendations,
            usage=self._usage(),
            mode="fallback_mock" if self.fallback_reason else "mock",
            provider="mock",
            model="mock",
        )

    def analyze(self, request: ProductAnalyzeRequest) -> ProductAnalyzeResponse:
        source = request.source[:80]
        return ProductAnalyzeResponse(
            analysis=ProductResearchAnalysis(
                coreSellingPoints=[f"围绕“{source}”提炼清晰卖点", "突出使用场景和人群匹配", "用真实体验降低决策成本"],
                suitableAudience="对价格敏感、需要明确场景理由的抖音用户",
                contentPlaybook=["3秒痛点开场", "展示商品细节或使用前后变化", "用人群和场景补充购买理由", "结尾做理性 CTA"],
                potentialHooks=["这类商品别只看价格", "适合这类人群先看这几个点", "同价位怎么选更稳"],
                differentiationAdvice=["避开同质化卖点，强调具体使用场景", "用人群细分做内容角度", "把风险和适配边界说清楚"],
                riskTips=["不直接搬运竞品话术", "不承诺无法验证的效果", "不使用绝对化宣传语"],
            ),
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


class DeepSeekProductResearchGenerator(ProductResearchGenerator):
    def __init__(self, api_key: str, base_url: str, model: str) -> None:
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.model = model

    def recommend(self, request: ProductRecommendRequest) -> ProductRecommendResponse:
        body = self._chat(build_recommend_prompt(request))
        try:
            items = parse_recommendations(body)
        except (KeyError, TypeError, ValueError):
            return MockProductResearchGenerator("deepseek_invalid_json").recommend(request)
        usage = body.get("usage") or {}
        return ProductRecommendResponse(
            recommendations=items,
            usage=usage_payload("deepseek", self.model, usage),
            mode="ai",
            provider="deepseek",
            model=self.model,
        )

    def analyze(self, request: ProductAnalyzeRequest) -> ProductAnalyzeResponse:
        body = self._chat(build_analyze_prompt(request))
        try:
            analysis = parse_analysis(body)
        except (KeyError, TypeError, ValueError):
            return MockProductResearchGenerator("deepseek_invalid_json").analyze(request)
        usage = body.get("usage") or {}
        return ProductAnalyzeResponse(
            analysis=analysis,
            usage=usage_payload("deepseek", self.model, usage),
            mode="ai",
            provider="deepseek",
            model=self.model,
        )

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
            raise ProductResearchProviderError(fallback_reason_for_error("deepseek", exc)) from exc


class OpenAIProductResearchGenerator(ProductResearchGenerator):
    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model

    def recommend(self, request: ProductRecommendRequest) -> ProductRecommendResponse:
        body = self._responses(build_recommend_prompt(request))
        try:
            items = parse_recommendations(body)
        except (KeyError, TypeError, ValueError):
            return MockProductResearchGenerator("openai_invalid_json").recommend(request)
        usage = body.get("usage") or {}
        return ProductRecommendResponse(
            recommendations=items,
            usage=usage_payload("openai", self.model, usage),
            mode="ai",
            provider="openai",
            model=self.model,
        )

    def analyze(self, request: ProductAnalyzeRequest) -> ProductAnalyzeResponse:
        body = self._responses(build_analyze_prompt(request))
        try:
            analysis = parse_analysis(body)
        except (KeyError, TypeError, ValueError):
            return MockProductResearchGenerator("openai_invalid_json").analyze(request)
        usage = body.get("usage") or {}
        return ProductAnalyzeResponse(
            analysis=analysis,
            usage=usage_payload("openai", self.model, usage),
            mode="ai",
            provider="openai",
            model=self.model,
        )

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
            raise ProductResearchProviderError(fallback_reason_for_error("openai", exc)) from exc


class ProductResearchProviderError(Exception):
    pass


def get_product_research_generator() -> ProductResearchGenerator:
    provider = os.getenv("AI_PROVIDER", "mock").lower()
    if provider == "deepseek":
        api_key = os.getenv("DEEPSEEK_API_KEY", "")
        if not api_key:
            return MockProductResearchGenerator("missing_deepseek_api_key")
        return SafeProductResearchGenerator(
            DeepSeekProductResearchGenerator(
                api_key=api_key,
                base_url=os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com"),
                model=os.getenv("DEEPSEEK_MODEL", "deepseek-chat"),
            ),
            "deepseek",
        )
    if provider == "openai":
        api_key = os.getenv("OPENAI_API_KEY", "")
        if not api_key:
            return MockProductResearchGenerator("missing_openai_api_key")
        return SafeProductResearchGenerator(
            OpenAIProductResearchGenerator(api_key=api_key, model=os.getenv("OPENAI_MODEL", "gpt-4.1-mini")),
            "openai",
        )
    return MockProductResearchGenerator()


class SafeProductResearchGenerator(ProductResearchGenerator):
    def __init__(self, inner: ProductResearchGenerator, provider: str) -> None:
        self.inner = inner
        self.provider = provider

    def recommend(self, request: ProductRecommendRequest) -> ProductRecommendResponse:
        try:
            return self.inner.recommend(request)
        except ProductResearchProviderError as exc:
            return MockProductResearchGenerator(str(exc) or f"{self.provider}_request_failed").recommend(request)

    def analyze(self, request: ProductAnalyzeRequest) -> ProductAnalyzeResponse:
        try:
            return self.inner.analyze(request)
        except ProductResearchProviderError as exc:
            return MockProductResearchGenerator(str(exc) or f"{self.provider}_request_failed").analyze(request)


def system_prompt() -> str:
    return (
        "你是抖音带货选品分析师，服务图文带货、短视频带货和服饰/美妆/家居等类目。"
        "只能基于用户提供的信息做商业判断，不接入外部数据，不编造销量、价格、品牌授权或平台榜单。"
        "输出中文 JSON，建议必须可执行，并包含风险提醒。禁止鼓励搬运、虚假宣传、绝对化承诺。"
        "每个选品建议必须给出一个具体内容开头、一个展示场景、一个适配人群和一个风险边界。"
        "不要只写适合通勤和日常、强调显瘦效果这类泛句。"
        f"{quality_rules(FASHION_QUALITY_RULES)}"
    )


def build_recommend_prompt(request: ProductRecommendRequest) -> str:
    return (
        "任务：生成至少 5 个选品建议。JSON 格式："
        '{"recommendations":[{"productName":"","recommendationReason":"","targetCustomers":"","'
        'suggestedPriceRange":"","contentDirection":"","riskReminder":""}]}。'
        "recommendationReason 要写清楚为什么适合店铺定位；contentDirection 必须像抖音选题，包含开头话术、画面和场景。"
        f"\n{quality_rules(FASHION_QUALITY_RULES)}"
        f"\n类目：{request.category}\n店铺定位：{request.shopPositioning}\n"
        f"目标人群：{request.targetAudience}\n价格带：{request.priceRange}"
    )


def build_analyze_prompt(request: ProductAnalyzeRequest) -> str:
    return (
        "任务：分析用户输入的抖音商品链接或商品描述文本。允许纯文本分析。JSON 格式："
        '{"analysis":{"coreSellingPoints":[],"suitableAudience":"","contentPlaybook":[],'
        '"potentialHooks":[],"differentiationAdvice":[],"riskTips":[]}}。'
        "contentPlaybook 要拆成可执行镜头/图文页，不要只写省时省力、突出空间利用这类总结。"
        f"\n{quality_rules(FASHION_QUALITY_RULES)}"
        f"\n输入：{request.source}"
    )


def parse_recommendations(body: dict[str, Any]) -> list[ProductRecommendation]:
    payload = extract_json_payload(body)
    items = payload.get("recommendations")
    if not isinstance(items, list) or not items:
        raise ValueError("missing_recommendations")
    return [ProductRecommendation(**normalize_recommendation(item)) for item in items[:8]]


def parse_analysis(body: dict[str, Any]) -> ProductResearchAnalysis:
    payload = extract_json_payload(body)
    analysis = payload.get("analysis")
    if not isinstance(analysis, dict):
        raise ValueError("missing_analysis")
    return ProductResearchAnalysis(**normalize_analysis(analysis))


def extract_json_payload(body: dict[str, Any]) -> dict[str, Any]:
    if "recommendations" in body or "analysis" in body:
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
                text = content.get("text")
                if isinstance(text, str):
                    return json.loads(text)
    raise ValueError("missing_payload")


def normalize_recommendation(item: Any) -> dict[str, str]:
    source = item if isinstance(item, dict) else {}
    return {
        "productName": safe_text(source.get("productName"), "未命名商品"),
        "recommendationReason": safe_text(source.get("recommendationReason"), "适合当前店铺定位和目标人群。"),
        "targetCustomers": safe_text(source.get("targetCustomers"), "目标人群"),
        "suggestedPriceRange": safe_text(source.get("suggestedPriceRange"), "参考输入价格带"),
        "contentDirection": safe_text(source.get("contentDirection"), "用场景痛点和真实展示做内容。"),
        "riskReminder": safe_text(source.get("riskReminder"), "避免夸大宣传，参数以商品页为准。"),
    }


def normalize_analysis(analysis: dict[str, Any]) -> dict[str, Any]:
    return {
        "coreSellingPoints": safe_text_list(analysis.get("coreSellingPoints"), "提炼核心卖点"),
        "suitableAudience": safe_text(analysis.get("suitableAudience"), "适合有明确场景需求的用户"),
        "contentPlaybook": safe_text_list(analysis.get("contentPlaybook"), "围绕痛点、场景、细节和 CTA 组织内容"),
        "potentialHooks": safe_text_list(analysis.get("potentialHooks"), "用人群痛点做开场"),
        "differentiationAdvice": safe_text_list(analysis.get("differentiationAdvice"), "突出差异化场景"),
        "riskTips": safe_text_list(analysis.get("riskTips"), "避免搬运和虚假宣传"),
    }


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

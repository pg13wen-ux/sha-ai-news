from app.ai_hub_generator import AiHubPlanRequest, build_plan_prompt
from app.content_generator import ContentGenerateRequest, DeepSeekContentGenerator
from app.outfit_generator import OutfitGenerateRequest, build_outfit_prompt
from app.product_research_generator import ProductRecommendRequest, build_recommend_prompt
from app.prompt_generator import PromptGenerateRequest, build_prompt_request
from app.quality_rules import sanitize_quality_text
from app.rewrite_generator import RewriteGenerateRequest, build_rewrite_prompt
from app.viral_analysis_generator import ViralAnalysisRequest, build_analysis_prompt


def test_content_prompt_contains_douyin_quality_rules() -> None:
    request = ContentGenerateRequest(
        productName="女装高腰阔腿裤",
        category="女装",
        sellingPoints="显腿长、遮胯、通勤日常都能穿",
        targetAudience="小个子女生、梨形身材女生",
        contentType="article",
        template="抖音图文",
        tone="种草",
        ctaStrength="中",
        count=1,
    )

    prompt = DeepSeekContentGenerator("key", "https://example.com", "model")._build_prompt(request)

    assert "像真实抖音带货博主说话" in prompt
    assert "小个子" in prompt
    assert "梨形" in prompt
    assert "面料垂感" in prompt
    assert "不要输出 undefined、null" in prompt


def test_rewrite_and_viral_prompts_emphasize_structure_not_copying() -> None:
    rewrite_request = RewriteGenerateRequest(
        originalTitle="爆款裤子图文",
        originalStructure="痛点开头-卖点解释-场景收尾",
        targetProduct="高腰阔腿裤",
        targetCategory="女装",
        targetAudience="小个子女生",
        rewriteMode="结构迁移",
        contentType="article",
        rewriteStrength="中",
        style="通勤",
        scene="上班",
        persona="穿搭博主",
    )
    viral_request = ViralAnalysisRequest(
        sourceType="video",
        sourceText="开头讲小个子穿裤子压身高，后面展示高腰线。",
        category="女装",
        targetUseCase="用于图文带货",
    )

    rewrite_prompt = build_rewrite_prompt(rewrite_request)
    viral_prompt = build_analysis_prompt(viral_request)

    assert "结构迁移" in rewrite_prompt
    assert "不能照搬的风险" in viral_prompt
    assert "开头钩子" in viral_prompt
    assert "转化节点" in viral_prompt


def test_prompt_engine_keeps_chinese_first_image_prompt_rule() -> None:
    request = PromptGenerateRequest(
        mode="reverse",
        category="女装",
        productName="高腰阔腿裤",
        imageDescription="办公室走廊里，小个子女生穿高腰裤显得利落。",
        referenceText="封面强调通勤显高。",
        outputCount=1,
    )

    prompt = build_prompt_request(request)

    assert "中文主描述 + 英文关键词补充" in prompt
    assert "不要整段纯英文" in prompt
    assert "pageStructure" in prompt
    assert "必须中文" in prompt
    assert "显高10cm" in prompt


def test_hub_product_and_outfit_prompts_share_quality_rules() -> None:
    hub_prompt = build_plan_prompt(
        AiHubPlanRequest(goal="做小个子女装带货", category="女装", targetAudience="小个子女生")
    )
    product_prompt = build_recommend_prompt(
        ProductRecommendRequest(
            category="女装",
            shopPositioning="小个子通勤女装",
            targetAudience="18-24 女生",
            priceRange="79-159",
        )
    )
    outfit_prompt = build_outfit_prompt(
        OutfitGenerateRequest(
            productName="高腰阔腿裤",
            category="女装",
            sellingPoints="显腿长、遮胯、面料有垂感",
            price="99",
            gender="女",
            heightRange="150-160",
            bodyType="梨形",
            style="通勤",
            scene="上班",
            generationMode="图文带货",
        )
    )

    for prompt in [hub_prompt, product_prompt, outfit_prompt]:
        assert "少用空话" in prompt
        assert "小个子" in prompt
        assert "Clean Fit" in prompt


def test_quality_sanitizer_replaces_reported_risky_phrases() -> None:
    text = "油皮亲妈！通勤8小时不脱妆，显高10cm，精准触达目标人群，快速启动带货。"

    sanitized = sanitize_quality_text(text)

    assert "油皮亲妈" not in sanitized
    assert "8小时不脱妆" not in sanitized
    assert "显高10cm" not in sanitized
    assert "精准触达" not in sanitized
    assert "快速启动带货" not in sanitized

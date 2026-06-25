QUALITY_SYSTEM_RULES = (
    "内容质量规则：中文优先，像真实抖音带货博主说话，少用空话，多写具体人群、痛点、场景、细节和选择理由。"
    "避免套话：这款产品非常适合、提升转化率、精准触达用户、打造爆款内容、快速启动带货、总结公式。"
    "避免不自然的强营销词：闭眼入、神裤、亲妈、必入、救命、天花板。"
    "不要输出 undefined、null、技术字段、Markdown 或解释性废话。"
    "不虚假承诺，不使用绝对化用语，不编造销量、材质、品牌授权、价格和平台数据。"
    "美妆不做医疗功效承诺；服饰不做身材羞辱表达。"
)

FASHION_QUALITY_RULES = (
    "服饰表达规则：女装优先写小个子、梨形、通勤、显瘦、遮胯、拉腿、面料垂感、上身比例和真实场景；"
    "男装优先写 Clean Fit、通勤、不油腻、显精神、Cityboy、日系、基础款搭配、版型和干净感。"
    "所有显高显瘦表达都要写成视觉建议或穿搭思路，不要写成绝对承诺。"
    "不要输出显高10cm、显瘦10斤、闭眼入、神裤等夸张承诺；可改成高腰线更利落、视觉上拉长比例、遮胯思路。"
)

VIRAL_ANALYSIS_QUALITY_RULES = (
    "爆款拆解必须落到开头钩子、情绪点、人群痛点、转化节点、可复用结构和不能照搬的风险。"
    "不要只总结内容，要指出为什么能让人停留、为什么会想点商品、哪一段不能直接复制。"
    "不要用促进转化、完成转化这类泛词；要写清楚用户在哪个画面开始相信、在哪个细节想点商品。"
)

PROMPT_ENGINE_QUALITY_RULES = (
    "AI提示词规则：imagePrompt 使用中文主描述 + 英文关键词补充，不要整段纯英文；"
    "pageStructure、visualAnalysis、visualStyle、composition、colorTone、shootingAngle、textLayout 必须中文。"
    "反推模式只做结构分析和提示词提炼，不鼓励照搬原图、品牌、明星或他人肖像。"
)

BEAUTY_QUALITY_RULES = (
    "美妆表达规则：不要承诺固定持妆时长、防水不脱妆、治疗改善、百分百控油或永久效果；"
    "不要用油皮亲妈、救命粉底等夸张话术。可以写成通勤妆面看起来更清爽、减少油光观感、建议结合肤质试用。"
)

RISKY_TEXT_REPLACEMENTS = {
    "油皮亲妈": "油皮通勤可以重点看看",
    "通勤8小时不脱妆": "通勤一天下来更关注出油和斑驳情况",
    "8小时不脱妆": "长时间通勤更关注出油和斑驳情况",
    "不脱妆": "不容易显得斑驳",
    "显高10cm": "视觉上拉长比例",
    "显瘦10斤": "视觉上更利落",
    "闭眼入": "先看细节再决定",
    "神裤": "高腰线裤型",
    "必入": "可以重点看看",
    "精准触达目标人群": "让目标人群一眼看懂适不适合自己",
    "精准触达": "让目标人群一眼看懂",
    "快速启动带货": "先做一组可发布内容测试",
    "打造爆款内容": "做出更容易被看懂的内容",
    "提升转化率": "降低用户理解成本",
}


def quality_rules(*extra_rules: str) -> str:
    rules = [QUALITY_SYSTEM_RULES, *extra_rules]
    return "\n".join(rule for rule in rules if rule)


def sanitize_quality_text(value: str) -> str:
    sanitized = value
    for source, target in RISKY_TEXT_REPLACEMENTS.items():
        sanitized = sanitized.replace(source, target)
    return sanitized

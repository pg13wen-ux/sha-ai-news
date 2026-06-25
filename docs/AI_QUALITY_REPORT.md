# AI 输出质量抽样评测报告

生成时间：2026/5/29 21:50:39

API：http://localhost:8000

评测账号：quality-eval-1780062601387@douhuo.local

说明：本报告由 `scripts/evaluate-ai-quality.mjs` 调用本地真实接口生成。脚本不做自动 AI 打分，表格中的判断项保留给人工复核。

## 汇总表

| 模块 | 样例 | 接口结果 | 输出摘要 | 是否像抖音 | 是否太AI | 是否有空话 | 是否有违规风险 | 评分 1-10 | 改进建议 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| AI中枢 | 小个子高腰阔腿裤 | ai / deepseek | 针对小个子女生和梨形身材女生，主推高腰阔腿裤，价格带79-159元，通过图文内容突出显高遮肉卖点，快速启动带货。 | 待人工判断 | 待人工判断 | 待人工判断 | 待人工判断 | 待评分 | 待填写 |
| 选品中心 | 梨形身材显瘦连衣裙 | ai / deepseek | 梨形身材友好，A字版型遮胯显瘦，高腰设计拉长比例，适合通勤和日常。 | 待人工判断 | 待人工判断 | 待人工判断 | 待人工判断 | 待评分 | 待填写 |
| 选品中心-竞品分析 | 厨房收纳盒 | ai / deepseek | 拍摄厨房杂乱对比：收纳前后效果展示；透明抽屉式拿取动作特写，强调省时省力；展示不同物品（调料包、保鲜袋、手套）的收纳场景；搭配小户型厨房全景，突出空间利用 | 待人工判断 | 待人工判断 | 待人工判断 | 待人工判断 | 待评分 | 待填写 |
| 内容工厂 | 控油粉底液 | ai / deepseek | 油皮亲妈！通勤8小时不脱妆的秘密 | 待人工判断 | 待人工判断 | 待人工判断 | 待人工判断 | 待评分 | 待填写 |
| AI仿写 | Clean Fit 白衬衫 | ai / deepseek | 白衬衫怎么穿出Clean Fit感 | 待人工判断 | 待人工判断 | 待人工判断 | 待人工判断 | 待评分 | 待填写 |
| 爆款拆解 | Cityboy 工装裤 | ai / deepseek | Cityboy 工装裤短视频：开头抛出问题（裤子颜色单一），展示搭配（白T、衬衫、夹克），强调版型（宽松不邋遢），结尾给出实用建议（裤长、鞋子搭配）。图文带货：用3-4张图展示不同搭配，配文案突出版型和搭配技巧。 | 待人工判断 | 待人工判断 | 待人工判断 | 待人工判断 | 待评分 | 待填写 |
| 搭配助手 | Cityboy 工装裤 | ai / deepseek | Cityboy 工装裤 + 卫衣叠穿，周末出门清爽不拖沓 | 待人工判断 | 待人工判断 | 待人工判断 | 待人工判断 | 待评分 | 待填写 |
| AI提示词 | 小个子高腰阔腿裤 | ai / deepseek | 小个子女生，通勤穿搭，高腰阔腿裤，遮胯显瘦，面料垂感，自然光，办公室走廊背景，clean background, natural lighting, cinematic composition | 待人工判断 | 待人工判断 | 待人工判断 | 待人工判断 | 待评分 | 待填写 |

## 原始输出抽样

### 1. AI中枢 - 小个子高腰阔腿裤

**接口**：`/api/ai-hub/plan`

**输入**

```json
{
  "goal": "我想做小个子女装带货，今天主推高腰阔腿裤，帮我规划从选品到内容发布",
  "category": "女装",
  "targetAudience": "小个子女生、梨形身材女生",
  "budgetRange": "79-159",
  "preferredContentType": "图文"
}
```

**输出原文截取**

```json
{
  "summary": "针对小个子女生和梨形身材女生，主推高腰阔腿裤，价格带79-159元，通过图文内容突出显高遮肉卖点，快速启动带货。",
  "productDirection": "高腰阔腿裤，重点强调高腰设计、垂顺面料、九分或拖地长度，适配小个子显高、梨形遮胯需求。",
  "contentPlan": "每日发布2-3条图文，主题包括：①一裤多穿（搭配不同上衣）；②梨形身材实测（遮胯效果）；③小个子对比（穿前穿后显高效果）；④面料细节特写。",
  "recommendedActions": [
    {
      "title": "选品调研",
      "description": "在类目女装下搜索高腰阔腿裤，筛选价格79-159元，关注小个子/梨形标签，分析竞品卖点与评价。",
      "targetPage": "/product-research",
      "actionType": "navigate"
    },
    {
      "title": "爆款内容拆解",
      "description": "分析近期高赞小个子穿搭图文，提取封面、标题、标签、文案结构。",
      "targetPage": "/viral-analysis",
      "actionType": "navigate"
    },
    {
      "title": "内容工厂创作",
      "description": "生成图文素材：高腰阔腿裤搭配方案，突出显高显瘦，加入身高体重参考。",
      "targetPage": "/content-factory",
      "actionType": "navigate"
    },
    {
      "title": "文案仿写优化",
      "description": "仿写爆款标题和文案，例如“小个子显高神裤！梨形身材闭眼入”。",
      "targetPage": "/rewrite",
      "actionType": "navigate"
    },
    {
      "title": "穿搭助手搭配",
      "description": "生成多套搭配组合（T恤、衬衫、针织衫），适配不同场景。",
      "targetPage": "/outfit-assistant",
      "actionType": "navigate"
    },
    {
      "title": "提示词工程",
      "description": "优化AI生成提示词，确保内容精准触达目标人群。",
      "targetPage": "/prompt-engine",
      "actionType": "navigate"
    }
  ],
  "riskTips": [
    "避免过度修图导致退货率高，使用真实买家秀对比。",
    "价格带79-159需保证质量，否则差评影响账号。",
    "图文内容避免搬运，原创度低会被限流。"
  ],
  "nextSteps": [
    "完成选品调研，确定3-5款核心产品。",
    "拆解10个爆款图文，总结公式。",
    "生成5组图文素材并发布测试。",
    "根据数据反馈优化内容方向。"
  ],
  "usage": {
    "provider": "deepseek",
    "model": "deepseek-chat",
    "promptTokens": 249,
    "completionTokens": 639,
    "totalTokens": 888
  },
  "mode": "ai",
  "provider": "deepseek",
  "model": "deepseek-chat"
}
```

**人工检查记录**

- 是否像抖音：待人工判断
- 是否太AI：待人工判断
- 是否有空话：待人工判断
- 是否有违规风险：待人工判断
- 评分 1-10：待评分
- 改进建议：待填写

### 2. 选品中心 - 梨形身材显瘦连衣裙

**接口**：`/api/product-research/recommend`

**输入**

```json
{
  "category": "女装",
  "shopPositioning": "梨形身材友好、通勤日常女装",
  "targetAudience": "22-32 岁上班族女生",
  "priceRange": "129-299"
}
```

**输出原文截取**

```json
{
  "recommendations": [
    {
      "productName": "高腰A字半身裙（中长款）",
      "recommendationReason": "梨形身材友好，A字版型遮胯显瘦，高腰设计拉长比例，适合通勤和日常。",
      "targetCustomers": "22-32岁梨形身材上班族女生",
      "suggestedPriceRange": "129-179元",
      "contentDirection": "搭配衬衫或针织衫，展示不同风格（通勤、休闲），强调显瘦效果。",
      "riskReminder": "注意面料易皱问题，建议选择抗皱材质；避免过度承诺显瘦效果。"
    },
    {
      "productName": "直筒微喇牛仔裤（高腰）",
      "recommendationReason": "直筒修饰腿型，微喇平衡梨形身材，高腰设计显高，百搭通勤单品。",
      "targetCustomers": "22-32岁追求时尚的梨形身材上班族",
      "suggestedPriceRange": "169-229元",
      "contentDirection": "搭配短上衣或T恤，突出腰部线条，展示日常穿搭场景。",
      "riskReminder": "注意弹性和尺码选择，避免紧身款暴露缺点；避免夸大修饰效果。"
    },
    {
      "productName": "V领收腰连衣裙（及膝）",
      "recommendationReason": "V领修饰脸型，收腰设计凸显腰线，裙长及膝遮大腿，适合梨形身材和通勤场合。",
      "targetCustomers": "22-32岁职场女性，需要得体又时尚的连衣裙",
      "suggestedPriceRange": "199-299元",
      "contentDirection": "搭配西装外套或单穿，展示职场和约会场景，强调优雅气质。",
      "riskReminder": "注意面料易透问题，建议内搭；避免绝对化承诺如'完美身材'。"
    },
    {
      "productName": "垂感阔腿裤（高腰）",
      "recommendationReason": "阔腿版型包容性强，垂感面料显瘦，高腰设计拉长腿部，适合梨形身材和日常通勤。",
      "targetCustomers": "22-32岁追求舒适与时尚的上班族女生",
      "suggestedPriceRange": "149-199元",
      "contentDirection": "搭配修身针织衫或衬衫，展示通勤和休闲穿搭，强调舒适与显瘦。",
      "riskReminder": "注意裤长和面料厚度，避免拖地或透光；避免夸大遮肉效果。"
    },
    {
      "productName": "法式方领泡泡袖上衣",
      "recommendationReason": "方领露出锁骨显瘦，泡泡袖平衡肩宽，适合梨形身材，搭配下装突出腰线，通勤日常皆可。",
      "targetCustomers": "22-32岁喜欢法式风格的梨形身材女生",
      "suggestedPriceRange": "129-179元",
      "contentDirection": "搭配高腰半身裙或牛仔裤，展示甜美与知性风格，强调法式氛围感。",
      "riskReminder": "注意泡泡袖可能显肩宽，建议试穿；避免虚假宣传如'显瘦10斤'。"
    }
  ],
  "usage": {
    "provider": "deepseek",
    "model": "deepseek-chat",
    "promptTokens": 193,
    "completionTokens": 733,
    "totalTokens": 926
  },
  "mode": "ai",
  "provider": "deepseek",
  "model": "deepseek-chat"
}
```

**人工检查记录**

- 是否像抖音：待人工判断
- 是否太AI：待人工判断
- 是否有空话：待人工判断
- 是否有违规风险：待人工判断
- 评分 1-10：待评分
- 改进建议：待填写

### 3. 选品中心-竞品分析 - 厨房收纳盒

**接口**：`/api/product-research/analyze`

**输入**

```json
{
  "source": "厨房收纳盒，透明可视，适合小户型厨房。可放调料包、保鲜袋、一次性手套，抽屉式拿取，想做抖音图文带货。"
}
```

**输出原文截取**

```json
{
  "analysis": {
    "coreSellingPoints": [
      "透明可视，方便查找",
      "抽屉式拿取，节省空间",
      "适合小户型厨房收纳",
      "多用途：调料包、保鲜袋、一次性手套等"
    ],
    "suitableAudience": "小户型家庭、租房族、收纳爱好者、注重厨房整洁的人群",
    "contentPlaybook": [
      "拍摄厨房杂乱对比：收纳前后效果展示",
      "透明抽屉式拿取动作特写，强调省时省力",
      "展示不同物品（调料包、保鲜袋、手套）的收纳场景",
      "搭配小户型厨房全景，突出空间利用"
    ],
    "potentialHooks": [
      "厨房乱成狗？这个收纳盒拯救你！",
      "小户型必备！我家厨房的秘密武器",
      "透明抽屉式收纳，拿取方便到哭"
    ],
    "differentiationAdvice": [
      "强调透明可视与抽屉式的组合优势（比普通盒子更易找）",
      "对比传统收纳盒，突出节省空间和防尘",
      "可搭配其他同类产品做组合推荐"
    ],
    "riskTips": [
      "避免虚假宣传尺寸或容量，需实际测量",
      "勿承诺绝对防潮或承重，需测试后说明",
      "避免使用“最”、“第一”等绝对化用语",
      "注意图文版权，图片需原创或获授权"
    ]
  },
  "usage": {
    "provider": "deepseek",
    "model": "deepseek-chat",
    "promptTokens": 198,
    "completionTokens": 309,
    "totalTokens": 507
  },
  "mode": "ai",
  "provider": "deepseek",
  "model": "deepseek-chat"
}
```

**人工检查记录**

- 是否像抖音：待人工判断
- 是否太AI：待人工判断
- 是否有空话：待人工判断
- 是否有违规风险：待人工判断
- 评分 1-10：待评分
- 改进建议：待填写

### 4. 内容工厂 - 控油粉底液

**接口**：`/api/content/generate`

**输入**

```json
{
  "productName": "控油粉底液",
  "category": "美妆",
  "sellingPoints": "妆面清爽、适合通勤、减少油光观感",
  "targetAudience": "油皮女生、上班族、夏天容易脱妆的人",
  "contentType": "article",
  "template": "抖音图文",
  "tone": "种草",
  "ctaStrength": "中",
  "count": 1
}
```

**输出原文截取**

```json
{
  "generatedItems": [
    {
      "id": "1",
      "title": "油皮亲妈！通勤8小时不脱妆的秘密",
      "contentType": "article",
      "template": "抖音图文",
      "tone": "种草",
      "ctaStrength": "中",
      "coverTitle": "油皮通勤粉底液实测",
      "pages": [
        "早上化好妆，下午就油光满面？试试这款控油粉底液！",
        "质地轻薄，一抹推开，妆面瞬间哑光。",
        "通勤8小时后，只有鼻翼微微出油，整体依然清爽。",
        "夏天再也不怕脱妆啦！油皮姐妹放心冲～"
      ],
      "cta": "戳左下角，get同款清爽底妆～",
      "complianceTips": [
        "未提及销量、认证、价格、医疗功效，无绝对化用语"
      ]
    }
  ],
  "usage": {
    "provider": "deepseek",
    "model": "deepseek-chat",
    "promptTokens": 215,
    "completionTokens": 263,
    "totalTokens": 478
  },
  "mode": "ai"
}
```

**人工检查记录**

- 是否像抖音：待人工判断
- 是否太AI：待人工判断
- 是否有空话：待人工判断
- 是否有违规风险：待人工判断
- 评分 1-10：待评分
- 改进建议：待填写

### 5. AI仿写 - Clean Fit 白衬衫

**接口**：`/api/rewrite/generate`

**输入**

```json
{
  "originalTitle": "普通衬衫怎么穿出干净感",
  "originalStructure": "开头指出男生穿衬衫容易显油腻，再拆版型、颜色、搭配裤子，最后提醒看尺码和细节。",
  "targetProduct": "Clean Fit 白衬衫",
  "targetCategory": "男装",
  "targetAudience": "上班族男生、想穿得干净利落的人",
  "rewriteMode": "保留结构，替换商品和场景",
  "contentType": "video",
  "rewriteStrength": "中",
  "style": "Clean Fit",
  "scene": "通勤上班",
  "persona": "男装穿搭博主"
}
```

**输出原文截取**

```json
{
  "generatedItems": [
    {
      "title": "白衬衫怎么穿出Clean Fit感",
      "hook": "为什么别人穿白衬衫干净利落，你穿却像中介？",
      "shots": [
        "博主穿着普通白衬衫，显得臃肿",
        "切换Clean Fit白衬衫，版型合身，肩线利落",
        "展示面料细节：珠地棉，挺括不软塌",
        "搭配卡其裤，全身浅色系",
        "对比：旧衬衫vs新衬衫的领口、袖口",
        "展示尺码标签，建议选合身不紧身"
      ],
      "voiceover": "想穿出干净感，记住三点：版型、面料、搭配。这件白衬衫是微落肩设计，不会显肩宽；珠地面料有筋骨，不容易皱；下身配一条卡其裤，整体色调统一，通勤上班很清爽。最后看尺码，肩宽和胸围要合适，别太紧。",
      "subtitles": [
        "版型：微落肩",
        "面料：珠地棉",
        "搭配：卡其裤",
        "尺码：合身不紧"
      ],
      "cta": "左下角有同款Clean Fit白衬衫，适合日常通勤。",
      "differences": [
        "版型更利落",
        "面料不易皱",
        "搭配更简约"
      ],
      "complianceTips": [
        "避免使用“最好”、“第一”等绝对化用语",
        "不虚构销量或价格",
        "不暗示有医疗功效",
        "不贬低其他品牌"
      ]
    }
  ],
  "usage": {
    "provider": "deepseek",
    "model": "deepseek-chat",
    "promptTokens": 353,
    "completionTokens": 367,
    "totalTokens": 720
  },
  "mode": "ai",
  "provider": "deepseek",
  "model": "deepseek-chat"
}
```

**人工检查记录**

- 是否像抖音：待人工判断
- 是否太AI：待人工判断
- 是否有空话：待人工判断
- 是否有违规风险：待人工判断
- 评分 1-10：待评分
- 改进建议：待填写

### 6. 爆款拆解 - Cityboy 工装裤

**接口**：`/api/viral-analysis/analyze`

**输入**

```json
{
  "sourceType": "video",
  "sourceText": "开头说男生裤子别只买黑色，接着展示工装裤搭白T、衬衫和夹克，强调宽松但不邋遢，最后提醒看裤长和鞋子搭配。",
  "sourceUrl": "",
  "category": "男装",
  "targetUseCase": "拆解成 Cityboy 工装裤短视频和图文带货结构"
}
```

**输出原文截取**

```json
{
  "analysis": {
    "score": 85,
    "conversionPotential": "高。解决男生裤装搭配痛点，展示多种搭配场景，促进购买决策。",
    "contentType": "video",
    "reusableDirection": "Cityboy 工装裤短视频：开头抛出问题（裤子颜色单一），展示搭配（白T、衬衫、夹克），强调版型（宽松不邋遢），结尾给出实用建议（裤长、鞋子搭配）。图文带货：用3-4张图展示不同搭配，配文案突出版型和搭配技巧。",
    "mainHooks": [
      "打破常规认知：男生裤子别只买黑色",
      "解决痛点：宽松但不邋遢"
    ],
    "reusableTemplates": [
      "开头：否定常见选择+提出新方案",
      "中间：多场景搭配展示+强调核心卖点",
      "结尾：实用建议+引导购买"
    ],
    "complianceTips": [
      "禁止使用绝对化用语如“最好”“唯一”",
      "禁止虚假宣传如“显瘦10斤”",
      "描述版型需客观，避免夸大",
      "搭配建议需真实可操作"
    ],
    "timeline": [
      {
        "timeRange": "0-3秒",
        "purpose": "吸引注意力，打破常规",
        "script": "男生裤子别只买黑色，试试这款工装裤",
        "visualSuggestion": "画面展示黑色裤子与工装裤对比，突出工装裤颜色或质感"
      },
      {
        "timeRange": "3-10秒",
        "purpose": "展示搭配方案，激发购买欲望",
        "script": "搭配白T清爽，配衬衫有层次，搭夹克帅气",
        "visualSuggestion": "快速切换三个穿搭场景：白T+工装裤、衬衫+工装裤、夹克+工装裤，每个场景停留2秒"
      },
      {
        "timeRange": "10-15秒",
        "purpose": "强调核心卖点，打消顾虑",
        "script": "宽松但不邋遢，版型很重要",
        "visualSuggestion": "特写裤子的版型细节，如宽松度、裤腿设计，对比宽松与邋遢的差异"
      },
      {
        "timeRange": "15-20秒",
        "purpose": "提供实用建议，促进转化",
        "script": "注意裤长和鞋子搭配，选对尺码更出彩",
        "visualSuggestion": "展示不同裤长效果，以及搭配不同鞋子（运动鞋、靴子）的对比"
      },
      {
        "timeRange": "20-25秒",
        "purpose": "引导行动，完成转化",
        "script": "点击下方链接，解锁你的Cityboy穿搭",
        "visualSuggestion": "画面出现购物车图标，或模特展示完整穿搭，字幕引导点击"
      }
    ],
    "hookAnalysis": "开头直接否定常见选择（只买黑色），制造认知冲突，引发好奇。",
    "painPointAnalysis": "男生裤子选择单一，担心宽松显邋遢，搭配困难。",
    "productShowcaseAnalysis": "通过多场景搭配展示工装裤的百搭性，强调版型优势，并用细节特写增强信任。",
    "ctaAnalysis": "结尾直接引导点击链接，配合实用建议增加价值感，降低决策门槛。",
    "shotSuggestions": [
      "开头：正面全身镜头，对比黑色裤与工装裤",
      "搭配展示：中景全身，每个搭配停留2-3秒",
      "版型细节：特写大腿、裤脚、腰部",
      "鞋子搭配：低角度镜头展示鞋子与裤子衔接"
    ],
    "subtitleStyle": "白底黑字，加粗，位于画面下方三分之一处，关键信息（如“宽松不邋遢”）可放大或变色。",
    "voiceoverStructure": "开头语速稍快，制造紧迫感；中间平稳，突出产品；结尾语速放缓，强调建议。"
  },
  "usage": {
    "provider": "deepseek",
    "model": "deepseek-chat",
    "promptTokens": 322,
    "completionTokens": 897,
    "totalTokens": 1219
  },
  "mode": "ai",
  "provider": "deepseek",
  "model": "deepseek-chat"
}
```

**人工检查记录**

- 是否像抖音：待人工判断
- 是否太AI：待人工判断
- 是否有空话：待人工判断
- 是否有违规风险：待人工判断
- 评分 1-10：待评分
- 改进建议：待填写

### 7. 搭配助手 - Cityboy 工装裤

**接口**：`/api/outfit/generate`

**输入**

```json
{
  "productName": "Cityboy 工装裤",
  "category": "男装",
  "sellingPoints": "裤型宽松但不拖沓，适合日常和通勤，口袋设计有层次",
  "price": "159",
  "gender": "男",
  "heightRange": "170-180",
  "bodyType": "普通身材、腿型不直",
  "style": "Cityboy",
  "scene": "周末出门、轻通勤",
  "generationMode": "短视频带货"
}
```

**输出原文截取**

```json
{
  "outfits": [
    {
      "title": "Cityboy 工装裤 + 卫衣叠穿，周末出门清爽不拖沓",
      "coreItem": "Cityboy 工装裤",
      "recommendedItems": [
        "白色宽松短袖T恤",
        "浅灰色连帽卫衣",
        "白色中筒袜",
        "复古跑鞋或板鞋"
      ],
      "targetPeople": "170-180cm，普通身材，腿型不直的男生，追求日常休闲与轻通勤兼顾",
      "scenario": "周末出门、轻通勤",
      "outfitReason": "工装裤宽松剪裁修饰腿型，搭配卫衣叠穿增加层次感，整体干净利落，符合Cityboy风格",
      "sellingPoints": "裤型宽松但不拖沓，修饰腿型 / 多口袋设计增加层次感 / 适合日常和轻通勤",
      "articleCoverText": "Cityboy 工装裤怎么穿才不压身高？这套搭配直接抄",
      "videoHook": "腿型不直、怕穿工装裤显矮？这条裤子帮你搞定",
      "cta": "点击下方链接，试穿同款工装裤",
      "complianceTips": [
        "不承诺瘦腿效果，仅修饰腿型；不虚构材质或销量"
      ]
    }
  ],
  "fitAdvice": {
    "fit": "选择合身或微宽松版型，腰围合适，裤长盖住鞋面一半即可，避免堆积",
    "length": "裤长约105-110cm（170-180cm身高），或根据个人腿长选择九分/标准长度",
    "color": "推荐军绿、黑色、卡其色，百搭且不易出错",
    "avoidTips": [
      "避免过于紧身或裤长过长拖地；避免搭配过长的上衣盖住口袋设计"
    ]
  },
  "usage": {
    "provider": "deepseek",
    "model": "deepseek-chat",
    "promptTokens": 315,
    "completionTokens": 421,
    "totalTokens": 736
  },
  "mode": "ai",
  "provider": "deepseek",
  "model": "deepseek-chat"
}
```

**人工检查记录**

- 是否像抖音：待人工判断
- 是否太AI：待人工判断
- 是否有空话：待人工判断
- 是否有违规风险：待人工判断
- 评分 1-10：待评分
- 改进建议：待填写

### 8. AI提示词 - 小个子高腰阔腿裤

**接口**：`/api/prompts/generate`

**输入**

```json
{
  "mode": "generate",
  "category": "女装",
  "productName": "小个子高腰阔腿裤",
  "sellingPoints": "高腰线、遮胯、面料有垂感、通勤日常都能穿",
  "targetAudience": "小个子女生、梨形身材女生",
  "visualStyle": "干净通勤、真实试穿",
  "scene": "办公室走廊、通勤路上",
  "imageDescription": "",
  "referenceText": "",
  "outputCount": 1
}
```

**输出原文截取**

```json
{
  "prompts": [
    {
      "title": "小个子高腰阔腿裤通勤穿搭",
      "imagePrompt": "小个子女生，通勤穿搭，高腰阔腿裤，遮胯显瘦，面料垂感，自然光，办公室走廊背景，clean background, natural lighting, cinematic composition",
      "negativePrompt": "deformed, blurry, low quality, distorted, extra limbs, bad anatomy, watermark, text, logo, messy, cluttered",
      "coverText": "小个子必入！高腰阔腿裤显高10cm",
      "pageStructure": [
        "第一页：封面图，突出裤子版型和垂感；第二页：侧面展示遮胯效果；第三页：坐姿展示不紧绷；第四页：搭配不同上衣的对比；第五页：用户评价和尺码建议"
      ],
      "styleKeywords": [
        "干净通勤、真实试穿、自然光、简约背景"
      ],
      "shootingAngle": "平视角度、轻微仰拍（显腿长）",
      "composition": "居中构图，模特站立或行走，突出裤子线条",
      "colorTone": "低饱和度暖色调，自然肤色",
      "visualAnalysis": {
        "visualStyle": "干净通勤、真实试穿、自然光、简约背景",
        "composition": "居中构图，模特站立或行走，突出裤子线条",
        "colorTone": "低饱和度暖色调，自然肤色",
        "shootingAngle": "平视角度、轻微仰拍（显腿长）",
        "textLayout": "封面文字放在上方或侧边留白区，避免遮挡商品主体。"
      },
      "suitableFor": "小个子女生、梨形身材、通勤日常穿搭",
      "complianceTips": [
        "避免使用‘最’等绝对化用语；不对比其他品牌；不承诺具体增高效果；模特需有真实身材感"
      ]
    }
  ],
  "usage": {
    "provider": "deepseek",
    "model": "deepseek-chat",
    "promptTokens": 450,
    "completionTokens": 313,
    "totalTokens": 763
  },
  "mode": "ai",
  "provider": "deepseek",
  "model": "deepseek-chat"
}
```

**人工检查记录**

- 是否像抖音：待人工判断
- 是否太AI：待人工判断
- 是否有空话：待人工判断
- 是否有违规风险：待人工判断
- 评分 1-10：待评分
- 改进建议：待填写


## 需要人工重点检查

- 开头是否像真实抖音博主，而不是通用营销文案。
- 是否出现“提升转化率”“精准触达用户”“打造爆款内容”等空话。
- 服饰内容是否写到了身材、版型、场景、材质观感和搭配细节。
- 美妆内容是否避免医疗功效、绝对承诺和夸大前后对比。
- 爆款拆解是否真的拆出 Hook、情绪点、人群痛点、转化节点和不可照搬风险。
- AI提示词是否是中文主描述 + 英文关键词补充，分页结构是否中文。

## 第一轮优化记录

更新时间：2026-05-29

基于本轮真实 DeepSeek 输出，发现以下问题：

- AI中枢出现“快速启动带货”“精准触达目标人群”“爆款公式”等偏运营黑话，缺少足够具体的下一步执行细节。
- 内容工厂美妆样例出现“油皮亲妈”“通勤8小时不脱妆”，存在夸张口语和固定持妆时长承诺风险。
- AI仿写标题“白衬衫怎么穿出Clean Fit感”偏泛，痛点和场景不够强。
- 爆款拆解有结构，但部分字段仍偏总结，需进一步解释为什么停留、为什么想点商品、哪段不能照搬。
- AI提示词封面文案出现“显高10cm”，属于量化效果承诺风险。
- 选品中心服饰建议基本可用，但“显瘦”“适合通勤日常”仍需要更多场景化表达和风险边界。

已做第一轮修正：

- 新增统一质量规则：禁止“提升转化率、精准触达、打造爆款内容、快速启动带货、闭眼入、神裤、亲妈、必入”等表达。
- 新增美妆专项规则：禁止固定持妆时长、防水不脱妆、治疗改善、百分百控油等承诺，改为“减少油光观感”“通勤妆面看起来更清爽”等克制表达。
- 新增服饰专项规则：显高显瘦必须写成视觉建议或穿搭思路，不输出“显高10cm”“显瘦10斤”等量化承诺。
- 强化 AI中枢 prompt：推荐操作要写具体下一步，不写“精准触达”“爆款公式”“限流”等无依据平台判断。
- 强化选品中心 prompt：每个建议必须包含具体内容开头、展示场景、适配人群和风险边界。
- 强化内容工厂 prompt 和归一化：对“油皮亲妈”“8小时不脱妆”等高风险词做兜底替换。
- 强化 AI仿写 prompt：标题和 hook 必须带具体人群、痛点或场景。
- 强化爆款拆解 prompt 和归一化：避免“促进转化/完成转化”泛词，要求写清用户心理和不可照搬风险。
- 强化搭配助手 prompt：要求写清上衣/鞋包组合、适合人群、搭配理由和不适合场景。
- 强化 AI提示词 prompt 和归一化：coverText 不输出量化显高显瘦承诺，保留中文主描述 + 英文关键词格式。

仍需人工复查：

- DeepSeek 是否仍会绕开规则生成“亲妈”“必入”“显高10cm”等词。
- 美妆内容是否还有隐性持妆、遮瑕、控油效果承诺。
- 服饰内容是否足够像真人试穿经验，而不是参数清单。
- 爆款拆解是否从“总结结构”进一步变成“可复用拍摄/文案动作”。

import { SourceType } from "@prisma/client";

export type FeedSource = {
  id: string;
  name: string;
  url: string;
  type: SourceType;
  categoryHint: string;
  isTrusted: boolean;
};

export const feedSources: FeedSource[] = [
  {
    id: "openai-news",
    name: "OpenAI News",
    url: "https://openai.com/news/rss.xml",
    type: SourceType.RSS,
    categoryHint: "AI行业新闻",
    isTrusted: true
  },
  {
    id: "venturebeat-ai",
    name: "VentureBeat AI",
    url: "https://venturebeat.com/category/ai/feed",
    type: SourceType.RSS,
    categoryHint: "AI商业化",
    isTrusted: true
  },
  {
    id: "google-ai",
    name: "Google AI Blog",
    url: "https://blog.google/technology/ai/rss/",
    type: SourceType.RSS,
    categoryHint: "AI行业新闻",
    isTrusted: true
  },
  {
    id: "techcrunch-ai",
    name: "TechCrunch AI",
    url: "https://techcrunch.com/category/artificial-intelligence/feed/",
    type: SourceType.RSS,
    categoryHint: "AI工具",
    isTrusted: true
  },
  {
    id: "the-verge-ai",
    name: "The Verge AI",
    url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
    type: SourceType.RSS,
    categoryHint: "AI商业化",
    isTrusted: true
  },
  {
    id: "practical-ecommerce",
    name: "Practical Ecommerce",
    url: "https://www.practicalecommerce.com/feed",
    type: SourceType.RSS,
    categoryHint: "AI电商",
    isTrusted: true
  },
  {
    id: "ecommercebytes",
    name: "EcommerceBytes",
    url: "https://www.ecommercebytes.com/feed/",
    type: SourceType.RSS,
    categoryHint: "跨境电商",
    isTrusted: true
  },
  {
    id: "shopify-changelog",
    name: "Shopify Changelog",
    url: "https://changelog.shopify.com/feed",
    type: SourceType.RSS,
    categoryHint: "平台规则",
    isTrusted: true
  },
  {
    id: "aws-news",
    name: "Amazon AWS News",
    url: "https://aws.amazon.com/blogs/aws/feed/",
    type: SourceType.RSS,
    categoryHint: "平台规则",
    isTrusted: true
  },
  {
    id: "meta-newsroom",
    name: "Meta Newsroom",
    url: "https://about.fb.com/news/feed/",
    type: SourceType.RSS,
    categoryHint: "平台规则",
    isTrusted: true
  },
  {
    id: "retail-dive",
    name: "Retail Dive",
    url: "https://www.retaildive.com/feeds/news/",
    type: SourceType.RSS,
    categoryHint: "AI电商",
    isTrusted: true
  },
  {
    id: "social-media-today",
    name: "Social Media Today",
    url: "https://www.socialmediatoday.com/feeds/news/",
    type: SourceType.RSS,
    categoryHint: "AI短视频带货",
    isTrusted: true
  },
  {
    id: "36kr-article",
    name: "36氪",
    url: "https://36kr.com/feed-article",
    type: SourceType.RSS,
    categoryHint: "AI商业化",
    isTrusted: true
  },
  {
    id: "qbitai",
    name: "量子位",
    url: "https://www.qbitai.com/feed",
    type: SourceType.RSS,
    categoryHint: "AI行业新闻",
    isTrusted: true
  },
  {
    id: "leiphone",
    name: "雷峰网",
    url: "https://www.leiphone.com/feed",
    type: SourceType.RSS,
    categoryHint: "AI行业新闻",
    isTrusted: true
  },
  {
    id: "geekpark",
    name: "极客公园",
    url: "https://www.geekpark.net/rss",
    type: SourceType.RSS,
    categoryHint: "AI商业化",
    isTrusted: true
  },
  {
    id: "sspai",
    name: "少数派",
    url: "https://sspai.com/feed",
    type: SourceType.RSS,
    categoryHint: "AI工具",
    isTrusted: true
  },
  {
    id: "tmtpost",
    name: "钛媒体",
    url: "https://www.tmtpost.com/rss",
    type: SourceType.RSS,
    categoryHint: "AI商业化",
    isTrusted: true
  },
  {
    id: "readhub",
    name: "Readhub",
    url: "https://readhub.cn/rss",
    type: SourceType.RSS,
    categoryHint: "AI行业新闻",
    isTrusted: true
  },
  {
    id: "52by",
    name: "邦阅网",
    url: "https://www.52by.com/feed",
    type: SourceType.RSS,
    categoryHint: "跨境电商",
    isTrusted: true
  }
];

export function getEnabledFeedSources() {
  const disabledIds = new Set(
    (process.env.DISABLED_FEED_SOURCES || "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean)
  );
  const enabledOnly = new Set(
    (process.env.ENABLED_FEED_SOURCES || "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean)
  );

  return feedSources.filter((source) => {
    if (disabledIds.has(source.id)) {
      return false;
    }

    if (enabledOnly.size > 0) {
      return enabledOnly.has(source.id);
    }

    return true;
  });
}

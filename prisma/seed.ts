import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const categories = [
  {
    name: "AI行业新闻",
    slug: "ai-industry-news",
    description: "AI 行业动态、公司进展与重大事件。",
    sortOrder: 10
  },
  {
    name: "AI工具",
    slug: "ai-tools",
    description: "可用于内容、电商、营销和运营的 AI 工具。",
    sortOrder: 20
  },
  {
    name: "AI电商",
    slug: "ai-ecommerce",
    description: "AI 在电商选品、运营、投放和转化中的应用。",
    sortOrder: 30
  },
  {
    name: "AI直播带货",
    slug: "ai-live-commerce",
    description: "AI 主播、直播间运营和直播带货玩法。",
    sortOrder: 40
  },
  {
    name: "AI短视频带货",
    slug: "ai-short-video-commerce",
    description: "AI 短视频内容生产、投放和带货案例。",
    sortOrder: 50
  },
  {
    name: "跨境电商",
    slug: "cross-border-ecommerce",
    description: "跨境平台、独立站、物流、支付与增长动态。",
    sortOrder: 60
  },
  {
    name: "平台规则",
    slug: "platform-rules",
    description: "TikTok Shop、Amazon、Shopify、Meta 等平台政策变化。",
    sortOrder: 70
  },
  {
    name: "案例分析",
    slug: "case-studies",
    description: "AI 商业化、AI 带货和电商增长案例拆解。",
    sortOrder: 80
  }
];

async function main() {
  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: category,
      create: category
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });

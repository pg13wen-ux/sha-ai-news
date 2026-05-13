import type { MetadataRoute } from "next";
import { articleHref, getPublishedArticles } from "@/lib/articles";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const articles = await getPublishedArticles({}, 1000);

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1
    },
    {
      url: `${baseUrl}/articles`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9
    },
    ...articles.map((article) => ({
      url: `${baseUrl}${articleHref(article)}`,
      lastModified: article.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7
    }))
  ];
}

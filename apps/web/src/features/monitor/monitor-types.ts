export type MonitorTarget = {
  id: string;
  userId: string;
  type: "author" | "product";
  targetId: string;
  name: string | null;
  avatar: string | null;
  frequency: number;
  isActive: boolean;
  lastCrawledAt: string | null;
  createdAt: string;
};

export type AuthorSnapshot = {
  id: string;
  targetId: string;
  followerCount: number;
  followingCount: number;
  videoCount: number;
  likesCount: number;
  avgLikes: number;
  avgComments: number;
  avgShares: number;
  crawledAt: string;
};

export type HotProduct = {
  id: string;
  targetId: string;
  title: string;
  price: number | string;
  salesCount: number;
  commissionRate: number | string;
  authorName: string | null;
  coverUrl: string | null;
  tags: string[];
  crawledAt: string;
};

export type TrendPoint = {
  date: string;
  crawlCount: number;
  hotProductCount: number;
  followerCount: number;
};

export type CrawlLog = {
  id: string;
  targetId: string;
  status: "running" | "success" | "failed";
  dataCount: number;
  errorMsg: string | null;
  durationMs: number | null;
  startedAt: string;
  finishedAt: string | null;
};

export type MonitorDashboard = {
  targetCount: number;
  todayCrawlCount: number;
  newHotProductCount: number;
  failedCrawlCount: number;
  trends: TrendPoint[];
  hotProducts: HotProduct[];
  topAuthors: AuthorSnapshot[];
  recentUpdates: CrawlLog[];
};

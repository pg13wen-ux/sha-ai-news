"""抖音数据监控的请求与响应模型。"""

from datetime import datetime
from decimal import Decimal
from typing import Any, Literal

from pydantic import BaseModel, Field


MonitorTargetType = Literal["author", "product"]


class MonitorTargetCreate(BaseModel):
    type: MonitorTargetType
    targetId: str = Field(min_length=1, max_length=1000)
    frequency: int = Field(default=60, ge=30)


class MonitorTargetUpdate(BaseModel):
    frequency: int | None = Field(default=None, ge=30)
    isActive: bool | None = None


class MonitorTargetResponse(BaseModel):
    id: str
    userId: str
    type: MonitorTargetType
    targetId: str
    name: str | None = None
    avatar: str | None = None
    frequency: int = Field(ge=30)
    isActive: bool
    lastCrawledAt: datetime | None = None
    createdAt: datetime


class AuthorSnapshotResponse(BaseModel):
    id: str
    targetId: str
    followerCount: int = Field(ge=0)
    followingCount: int = Field(ge=0)
    videoCount: int = Field(ge=0)
    likesCount: int = Field(ge=0)
    avgLikes: int = Field(ge=0)
    avgComments: int = Field(ge=0)
    avgShares: int = Field(ge=0)
    crawledAt: datetime


class HotProductResponse(BaseModel):
    id: str
    targetId: str
    title: str
    price: Decimal = Field(ge=0)
    salesCount: int = Field(ge=0)
    commissionRate: Decimal = Field(ge=0, le=100)
    authorName: str | None = None
    coverUrl: str | None = None
    tags: list[str] = Field(default_factory=list)
    crawledAt: datetime


class CrawlLogResponse(BaseModel):
    id: str
    targetId: str
    status: Literal["running", "success", "failed"]
    dataCount: int = Field(ge=0)
    errorMsg: str | None = None
    durationMs: int | None = Field(default=None, ge=0)
    startedAt: datetime
    finishedAt: datetime | None = None


class DashboardResponse(BaseModel):
    targetCount: int = Field(ge=0)
    todayCrawlCount: int = Field(ge=0)
    newHotProductCount: int = Field(ge=0)
    failedCrawlCount: int = Field(ge=0)
    trends: list[dict[str, int | str]] = Field(default_factory=list)
    hotProducts: list[HotProductResponse] = Field(default_factory=list)
    topAuthors: list[AuthorSnapshotResponse] = Field(default_factory=list)
    recentUpdates: list[dict[str, Any]] = Field(default_factory=list)

from datetime import UTC, datetime
from decimal import Decimal
from importlib import import_module

import pytest
from pydantic import ValidationError


def load_schema(schema_name: str):
    schemas = import_module("app.monitor.schemas")
    assert hasattr(schemas, schema_name), f"缺少 Pydantic schema: {schema_name}"
    return getattr(schemas, schema_name)


def test_monitor_target_create_validates_type_and_frequency() -> None:
    schema = load_schema("MonitorTargetCreate")

    payload = schema(type="author", targetId="https://douyin.com/user/example")
    assert payload.frequency == 60

    with pytest.raises(ValidationError):
        schema(type="video", targetId="https://douyin.com/user/example")

    with pytest.raises(ValidationError):
        schema(type="author", targetId="https://douyin.com/user/example", frequency=29)


def test_monitor_target_response_matches_api_shape() -> None:
    schema = load_schema("MonitorTargetResponse")
    now = datetime.now(UTC)

    response = schema(
        id="target-1",
        userId="user-1",
        type="product",
        targetId="product-1",
        frequency=60,
        isActive=True,
        createdAt=now,
    )

    assert set(response.model_dump()) == {
        "id",
        "userId",
        "type",
        "targetId",
        "name",
        "avatar",
        "frequency",
        "isActive",
        "lastCrawledAt",
        "createdAt",
    }
    assert response.name is None
    assert response.lastCrawledAt is None


def test_author_snapshot_response_contains_all_metrics() -> None:
    schema = load_schema("AuthorSnapshotResponse")
    now = datetime.now(UTC)

    response = schema(
        id="snapshot-1",
        targetId="target-1",
        followerCount=100,
        followingCount=10,
        videoCount=20,
        likesCount=300,
        avgLikes=15,
        avgComments=3,
        avgShares=2,
        crawledAt=now,
    )

    assert response.model_dump()["avgShares"] == 2

    with pytest.raises(ValidationError):
        schema(
            id="snapshot-1",
            targetId="target-1",
            followerCount=-1,
            followingCount=10,
            videoCount=20,
            likesCount=300,
            avgLikes=15,
            avgComments=3,
            avgShares=2,
            crawledAt=now,
        )


def test_hot_product_response_preserves_money_and_tags() -> None:
    schema = load_schema("HotProductResponse")
    now = datetime.now(UTC)

    response = schema(
        id="product-1",
        targetId="target-1",
        title="测试商品",
        price=Decimal("99.90"),
        salesCount=1200,
        commissionRate=Decimal("20.50"),
        tags=["女装", "热销"],
        crawledAt=now,
    )

    assert response.price == Decimal("99.90")
    assert response.tags == ["女装", "热销"]
    assert response.authorName is None
    assert response.coverUrl is None


def test_dashboard_response_uses_typed_rankings_and_empty_defaults() -> None:
    schema = load_schema("DashboardResponse")

    response = schema(
        targetCount=4,
        todayCrawlCount=12,
        newHotProductCount=3,
        failedCrawlCount=1,
    )

    assert response.trends == []
    assert response.hotProducts == []
    assert response.topAuthors == []
    assert response.recentUpdates == []

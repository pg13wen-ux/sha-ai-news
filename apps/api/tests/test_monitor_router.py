from datetime import UTC, datetime
from decimal import Decimal

from fastapi.testclient import TestClient

from app.auth import create_access_token
from app.main import app


client = TestClient(app)
TEST_AUTH_HEADERS = {"Authorization": f"Bearer {create_access_token('test-user-id')}"}


def test_monitor_router_registers_all_design_endpoints() -> None:
    registered = {
        (route.path, method)
        for route in app.routes
        for method in getattr(route, "methods", set())
    }
    expected = {
        ("/api/monitor/targets", "GET"),
        ("/api/monitor/targets", "POST"),
        ("/api/monitor/targets/{target_id}", "DELETE"),
        ("/api/monitor/targets/{target_id}", "PATCH"),
        ("/api/monitor/targets/{target_id}/history", "GET"),
        ("/api/monitor/dashboard", "GET"),
        ("/api/monitor/trends", "GET"),
        ("/api/monitor/targets/{target_id}/crawl-now", "POST"),
        ("/api/monitor/logs", "GET"),
        ("/api/monitor/hot-products", "GET"),
    }

    assert expected <= registered


def test_monitor_target_crud_is_scoped_to_current_user() -> None:
    created = client.post(
        "/api/monitor/targets",
        json={
            "type": "author",
            "targetId": "https://douyin.com/user/example",
            "frequency": 60,
        },
    )
    assert created.status_code == 201
    target_id = created.json()["id"]

    listed = client.get("/api/monitor/targets")
    assert listed.status_code == 200
    assert [target["id"] for target in listed.json()["targets"]] == [target_id]

    updated = client.patch(
        f"/api/monitor/targets/{target_id}",
        json={"frequency": 120, "isActive": False},
        headers=TEST_AUTH_HEADERS,
    )
    assert updated.status_code == 200
    assert updated.json()["frequency"] == 120
    assert updated.json()["isActive"] is False

    deleted = client.delete(f"/api/monitor/targets/{target_id}")
    assert deleted.status_code == 200
    assert deleted.json() == {"deleted": True}
    assert client.get("/api/monitor/targets").json() == {"targets": []}


def test_monitor_history_dashboard_trends_logs_and_hot_products() -> None:
    from app import database
    from app.monitor.models import AuthorSnapshot, CrawlLog, HotProduct, MonitorTarget

    database.init_database()
    now = datetime.now(UTC)
    target_id = "monitor-target-1"

    with database.SessionLocal() as session:
        session.add(
            MonitorTarget(
                id=target_id,
                user_id="test-user-id",
                type="author",
                target_id="douyin-author-1",
                frequency=60,
                is_active=True,
                created_at=now,
            )
        )
        session.add(
            AuthorSnapshot(
                id="snapshot-1",
                target_id=target_id,
                follower_count=1000,
                following_count=20,
                video_count=30,
                likes_count=5000,
                avg_likes=200,
                avg_comments=15,
                avg_shares=8,
                crawled_at=now,
            )
        )
        session.add(
            HotProduct(
                id="hot-product-1",
                target_id=target_id,
                title="高腰阔腿裤",
                price=Decimal("99.90"),
                sales_count=1200,
                commission_rate=Decimal("20.00"),
                author_name="测试达人",
                tags=["女装", "热销"],
                crawled_at=now,
            )
        )
        session.add_all(
            [
                CrawlLog(
                    id="crawl-log-success",
                    target_id=target_id,
                    status="success",
                    data_count=2,
                    duration_ms=800,
                    started_at=now,
                    finished_at=now,
                ),
                CrawlLog(
                    id="crawl-log-failed",
                    target_id=target_id,
                    status="failed",
                    data_count=0,
                    error_msg="页面超时",
                    duration_ms=30000,
                    started_at=now,
                    finished_at=now,
                ),
            ]
        )
        session.commit()

    history = client.get(f"/api/monitor/targets/{target_id}/history")
    assert history.status_code == 200
    assert len(history.json()["authorSnapshots"]) == 1
    assert len(history.json()["hotProducts"]) == 1
    assert len(history.json()["logs"]) == 2

    dashboard = client.get("/api/monitor/dashboard")
    assert dashboard.status_code == 200
    assert dashboard.json()["targetCount"] == 1
    assert dashboard.json()["todayCrawlCount"] == 2
    assert dashboard.json()["newHotProductCount"] == 1
    assert dashboard.json()["failedCrawlCount"] == 1
    assert dashboard.json()["hotProducts"][0]["id"] == "hot-product-1"
    assert dashboard.json()["topAuthors"][0]["id"] == "snapshot-1"

    trends = client.get("/api/monitor/trends")
    assert trends.status_code == 200
    assert len(trends.json()["trends"]) == 7

    logs = client.get("/api/monitor/logs")
    assert logs.status_code == 200
    assert len(logs.json()["logs"]) == 2

    products = client.get("/api/monitor/hot-products")
    assert products.status_code == 200
    assert products.json()["products"][0]["salesCount"] == 1200


def test_crawl_now_creates_running_log_and_enqueues_task(monkeypatch) -> None:
    import app.monitor.router as monitor_router

    queued: list[tuple[str, str]] = []
    monkeypatch.setattr(
        monitor_router,
        "enqueue_crawl_task",
        lambda target_id, log_id: queued.append((target_id, log_id)),
    )
    created = client.post(
        "/api/monitor/targets",
        json={"type": "product", "targetId": "product-1", "frequency": 60},
    )
    target_id = created.json()["id"]

    response = client.post(f"/api/monitor/targets/{target_id}/crawl-now")

    assert response.status_code == 202
    assert response.json()["queued"] is True
    assert queued == [(target_id, response.json()["logId"])]
    logs = client.get("/api/monitor/logs").json()["logs"]
    assert logs[0]["status"] == "running"

def test_crawl_now_to_dashboard_integration(monkeypatch) -> None:
    from fastapi.testclient import TestClient

    from app.main import app
    from app.monitor import router, tasks

    client = TestClient(app)
    monkeypatch.setattr(
        tasks,
        "collect_target_payload",
        lambda _target: {
            "name": "闭环测试达人",
            "avatar": None,
            "follower_count": 5000,
            "following_count": 80,
            "video_count": 40,
            "likes_count": 30000,
            "avg_likes": 750,
            "avg_comments": 30,
            "avg_shares": 12,
        },
    )
    monkeypatch.setattr(
        router,
        "enqueue_crawl_task",
        lambda target_id, log_id: tasks.collect_target.run(target_id, log_id),
    )

    created = client.post(
        "/api/monitor/targets",
        json={
            "type": "author",
            "targetId": "https://www.douyin.com/user/integration",
            "frequency": 60,
        },
    )
    target_id = created.json()["id"]

    crawl = client.post(f"/api/monitor/targets/{target_id}/crawl-now")
    assert crawl.status_code == 202

    history = client.get(f"/api/monitor/targets/{target_id}/history").json()
    dashboard = client.get("/api/monitor/dashboard").json()
    assert history["authorSnapshots"][0]["followerCount"] == 5000
    assert history["logs"][0]["status"] == "success"
    assert dashboard["todayCrawlCount"] == 1
    assert dashboard["topAuthors"][0]["followerCount"] == 5000

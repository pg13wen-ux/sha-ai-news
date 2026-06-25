from datetime import UTC, datetime, timedelta

import pytest


def add_target(*, target_id: str, target_type: str = "author", last_crawled_at=None):
    from app import database
    from app.monitor.models import MonitorTarget

    database.init_database()
    with database.SessionLocal() as session:
        session.add(
            MonitorTarget(
                id=target_id,
                user_id="test-user-id",
                type=target_type,
                target_id=f"https://www.douyin.com/{target_type}/{target_id}",
                frequency=60,
                is_active=True,
                last_crawled_at=last_crawled_at,
                created_at=datetime.now(UTC),
            )
        )
        session.commit()


def add_running_log(target_id: str, log_id: str = "running-log") -> None:
    from app import database
    from app.monitor.models import CrawlLog

    with database.SessionLocal() as session:
        session.add(
            CrawlLog(
                id=log_id,
                target_id=target_id,
                status="running",
                data_count=0,
                started_at=datetime.now(UTC),
            )
        )
        session.commit()


def test_collect_target_task_persists_author_snapshot(monkeypatch) -> None:
    from app import database
    from app.monitor import tasks
    from app.monitor.models import AuthorSnapshot, CrawlLog, MonitorTarget

    add_target(target_id="author-target")
    add_running_log("author-target")
    monkeypatch.setattr(
        tasks,
        "collect_target_payload",
        lambda _target: {
            "name": "测试达人",
            "avatar": "https://example.com/avatar.jpg",
            "follower_count": 12000,
            "following_count": 88,
            "video_count": 32,
            "likes_count": 34000,
            "avg_likes": 1000,
            "avg_comments": 20,
            "avg_shares": 10,
        },
    )

    result = tasks.collect_target.run("author-target", "running-log")

    assert result["status"] == "success"
    with database.SessionLocal() as session:
        target = session.get(MonitorTarget, "author-target")
        log = session.get(CrawlLog, "running-log")
        snapshot = session.query(AuthorSnapshot).one()
        assert target.name == "测试达人"
        assert target.last_crawled_at is not None
        assert log.status == "success"
        assert log.data_count == 1
        assert snapshot.follower_count == 12000


def test_collect_target_task_pauses_after_five_consecutive_failures(monkeypatch) -> None:
    from app import database
    from app.monitor import tasks
    from app.monitor.models import CrawlLog, MonitorTarget

    add_target(target_id="failing-target")
    now = datetime.now(UTC)
    with database.SessionLocal() as session:
        for index in range(4):
            session.add(
                CrawlLog(
                    id=f"previous-failure-{index}",
                    target_id="failing-target",
                    status="failed",
                    data_count=0,
                    error_msg="previous failure",
                    started_at=now - timedelta(minutes=index + 1),
                    finished_at=now - timedelta(minutes=index + 1),
                )
            )
        session.commit()
    add_running_log("failing-target", "fifth-failure")

    def fail(_target):
        raise RuntimeError("collector failed")

    monkeypatch.setattr(tasks, "collect_target_payload", fail)

    with pytest.raises(RuntimeError, match="collector failed"):
        tasks.collect_target.run("failing-target", "fifth-failure")

    with database.SessionLocal() as session:
        target = session.get(MonitorTarget, "failing-target")
        log = session.get(CrawlLog, "fifth-failure")
        assert target.is_active is False
        assert log.status == "failed"


def test_dispatch_due_targets_enqueues_only_due_active_targets(monkeypatch) -> None:
    from app import database
    from app.monitor import tasks
    from app.monitor.models import CrawlLog, MonitorTarget

    add_target(target_id="due-target", last_crawled_at=None)
    add_target(target_id="fresh-target", last_crawled_at=datetime.now(UTC))
    add_target(target_id="inactive-target", last_crawled_at=None)
    with database.SessionLocal() as session:
        inactive = session.get(MonitorTarget, "inactive-target")
        inactive.is_active = False
        session.commit()

    queued: list[tuple[str, str]] = []
    monkeypatch.setattr(
        tasks.collect_target,
        "delay",
        lambda target_id, log_id: queued.append((target_id, log_id)),
    )

    result = tasks.dispatch_due_targets.run()

    assert result == {"queued": 1}
    assert queued[0][0] == "due-target"
    with database.SessionLocal() as session:
        logs = session.query(CrawlLog).all()
        assert len(logs) == 1
        assert logs[0].status == "running"


def test_cleanup_old_monitor_data_keeps_recent_records() -> None:
    from app import database
    from app.monitor import tasks
    from app.monitor.models import AuthorSnapshot, CrawlLog

    add_target(target_id="cleanup-target")
    now = datetime.now(UTC)
    with database.SessionLocal() as session:
        session.add_all(
            [
                AuthorSnapshot(
                    id="old-snapshot",
                    target_id="cleanup-target",
                    crawled_at=now - timedelta(days=31),
                ),
                AuthorSnapshot(
                    id="recent-snapshot",
                    target_id="cleanup-target",
                    crawled_at=now - timedelta(days=1),
                ),
                CrawlLog(
                    id="old-log",
                    target_id="cleanup-target",
                    status="success",
                    data_count=1,
                    started_at=now - timedelta(days=31),
                    finished_at=now - timedelta(days=31),
                ),
            ]
        )
        session.commit()

    result = tasks.cleanup_old_monitor_data.run()

    assert result["deleted"] == 2
    with database.SessionLocal() as session:
        assert session.get(AuthorSnapshot, "old-snapshot") is None
        assert session.get(CrawlLog, "old-log") is None
        assert session.get(AuthorSnapshot, "recent-snapshot") is not None


def test_worker_registers_monitor_periodic_tasks() -> None:
    from app.worker import celery_app

    schedule = celery_app.conf.beat_schedule
    assert schedule["dispatch-due-monitor-targets"]["task"] == (
        "app.monitor.tasks.dispatch_due_targets"
    )
    assert schedule["cleanup-old-monitor-data"]["task"] == (
        "app.monitor.tasks.cleanup_old_monitor_data"
    )

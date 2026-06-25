"""抖音数据监控的 Celery 采集与维护任务。"""

from datetime import UTC, datetime, timedelta
from decimal import Decimal
import logging
from time import perf_counter
from typing import Any
from uuid import uuid4

from celery.signals import worker_process_init, worker_process_shutdown
from sqlalchemy import delete, select

from app import database
from app.monitor.collector import DouyinCollector, browser_service
from app.monitor.models import AuthorSnapshot, CrawlLog, HotProduct, MonitorTarget
from app.worker import celery_app


logger = logging.getLogger(__name__)


@celery_app.task(name="app.monitor.tasks.collect_target")
def collect_target(target_id: str, log_id: str | None = None) -> dict[str, Any]:
    database.init_database()
    started = perf_counter()
    log_id = log_id or create_running_log(target_id)

    with database.SessionLocal() as session:
        target = session.get(MonitorTarget, target_id)
        if not target:
            raise ValueError("监控目标不存在。")

    try:
        payload = collect_target_payload(target)
        duration_ms = int((perf_counter() - started) * 1000)
        persist_success(target_id, log_id, payload, duration_ms)
        return {"status": "success", "targetId": target_id, "logId": log_id}
    except Exception as exc:
        duration_ms = int((perf_counter() - started) * 1000)
        persist_failure(target_id, log_id, exc, duration_ms)
        raise


@celery_app.task(name="app.monitor.tasks.dispatch_due_targets")
def dispatch_due_targets() -> dict[str, int]:
    database.init_database()
    now = datetime.now(UTC)
    queue_items: list[tuple[str, str]] = []

    with database.SessionLocal() as session:
        targets = list(
            session.scalars(
                select(MonitorTarget).where(MonitorTarget.is_active.is_(True))
            )
        )
        running_target_ids = set(
            session.scalars(
                select(CrawlLog.target_id).where(CrawlLog.status == "running")
            )
        )
        for target in targets:
            if target.id in running_target_ids or not target_is_due(target, now):
                continue
            log_id = str(uuid4())
            session.add(
                CrawlLog(
                    id=log_id,
                    target_id=target.id,
                    status="running",
                    data_count=0,
                    started_at=now,
                )
            )
            queue_items.append((target.id, log_id))
        session.commit()

    for target_id, log_id in queue_items:
        try:
            collect_target.delay(target_id, log_id)
        except Exception as exc:
            persist_failure(target_id, log_id, exc, 0)

    return {"queued": len(queue_items)}


@celery_app.task(name="app.monitor.tasks.cleanup_old_monitor_data")
def cleanup_old_monitor_data() -> dict[str, int]:
    database.init_database()
    cutoff = datetime.now(UTC) - timedelta(days=30)
    with database.SessionLocal() as session:
        deleted = 0
        deleted += session.execute(
            delete(AuthorSnapshot).where(AuthorSnapshot.crawled_at < cutoff)
        ).rowcount or 0
        deleted += session.execute(
            delete(HotProduct).where(HotProduct.crawled_at < cutoff)
        ).rowcount or 0
        deleted += session.execute(
            delete(CrawlLog).where(CrawlLog.started_at < cutoff)
        ).rowcount or 0
        session.commit()
    return {"deleted": deleted}


def collect_target_payload(target: MonitorTarget) -> dict[str, Any]:
    collector = DouyinCollector()
    if target.type == "author":
        awaitable = collector.collect_author(target.target_id)
    elif target.type == "product":
        awaitable = collector.collect_product(target.target_id)
    else:
        raise ValueError(f"不支持的监控类型: {target.type}")
    return browser_service.run(awaitable, timeout=310)


def create_running_log(target_id: str) -> str:
    log_id = str(uuid4())
    with database.SessionLocal() as session:
        if not session.get(MonitorTarget, target_id):
            raise ValueError("监控目标不存在。")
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
    return log_id


def persist_success(
    target_id: str,
    log_id: str,
    payload: dict[str, Any],
    duration_ms: int,
) -> None:
    now = datetime.now(UTC)
    with database.SessionLocal() as session:
        target = session.get(MonitorTarget, target_id)
        log = session.get(CrawlLog, log_id)
        if not target or not log:
            raise ValueError("监控目标或采集日志不存在。")

        if target.type == "author":
            session.add(
                AuthorSnapshot(
                    id=str(uuid4()),
                    target_id=target.id,
                    follower_count=int(payload.get("follower_count") or 0),
                    following_count=int(payload.get("following_count") or 0),
                    video_count=int(payload.get("video_count") or 0),
                    likes_count=int(payload.get("likes_count") or 0),
                    avg_likes=int(payload.get("avg_likes") or 0),
                    avg_comments=int(payload.get("avg_comments") or 0),
                    avg_shares=int(payload.get("avg_shares") or 0),
                    crawled_at=now,
                )
            )
            target.name = str(payload.get("name") or target.name or "").strip() or None
            target.avatar = str(payload.get("avatar") or target.avatar or "").strip() or None
        else:
            session.add(
                HotProduct(
                    id=str(uuid4()),
                    target_id=target.id,
                    title=str(payload.get("title") or "未命名商品"),
                    price=Decimal(str(payload.get("price") or 0)),
                    sales_count=int(payload.get("sales_count") or 0),
                    commission_rate=Decimal(str(payload.get("commission_rate") or 0)),
                    author_name=payload.get("author_name"),
                    cover_url=payload.get("cover_url"),
                    tags=list(payload.get("tags") or []),
                    crawled_at=now,
                )
            )
            target.name = str(payload.get("title") or target.name or "").strip() or None

        target.last_crawled_at = now
        log.status = "success"
        log.data_count = 1
        log.error_msg = None
        log.duration_ms = duration_ms
        log.finished_at = now
        session.commit()


def persist_failure(
    target_id: str,
    log_id: str,
    exc: Exception,
    duration_ms: int,
) -> None:
    now = datetime.now(UTC)
    with database.SessionLocal() as session:
        target = session.get(MonitorTarget, target_id)
        log = session.get(CrawlLog, log_id)
        if log:
            log.status = "failed"
            log.data_count = 0
            log.error_msg = (str(exc) or "采集失败")[:2000]
            log.duration_ms = duration_ms
            log.finished_at = now
            session.flush()

        if target:
            recent_statuses = list(
                session.scalars(
                    select(CrawlLog.status)
                    .where(CrawlLog.target_id == target_id)
                    .order_by(CrawlLog.started_at.desc())
                    .limit(5)
                )
            )
            if len(recent_statuses) == 5 and all(
                item == "failed" for item in recent_statuses
            ):
                target.is_active = False
        session.commit()


def target_is_due(target: MonitorTarget, now: datetime) -> bool:
    if target.last_crawled_at is None:
        return True
    last_crawled_at = target.last_crawled_at
    if last_crawled_at.tzinfo is None:
        last_crawled_at = last_crawled_at.replace(tzinfo=UTC)
    return now - last_crawled_at >= timedelta(minutes=target.frequency)


@worker_process_init.connect
def initialize_playwright_worker(**_kwargs) -> None:
    try:
        browser_service.warmup()
    except Exception:
        logger.exception("Playwright Chromium 初始化失败")


@worker_process_shutdown.connect
def shutdown_playwright_worker(**_kwargs) -> None:
    try:
        browser_service.stop()
    except Exception:
        logger.exception("Playwright Chromium 关闭失败")

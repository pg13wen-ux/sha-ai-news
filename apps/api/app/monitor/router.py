"""抖音数据监控的 API 路由。"""

from datetime import UTC, datetime, time, timedelta
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import database
from app.auth import AuthUser, get_current_user
from app.monitor.models import AuthorSnapshot, CrawlLog, HotProduct, MonitorTarget
from app.monitor.schemas import (
    AuthorSnapshotResponse,
    CrawlLogResponse,
    DashboardResponse,
    HotProductResponse,
    MonitorTargetCreate,
    MonitorTargetResponse,
    MonitorTargetUpdate,
)


router = APIRouter(prefix="/api/monitor", tags=["monitor"])


@router.get("/targets", response_model=dict[str, list[MonitorTargetResponse]])
def list_monitor_targets(
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, list[MonitorTargetResponse]]:
    database.init_database()
    with database.SessionLocal() as session:
        targets = session.scalars(
            select(MonitorTarget)
            .where(MonitorTarget.user_id == current_user.id)
            .order_by(MonitorTarget.created_at.desc())
        ).all()
        return {"targets": [serialize_target(target) for target in targets]}


@router.post(
    "/targets",
    response_model=MonitorTargetResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_monitor_target(
    payload: MonitorTargetCreate,
    current_user: AuthUser = Depends(get_current_user),
) -> MonitorTargetResponse:
    database.init_database()
    target = MonitorTarget(
        id=str(uuid4()),
        user_id=current_user.id,
        type=payload.type,
        target_id=payload.targetId.strip(),
        name=None,
        avatar=None,
        frequency=payload.frequency,
        is_active=True,
        last_crawled_at=None,
        created_at=datetime.now(UTC),
    )
    with database.SessionLocal() as session:
        session.add(target)
        session.commit()
        session.refresh(target)
        return serialize_target(target)


@router.patch("/targets/{target_id}", response_model=MonitorTargetResponse)
def update_monitor_target(
    target_id: str,
    payload: MonitorTargetUpdate,
    current_user: AuthUser = Depends(get_current_user),
) -> MonitorTargetResponse:
    database.init_database()
    with database.SessionLocal() as session:
        target = get_owned_target(session, target_id, current_user.id)
        if payload.frequency is not None:
            target.frequency = payload.frequency
        if payload.isActive is not None:
            target.is_active = payload.isActive
        session.commit()
        session.refresh(target)
        return serialize_target(target)


@router.delete("/targets/{target_id}")
def delete_monitor_target(
    target_id: str,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, bool]:
    database.init_database()
    with database.SessionLocal() as session:
        target = session.scalar(
            select(MonitorTarget).where(
                MonitorTarget.id == target_id,
                MonitorTarget.user_id == current_user.id,
            )
        )
        if not target:
            return {"deleted": False}
        session.delete(target)
        session.commit()
        return {"deleted": True}


@router.get("/targets/{target_id}/history")
def get_monitor_target_history(
    target_id: str,
    limit: int = Query(default=100, ge=1, le=500),
    current_user: AuthUser = Depends(get_current_user),
) -> dict:
    database.init_database()
    with database.SessionLocal() as session:
        target = get_owned_target(session, target_id, current_user.id)
        snapshots = session.scalars(
            select(AuthorSnapshot)
            .where(AuthorSnapshot.target_id == target_id)
            .order_by(AuthorSnapshot.crawled_at.desc())
            .limit(limit)
        ).all()
        products = session.scalars(
            select(HotProduct)
            .where(HotProduct.target_id == target_id)
            .order_by(HotProduct.crawled_at.desc())
            .limit(limit)
        ).all()
        logs = session.scalars(
            select(CrawlLog)
            .where(CrawlLog.target_id == target_id)
            .order_by(CrawlLog.started_at.desc())
            .limit(limit)
        ).all()
        return {
            "target": serialize_target(target),
            "authorSnapshots": [serialize_author_snapshot(item) for item in snapshots],
            "hotProducts": [serialize_hot_product(item) for item in products],
            "logs": [serialize_crawl_log(item) for item in logs],
        }


@router.get("/dashboard", response_model=DashboardResponse)
def get_monitor_dashboard(
    current_user: AuthUser = Depends(get_current_user),
) -> DashboardResponse:
    database.init_database()
    with database.SessionLocal() as session:
        target_ids = get_user_target_ids(session, current_user.id)
        if not target_ids:
            return DashboardResponse(
                targetCount=0,
                todayCrawlCount=0,
                newHotProductCount=0,
                failedCrawlCount=0,
                trends=build_empty_trends(),
            )

        today_start = datetime.combine(datetime.now(UTC).date(), time.min, tzinfo=UTC)
        period_start = today_start - timedelta(days=6)
        period_logs = list(
            session.scalars(
                select(CrawlLog).where(
                    CrawlLog.target_id.in_(target_ids),
                    CrawlLog.started_at >= period_start,
                )
            )
        )
        period_products = list(
            session.scalars(
                select(HotProduct).where(
                    HotProduct.target_id.in_(target_ids),
                    HotProduct.crawled_at >= period_start,
                )
            )
        )
        period_snapshots = list(
            session.scalars(
                select(AuthorSnapshot).where(
                    AuthorSnapshot.target_id.in_(target_ids),
                    AuthorSnapshot.crawled_at >= period_start,
                )
            )
        )
        top_products = session.scalars(
            select(HotProduct)
            .where(HotProduct.target_id.in_(target_ids))
            .order_by(HotProduct.sales_count.desc(), HotProduct.crawled_at.desc())
            .limit(10)
        ).all()
        all_snapshots = session.scalars(
            select(AuthorSnapshot)
            .where(AuthorSnapshot.target_id.in_(target_ids))
            .order_by(AuthorSnapshot.crawled_at.desc())
        ).all()
        recent_logs = session.scalars(
            select(CrawlLog)
            .where(CrawlLog.target_id.in_(target_ids))
            .order_by(CrawlLog.started_at.desc())
            .limit(10)
        ).all()

        return DashboardResponse(
            targetCount=len(target_ids),
            todayCrawlCount=sum(
                is_on_or_after(item.started_at, today_start) for item in period_logs
            ),
            newHotProductCount=sum(
                is_on_or_after(item.crawled_at, today_start)
                for item in period_products
            ),
            failedCrawlCount=sum(
                item.status == "failed" and is_on_or_after(item.started_at, today_start)
                for item in period_logs
            ),
            trends=build_trends(period_logs, period_products, period_snapshots),
            hotProducts=[serialize_hot_product(item) for item in top_products],
            topAuthors=[
                serialize_author_snapshot(item)
                for item in latest_author_snapshots(all_snapshots)[:10]
            ],
            recentUpdates=[serialize_crawl_log(item).model_dump() for item in recent_logs],
        )


@router.get("/trends", response_model=dict[str, list[dict[str, int | str]]])
def get_monitor_trends(
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, list[dict[str, int | str]]]:
    database.init_database()
    with database.SessionLocal() as session:
        target_ids = get_user_target_ids(session, current_user.id)
        if not target_ids:
            return {"trends": build_empty_trends()}
        period_start = datetime.combine(
            datetime.now(UTC).date() - timedelta(days=6),
            time.min,
            tzinfo=UTC,
        )
        logs = list(
            session.scalars(
                select(CrawlLog).where(
                    CrawlLog.target_id.in_(target_ids),
                    CrawlLog.started_at >= period_start,
                )
            )
        )
        products = list(
            session.scalars(
                select(HotProduct).where(
                    HotProduct.target_id.in_(target_ids),
                    HotProduct.crawled_at >= period_start,
                )
            )
        )
        snapshots = list(
            session.scalars(
                select(AuthorSnapshot).where(
                    AuthorSnapshot.target_id.in_(target_ids),
                    AuthorSnapshot.crawled_at >= period_start,
                )
            )
        )
        return {"trends": build_trends(logs, products, snapshots)}


@router.post(
    "/targets/{target_id}/crawl-now",
    status_code=status.HTTP_202_ACCEPTED,
)
def crawl_monitor_target_now(
    target_id: str,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, bool | str]:
    database.init_database()
    log_id = str(uuid4())
    with database.SessionLocal() as session:
        get_owned_target(session, target_id, current_user.id)
        session.add(
            CrawlLog(
                id=log_id,
                target_id=target_id,
                status="running",
                data_count=0,
                error_msg=None,
                duration_ms=None,
                started_at=datetime.now(UTC),
                finished_at=None,
            )
        )
        session.commit()

    try:
        enqueue_crawl_task(target_id, log_id)
    except Exception as exc:
        mark_crawl_log_failed(log_id, exc)
        raise HTTPException(status_code=503, detail="采集任务暂时无法入队。") from exc

    return {"queued": True, "targetId": target_id, "logId": log_id}


@router.get("/logs", response_model=dict[str, list[CrawlLogResponse]])
def list_crawl_logs(
    limit: int = Query(default=50, ge=1, le=200),
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, list[CrawlLogResponse]]:
    database.init_database()
    with database.SessionLocal() as session:
        logs = session.scalars(
            select(CrawlLog)
            .join(MonitorTarget, CrawlLog.target_id == MonitorTarget.id)
            .where(MonitorTarget.user_id == current_user.id)
            .order_by(CrawlLog.started_at.desc())
            .limit(limit)
        ).all()
        return {"logs": [serialize_crawl_log(item) for item in logs]}


@router.get("/hot-products", response_model=dict[str, list[HotProductResponse]])
def list_hot_products(
    limit: int = Query(default=20, ge=1, le=100),
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, list[HotProductResponse]]:
    database.init_database()
    with database.SessionLocal() as session:
        products = session.scalars(
            select(HotProduct)
            .join(MonitorTarget, HotProduct.target_id == MonitorTarget.id)
            .where(MonitorTarget.user_id == current_user.id)
            .order_by(HotProduct.sales_count.desc(), HotProduct.crawled_at.desc())
            .limit(limit)
        ).all()
        return {"products": [serialize_hot_product(item) for item in products]}


def get_owned_target(session: Session, target_id: str, user_id: str) -> MonitorTarget:
    target = session.scalar(
        select(MonitorTarget).where(
            MonitorTarget.id == target_id,
            MonitorTarget.user_id == user_id,
        )
    )
    if not target:
        raise HTTPException(status_code=404, detail="监控目标不存在。")
    return target


def get_user_target_ids(session: Session, user_id: str) -> list[str]:
    return list(
        session.scalars(
            select(MonitorTarget.id).where(MonitorTarget.user_id == user_id)
        )
    )


def build_empty_trends() -> list[dict[str, int | str]]:
    today = datetime.now(UTC).date()
    return [
        {
            "date": (today - timedelta(days=offset)).isoformat(),
            "crawlCount": 0,
            "hotProductCount": 0,
            "followerCount": 0,
        }
        for offset in range(6, -1, -1)
    ]


def is_on_or_after(value: datetime, threshold: datetime) -> bool:
    if value.tzinfo is None:
        value = value.replace(tzinfo=UTC)
    return value >= threshold


def build_trends(
    logs: list[CrawlLog],
    products: list[HotProduct],
    snapshots: list[AuthorSnapshot],
) -> list[dict[str, int | str]]:
    trends = {str(item["date"]): item for item in build_empty_trends()}
    for log in logs:
        key = log.started_at.date().isoformat()
        if key in trends:
            trends[key]["crawlCount"] = int(trends[key]["crawlCount"]) + 1
    for product in products:
        key = product.crawled_at.date().isoformat()
        if key in trends:
            trends[key]["hotProductCount"] = int(trends[key]["hotProductCount"]) + 1
    for snapshot in snapshots:
        key = snapshot.crawled_at.date().isoformat()
        if key in trends:
            trends[key]["followerCount"] = (
                int(trends[key]["followerCount"]) + snapshot.follower_count
            )
    return list(trends.values())


def latest_author_snapshots(snapshots: list[AuthorSnapshot]) -> list[AuthorSnapshot]:
    latest_by_target: dict[str, AuthorSnapshot] = {}
    for snapshot in snapshots:
        latest_by_target.setdefault(snapshot.target_id, snapshot)
    return sorted(
        latest_by_target.values(),
        key=lambda item: item.follower_count,
        reverse=True,
    )


def enqueue_crawl_task(target_id: str, log_id: str) -> None:
    from app.worker import celery_app

    celery_app.send_task(
        "app.monitor.tasks.collect_target",
        args=[target_id, log_id],
    )


def mark_crawl_log_failed(log_id: str, exc: Exception) -> None:
    with database.SessionLocal() as session:
        log = session.get(CrawlLog, log_id)
        if not log:
            return
        log.status = "failed"
        log.error_msg = (str(exc) or "任务入队失败")[:2000]
        log.finished_at = datetime.now(UTC)
        session.commit()


def serialize_target(target: MonitorTarget) -> MonitorTargetResponse:
    return MonitorTargetResponse(
        id=target.id,
        userId=target.user_id,
        type=target.type,
        targetId=target.target_id,
        name=target.name,
        avatar=target.avatar,
        frequency=target.frequency,
        isActive=target.is_active,
        lastCrawledAt=target.last_crawled_at,
        createdAt=target.created_at,
    )


def serialize_author_snapshot(snapshot: AuthorSnapshot) -> AuthorSnapshotResponse:
    return AuthorSnapshotResponse(
        id=snapshot.id,
        targetId=snapshot.target_id,
        followerCount=snapshot.follower_count,
        followingCount=snapshot.following_count,
        videoCount=snapshot.video_count,
        likesCount=snapshot.likes_count,
        avgLikes=snapshot.avg_likes,
        avgComments=snapshot.avg_comments,
        avgShares=snapshot.avg_shares,
        crawledAt=snapshot.crawled_at,
    )


def serialize_hot_product(product: HotProduct) -> HotProductResponse:
    return HotProductResponse(
        id=product.id,
        targetId=product.target_id,
        title=product.title,
        price=product.price,
        salesCount=product.sales_count,
        commissionRate=product.commission_rate,
        authorName=product.author_name,
        coverUrl=product.cover_url,
        tags=list(product.tags or []),
        crawledAt=product.crawled_at,
    )


def serialize_crawl_log(log: CrawlLog) -> CrawlLogResponse:
    return CrawlLogResponse(
        id=log.id,
        targetId=log.target_id,
        status=log.status,
        dataCount=log.data_count,
        errorMsg=log.error_msg,
        durationMs=log.duration_ms,
        startedAt=log.started_at,
        finishedAt=log.finished_at,
    )

from collections import Counter
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import uuid4

from pydantic import BaseModel, Field
from sqlalchemy import desc, func, select

from app import database
from app.database import AnalyticsEvent
from app.privacy import scrub_sensitive_payload


ALLOWED_EVENT_NAMES = {
    "page_view",
    "content_generate",
    "rewrite_generate",
    "viral_analysis_generate",
    "outfit_generate",
    "prompt_generate",
    "product_research_generate",
    "ai_hub_generate",
    "asset_save",
    "batch_task_create",
    "order_create",
    "order_paid",
    "login",
    "register",
}


class AnalyticsEventCreateRequest(BaseModel):
    eventName: str = Field(min_length=1, max_length=80)
    page: str = Field(default="", max_length=240)
    metadata: dict[str, Any] = Field(default_factory=dict)


class AnalyticsEventResponse(BaseModel):
    id: str
    userId: str
    eventName: str
    page: str
    metadata: dict[str, Any]
    createdAt: datetime


class AnalyticsStatsResponse(BaseModel):
    totalEventsLast7Days: int
    topModules: list[dict[str, int | str]]
    pageViews: list[dict[str, int | str]]
    generationCounts: list[dict[str, int | str]]
    assetSaveCount: int
    orderCreateCount: int
    orderPaidCount: int
    recentEvents: list[AnalyticsEventResponse]


def create_analytics_event(payload: AnalyticsEventCreateRequest, user_id: str) -> AnalyticsEventResponse:
    return record_analytics_event(
        user_id=user_id,
        event_name=payload.eventName,
        page=payload.page,
        metadata=payload.metadata,
    )


def record_analytics_event(
    user_id: str,
    event_name: str,
    page: str = "",
    metadata: dict[str, Any] | None = None,
) -> AnalyticsEventResponse:
    database.init_database()
    safe_event_name = event_name if event_name in ALLOWED_EVENT_NAMES else "page_view"
    safe_metadata = scrub_sensitive_payload(metadata or {})

    with database.SessionLocal() as session:
        event = AnalyticsEvent(
            id=str(uuid4()),
            user_id=user_id,
            event_name=safe_event_name,
            page=page or str(safe_metadata.get("page") or ""),
            metadata_json=safe_metadata,
            created_at=datetime.now(UTC),
        )
        session.add(event)
        session.commit()
        session.refresh(event)
        return serialize_event(event)


def record_order_paid_event_once(
    *,
    user_id: str,
    order_id: str,
    order_no: str,
    plan: str,
    amount: float,
    payment_provider: str,
) -> None:
    database.init_database()

    with database.SessionLocal() as session:
        exists = session.scalar(
            select(func.count())
            .select_from(AnalyticsEvent)
            .where(
                AnalyticsEvent.user_id == user_id,
                AnalyticsEvent.event_name == "order_paid",
                AnalyticsEvent.metadata_json["orderNo"].as_string() == order_no,
            )
        )
        if exists:
            return

        session.add(
            AnalyticsEvent(
                id=str(uuid4()),
                user_id=user_id,
                event_name="order_paid",
                page="/billing",
                metadata_json={
                    "orderId": order_id,
                    "orderNo": order_no,
                    "plan": plan,
                    "amount": amount,
                    "paymentProvider": payment_provider,
                },
                created_at=datetime.now(UTC),
            )
        )
        session.commit()


def get_analytics_stats(user_id: str) -> AnalyticsStatsResponse:
    database.init_database()
    since = datetime.now(UTC) - timedelta(days=7)

    with database.SessionLocal() as session:
        events = list(
            session.scalars(
                select(AnalyticsEvent)
                .where(AnalyticsEvent.user_id == user_id, AnalyticsEvent.created_at >= since)
                .order_by(desc(AnalyticsEvent.created_at))
            )
        )

    page_view_counter = Counter(event.page or "未知页面" for event in events if event.event_name == "page_view")
    generation_counter = Counter(event.event_name for event in events if event.event_name.endswith("_generate"))
    module_counter = Counter(module_name(event.event_name, event.page) for event in events)

    return AnalyticsStatsResponse(
        totalEventsLast7Days=len(events),
        topModules=counter_items(module_counter),
        pageViews=counter_items(page_view_counter),
        generationCounts=counter_items(generation_counter),
        assetSaveCount=count_event(events, "asset_save"),
        orderCreateCount=count_event(events, "order_create"),
        orderPaidCount=count_event(events, "order_paid"),
        recentEvents=[serialize_event(event) for event in events[:20]],
    )


def count_event(events: list[AnalyticsEvent], event_name: str) -> int:
    return sum(1 for event in events if event.event_name == event_name)


def counter_items(counter: Counter[str]) -> list[dict[str, int | str]]:
    return [{"name": name, "count": count} for name, count in counter.most_common(10)]


def module_name(event_name: str, page: str) -> str:
    if event_name == "page_view":
        return page or "页面访问"
    if event_name.endswith("_generate"):
        return event_name.removesuffix("_generate")
    return event_name


def serialize_event(event: AnalyticsEvent) -> AnalyticsEventResponse:
    return AnalyticsEventResponse(
        id=event.id,
        userId=event.user_id,
        eventName=event.event_name,
        page=event.page,
        metadata=scrub_sensitive_payload(event.metadata_json),
        createdAt=event.created_at,
    )

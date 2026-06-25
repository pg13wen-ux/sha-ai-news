import os
from datetime import UTC, datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, create_engine, inspect, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker
from sqlalchemy.pool import StaticPool
from sqlalchemy.types import JSON


class Base(DeclarativeBase):
    pass


JsonPayload = JSON().with_variant(JSONB, "postgresql")


class HistoryRecordMixin:
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
        index=True,
    )
    provider: Mapped[str] = mapped_column(String(40), nullable=False)
    model: Mapped[str] = mapped_column(String(120), nullable=False)
    mode: Mapped[str] = mapped_column(String(40), nullable=False)
    user_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id"), nullable=True, index=True)
    input_payload: Mapped[dict] = mapped_column(JsonPayload, nullable=False)
    output_payload: Mapped[dict] = mapped_column(JsonPayload, nullable=False)


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    plan: Mapped[str] = mapped_column(String(40), default="trial", nullable=False)
    ai_quota_total: Mapped[int] = mapped_column(Integer, default=200, nullable=False)
    ai_quota_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
        index=True,
    )


class ContentGeneration(Base, HistoryRecordMixin):
    __tablename__ = "content_generations"


class RewriteGeneration(Base, HistoryRecordMixin):
    __tablename__ = "rewrite_generations"


class ViralAnalysisRecord(Base, HistoryRecordMixin):
    __tablename__ = "viral_analysis_records"


class OutfitGeneration(Base, HistoryRecordMixin):
    __tablename__ = "outfit_generations"


class PromptGeneration(Base, HistoryRecordMixin):
    __tablename__ = "prompt_generations"


class ProductResearchRecord(Base, HistoryRecordMixin):
    __tablename__ = "product_research_records"


class AiHubRecord(Base, HistoryRecordMixin):
    __tablename__ = "ai_hub_records"


class Asset(Base):
    __tablename__ = "assets"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(240), nullable=False, index=True)
    asset_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    tags: Mapped[list] = mapped_column(JsonPayload, nullable=False)
    source: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    content_payload: Mapped[dict] = mapped_column(JsonPayload, nullable=False)
    summary: Mapped[str] = mapped_column(String(2000), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
        index=True,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
        index=True,
    )


class BatchTask(Base):
    __tablename__ = "batch_tasks"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    task_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    input_payload: Mapped[dict] = mapped_column(JsonPayload, nullable=False)
    requested_count: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False, index=True)
    success_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    failed_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
        index=True,
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class BatchTaskItem(Base):
    __tablename__ = "batch_task_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    batch_task_id: Mapped[str] = mapped_column(String(36), ForeignKey("batch_tasks.id"), nullable=False, index=True)
    item_index: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False, index=True)
    output_payload: Mapped[dict | None] = mapped_column(JsonPayload, nullable=True)
    error_message: Mapped[str | None] = mapped_column(String(1000), nullable=True)


class FeedbackRecord(Base):
    __tablename__ = "feedback_records"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    module: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    input_text: Mapped[str] = mapped_column(String(4000), nullable=False)
    output_summary: Mapped[str] = mapped_column(String(4000), nullable=False)
    score: Mapped[int] = mapped_column(Integer, nullable=False)
    usable_status: Mapped[str] = mapped_column(String(20), nullable=False)
    issue_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    suggestion: Mapped[str] = mapped_column(String(4000), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
        index=True,
    )


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    order_no: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    plan: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False, index=True)
    payment_provider: Mapped[str] = mapped_column(String(40), nullable=False)
    payment_txn_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
        index=True,
    )
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class AnalyticsEvent(Base):
    __tablename__ = "analytics_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    event_name: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    page: Mapped[str] = mapped_column(String(240), nullable=False, index=True)
    metadata_json: Mapped[dict] = mapped_column(JsonPayload, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(UTC),
        nullable=False,
        index=True,
    )


def get_database_url() -> str:
    return os.getenv(
        "DATABASE_URL",
        "postgresql+psycopg://douhuo:douhuo_password@localhost:5432/douhuo_ai",
    )


def _create_engine():
    database_url = get_database_url()

    if database_url == "sqlite:///:memory:":
        return create_engine(
            database_url,
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )

    if database_url.startswith("sqlite"):
        return create_engine(database_url, connect_args={"check_same_thread": False})

    return create_engine(database_url, pool_pre_ping=True)


engine = _create_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def init_database() -> None:
    from app.monitor import models as monitor_models

    _ = monitor_models
    Base.metadata.create_all(engine)
    _ensure_history_user_id_columns()


def _ensure_history_user_id_columns() -> None:
    inspector = inspect(engine)
    table_names = inspector.get_table_names()

    for table_name in [
        "content_generations",
        "rewrite_generations",
        "viral_analysis_records",
        "outfit_generations",
        "prompt_generations",
    ]:
        if table_name not in table_names:
            continue

        column_names = {column["name"] for column in inspector.get_columns(table_name)}
        if "user_id" in column_names:
            continue

        with engine.begin() as connection:
            connection.execute(text(f"ALTER TABLE {table_name} ADD COLUMN user_id VARCHAR(36)"))


def reset_database_for_tests() -> None:
    global SessionLocal, engine

    engine.dispose()
    engine = _create_engine()
    SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

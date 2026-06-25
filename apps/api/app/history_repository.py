from datetime import datetime
from typing import Any, Literal
from uuid import uuid4

from sqlalchemy import delete, desc, select
from sqlalchemy.exc import SQLAlchemyError

from app import database
from app.database import (
    AiHubRecord,
    ContentGeneration,
    OutfitGeneration,
    ProductResearchRecord,
    PromptGeneration,
    RewriteGeneration,
    ViralAnalysisRecord,
)
from app.privacy import scrub_sensitive_payload


HistoryKind = Literal["content", "rewrite", "viral_analysis", "outfit", "prompt", "product_research", "ai_hub"]

MODEL_BY_KIND = {
    "content": ContentGeneration,
    "rewrite": RewriteGeneration,
    "viral_analysis": ViralAnalysisRecord,
    "outfit": OutfitGeneration,
    "prompt": PromptGeneration,
    "product_research": ProductResearchRecord,
    "ai_hub": AiHubRecord,
}

_database_ready = False


def ensure_database_ready() -> bool:
    global _database_ready

    if _database_ready:
        return True

    try:
        database.init_database()
    except SQLAlchemyError:
        return False

    _database_ready = True
    return True


def reset_history_repository_for_tests() -> None:
    global _database_ready

    _database_ready = False


def save_history_record(
    kind: HistoryKind,
    *,
    user_id: str,
    provider: str,
    model: str,
    mode: str,
    input_payload: dict[str, Any],
    output_payload: dict[str, Any],
) -> None:
    if not ensure_database_ready():
        return

    record_model = MODEL_BY_KIND[kind]
    record = record_model(
        id=str(uuid4()),
        provider=provider,
        model=model,
        mode=mode,
        user_id=user_id,
        input_payload=scrub_sensitive_payload(input_payload),
        output_payload=scrub_sensitive_payload(output_payload),
    )

    try:
        with database.SessionLocal() as session:
            session.add(record)
            session.commit()
    except SQLAlchemyError:
        return


def list_history_records(kind: HistoryKind, user_id: str, limit: int = 20) -> list[dict[str, Any]]:
    if not ensure_database_ready():
        return []

    record_model = MODEL_BY_KIND[kind]
    safe_limit = max(1, min(limit, 100))

    try:
        with database.SessionLocal() as session:
            records = session.scalars(
                select(record_model)
                .where(record_model.user_id == user_id)
                .order_by(desc(record_model.created_at))
                .limit(safe_limit)
            ).all()
    except SQLAlchemyError:
        return []

    return [_serialize_record(record) for record in records]


def delete_history_record(kind: HistoryKind, record_id: str, user_id: str) -> bool:
    if not ensure_database_ready():
        return False

    record_model = MODEL_BY_KIND[kind]

    try:
        with database.SessionLocal() as session:
            result = session.execute(
                delete(record_model).where(record_model.id == record_id, record_model.user_id == user_id)
            )
            session.commit()
    except SQLAlchemyError:
        return False

    return bool(result.rowcount)


def _serialize_record(record: Any) -> dict[str, Any]:
    created_at = record.created_at
    if isinstance(created_at, datetime):
        created_at_value = created_at.isoformat()
    else:
        created_at_value = str(created_at)

    return {
        "id": record.id,
        "created_at": created_at_value,
        "provider": record.provider,
        "model": record.model,
        "mode": record.mode,
        "input_payload": scrub_sensitive_payload(record.input_payload),
        "output_payload": scrub_sensitive_payload(record.output_payload),
    }

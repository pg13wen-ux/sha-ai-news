from datetime import UTC, datetime
from typing import Any, Literal
from uuid import uuid4

from fastapi import HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import or_, select

from app import database
from app.database import Asset
from app.privacy import scrub_sensitive_payload

AssetType = Literal[
    "content",
    "rewrite",
    "viral_analysis",
    "outfit",
    "prompt",
    "product_research",
    "batch_result",
    "manual",
]


class AssetCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    assetType: AssetType
    category: str = Field(default="未分类", max_length=80)
    tags: list[str] = Field(default_factory=list)
    source: str = Field(default="手动保存", max_length=80)
    contentPayload: dict[str, Any] = Field(default_factory=dict)
    summary: str = Field(default="", max_length=2000)


class AssetResponse(BaseModel):
    id: str
    title: str
    assetType: str
    category: str
    tags: list[str]
    source: str
    contentPayload: dict[str, Any]
    summary: str
    createdAt: datetime
    updatedAt: datetime


def create_asset_record(payload: AssetCreateRequest, user_id: str) -> AssetResponse:
    database.init_database()
    now = datetime.now(UTC)
    content_payload = scrub_sensitive_payload(payload.contentPayload)
    asset = Asset(
        id=str(uuid4()),
        user_id=user_id,
        title=payload.title.strip(),
        asset_type=payload.assetType,
        category=payload.category.strip() or "未分类",
        tags=normalize_tags(payload.tags),
        source=payload.source.strip() or "手动保存",
        content_payload=content_payload,
        summary=payload.summary.strip() or build_summary(content_payload),
        created_at=now,
        updated_at=now,
    )

    with database.SessionLocal() as session:
        session.add(asset)
        session.commit()
        session.refresh(asset)
        return serialize_asset(asset)


def list_asset_records(
    user_id: str,
    asset_type: str | None = None,
    keyword: str | None = None,
    limit: int = 50,
) -> list[AssetResponse]:
    database.init_database()
    safe_limit = max(1, min(limit, 100))

    with database.SessionLocal() as session:
        statement = select(Asset).where(Asset.user_id == user_id)
        if asset_type:
            statement = statement.where(Asset.asset_type == asset_type)
        if keyword:
            pattern = f"%{keyword.strip()}%"
            statement = statement.where(
                or_(
                    Asset.title.ilike(pattern),
                    Asset.category.ilike(pattern),
                    Asset.source.ilike(pattern),
                    Asset.summary.ilike(pattern),
                )
            )

        assets = session.scalars(statement.order_by(Asset.created_at.desc()).limit(safe_limit)).all()
        return [serialize_asset(asset) for asset in assets]


def get_asset_record(asset_id: str, user_id: str) -> AssetResponse:
    database.init_database()
    with database.SessionLocal() as session:
        asset = session.get(Asset, asset_id)
        if not asset or asset.user_id != user_id:
            raise HTTPException(status_code=404, detail="素材不存在。")
        return serialize_asset(asset)


def delete_asset_record(asset_id: str, user_id: str) -> bool:
    database.init_database()
    with database.SessionLocal() as session:
        asset = session.get(Asset, asset_id)
        if not asset or asset.user_id != user_id:
            return False
        session.delete(asset)
        session.commit()
        return True


def serialize_asset(asset: Asset) -> AssetResponse:
    return AssetResponse(
        id=asset.id,
        title=asset.title,
        assetType=asset.asset_type,
        category=asset.category,
        tags=[str(tag) for tag in (asset.tags or [])],
        source=asset.source,
        contentPayload=scrub_sensitive_payload(asset.content_payload),
        summary=asset.summary,
        createdAt=asset.created_at,
        updatedAt=asset.updated_at,
    )


def normalize_tags(tags: list[str]) -> list[str]:
    normalized: list[str] = []
    for tag in tags:
        value = str(tag).strip()
        if value and value not in normalized:
            normalized.append(value[:40])
    return normalized[:12]


def build_summary(payload: dict[str, Any]) -> str:
    for key in ["summary", "title", "coverTitle", "hook", "cta"]:
        value = payload.get(key)
        if value:
            return str(value)[:2000]
    return "已保存素材"

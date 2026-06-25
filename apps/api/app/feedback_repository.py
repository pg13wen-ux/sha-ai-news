from datetime import datetime
from typing import Literal
from uuid import uuid4

from pydantic import BaseModel, Field
from sqlalchemy import delete, desc, select

from app import database
from app.database import FeedbackRecord


FeedbackModule = Literal["内容工厂", "AI仿写", "爆款拆解", "搭配助手", "AI提示词"]
UsableStatus = Literal["是", "否", "需修改"]
IssueType = Literal["太AI", "太长", "不像抖音", "CTA太硬", "服饰不专业", "拆解太空", "提示词不可用", "其他"]


class FeedbackCreateRequest(BaseModel):
    module: FeedbackModule
    inputText: str = Field(min_length=1, max_length=4000)
    outputSummary: str = Field(min_length=1, max_length=4000)
    score: int = Field(ge=1, le=10)
    usableStatus: UsableStatus
    issueType: IssueType
    suggestion: str = Field(min_length=1, max_length=4000)


class FeedbackResponse(BaseModel):
    id: str
    userId: str
    module: str
    inputText: str
    outputSummary: str
    score: int
    usableStatus: str
    issueType: str
    suggestion: str
    createdAt: datetime


def create_feedback_record(payload: FeedbackCreateRequest, user_id: str) -> FeedbackResponse:
    database.init_database()
    record = FeedbackRecord(
        id=str(uuid4()),
        user_id=user_id,
        module=payload.module,
        input_text=payload.inputText,
        output_summary=payload.outputSummary,
        score=payload.score,
        usable_status=payload.usableStatus,
        issue_type=payload.issueType,
        suggestion=payload.suggestion,
    )

    with database.SessionLocal() as session:
        session.add(record)
        session.commit()
        session.refresh(record)

    return serialize_feedback_record(record)


def list_feedback_records(user_id: str, limit: int = 50) -> list[FeedbackResponse]:
    database.init_database()
    safe_limit = max(1, min(limit, 100))

    with database.SessionLocal() as session:
        records = session.scalars(
            select(FeedbackRecord)
            .where(FeedbackRecord.user_id == user_id)
            .order_by(desc(FeedbackRecord.created_at))
            .limit(safe_limit)
        ).all()

    return [serialize_feedback_record(record) for record in records]


def delete_feedback_record(record_id: str, user_id: str) -> bool:
    database.init_database()

    with database.SessionLocal() as session:
        result = session.execute(
            delete(FeedbackRecord).where(FeedbackRecord.id == record_id, FeedbackRecord.user_id == user_id)
        )
        session.commit()

    return bool(result.rowcount)


def serialize_feedback_record(record: FeedbackRecord) -> FeedbackResponse:
    return FeedbackResponse(
        id=record.id,
        userId=record.user_id,
        module=record.module,
        inputText=record.input_text,
        outputSummary=record.output_summary,
        score=record.score,
        usableStatus=record.usable_status,
        issueType=record.issue_type,
        suggestion=record.suggestion,
        createdAt=record.created_at,
    )

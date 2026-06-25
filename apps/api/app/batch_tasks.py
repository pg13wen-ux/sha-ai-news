import csv
import os
from io import StringIO
from datetime import UTC, datetime
from typing import Any, Literal
from uuid import uuid4

from fastapi import HTTPException
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel, Field
from sqlalchemy import delete, select

from app import database
from app.auth import AuthUser, increment_ai_usage
from app.content_generator import ContentGenerateRequest, get_content_generator
from app.database import BatchTask, BatchTaskItem, User
from app.outfit_generator import OutfitGenerateRequest, get_outfit_generator
from app.product_research_generator import ProductAnalyzeRequest, ProductRecommendRequest, get_product_research_generator
from app.prompt_generator import PromptGenerateRequest, get_prompt_generator
from app.rewrite_generator import RewriteGenerateRequest, get_rewrite_generator

BatchTaskType = Literal["content-factory", "rewrite", "prompt-engine", "outfit", "product-research"]
BatchTaskStatus = Literal["pending", "running", "completed", "failed"]
BatchTaskItemStatus = Literal["pending", "running", "completed", "failed"]


class BatchTaskCreateRequest(BaseModel):
    taskType: BatchTaskType
    requestedCount: int = Field(ge=1, le=20)
    inputPayload: dict[str, Any] = Field(default_factory=dict)


class BatchTaskItemResponse(BaseModel):
    id: str
    itemIndex: int
    status: str
    outputPayload: dict[str, Any] | None = None
    errorMessage: str | None = None


class BatchTaskResponse(BaseModel):
    id: str
    taskType: str
    inputPayload: dict[str, Any]
    requestedCount: int
    status: str
    successCount: int
    failedCount: int
    createdAt: datetime
    completedAt: datetime | None = None
    items: list[BatchTaskItemResponse] = Field(default_factory=list)


class BatchTaskExport(BaseModel):
    content: str
    media_type: str
    filename: str


def create_batch_task(payload: BatchTaskCreateRequest, current_user: AuthUser) -> BatchTaskResponse:
    database.init_database()
    ensure_batch_quota_available(current_user.id, payload.requestedCount)

    task_id = str(uuid4())
    task = BatchTask(
        id=task_id,
        user_id=current_user.id,
        task_type=payload.taskType,
        input_payload=payload.inputPayload,
        requested_count=payload.requestedCount,
        status="pending",
        success_count=0,
        failed_count=0,
        created_at=datetime.now(UTC),
    )

    items = [
        BatchTaskItem(
            id=str(uuid4()),
            batch_task_id=task_id,
            item_index=index,
            status="pending",
            output_payload=None,
            error_message=None,
        )
        for index in range(1, payload.requestedCount + 1)
    ]

    with database.SessionLocal() as session:
        session.add(task)
        session.add_all(items)
        session.commit()

    enqueue_batch_task(task_id)
    return get_batch_task(task_id, current_user.id)


def list_batch_tasks(user_id: str, limit: int = 20) -> list[BatchTaskResponse]:
    database.init_database()
    safe_limit = max(1, min(limit, 50))
    with database.SessionLocal() as session:
        tasks = (
            session.scalars(
                select(BatchTask)
                .where(BatchTask.user_id == user_id)
                .order_by(BatchTask.created_at.desc())
                .limit(safe_limit)
            )
            .all()
        )
        return [serialize_batch_task(task, load_items(session, task.id)) for task in tasks]


def get_batch_task(task_id: str, user_id: str) -> BatchTaskResponse:
    database.init_database()
    with database.SessionLocal() as session:
        task = session.get(BatchTask, task_id)
        if not task or task.user_id != user_id:
            raise HTTPException(status_code=404, detail="批量任务不存在。")
        return serialize_batch_task(task, load_items(session, task.id))


def delete_batch_task(task_id: str, user_id: str) -> bool:
    database.init_database()
    with database.SessionLocal() as session:
        task = session.get(BatchTask, task_id)
        if not task or task.user_id != user_id:
            return False
        session.execute(delete(BatchTaskItem).where(BatchTaskItem.batch_task_id == task_id))
        session.delete(task)
        session.commit()
        return True


def export_batch_task(task_id: str, user_id: str, export_format: str) -> BatchTaskExport:
    normalized_format = export_format.strip().lower()
    if normalized_format not in {"txt", "csv"}:
        raise HTTPException(status_code=400, detail="不支持的导出格式。")

    task = get_batch_task(task_id, user_id)
    if normalized_format == "txt":
        return BatchTaskExport(
            content=build_txt_export(task),
            media_type="text/plain; charset=utf-8",
            filename=build_export_filename(task, "txt"),
        )

    return BatchTaskExport(
        content=build_csv_export(task),
        media_type="text/csv; charset=utf-8",
        filename=build_export_filename(task, "csv"),
    )


def enqueue_batch_task(task_id: str) -> None:
    from app.batch_task_worker import execute_batch_task

    if os.getenv("CELERY_TASK_ALWAYS_EAGER", "").lower() == "true" or database.get_database_url().startswith("sqlite"):
        execute_batch_task.apply(args=(task_id,))
        return

    try:
        execute_batch_task.delay(task_id)
    except Exception:
        execute_batch_task.apply(args=(task_id,))


def ensure_batch_quota_available(user_id: str, requested_count: int) -> None:
    with database.SessionLocal() as session:
        user = session.get(User, user_id)
        if not user:
            raise HTTPException(status_code=401, detail="请先登录后再使用。")
        remaining = user.ai_quota_total - user.ai_quota_used
        if remaining < requested_count:
            raise HTTPException(status_code=403, detail="AI额度不足，无法创建该批量任务。")


def load_items(session, task_id: str) -> list[BatchTaskItem]:
    return list(
        session.scalars(
            select(BatchTaskItem)
            .where(BatchTaskItem.batch_task_id == task_id)
            .order_by(BatchTaskItem.item_index.asc())
        )
    )


def serialize_batch_task(task: BatchTask, items: list[BatchTaskItem]) -> BatchTaskResponse:
    return BatchTaskResponse(
        id=task.id,
        taskType=task.task_type,
        inputPayload=task.input_payload,
        requestedCount=task.requested_count,
        status=task.status,
        successCount=task.success_count,
        failedCount=task.failed_count,
        createdAt=task.created_at,
        completedAt=task.completed_at,
        items=[
            BatchTaskItemResponse(
                id=item.id,
                itemIndex=item.item_index,
                status=item.status,
                outputPayload=item.output_payload,
                errorMessage=item.error_message,
            )
            for item in items
        ],
    )


def build_export_filename(task: BatchTaskResponse, extension: str) -> str:
    created = task.createdAt.strftime("%Y%m%d%H%M")
    return f"batch-task-{created}-{task.id[:8]}.{extension}"


def build_txt_export(task: BatchTaskResponse) -> str:
    lines = [
        f"任务名称/类型：{task_type_label(task.taskType)}批量任务",
        f"任务ID：{task.id}",
        f"创建时间：{task.createdAt.isoformat()}",
        f"总数：{task.requestedCount}",
        f"成功：{task.successCount}",
        f"失败：{task.failedCount}",
        "",
    ]

    for item in task.items:
        lines.extend(
            [
                f"第 {item.itemIndex} 条",
                f"状态：{item.status}",
                f"结果摘要/正文：{summarize_output(item.outputPayload)}",
            ]
        )
        if item.errorMessage:
            lines.append(f"错误信息：{item.errorMessage}")
        lines.append("")

    return "\n".join(lines).strip() + "\n"


def build_csv_export(task: BatchTaskResponse) -> str:
    buffer = StringIO()
    writer = csv.DictWriter(buffer, fieldnames=["item_index", "status", "output_summary", "error_message"], lineterminator="\n")
    writer.writeheader()
    for item in task.items:
        writer.writerow(
            {
                "item_index": item.itemIndex,
                "status": item.status,
                "output_summary": summarize_output(item.outputPayload),
                "error_message": item.errorMessage or "",
            }
        )
    return buffer.getvalue()


def summarize_output(output: dict[str, Any] | None) -> str:
    if not output:
        return "暂无输出"

    generated_items = output.get("generatedItems")
    if isinstance(generated_items, list) and generated_items:
        return summarize_mapping(generated_items[0])

    prompts = output.get("prompts")
    if isinstance(prompts, list) and prompts:
        return summarize_mapping(prompts[0])

    outfits = output.get("outfits")
    if isinstance(outfits, list) and outfits:
        return summarize_mapping(outfits[0])

    recommendations = output.get("recommendations")
    if isinstance(recommendations, list) and recommendations:
        return summarize_mapping(recommendations[0])

    analysis = output.get("analysis")
    if isinstance(analysis, dict):
        return "；".join(str(value) for value in list(analysis.values())[:3])

    return str(output)


def summarize_mapping(value: Any) -> str:
    if not isinstance(value, dict):
        return str(value)

    parts = []
    for key in ["title", "coverTitle", "hook", "productName", "imagePrompt", "cta"]:
        item = value.get(key)
        if item:
            parts.append(str(item))
    if parts:
        return "；".join(parts)
    return str(value)


def task_type_label(task_type: str) -> str:
    return {
        "content-factory": "内容工厂",
        "rewrite": "AI仿写",
        "prompt-engine": "AI提示词",
        "outfit": "搭配助手",
        "product-research": "选品中心",
    }.get(task_type, task_type)


def run_batch_task(task_id: str) -> None:
    database.init_database()
    task = mark_task_running(task_id)
    if not task:
        return

    success_count = 0
    failed_count = 0

    with database.SessionLocal() as session:
        items = load_items(session, task_id)

    for item in items:
        try:
            mark_item_running(item.id)
            output = execute_single_item(task.task_type, task.input_payload, item.item_index)
            mark_item_completed(item.id, output)
            increment_ai_usage(task.user_id)
            success_count += 1
        except Exception as exc:
            mark_item_failed(item.id, readable_error(exc))
            failed_count += 1

    mark_task_finished(task_id, success_count, failed_count)


def mark_task_running(task_id: str) -> BatchTask | None:
    with database.SessionLocal() as session:
        task = session.get(BatchTask, task_id)
        if not task or task.status in {"completed", "failed"}:
            return None
        task.status = "running"
        session.commit()
        session.refresh(task)
        return task


def mark_item_running(item_id: str) -> None:
    with database.SessionLocal() as session:
        item = session.get(BatchTaskItem, item_id)
        if not item:
            return
        item.status = "running"
        session.commit()


def mark_item_completed(item_id: str, output: dict[str, Any]) -> None:
    with database.SessionLocal() as session:
        item = session.get(BatchTaskItem, item_id)
        if not item:
            return
        item.status = "completed"
        item.output_payload = output
        item.error_message = None
        session.commit()


def mark_item_failed(item_id: str, error_message: str) -> None:
    with database.SessionLocal() as session:
        item = session.get(BatchTaskItem, item_id)
        if not item:
            return
        item.status = "failed"
        item.error_message = error_message[:1000]
        session.commit()


def mark_task_finished(task_id: str, success_count: int, failed_count: int) -> None:
    with database.SessionLocal() as session:
        task = session.get(BatchTask, task_id)
        if not task:
            return
        task.success_count = success_count
        task.failed_count = failed_count
        task.status = "completed" if success_count > 0 else "failed"
        task.completed_at = datetime.now(UTC)
        session.commit()


def execute_single_item(task_type: str, input_payload: dict[str, Any], item_index: int) -> dict[str, Any]:
    payload = {**input_payload}
    product_name = str(payload.get("productName") or "女装高腰阔腿裤").strip()
    category = str(payload.get("category") or "女装").strip()
    content_category = normalize_choice(category, {"女装", "男装", "美妆", "家居", "数码"}, "女装")
    prompt_category = normalize_choice(category, {"女装", "男装", "美妆", "家居", "数码", "鞋包配饰"}, "女装")
    research_category = normalize_choice(category, {"女装", "男装", "美妆", "家居", "零食", "母婴"}, "女装")
    outfit_category = normalize_choice(category, {"女装", "男装", "鞋包配饰"}, "女装")
    selling_points = str(payload.get("sellingPoints") or "显高、显瘦、通勤日常都能穿").strip()
    target_audience = str(payload.get("targetAudience") or "小个子女生").strip()
    style = str(payload.get("style") or "通勤").strip()
    scene = str(payload.get("scene") or "日常通勤").strip()

    if task_type == "content-factory":
        request = ContentGenerateRequest(
            productName=product_name,
            category=content_category,
            sellingPoints=selling_points,
            targetAudience=target_audience,
            contentType=payload.get("contentType") or "article",
            template=payload.get("template") or "抖音图文",
            tone=payload.get("tone") or "种草",
            ctaStrength=payload.get("ctaStrength") or "中",
            count=1,
        )
        return jsonable_encoder(get_content_generator().generate(request))

    if task_type == "rewrite":
        request = RewriteGenerateRequest(
            originalTitle=payload.get("originalTitle") or f"{product_name}爆款结构参考",
            originalStructure=payload.get("originalStructure") or "开头提出痛点，中段展示卖点和场景，结尾自然引导查看商品。",
            targetProduct=product_name,
            targetCategory=category,
            targetAudience=target_audience,
            rewriteMode=payload.get("rewriteMode") or "保留结构，替换商品",
            contentType=payload.get("contentType") or "article",
            rewriteStrength=payload.get("rewriteStrength") or "中度",
            style=style,
            scene=scene,
            persona=payload.get("persona") or "真实试穿分享",
        )
        return jsonable_encoder(get_rewrite_generator().generate(request))

    if task_type == "prompt-engine":
        request = PromptGenerateRequest(
            mode=payload.get("mode") or "generate",
            category=prompt_category,
            productName=product_name,
            sellingPoints=selling_points,
            targetAudience=target_audience,
            visualStyle=payload.get("visualStyle") or style,
            scene=scene,
            imageDescription=payload.get("imageDescription") or "",
            referenceText=payload.get("referenceText") or "",
            outputCount=1,
        )
        return jsonable_encoder(get_prompt_generator().generate(request))

    if task_type == "outfit":
        request = OutfitGenerateRequest(
            productName=product_name,
            category=outfit_category,
            sellingPoints=selling_points,
            price=str(payload.get("price") or payload.get("priceRange") or "79-159"),
            gender=payload.get("gender") or ("男" if category == "男装" else "女"),
            heightRange=payload.get("heightRange") or "155-165",
            bodyType=payload.get("bodyType") or "梨形身材",
            style=style,
            scene=scene,
            generationMode=payload.get("generationMode") or "带货穿搭",
        )
        return jsonable_encoder(get_outfit_generator().generate(request))

    if task_type == "product-research":
        generator = get_product_research_generator()
        mode = payload.get("researchMode") or "recommend"
        if mode == "analyze":
            request = ProductAnalyzeRequest(
                source=payload.get("source") or f"{product_name}，{selling_points}，适合{target_audience}。"
            )
            return jsonable_encoder(generator.analyze(request))
        request = ProductRecommendRequest(
            category=research_category,
            shopPositioning=payload.get("shopPositioning") or f"{style}{category}",
            targetAudience=target_audience,
            priceRange=str(payload.get("priceRange") or "79-159"),
        )
        return jsonable_encoder(generator.recommend(request))

    raise ValueError("unsupported_batch_task_type")


def readable_error(exc: Exception) -> str:
    detail = getattr(exc, "detail", None)
    if detail:
        return str(detail)
    return str(exc) or "生成失败"


def normalize_choice(value: str, allowed: set[str], fallback: str) -> str:
    return value if value in allowed else fallback

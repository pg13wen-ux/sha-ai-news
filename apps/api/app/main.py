from typing import Literal
import os

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.encoders import jsonable_encoder
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from app.auth import (
    AuthResponse,
    AuthUser,
    LoginRequest,
    RegisterRequest,
    ensure_ai_quota_available,
    get_current_user,
    increment_ai_usage,
    login_user,
    register_user,
    validate_jwt_secret_for_environment,
)
from app.ai_hub_generator import AiHubPlanRequest, AiHubPlanResponse, get_ai_hub_generator
from app.analytics_repository import (
    AnalyticsEventCreateRequest,
    AnalyticsEventResponse,
    AnalyticsStatsResponse,
    create_analytics_event,
    get_analytics_stats,
    record_analytics_event,
)
from app.assets_repository import (
    AssetCreateRequest,
    AssetResponse,
    create_asset_record,
    delete_asset_record,
    get_asset_record,
    list_asset_records,
)
from app.batch_tasks import (
    BatchTaskCreateRequest,
    BatchTaskResponse,
    create_batch_task,
    delete_batch_task,
    export_batch_task,
    get_batch_task,
    list_batch_tasks,
)
from app.content_generator import ContentGenerateRequest, ContentGenerateResponse, get_content_generator
from app.feedback_repository import (
    FeedbackCreateRequest,
    FeedbackResponse,
    create_feedback_record,
    delete_feedback_record,
    list_feedback_records,
)
from app.history_repository import delete_history_record, list_history_records, save_history_record
from app.outfit_generator import OutfitGenerateRequest, OutfitGenerateResponse, get_outfit_generator
from app.monitor.router import router as monitor_router
from app.orders import (
    OrderConfirmRequest,
    OrderCreateRequest,
    OrderCreateResponse,
    OrderResponse,
    confirm_order,
    create_order,
    get_order,
    list_orders,
    mark_order_paid_from_provider,
)
from app.plans import Plan, list_plans
from app.prompt_generator import (
    PromptGenerateRequest,
    PromptGenerateResponse,
    get_prompt_generator,
    image_metadata_from_request,
)
from app.payment_provider import decrypt_wechat_resource, verify_wechat_signature
from app.product_research_generator import (
    ProductAnalyzeRequest,
    ProductAnalyzeResponse,
    ProductRecommendRequest,
    ProductRecommendResponse,
    get_product_research_generator,
)
from app.rate_limit import check_ai_rate_limit
from app.rewrite_generator import RewriteGenerateRequest, RewriteGenerateResponse, get_rewrite_generator
from app.viral_analysis_generator import (
    ViralAnalysisRequest,
    ViralAnalysisResponse,
    get_viral_analysis_generator,
)

validate_jwt_secret_for_environment()

app = FastAPI(title="抖货AI API", version="0.1.0")


def get_frontend_origins() -> list[str]:
    origin = os.getenv("FRONTEND_ORIGIN", "http://localhost:3000").strip()
    return [origin]

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_frontend_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(monitor_router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "douhuo-ai-api"}


@app.post("/api/auth/register", response_model=AuthResponse)
def register(payload: RegisterRequest) -> AuthResponse:
    response = register_user(payload)
    record_analytics_event(response.user.id, "register", "/register", {"email": response.user.email})
    return response


@app.post("/api/auth/login", response_model=AuthResponse)
def login(payload: LoginRequest) -> AuthResponse:
    response = login_user(payload)
    record_analytics_event(response.user.id, "login", "/login", {"email": response.user.email})
    return response


@app.get("/api/auth/me", response_model=AuthUser)
def me(current_user: AuthUser = Depends(get_current_user)) -> AuthUser:
    return current_user


@app.get("/api/plans", response_model=dict[str, list[Plan]])
def get_plans() -> dict[str, list[Plan]]:
    return {"plans": list_plans()}


@app.post("/api/orders/create", response_model=OrderCreateResponse)
def create_payment_order(
    payload: OrderCreateRequest,
    current_user: AuthUser = Depends(get_current_user),
) -> OrderCreateResponse:
    return create_order(payload.plan, current_user.id)


@app.post("/api/orders/confirm", response_model=dict[str, OrderResponse])
def confirm_payment_order(
    payload: OrderConfirmRequest,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, OrderResponse]:
    return {"order": confirm_order(payload.orderNo, current_user.id)}


@app.get("/api/orders/history", response_model=dict[str, list[OrderResponse]])
def get_order_history(
    limit: int = 20,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, list[OrderResponse]]:
    return {"orders": list_orders(current_user.id, limit)}


@app.get("/api/orders/{order_id}", response_model=dict[str, OrderResponse])
def get_payment_order(
    order_id: str,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, OrderResponse]:
    return {"order": get_order(order_id, current_user.id)}


@app.post("/api/payments/wechat/notify")
async def handle_wechat_payment_notify(
    request: Request,
    wechatpay_timestamp: str = Header(alias="Wechatpay-Timestamp"),
    wechatpay_nonce: str = Header(alias="Wechatpay-Nonce"),
    wechatpay_signature: str = Header(alias="Wechatpay-Signature"),
    wechatpay_serial: str = Header(alias="Wechatpay-Serial"),
) -> dict[str, str]:
    _ = wechatpay_serial
    body = (await request.body()).decode("utf-8")
    try:
        verify_wechat_signature(
            timestamp=wechatpay_timestamp,
            nonce=wechatpay_nonce,
            body=body,
            signature=wechatpay_signature,
        )
        payload = jsonable_encoder(await request.json())
        resource = payload.get("resource")
        if not isinstance(resource, dict):
            raise ValueError("missing_resource")
        transaction = decrypt_wechat_resource(resource)
        if transaction.get("trade_state") != "SUCCESS":
            return {"code": "SUCCESS", "message": "ignored"}
        order_no = str(transaction.get("out_trade_no", ""))
        transaction_id = str(transaction.get("transaction_id", ""))
        amount = transaction.get("amount") or {}
        amount_total = amount.get("total") if isinstance(amount, dict) else None
        if not order_no or not transaction_id:
            raise ValueError("missing_order_or_transaction")
        mark_order_paid_from_provider(
            order_no=order_no,
            payment_txn_id=transaction_id,
            amount_total=amount_total if isinstance(amount_total, int) else None,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail="微信支付通知校验失败") from exc

    return {"code": "SUCCESS", "message": "成功"}


@app.post("/api/content/generate", response_model=ContentGenerateResponse, response_model_exclude_none=True)
def generate_content(
    payload: ContentGenerateRequest,
    current_user: AuthUser = Depends(get_current_user),
) -> ContentGenerateResponse:
    check_ai_rate_limit(current_user)
    ensure_ai_quota_available(current_user)
    generator = get_content_generator()
    response = generator.generate(payload)
    save_generation_history("content", current_user.id, payload, response)
    increment_ai_usage(current_user.id)
    return response


@app.post("/api/rewrite/generate", response_model=RewriteGenerateResponse, response_model_exclude_none=True)
def generate_rewrite(
    payload: RewriteGenerateRequest,
    current_user: AuthUser = Depends(get_current_user),
) -> RewriteGenerateResponse:
    check_ai_rate_limit(current_user)
    ensure_ai_quota_available(current_user)
    generator = get_rewrite_generator()
    response = generator.generate(payload)
    save_generation_history("rewrite", current_user.id, payload, response)
    increment_ai_usage(current_user.id)
    return response


@app.post("/api/viral-analysis/analyze", response_model=ViralAnalysisResponse, response_model_exclude_none=True)
def analyze_viral_content(
    payload: ViralAnalysisRequest,
    current_user: AuthUser = Depends(get_current_user),
) -> ViralAnalysisResponse:
    check_ai_rate_limit(current_user)
    ensure_ai_quota_available(current_user)
    generator = get_viral_analysis_generator()
    response = generator.analyze(payload)
    save_generation_history("viral_analysis", current_user.id, payload, response)
    increment_ai_usage(current_user.id)
    return response


@app.post("/api/outfit/generate", response_model=OutfitGenerateResponse, response_model_exclude_none=True)
def generate_outfit(
    payload: OutfitGenerateRequest,
    current_user: AuthUser = Depends(get_current_user),
) -> OutfitGenerateResponse:
    check_ai_rate_limit(current_user)
    ensure_ai_quota_available(current_user)
    generator = get_outfit_generator()
    response = generator.generate(payload)
    save_generation_history("outfit", current_user.id, payload, response)
    increment_ai_usage(current_user.id)
    return response


@app.post("/api/prompts/generate", response_model=PromptGenerateResponse, response_model_exclude_none=True)
def generate_prompt(
    payload: PromptGenerateRequest,
    current_user: AuthUser = Depends(get_current_user),
) -> PromptGenerateResponse:
    check_ai_rate_limit(current_user)
    ensure_ai_quota_available(current_user)
    generator = get_prompt_generator()
    response = generator.generate(payload)
    save_generation_history("prompt", current_user.id, payload, response)
    increment_ai_usage(current_user.id)
    return response


@app.post("/api/product-research/recommend", response_model=ProductRecommendResponse)
def recommend_products(
    payload: ProductRecommendRequest,
    current_user: AuthUser = Depends(get_current_user),
) -> ProductRecommendResponse:
    check_ai_rate_limit(current_user)
    ensure_ai_quota_available(current_user)
    generator = get_product_research_generator()
    response = generator.recommend(payload)
    save_generation_history("product_research", current_user.id, payload, response, history_mode="recommend")
    increment_ai_usage(current_user.id)
    return response


@app.post("/api/product-research/analyze", response_model=ProductAnalyzeResponse)
def analyze_product_competitor(
    payload: ProductAnalyzeRequest,
    current_user: AuthUser = Depends(get_current_user),
) -> ProductAnalyzeResponse:
    check_ai_rate_limit(current_user)
    ensure_ai_quota_available(current_user)
    generator = get_product_research_generator()
    response = generator.analyze(payload)
    save_generation_history("product_research", current_user.id, payload, response, history_mode="analyze")
    increment_ai_usage(current_user.id)
    return response


@app.post("/api/ai-hub/plan", response_model=AiHubPlanResponse)
def plan_ai_operations(
    payload: AiHubPlanRequest,
    current_user: AuthUser = Depends(get_current_user),
) -> AiHubPlanResponse:
    check_ai_rate_limit(current_user)
    ensure_ai_quota_available(current_user)
    generator = get_ai_hub_generator()
    response = generator.plan(payload)
    save_generation_history("ai_hub", current_user.id, payload, response)
    increment_ai_usage(current_user.id)
    return response


@app.post("/api/batch-tasks", response_model=BatchTaskResponse)
def create_batch_ai_task(
    payload: BatchTaskCreateRequest,
    current_user: AuthUser = Depends(get_current_user),
) -> BatchTaskResponse:
    check_ai_rate_limit(current_user)
    return create_batch_task(payload, current_user)


@app.get("/api/batch-tasks", response_model=dict[str, list[BatchTaskResponse]])
def get_batch_ai_tasks(
    limit: int = 20,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, list[BatchTaskResponse]]:
    return {"tasks": list_batch_tasks(current_user.id, limit)}


@app.get("/api/batch-tasks/{task_id}/export")
def export_batch_ai_task(
    task_id: str,
    format: str = "txt",
    current_user: AuthUser = Depends(get_current_user),
) -> Response:
    exported = export_batch_task(task_id, current_user.id, format)
    return Response(
        content=exported.content,
        media_type=exported.media_type,
        headers={"Content-Disposition": f"attachment; filename={exported.filename}"},
    )


@app.get("/api/batch-tasks/{task_id}", response_model=BatchTaskResponse)
def get_batch_ai_task(
    task_id: str,
    current_user: AuthUser = Depends(get_current_user),
) -> BatchTaskResponse:
    return get_batch_task(task_id, current_user.id)


@app.delete("/api/batch-tasks/{task_id}")
def delete_batch_ai_task(
    task_id: str,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, bool]:
    return {"deleted": delete_batch_task(task_id, current_user.id)}


@app.post("/api/feedback", response_model=FeedbackResponse)
def create_feedback(
    payload: FeedbackCreateRequest,
    current_user: AuthUser = Depends(get_current_user),
) -> FeedbackResponse:
    return create_feedback_record(payload, current_user.id)


@app.get("/api/feedback", response_model=dict[str, list[FeedbackResponse]])
def get_feedback(
    limit: int = 50,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, list[FeedbackResponse]]:
    return {"records": list_feedback_records(current_user.id, limit)}


@app.delete("/api/feedback/{record_id}")
def delete_feedback(
    record_id: str,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, bool]:
    return {"deleted": delete_feedback_record(record_id, current_user.id)}


@app.get("/api/content/history")
def get_content_history(
    limit: int = 20,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, list[dict]]:
    return {"records": list_history_records("content", current_user.id, limit)}


@app.get("/api/rewrite/history")
def get_rewrite_history(
    limit: int = 20,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, list[dict]]:
    return {"records": list_history_records("rewrite", current_user.id, limit)}


@app.get("/api/viral-analysis/history")
def get_viral_analysis_history(
    limit: int = 20,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, list[dict]]:
    return {"records": list_history_records("viral_analysis", current_user.id, limit)}


@app.get("/api/outfit/history")
def get_outfit_history(
    limit: int = 20,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, list[dict]]:
    return {"records": list_history_records("outfit", current_user.id, limit)}


@app.get("/api/prompts/history")
def get_prompt_history(
    limit: int = 20,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, list[dict]]:
    return {"records": list_history_records("prompt", current_user.id, limit)}


@app.get("/api/product-research/history")
def get_product_research_history(
    limit: int = 20,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, list[dict]]:
    return {"records": list_history_records("product_research", current_user.id, limit)}


@app.get("/api/ai-hub/history")
def get_ai_hub_history(
    limit: int = 20,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, list[dict]]:
    return {"records": list_history_records("ai_hub", current_user.id, limit)}


@app.post("/api/assets", response_model=AssetResponse)
def create_asset(
    payload: AssetCreateRequest,
    current_user: AuthUser = Depends(get_current_user),
) -> AssetResponse:
    return create_asset_record(payload, current_user.id)


@app.get("/api/assets", response_model=dict[str, list[AssetResponse]])
def get_assets(
    type: str | None = None,
    keyword: str | None = None,
    limit: int = 50,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, list[AssetResponse]]:
    return {"assets": list_asset_records(current_user.id, asset_type=type, keyword=keyword, limit=limit)}


@app.get("/api/assets/{asset_id}", response_model=AssetResponse)
def get_asset(
    asset_id: str,
    current_user: AuthUser = Depends(get_current_user),
) -> AssetResponse:
    return get_asset_record(asset_id, current_user.id)


@app.delete("/api/assets/{asset_id}")
def delete_asset(
    asset_id: str,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, bool]:
    return {"deleted": delete_asset_record(asset_id, current_user.id)}


@app.post("/api/analytics/event", response_model=AnalyticsEventResponse)
def track_analytics_event(
    payload: AnalyticsEventCreateRequest,
    current_user: AuthUser = Depends(get_current_user),
) -> AnalyticsEventResponse:
    return create_analytics_event(payload, current_user.id)


@app.get("/api/analytics/summary", response_model=AnalyticsStatsResponse)
def get_analytics_summary(
    current_user: AuthUser = Depends(get_current_user),
) -> AnalyticsStatsResponse:
    return get_analytics_stats(current_user.id)


@app.delete("/api/content/history/{record_id}")
def delete_content_history(
    record_id: str,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, bool]:
    return {"deleted": delete_history_record("content", record_id, current_user.id)}


@app.delete("/api/rewrite/history/{record_id}")
def delete_rewrite_history(
    record_id: str,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, bool]:
    return {"deleted": delete_history_record("rewrite", record_id, current_user.id)}


@app.delete("/api/viral-analysis/history/{record_id}")
def delete_viral_analysis_history(
    record_id: str,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, bool]:
    return {"deleted": delete_history_record("viral_analysis", record_id, current_user.id)}


@app.delete("/api/outfit/history/{record_id}")
def delete_outfit_history(
    record_id: str,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, bool]:
    return {"deleted": delete_history_record("outfit", record_id, current_user.id)}


@app.delete("/api/prompts/history/{record_id}")
def delete_prompt_history(
    record_id: str,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, bool]:
    return {"deleted": delete_history_record("prompt", record_id, current_user.id)}


@app.delete("/api/product-research/history/{record_id}")
def delete_product_research_history(
    record_id: str,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, bool]:
    return {"deleted": delete_history_record("product_research", record_id, current_user.id)}


@app.delete("/api/ai-hub/history/{record_id}")
def delete_ai_hub_history(
    record_id: str,
    current_user: AuthUser = Depends(get_current_user),
) -> dict[str, bool]:
    return {"deleted": delete_history_record("ai_hub", record_id, current_user.id)}


def save_generation_history(
    kind: Literal["content", "rewrite", "viral_analysis", "outfit", "prompt", "product_research", "ai_hub"],
    user_id: str,
    payload: object,
    response: object,
    history_mode: str | None = None,
) -> None:
    input_payload = jsonable_encoder(payload)
    if kind == "prompt" and isinstance(payload, PromptGenerateRequest):
        input_payload.pop("referenceImageBase64", None)
        input_payload.pop("referenceImageUrl", None)
        input_payload.update(image_metadata_from_request(payload))
    output_payload = jsonable_encoder(response)
    usage = output_payload.get("usage", {})

    save_history_record(
        kind,
        user_id=user_id,
        provider=output_payload.get("provider") or usage.get("provider") or "mock",
        model=output_payload.get("model") or usage.get("model") or "mock",
        mode=history_mode or output_payload.get("mode", "mock"),
        input_payload=input_payload,
        output_payload=output_payload,
    )

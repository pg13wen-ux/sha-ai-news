from datetime import UTC, datetime
from uuid import uuid4

from fastapi import HTTPException
from pydantic import BaseModel
from sqlalchemy import desc, select

from app import database
from app.analytics_repository import record_order_paid_event_once
from app.database import Order, User
from app.payment_provider import get_payment_provider, yuan_to_fen
from app.plans import get_plan


class OrderCreateRequest(BaseModel):
    plan: str


class OrderConfirmRequest(BaseModel):
    orderNo: str


class OrderResponse(BaseModel):
    id: str
    orderNo: str
    plan: str
    amount: float
    status: str
    paymentProvider: str
    paymentTxnId: str | None = None
    createdAt: datetime
    paidAt: datetime | None = None


class OrderCreateResponse(BaseModel):
    order: OrderResponse
    paymentProvider: str
    qrCodeUrl: str
    codeUrl: str
    orderId: str
    orderNo: str
    status: str


def create_order(plan_id: str, user_id: str) -> OrderCreateResponse:
    database.init_database()
    plan = get_plan(plan_id)
    if not plan:
        raise HTTPException(status_code=400, detail="未知套餐，请重新选择。")
    if plan.isTrial:
        raise HTTPException(status_code=400, detail="trial 仅首次注册赠送，不可重复领取。")

    provider = get_payment_provider()
    order_no = create_order_no()
    intent = provider.create_native_payment(order_no, plan.price, f"抖货AI {plan.name} 套餐")

    with database.SessionLocal() as session:
        order = Order(
            id=str(uuid4()),
            user_id=user_id,
            order_no=order_no,
            plan=plan.id,
            amount=plan.price,
            status="pending",
            payment_provider=intent.provider,
            payment_txn_id=None,
            created_at=datetime.now(UTC),
        )
        session.add(order)
        session.commit()
        session.refresh(order)

    serialized = serialize_order(order)
    return OrderCreateResponse(
        order=serialized,
        paymentProvider=intent.provider,
        qrCodeUrl=intent.qr_code_url,
        codeUrl=intent.qr_code_url,
        orderId=serialized.id,
        orderNo=serialized.orderNo,
        status=serialized.status,
    )


def confirm_order(order_no: str, user_id: str) -> OrderResponse:
    database.init_database()

    with database.SessionLocal() as session:
        order = session.scalar(select(Order).where(Order.order_no == order_no, Order.user_id == user_id))
        if not order:
            raise HTTPException(status_code=404, detail="订单不存在。")
        if order.status == "paid":
            return serialize_order(order)

        plan = get_plan(order.plan)
        if not plan or plan.isTrial:
            raise HTTPException(status_code=400, detail="订单套餐无效。")

        txn_id = get_payment_provider().confirm_payment(order.order_no)
        user = session.get(User, user_id)
        if not user:
            raise HTTPException(status_code=404, detail="用户不存在。")

        user.ai_quota_total += plan.quota
        user.plan = plan.id
        order.status = "paid"
        order.payment_txn_id = txn_id
        order.paid_at = datetime.now(UTC)
        session.commit()
        session.refresh(order)
        record_order_paid_event_once(
            user_id=order.user_id,
            order_id=order.id,
            order_no=order.order_no,
            plan=order.plan,
            amount=order.amount,
            payment_provider=order.payment_provider,
        )
        return serialize_order(order)


def get_order(order_id: str, user_id: str) -> OrderResponse:
    database.init_database()
    with database.SessionLocal() as session:
        order = session.scalar(select(Order).where(Order.id == order_id, Order.user_id == user_id))
        if not order:
            raise HTTPException(status_code=404, detail="订单不存在")
        return serialize_order(order)


def mark_order_paid_from_provider(
    *,
    order_no: str,
    payment_txn_id: str,
    amount_total: int | None = None,
) -> OrderResponse:
    database.init_database()

    with database.SessionLocal() as session:
        order = session.scalar(select(Order).where(Order.order_no == order_no))
        if not order:
            raise HTTPException(status_code=404, detail="订单不存在")
        if order.status == "paid":
            return serialize_order(order)
        if amount_total is not None and amount_total != yuan_to_fen(order.amount):
            raise HTTPException(status_code=400, detail="订单金额不匹配")

        plan = get_plan(order.plan)
        if not plan or plan.isTrial:
            raise HTTPException(status_code=400, detail="订单套餐无效")
        user = session.get(User, order.user_id)
        if not user:
            raise HTTPException(status_code=404, detail="用户不存在")

        user.ai_quota_total += plan.quota
        user.plan = plan.id
        order.status = "paid"
        order.payment_txn_id = payment_txn_id
        order.paid_at = datetime.now(UTC)
        session.commit()
        session.refresh(order)
        record_order_paid_event_once(
            user_id=order.user_id,
            order_id=order.id,
            order_no=order.order_no,
            plan=order.plan,
            amount=order.amount,
            payment_provider=order.payment_provider,
        )
        return serialize_order(order)


def list_orders(user_id: str, limit: int = 20) -> list[OrderResponse]:
    database.init_database()
    safe_limit = max(1, min(limit, 100))
    with database.SessionLocal() as session:
        orders = session.scalars(
            select(Order).where(Order.user_id == user_id).order_by(desc(Order.created_at)).limit(safe_limit)
        ).all()
        return [serialize_order(order) for order in orders]


def serialize_order(order: Order) -> OrderResponse:
    return OrderResponse(
        id=order.id,
        orderNo=order.order_no,
        plan=order.plan,
        amount=order.amount,
        status=order.status,
        paymentProvider=order.payment_provider,
        paymentTxnId=order.payment_txn_id,
        createdAt=order.created_at,
        paidAt=order.paid_at,
    )


def create_order_no() -> str:
    return f"DH{datetime.now(UTC).strftime('%Y%m%d%H%M%S')}{uuid4().hex[:10].upper()}"

from fastapi.testclient import TestClient
from sqlalchemy import select
import base64
import json
import time
from datetime import UTC, datetime

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app import database
from app.database import AnalyticsEvent, Order, User
from app.main import app


def register(client: TestClient, email: str) -> dict:
    response = client.post(
        "/api/auth/register",
        json={"email": email, "password": "demo123456", "name": email.split("@")[0], "inviteCode": "TEST2026"},
    )
    assert response.status_code == 200
    return response.json()


def test_plans_returns_updated_mvp_packages() -> None:
    client = TestClient(app)

    response = client.get("/api/plans")

    assert response.status_code == 200
    plans = response.json()["plans"]
    assert [plan["id"] for plan in plans] == ["trial", "starter", "growth", "pro"]
    assert plans[0]["price"] == 0
    assert plans[0]["quota"] == 10
    assert plans[1]["price"] == 19.9
    assert plans[1]["quota"] == 100
    assert plans[2]["price"] == 49.9
    assert plans[2]["quota"] == 300
    assert plans[3]["price"] == 99
    assert plans[3]["quota"] == 800


def test_create_order_requires_login() -> None:
    client = TestClient(app)

    response = client.post("/api/orders/create", json={"plan": "starter"}, headers={})

    assert response.status_code == 401


def test_create_order_returns_mock_payment_qr() -> None:
    client = TestClient(app)
    auth = register(client, "order-create@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    response = client.post("/api/orders/create", json={"plan": "starter"}, headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert body["order"]["plan"] == "starter"
    assert body["order"]["amount"] == 19.9
    assert body["order"]["status"] == "pending"
    assert body["paymentProvider"] == "mock"
    assert body["qrCodeUrl"].startswith("mockpay://native/")


def test_confirm_order_adds_quota_and_updates_plan() -> None:
    client = TestClient(app)
    auth = register(client, "order-confirm@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}
    created = client.post("/api/orders/create", json={"plan": "growth"}, headers=headers).json()

    response = client.post("/api/orders/confirm", json={"orderNo": created["order"]["orderNo"]}, headers=headers)
    me = client.get("/api/auth/me", headers=headers).json()

    assert response.status_code == 200
    assert response.json()["order"]["status"] == "paid"
    assert me["plan"] == "growth"
    assert me["ai_quota_total"] == 310


def test_confirm_order_is_idempotent() -> None:
    client = TestClient(app)
    auth = register(client, "order-idempotent@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}
    created = client.post("/api/orders/create", json={"plan": "starter"}, headers=headers).json()

    assert client.post("/api/orders/confirm", json={"orderNo": created["order"]["orderNo"]}, headers=headers).status_code == 200
    assert client.post("/api/orders/confirm", json={"orderNo": created["order"]["orderNo"]}, headers=headers).status_code == 200

    me = client.get("/api/auth/me", headers=headers).json()
    assert me["ai_quota_total"] == 110

    with database.SessionLocal() as session:
        events = session.scalars(select(AnalyticsEvent).where(AnalyticsEvent.event_name == "order_paid")).all()
        assert len(events) == 1
        assert events[0].metadata_json["orderNo"] == created["order"]["orderNo"]
        assert events[0].metadata_json["plan"] == "starter"
        assert events[0].metadata_json["amount"] == 19.9
        assert events[0].metadata_json["paymentProvider"] == "mock"


def test_trial_cannot_be_ordered_again() -> None:
    client = TestClient(app)
    auth = register(client, "trial-repeat@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    response = client.post("/api/orders/create", json={"plan": "trial"}, headers=headers)

    assert response.status_code == 400
    assert "trial" in response.json()["detail"].lower()


def test_order_history_only_returns_current_user_orders() -> None:
    client = TestClient(app)
    user_a = register(client, "orders-a@douhuo.local")
    user_b = register(client, "orders-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}

    client.post("/api/orders/create", json={"plan": "starter"}, headers=headers_a)
    client.post("/api/orders/create", json={"plan": "pro"}, headers=headers_b)

    history_a = client.get("/api/orders/history", headers=headers_a).json()["orders"]
    history_b = client.get("/api/orders/history", headers=headers_b).json()["orders"]

    assert len(history_a) == 1
    assert len(history_b) == 1
    assert history_a[0]["plan"] == "starter"
    assert history_b[0]["plan"] == "pro"


def test_paid_order_only_updates_current_user_quota() -> None:
    client = TestClient(app)
    user_a = register(client, "orders-quota-a@douhuo.local")
    user_b = register(client, "orders-quota-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}
    created = client.post("/api/orders/create", json={"plan": "starter"}, headers=headers_a).json()

    response = client.post("/api/orders/confirm", json={"orderNo": created["order"]["orderNo"]}, headers=headers_a)
    me_a = client.get("/api/auth/me", headers=headers_a).json()
    me_b = client.get("/api/auth/me", headers=headers_b).json()

    assert response.status_code == 200
    assert me_a["plan"] == "starter"
    assert me_a["ai_quota_total"] == 110
    assert me_b["plan"] == "trial"
    assert me_b["ai_quota_total"] == 10


def test_paid_order_persists_provider_txn_id() -> None:
    client = TestClient(app)
    auth = register(client, "order-txn@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}
    created = client.post("/api/orders/create", json={"plan": "pro"}, headers=headers).json()

    client.post("/api/orders/confirm", json={"orderNo": created["order"]["orderNo"]}, headers=headers)

    with database.SessionLocal() as session:
        order = session.scalar(select(Order).where(Order.order_no == created["order"]["orderNo"]))
        user = session.scalar(select(User).where(User.email == "order-txn@douhuo.local"))
        assert order is not None
        assert order.payment_txn_id
        assert order.paid_at is not None
        assert user is not None
        assert user.plan == "pro"


def test_get_order_status_only_returns_current_user_order() -> None:
    client = TestClient(app)
    user_a = register(client, "order-status-a@douhuo.local")
    user_b = register(client, "order-status-b@douhuo.local")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}
    created = client.post("/api/orders/create", json={"plan": "starter"}, headers=headers_a).json()

    own_response = client.get(f"/api/orders/{created['order']['id']}", headers=headers_a)
    other_response = client.get(f"/api/orders/{created['order']['id']}", headers=headers_b)

    assert own_response.status_code == 200
    assert own_response.json()["order"]["status"] == "pending"
    assert other_response.status_code == 404


def test_wechat_create_order_returns_code_url(monkeypatch, tmp_path) -> None:
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    private_key_path = tmp_path / "mch_private.pem"
    private_key_path.write_bytes(
        private_key.private_bytes(
            serialization.Encoding.PEM,
            serialization.PrivateFormat.PKCS8,
            serialization.NoEncryption(),
        )
    )
    monkeypatch.setenv("PAYMENT_PROVIDER", "wechat")
    monkeypatch.setenv("WECHAT_MCH_ID", "1900000001")
    monkeypatch.setenv("WECHAT_APP_ID", "wx123")
    monkeypatch.setenv("WECHAT_API_V3_KEY", "0123456789abcdef0123456789abcdef")
    monkeypatch.setenv("WECHAT_MCH_CERT_SERIAL_NO", "SERIAL")
    monkeypatch.setenv("WECHAT_PRIVATE_KEY_PATH", str(private_key_path))
    monkeypatch.setenv("WECHAT_NOTIFY_URL", "https://example.com/api/payments/wechat/notify")

    class FakeResponse:
        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def read(self):
            return json.dumps({"code_url": "weixin://wxpay/bizpayurl?pr=test"}).encode()

    monkeypatch.setattr("app.payment_provider.urllib.request.urlopen", lambda *_args, **_kwargs: FakeResponse())
    client = TestClient(app)
    auth = register(client, "wechat-create@douhuo.local")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    response = client.post("/api/orders/create", json={"plan": "starter"}, headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert body["paymentProvider"] == "wechat"
    assert body["codeUrl"].startswith("weixin://")
    assert body["qrCodeUrl"] == body["codeUrl"]


def test_wechat_notify_marks_order_paid_idempotently(monkeypatch, tmp_path) -> None:
    platform_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_key_path = tmp_path / "wechat_public.pem"
    public_key_path.write_bytes(
        platform_key.public_key().public_bytes(
            serialization.Encoding.PEM,
            serialization.PublicFormat.SubjectPublicKeyInfo,
        )
    )
    monkeypatch.setenv("WECHAT_API_V3_KEY", "0123456789abcdef0123456789abcdef")
    monkeypatch.setenv("WECHAT_PLATFORM_PUBLIC_KEY_PATH", str(public_key_path))
    client = TestClient(app)
    auth = register(client, "wechat-notify@douhuo.local")
    user_id = auth["user"]["id"]

    with database.SessionLocal() as session:
        order = Order(
            id="wechat-order-id",
            user_id=user_id,
            order_no="DHWECHATNOTIFY",
            plan="starter",
            amount=19.9,
            status="pending",
            payment_provider="wechat",
            created_at=datetime.now(UTC),
        )
        session.add(order)
        session.commit()

    payload = build_wechat_notify_payload(
        api_v3_key="0123456789abcdef0123456789abcdef",
        order_no="DHWECHATNOTIFY",
        transaction_id="wx-txn-1",
        amount_total=1990,
    )
    body = json.dumps(payload, separators=(",", ":"))
    timestamp = str(int(time.time()))
    nonce = "notify-nonce"
    message = f"{timestamp}\n{nonce}\n{body}\n".encode()
    signature = base64.b64encode(platform_key.sign(message, padding.PKCS1v15(), hashes.SHA256())).decode()
    headers = {
        "Wechatpay-Timestamp": timestamp,
        "Wechatpay-Nonce": nonce,
        "Wechatpay-Signature": signature,
        "Wechatpay-Serial": "PLATFORM_SERIAL",
    }

    assert client.post("/api/payments/wechat/notify", content=body, headers=headers).status_code == 200
    assert client.post("/api/payments/wechat/notify", content=body, headers=headers).status_code == 200

    with database.SessionLocal() as session:
        user = session.get(User, user_id)
        order = session.scalar(select(Order).where(Order.order_no == "DHWECHATNOTIFY"))
        assert user is not None
        assert order is not None
        assert user.ai_quota_total == 110
        assert user.plan == "starter"
        assert order.status == "paid"
        assert order.payment_txn_id == "wx-txn-1"
        events = session.scalars(select(AnalyticsEvent).where(AnalyticsEvent.event_name == "order_paid")).all()
        assert len(events) == 1
        assert events[0].user_id == user_id
        assert events[0].page == "/billing"
        assert events[0].metadata_json == {
            "orderId": "wechat-order-id",
            "orderNo": "DHWECHATNOTIFY",
            "plan": "starter",
            "amount": 19.9,
            "paymentProvider": "wechat",
        }


def build_wechat_notify_payload(
    *,
    api_v3_key: str,
    order_no: str,
    transaction_id: str,
    amount_total: int,
) -> dict:
    plaintext = json.dumps(
        {
            "out_trade_no": order_no,
            "transaction_id": transaction_id,
            "trade_state": "SUCCESS",
            "amount": {"total": amount_total},
        },
        separators=(",", ":"),
    ).encode()
    nonce = b"123456789012"
    associated_data = b"transaction"
    ciphertext = AESGCM(api_v3_key.encode()).encrypt(nonce, plaintext, associated_data)
    return {
        "id": "notify-id",
        "create_time": "2026-05-26T10:00:00+08:00",
        "resource_type": "encrypt-resource",
        "event_type": "TRANSACTION.SUCCESS",
        "resource": {
            "algorithm": "AEAD_AES_256_GCM",
            "ciphertext": base64.b64encode(ciphertext).decode(),
            "associated_data": associated_data.decode(),
            "nonce": nonce.decode(),
        },
    }

import base64
import json
import os
import secrets
import time
import urllib.request
from dataclasses import dataclass
from uuid import uuid4

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography import x509


WECHAT_NATIVE_URL = "https://api.mch.weixin.qq.com/v3/pay/transactions/native"


@dataclass(frozen=True)
class PaymentIntent:
    provider: str
    qr_code_url: str
    payment_txn_id: str


class PaymentProvider:
    provider = "mock"

    def create_native_payment(self, order_no: str, amount: float, description: str) -> PaymentIntent:
        raise NotImplementedError

    def confirm_payment(self, order_no: str) -> str:
        raise NotImplementedError


class MockPaymentProvider(PaymentProvider):
    provider = "mock"

    def create_native_payment(self, order_no: str, amount: float, description: str) -> PaymentIntent:
        return PaymentIntent(
            provider=self.provider,
            qr_code_url=f"mockpay://native/{order_no}?amount={amount:.2f}",
            payment_txn_id=f"mock_pre_{order_no}",
        )

    def confirm_payment(self, order_no: str) -> str:
        return f"mock_txn_{order_no}_{uuid4().hex[:8]}"


class WechatPaymentProvider(PaymentProvider):
    provider = "wechat"

    def __init__(self) -> None:
        self.mch_id = required_env("WECHAT_MCH_ID")
        self.app_id = required_env("WECHAT_APP_ID")
        self.api_v3_key = required_env("WECHAT_API_V3_KEY")
        self.cert_serial_no = required_env("WECHAT_MCH_CERT_SERIAL_NO")
        self.private_key_path = required_env("WECHAT_PRIVATE_KEY_PATH")
        self.notify_url = required_env("WECHAT_NOTIFY_URL")

    def create_native_payment(self, order_no: str, amount: float, description: str) -> PaymentIntent:
        body = {
            "appid": self.app_id,
            "mchid": self.mch_id,
            "description": description[:127],
            "out_trade_no": order_no,
            "notify_url": self.notify_url,
            "amount": {"total": yuan_to_fen(amount), "currency": "CNY"},
        }
        body_text = json.dumps(body, ensure_ascii=False, separators=(",", ":"))
        request = urllib.request.Request(
            WECHAT_NATIVE_URL,
            data=body_text.encode("utf-8"),
            headers={
                "Authorization": self._authorization("POST", "/v3/pay/transactions/native", body_text),
                "Accept": "application/json",
                "Content-Type": "application/json",
                "User-Agent": "douhuo-ai/0.1",
            },
            method="POST",
        )
        with urllib.request.urlopen(request, timeout=30) as response:
            payload = json.loads(response.read().decode("utf-8"))
        code_url = payload.get("code_url")
        if not isinstance(code_url, str) or not code_url:
            raise RuntimeError("wechat_native_missing_code_url")
        return PaymentIntent(provider=self.provider, qr_code_url=code_url, payment_txn_id=f"wechat_pre_{order_no}")

    def confirm_payment(self, order_no: str) -> str:
        raise RuntimeError(f"wechat order {order_no} must be confirmed by notify callback")

    def _authorization(self, method: str, canonical_url: str, body: str) -> str:
        timestamp = str(int(time.time()))
        nonce = secrets.token_hex(16)
        message = f"{method}\n{canonical_url}\n{timestamp}\n{nonce}\n{body}\n"
        signature = sign_message(load_private_key(self.private_key_path), message.encode("utf-8"))
        return (
            'WECHATPAY2-SHA256-RSA2048 '
            f'mchid="{self.mch_id}",nonce_str="{nonce}",signature="{signature}",'
            f'timestamp="{timestamp}",serial_no="{self.cert_serial_no}"'
        )


def get_payment_provider() -> PaymentProvider:
    provider = os.getenv("PAYMENT_PROVIDER", "mock").lower()
    if provider == "wechat":
        return WechatPaymentProvider()
    return MockPaymentProvider()


def required_env(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise RuntimeError(f"missing_{name.lower()}")
    return value


def yuan_to_fen(amount: float) -> int:
    return int(round(amount * 100))


def load_private_key(path: str):
    with open(path, "rb") as file:
        return serialization.load_pem_private_key(file.read(), password=None)


def load_wechat_public_key():
    path = os.getenv("WECHAT_PLATFORM_PUBLIC_KEY_PATH") or os.getenv("WECHAT_PLATFORM_CERT_PATH")
    if not path:
        raise RuntimeError("missing_wechat_platform_public_key_path")
    with open(path, "rb") as file:
        data = file.read()
    try:
        return serialization.load_pem_public_key(data)
    except ValueError:
        cert = x509.load_pem_x509_certificate(data)
        return cert.public_key()


def sign_message(private_key, message: bytes) -> str:
    signature = private_key.sign(message, padding.PKCS1v15(), hashes.SHA256())
    return base64.b64encode(signature).decode("utf-8")


def verify_wechat_signature(*, timestamp: str, nonce: str, body: str, signature: str) -> None:
    public_key = load_wechat_public_key()
    message = f"{timestamp}\n{nonce}\n{body}\n".encode("utf-8")
    public_key.verify(base64.b64decode(signature), message, padding.PKCS1v15(), hashes.SHA256())


def decrypt_wechat_resource(resource: dict) -> dict:
    api_v3_key = required_env("WECHAT_API_V3_KEY").encode("utf-8")
    ciphertext = base64.b64decode(resource["ciphertext"])
    nonce = resource["nonce"].encode("utf-8")
    associated_data = resource.get("associated_data", "").encode("utf-8")
    plaintext = AESGCM(api_v3_key).decrypt(nonce, ciphertext, associated_data)
    return json.loads(plaintext.decode("utf-8"))

import base64
import hashlib
import hmac
import json
import os
import time
from datetime import UTC, datetime
from typing import Annotated
from uuid import uuid4

from fastapi import Header, HTTPException, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select

from app import database
from app.database import User

DEFAULT_JWT_SECRET = "dev-only-change-me"
QUOTA_EXHAUSTED_MESSAGE = "AI额度已用完，请升级套餐或联系管理员。"


class AuthUser(BaseModel):
    id: str
    email: str
    name: str
    plan: str
    ai_quota_total: int
    ai_quota_used: int
    created_at: datetime


class RegisterRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(min_length=1, max_length=120)
    inviteCode: str | None = Field(default=None, max_length=120)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        normalized = value.strip().lower()
        if "@" not in normalized or "." not in normalized.rsplit("@", 1)[-1]:
            raise ValueError("请输入有效邮箱。")
        return normalized


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        normalized = value.strip().lower()
        if "@" not in normalized or "." not in normalized.rsplit("@", 1)[-1]:
            raise ValueError("请输入有效邮箱。")
        return normalized


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: AuthUser


def get_jwt_secret() -> str:
    return os.getenv("JWT_SECRET", DEFAULT_JWT_SECRET)


def get_registration_mode() -> str:
    return os.getenv("REGISTRATION_MODE", "invite_only").strip().lower()


def get_invite_codes() -> set[str]:
    raw_codes = os.getenv("INVITE_CODES", "TEST2026,DOUHUOAI")
    return {code.strip() for code in raw_codes.split(",") if code.strip()}


def validate_invite_code(invite_code: str | None) -> None:
    if get_registration_mode() == "open":
        return

    if not invite_code or invite_code.strip() not in get_invite_codes():
        raise HTTPException(status_code=403, detail="邀请码无效")


def validate_jwt_secret_for_environment() -> None:
    app_env = os.getenv("ENV") or os.getenv("APP_ENV", "local")
    jwt_secret = get_jwt_secret()

    if app_env.lower() == "production" and (not jwt_secret.strip() or jwt_secret == DEFAULT_JWT_SECRET):
        raise RuntimeError("生产环境必须配置安全的 JWT_SECRET，不能使用默认开发值。")


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return f"pbkdf2_sha256${base64.urlsafe_b64encode(salt).decode()}${base64.urlsafe_b64encode(digest).decode()}"


def verify_password(password: str, password_hash: str) -> bool:
    try:
        algorithm, salt_value, digest_value = password_hash.split("$", 2)
        if algorithm != "pbkdf2_sha256":
            return False
        salt = base64.urlsafe_b64decode(salt_value.encode())
        expected = base64.urlsafe_b64decode(digest_value.encode())
    except ValueError:
        return False

    actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return hmac.compare_digest(actual, expected)


def create_access_token(user_id: str, expires_in_seconds: int = 60 * 60 * 24 * 7) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {"sub": user_id, "exp": int(time.time()) + expires_in_seconds}
    unsigned = f"{_encode_json(header)}.{_encode_json(payload)}"
    signature = hmac.new(get_jwt_secret().encode("utf-8"), unsigned.encode("utf-8"), hashlib.sha256)
    return f"{unsigned}.{_encode_bytes(signature.digest())}"


def decode_access_token(token: str) -> str:
    try:
        header_value, payload_value, signature_value = token.split(".", 2)
        unsigned = f"{header_value}.{payload_value}"
        expected_signature = hmac.new(
            get_jwt_secret().encode("utf-8"),
            unsigned.encode("utf-8"),
            hashlib.sha256,
        ).digest()
        if not hmac.compare_digest(_encode_bytes(expected_signature), signature_value):
            raise ValueError
        payload = json.loads(_decode_to_bytes(payload_value))
        if int(payload.get("exp", 0)) < int(time.time()):
            raise ValueError
        user_id = str(payload.get("sub", ""))
        if not user_id:
            raise ValueError
        return user_id
    except (ValueError, json.JSONDecodeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="登录状态已失效，请重新登录。",
        ) from None


def register_user(payload: RegisterRequest) -> AuthResponse:
    database.init_database()
    email = payload.email.lower()
    validate_invite_code(payload.inviteCode)

    with database.SessionLocal() as session:
        exists = session.scalar(select(User).where(User.email == email))
        if exists:
            raise HTTPException(status_code=409, detail="该邮箱已注册，请直接登录。")

        user = User(
            id=str(uuid4()),
            email=email,
            password_hash=hash_password(payload.password),
            name=payload.name,
            plan="trial",
            ai_quota_total=10,
            ai_quota_used=0,
            created_at=datetime.now(UTC),
        )
        session.add(user)
        session.commit()
        session.refresh(user)

    return AuthResponse(access_token=create_access_token(user.id), user=serialize_user(user))


def login_user(payload: LoginRequest) -> AuthResponse:
    database.init_database()
    email = payload.email.lower()

    with database.SessionLocal() as session:
        user = session.scalar(select(User).where(User.email == email))
        if not user or not verify_password(payload.password, user.password_hash):
            raise HTTPException(status_code=401, detail="邮箱或密码不正确。")

    return AuthResponse(access_token=create_access_token(user.id), user=serialize_user(user))


def get_current_user(authorization: Annotated[str | None, Header()] = None) -> AuthUser:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="请先登录后再使用。")

    database.init_database()
    user_id = decode_access_token(authorization.removeprefix("Bearer ").strip())

    with database.SessionLocal() as session:
        user = session.get(User, user_id)
        if not user:
            raise HTTPException(status_code=401, detail="登录状态已失效，请重新登录。")
        return serialize_user(user)


def increment_ai_usage(user_id: str) -> None:
    database.init_database()

    with database.SessionLocal() as session:
        user = session.get(User, user_id)
        if not user:
            return
        user.ai_quota_used += 1
        session.commit()


def ensure_ai_quota_available(user: AuthUser) -> None:
    if user.ai_quota_used >= user.ai_quota_total:
        raise HTTPException(status_code=403, detail=QUOTA_EXHAUSTED_MESSAGE)


def serialize_user(user: User) -> AuthUser:
    return AuthUser(
        id=user.id,
        email=user.email,
        name=user.name,
        plan=user.plan,
        ai_quota_total=user.ai_quota_total,
        ai_quota_used=user.ai_quota_used,
        created_at=user.created_at,
    )


def _encode_json(value: dict) -> str:
    return _encode_bytes(json.dumps(value, separators=(",", ":")).encode("utf-8"))


def _encode_bytes(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).decode("utf-8").rstrip("=")


def _decode_to_bytes(value: str) -> bytes:
    padded = value + "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(padded.encode("utf-8"))

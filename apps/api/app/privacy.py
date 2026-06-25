from __future__ import annotations

import re
from typing import Any


REDACTED_SECRET = "[redacted_secret]"
REDACTED_BASE64 = "[redacted_base64]"

SENSITIVE_EXACT_KEYS = {
    "authorization",
    "jwt_secret",
    "password",
    "password_hash",
    "access_token",
    "refresh_token",
    "token",
    "deepseek_api_key",
    "openai_api_key",
    "wechat_api_v3_key",
    "wechat_private_key",
}

SENSITIVE_KEY_MARKERS = (
    "api_key",
    "private_key",
    "jwt_secret",
    "password_hash",
    "wechat_",
)

BASE64_PATTERN = re.compile(r"^[A-Za-z0-9+/=\s]+$")


def scrub_sensitive_payload(value: Any) -> Any:
    """Remove secrets and large image payloads before storing or returning user JSON."""
    if isinstance(value, dict):
        return {str(key): scrub_value_for_key(str(key), item) for key, item in value.items()}

    if isinstance(value, list):
        return [scrub_sensitive_payload(item) for item in value]

    if isinstance(value, str) and looks_like_embedded_base64(value):
        return REDACTED_BASE64

    return value


def scrub_value_for_key(key: str, value: Any) -> Any:
    lower_key = key.lower()
    if should_redact_key(lower_key):
        return REDACTED_BASE64 if "base64" in lower_key else REDACTED_SECRET
    return scrub_sensitive_payload(value)


def should_redact_key(lower_key: str) -> bool:
    if "base64" in lower_key:
        return True
    if lower_key in SENSITIVE_EXACT_KEYS:
        return True
    return any(marker in lower_key for marker in SENSITIVE_KEY_MARKERS)


def looks_like_embedded_base64(text: str) -> bool:
    stripped = text.strip()
    if stripped.startswith("data:") and ";base64," in stripped[:120]:
        return True
    if len(stripped) < 1200:
        return False
    return bool(BASE64_PATTERN.fullmatch(stripped))

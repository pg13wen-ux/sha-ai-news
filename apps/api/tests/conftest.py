import os
from datetime import UTC, datetime

os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app import database
from app.auth import create_access_token
from app.database import User
from app.history_repository import reset_history_repository_for_tests
from app.rate_limit import reset_rate_limits_for_tests


TEST_USER_ID = "test-user-id"
TEST_AUTH_HEADERS = {"Authorization": f"Bearer {create_access_token(TEST_USER_ID)}"}


@pytest.fixture(autouse=True)
def reset_auth_state():
    database.reset_database_for_tests()
    reset_history_repository_for_tests()
    reset_rate_limits_for_tests()
    database.init_database()
    ensure_test_user()
    yield


def ensure_test_user() -> None:
    database.init_database()
    with database.SessionLocal() as session:
        user = session.scalar(select(User).where(User.id == TEST_USER_ID))
        if user:
            return

        session.add(
            User(
                id=TEST_USER_ID,
                email="test@douhuo.local",
                password_hash="test-only",
                name="测试用户",
                plan="trial",
                ai_quota_total=200,
                ai_quota_used=0,
                created_at=datetime.now(UTC),
            )
        )
        session.commit()


_original_request = TestClient.request
_original_post = TestClient.post
_original_get = TestClient.get
_original_delete = TestClient.delete


def _request_with_default_auth(self, method, url, *args, **kwargs):
    if (
        "headers" not in kwargs
        and isinstance(url, str)
        and url.startswith("/api/")
        and not url.startswith("/api/auth/")
    ):
        ensure_test_user()
        kwargs["headers"] = TEST_AUTH_HEADERS

    return _original_request(self, method, url, *args, **kwargs)


TestClient.request = _request_with_default_auth


def _headers_for(url: str, kwargs: dict) -> None:
    if (
        "headers" not in kwargs
        and isinstance(url, str)
        and url.startswith("/api/")
        and not url.startswith("/api/auth/")
    ):
        ensure_test_user()
        kwargs["headers"] = TEST_AUTH_HEADERS


def _post_with_default_auth(self, url, *args, **kwargs):
    _headers_for(url, kwargs)
    return _original_post(self, url, *args, **kwargs)


def _get_with_default_auth(self, url, *args, **kwargs):
    _headers_for(url, kwargs)
    return _original_get(self, url, *args, **kwargs)


def _delete_with_default_auth(self, url, *args, **kwargs):
    _headers_for(url, kwargs)
    return _original_delete(self, url, *args, **kwargs)


TestClient.post = _post_with_default_auth
TestClient.get = _get_with_default_auth
TestClient.delete = _delete_with_default_auth

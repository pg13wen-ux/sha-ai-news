import time
from collections import defaultdict, deque

from fastapi import HTTPException

from app.auth import AuthUser


AI_REQUEST_LIMIT_PER_MINUTE = 20
_ai_request_times: dict[str, deque[float]] = defaultdict(deque)


def check_ai_rate_limit(user: AuthUser) -> None:
    now = time.time()
    window_start = now - 60
    request_times = _ai_request_times[user.id]

    while request_times and request_times[0] < window_start:
        request_times.popleft()

    if len(request_times) >= AI_REQUEST_LIMIT_PER_MINUTE:
        raise HTTPException(status_code=429, detail="请求太频繁了，请稍等一分钟后再试。")

    request_times.append(now)


def reset_rate_limits_for_tests() -> None:
    _ai_request_times.clear()

"""基于 Playwright 的抖音公开页面数据采集器。"""

import asyncio
from collections.abc import Awaitable, Callable
import os
import random
import re
import threading
from typing import Any, TypeVar
from urllib.parse import urlparse

from playwright.async_api import Browser, BrowserContext, Page, Playwright, async_playwright


ResultT = TypeVar("ResultT")

USER_AGENTS = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
)

AUTHOR_EXTRACT_SCRIPT = """
() => {
  const text = (selectors) => {
    for (const selector of selectors) {
      const node = document.querySelector(selector);
      const value = node?.textContent?.trim();
      if (value) return value;
    }
    return "";
  };
  const attribute = (selectors, name) => {
    for (const selector of selectors) {
      const value = document.querySelector(selector)?.getAttribute(name);
      if (value) return value;
    }
    return "";
  };
  return {
    name: text(['[data-e2e="user-title"]', '[data-e2e="user-name"]', '.author-name']),
    avatar: attribute(['[data-e2e="user-avatar"]', '[data-e2e="user-avatar"] img', '.author-avatar img'], 'src'),
    follower_count: text(['[data-e2e="user-follower-count"]', '[data-metric="followers"]']),
    following_count: text(['[data-e2e="user-following-count"]', '[data-metric="following"]']),
    video_count: text(['[data-e2e="user-video-count"]', '[data-metric="videos"]']),
    likes_count: text(['[data-e2e="user-like-count"]', '[data-metric="likes"]']),
    posts: Array.from(document.querySelectorAll('[data-e2e="user-post-item"], [data-video-card]')).map((node) => ({
      likes: node.getAttribute('data-likes') || '',
      comments: node.getAttribute('data-comments') || '',
      shares: node.getAttribute('data-shares') || '',
    })),
  };
}
"""

PRODUCT_EXTRACT_SCRIPT = """
() => {
  const node = document.querySelector('[data-e2e="product-card"], [data-product-card]');
  if (!node) return null;
  return Object.fromEntries(['title', 'price', 'sales', 'commission', 'author', 'cover', 'tags']
    .map((name) => [name, node.getAttribute(`data-${name}`) || '']));
}
"""

HOT_PRODUCTS_EXTRACT_SCRIPT = """
() => Array.from(document.querySelectorAll('[data-e2e="hot-product-card"], [data-hot-product]')).map((node) =>
  Object.fromEntries(['title', 'price', 'sales', 'commission', 'author', 'cover', 'tags']
    .map((name) => [name, node.getAttribute(`data-${name}`) || '']))
)
"""


class DouyinCollector:
    """采集达人、商品与爆款榜单的结构化公开数据。"""

    def __init__(
        self,
        *,
        context_provider: Callable[[], Awaitable[BrowserContext]] | None = None,
        delay_range: tuple[float, float] = (1, 3),
        retry_delays: tuple[float, ...] = (5, 10, 30),
        sleep_func: Callable[[float], Awaitable[None]] = asyncio.sleep,
        page_timeout_ms: int = 30_000,
        collection_timeout_seconds: int = 300,
        hot_products_url: str | None = None,
    ) -> None:
        self.context_provider = context_provider or browser_service.get_context
        self.delay_range = delay_range
        self.retry_delays = retry_delays
        self.sleep_func = sleep_func
        self.page_timeout_ms = page_timeout_ms
        self.collection_timeout_seconds = collection_timeout_seconds
        self.hot_products_url = hot_products_url or os.getenv(
            "DOUYIN_HOT_PRODUCTS_URL",
            "https://www.douyin.com/discover",
        )

    async def collect_author(self, target_url: str) -> dict[str, Any]:
        self.validate_douyin_url(target_url)
        return await self.run_with_retries(
            lambda: asyncio.wait_for(
                self._collect_author_once(target_url),
                timeout=self.collection_timeout_seconds,
            )
        )

    async def collect_product(self, target_url: str) -> dict[str, Any]:
        self.validate_douyin_url(target_url)
        return await self.run_with_retries(
            lambda: asyncio.wait_for(
                self._collect_product_once(target_url),
                timeout=self.collection_timeout_seconds,
            )
        )

    async def collect_hot_products(self) -> list[dict[str, Any]]:
        self.validate_douyin_url(self.hot_products_url)
        return await self.run_with_retries(
            lambda: asyncio.wait_for(
                self._collect_hot_products_once(self.hot_products_url),
                timeout=self.collection_timeout_seconds,
            )
        )

    async def _collect_author_once(self, target_url: str) -> dict[str, Any]:
        page = await self.new_page()
        try:
            await self.navigate(page, target_url)
            return await self.extract_author_from_page(page)
        finally:
            await page.close()

    async def _collect_product_once(self, target_url: str) -> dict[str, Any]:
        page = await self.new_page()
        try:
            await self.navigate(page, target_url)
            return await self.extract_product_from_page(page)
        finally:
            await page.close()

    async def _collect_hot_products_once(self, target_url: str) -> list[dict[str, Any]]:
        page = await self.new_page()
        try:
            await self.navigate(page, target_url)
            return await self.extract_hot_products_from_page(page)
        finally:
            await page.close()

    async def new_page(self) -> Page:
        context = await self.context_provider()
        page = await context.new_page()
        await page.set_extra_http_headers({"User-Agent": random.choice(USER_AGENTS)})
        return page

    async def navigate(self, page: Page, target_url: str) -> None:
        await page.goto(
            target_url,
            wait_until="domcontentloaded",
            timeout=self.page_timeout_ms,
        )
        delay = random.uniform(*self.delay_range)
        if delay > 0:
            await self.sleep_func(delay)

    async def extract_author_from_page(self, page: Page) -> dict[str, Any]:
        payload = await page.evaluate(AUTHOR_EXTRACT_SCRIPT)
        posts = payload.get("posts") or []
        likes = [self.parse_count(post.get("likes")) for post in posts]
        comments = [self.parse_count(post.get("comments")) for post in posts]
        shares = [self.parse_count(post.get("shares")) for post in posts]
        return {
            "name": str(payload.get("name") or "").strip(),
            "avatar": str(payload.get("avatar") or "").strip() or None,
            "follower_count": self.parse_count(payload.get("follower_count")),
            "following_count": self.parse_count(payload.get("following_count")),
            "video_count": self.parse_count(payload.get("video_count")),
            "likes_count": self.parse_count(payload.get("likes_count")),
            "avg_likes": average(likes),
            "avg_comments": average(comments),
            "avg_shares": average(shares),
        }

    async def extract_product_from_page(self, page: Page) -> dict[str, Any]:
        payload = await page.evaluate(PRODUCT_EXTRACT_SCRIPT)
        if not payload:
            raise ValueError("未在公开页面中找到商品数据。")
        return self.normalize_product(payload)

    async def extract_hot_products_from_page(self, page: Page) -> list[dict[str, Any]]:
        payloads = await page.evaluate(HOT_PRODUCTS_EXTRACT_SCRIPT)
        return [self.normalize_product(payload) for payload in payloads]

    async def run_with_retries(
        self,
        operation: Callable[[], Awaitable[ResultT]],
    ) -> ResultT:
        for attempt in range(len(self.retry_delays) + 1):
            try:
                return await operation()
            except Exception:
                if attempt >= len(self.retry_delays):
                    raise
                await self.sleep_func(self.retry_delays[attempt])
        raise RuntimeError("unreachable")

    @classmethod
    def normalize_product(cls, payload: dict[str, Any]) -> dict[str, Any]:
        return {
            "title": str(payload.get("title") or "").strip(),
            "price": parse_decimal(payload.get("price")),
            "sales_count": cls.parse_count(payload.get("sales")),
            "commission_rate": parse_decimal(payload.get("commission")),
            "author_name": str(payload.get("author") or "").strip() or None,
            "cover_url": str(payload.get("cover") or "").strip() or None,
            "tags": [
                tag.strip()
                for tag in str(payload.get("tags") or "").split(",")
                if tag.strip()
            ],
        }

    @staticmethod
    def parse_count(value: Any) -> int:
        if isinstance(value, (int, float)):
            return max(0, int(value))
        normalized = str(value or "").strip().replace(",", "")
        match = re.search(r"(-?\d+(?:\.\d+)?)\s*([万亿]?)", normalized)
        if not match:
            return 0
        amount = float(match.group(1))
        multiplier = {"": 1, "万": 10_000, "亿": 100_000_000}[match.group(2)]
        return max(0, int(amount * multiplier))

    @staticmethod
    def validate_douyin_url(target_url: str) -> None:
        parsed = urlparse(target_url)
        hostname = (parsed.hostname or "").lower()
        allowed_host = (
            hostname == "douyin.com"
            or hostname.endswith(".douyin.com")
            or hostname == "iesdouyin.com"
            or hostname.endswith(".iesdouyin.com")
        )
        if parsed.scheme not in {"http", "https"} or not allowed_host:
            raise ValueError("仅支持抖音公开页面 URL。")


class PlaywrightBrowserService:
    """在 Celery Worker 进程内维护单个 Playwright Context。"""

    def __init__(self) -> None:
        self._loop: asyncio.AbstractEventLoop | None = None
        self._thread: threading.Thread | None = None
        self._playwright: Playwright | None = None
        self._browser: Browser | None = None
        self._context: BrowserContext | None = None
        self._lock = threading.Lock()

    def start(self) -> None:
        with self._lock:
            if self._loop and self._loop.is_running():
                return
            ready = threading.Event()
            self._loop = asyncio.new_event_loop()

            def run_loop() -> None:
                assert self._loop is not None
                asyncio.set_event_loop(self._loop)
                ready.set()
                self._loop.run_forever()

            self._thread = threading.Thread(
                target=run_loop,
                name="douyin-playwright",
                daemon=True,
            )
            self._thread.start()
            ready.wait(timeout=5)

    def warmup(self) -> None:
        self.run(self.get_context(), timeout=60)

    def run(self, awaitable: Awaitable[ResultT], *, timeout: float = 300) -> ResultT:
        self.start()
        if not self._loop:
            raise RuntimeError("Playwright 运行时启动失败。")
        future = asyncio.run_coroutine_threadsafe(awaitable, self._loop)
        return future.result(timeout=timeout)

    async def get_context(self) -> BrowserContext:
        if self._context:
            return self._context
        self._playwright = await async_playwright().start()
        self._browser = await self._playwright.chromium.launch(headless=True)
        self._context = await self._browser.new_context(ignore_https_errors=True)
        return self._context

    def stop(self) -> None:
        if not self._loop or not self._loop.is_running():
            return

        async def shutdown() -> None:
            if self._context:
                await self._context.close()
            if self._browser:
                await self._browser.close()
            if self._playwright:
                await self._playwright.stop()
            self._context = None
            self._browser = None
            self._playwright = None

        future = asyncio.run_coroutine_threadsafe(shutdown(), self._loop)
        future.result(timeout=30)
        self._loop.call_soon_threadsafe(self._loop.stop)
        if self._thread:
            self._thread.join(timeout=5)
        self._loop = None
        self._thread = None


def average(values: list[int]) -> int:
    return int(sum(values) / len(values)) if values else 0


def parse_decimal(value: Any) -> float:
    normalized = re.sub(r"[^\d.-]", "", str(value or "0"))
    try:
        return max(0.0, float(normalized or 0))
    except ValueError:
        return 0.0


browser_service = PlaywrightBrowserService()

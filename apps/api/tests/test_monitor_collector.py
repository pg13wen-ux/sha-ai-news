import asyncio
from importlib import import_module

from playwright.async_api import async_playwright


AUTHOR_HTML = """
<html><body>
  <h1 data-e2e="user-title">测试达人</h1>
  <img data-e2e="user-avatar" src="https://example.com/avatar.jpg" />
  <span data-e2e="user-follower-count">1.2万</span>
  <span data-e2e="user-following-count">88</span>
  <span data-e2e="user-video-count">32</span>
  <span data-e2e="user-like-count">3.4万</span>
  <article data-e2e="user-post-item" data-likes="1200" data-comments="30" data-shares="12"></article>
  <article data-e2e="user-post-item" data-likes="800" data-comments="10" data-shares="8"></article>
</body></html>
"""

PRODUCT_HTML = """
<html><body>
  <article data-e2e="product-card"
    data-title="高腰阔腿裤"
    data-price="99.90"
    data-sales="1.5万"
    data-commission="20.5"
    data-author="测试达人"
    data-cover="https://example.com/product.jpg"
    data-tags="女装,显高">
  </article>
  <article data-e2e="hot-product-card"
    data-title="通勤衬衫"
    data-price="79"
    data-sales="2300"
    data-commission="18"
    data-author="达人二"
    data-cover="https://example.com/shirt.jpg"
    data-tags="女装,通勤">
  </article>
</body></html>
"""


def load_collector_class():
    module = import_module("app.monitor.collector")
    assert hasattr(module, "DouyinCollector")
    return module.DouyinCollector


def test_parse_count_supports_douyin_units() -> None:
    collector_class = load_collector_class()

    assert collector_class.parse_count("1.2万") == 12000
    assert collector_class.parse_count("3.4亿") == 340000000
    assert collector_class.parse_count("2,345") == 2345
    assert collector_class.parse_count(88) == 88


def test_collector_extracts_author_product_and_hot_products_from_playwright_page() -> None:
    collector_class = load_collector_class()

    async def scenario() -> None:
        async with async_playwright() as playwright:
            browser = await playwright.chromium.launch(headless=True)
            page = await browser.new_page()
            collector = collector_class(delay_range=(0, 0), retry_delays=())

            await page.set_content(AUTHOR_HTML)
            author = await collector.extract_author_from_page(page)
            assert author == {
                "name": "测试达人",
                "avatar": "https://example.com/avatar.jpg",
                "follower_count": 12000,
                "following_count": 88,
                "video_count": 32,
                "likes_count": 34000,
                "avg_likes": 1000,
                "avg_comments": 20,
                "avg_shares": 10,
            }

            await page.set_content(PRODUCT_HTML)
            product = await collector.extract_product_from_page(page)
            assert product["title"] == "高腰阔腿裤"
            assert product["sales_count"] == 15000
            assert product["tags"] == ["女装", "显高"]

            products = await collector.extract_hot_products_from_page(page)
            assert products[0]["title"] == "通勤衬衫"
            assert products[0]["sales_count"] == 2300

            await browser.close()

    asyncio.run(scenario())


def test_collector_retries_three_times_after_initial_failure() -> None:
    collector_class = load_collector_class()

    async def scenario() -> None:
        attempts = 0

        async def operation():
            nonlocal attempts
            attempts += 1
            if attempts < 4:
                raise RuntimeError("temporary failure")
            return "ok"

        async def no_sleep(_seconds: float) -> None:
            return None

        collector = collector_class(
            delay_range=(0, 0),
            retry_delays=(0, 0, 0),
            sleep_func=no_sleep,
        )
        assert await collector.run_with_retries(operation) == "ok"
        assert attempts == 4

    asyncio.run(scenario())

from importlib import import_module

from sqlalchemy import ARRAY, JSON, Numeric
from sqlalchemy.dialects import postgresql, sqlite


MODEL_COLUMNS = {
    "MonitorTarget": {
        "id",
        "user_id",
        "type",
        "target_id",
        "name",
        "avatar",
        "frequency",
        "is_active",
        "last_crawled_at",
        "created_at",
    },
    "AuthorSnapshot": {
        "id",
        "target_id",
        "follower_count",
        "following_count",
        "video_count",
        "likes_count",
        "avg_likes",
        "avg_comments",
        "avg_shares",
        "crawled_at",
    },
    "HotProduct": {
        "id",
        "target_id",
        "title",
        "price",
        "sales_count",
        "commission_rate",
        "author_name",
        "cover_url",
        "tags",
        "crawled_at",
    },
    "CrawlLog": {
        "id",
        "target_id",
        "status",
        "data_count",
        "error_msg",
        "duration_ms",
        "started_at",
        "finished_at",
    },
}

TABLE_NAMES = {
    "MonitorTarget": "monitor_targets",
    "AuthorSnapshot": "author_snapshots",
    "HotProduct": "hot_products",
    "CrawlLog": "crawl_logs",
}


def load_model(model_name: str):
    models = import_module("app.monitor.models")
    assert hasattr(models, model_name), f"缺少 SQLAlchemy 模型: {model_name}"
    return getattr(models, model_name)


def assert_model_contract(model_name: str) -> None:
    model = load_model(model_name)

    assert model.__tablename__ == TABLE_NAMES[model_name]
    assert set(model.__table__.columns.keys()) == MODEL_COLUMNS[model_name]
    assert model.__table__.c.id.primary_key is True
    assert callable(model.__table__.c.id.default.arg)


def test_monitor_target_model_contract() -> None:
    assert_model_contract("MonitorTarget")
    table = load_model("MonitorTarget").__table__

    assert {str(key.column) for key in table.c.user_id.foreign_keys} == {"users.id"}
    assert table.c.frequency.default.arg == 60
    assert table.c.is_active.default.arg is True
    assert table.c.name.nullable is True
    assert table.c.avatar.nullable is True
    assert table.c.last_crawled_at.nullable is True


def test_author_snapshot_model_contract() -> None:
    assert_model_contract("AuthorSnapshot")
    table = load_model("AuthorSnapshot").__table__

    assert {str(key.column) for key in table.c.target_id.foreign_keys} == {
        "monitor_targets.id"
    }
    for column_name in (
        "follower_count",
        "following_count",
        "video_count",
        "likes_count",
        "avg_likes",
        "avg_comments",
        "avg_shares",
    ):
        assert table.c[column_name].default.arg == 0


def test_hot_product_model_contract() -> None:
    assert_model_contract("HotProduct")
    table = load_model("HotProduct").__table__

    assert {str(key.column) for key in table.c.target_id.foreign_keys} == {
        "monitor_targets.id"
    }
    assert isinstance(table.c.price.type, Numeric)
    assert (table.c.price.type.precision, table.c.price.type.scale) == (10, 2)
    assert isinstance(table.c.commission_rate.type, Numeric)
    assert (table.c.commission_rate.type.precision, table.c.commission_rate.type.scale) == (5, 2)
    assert isinstance(table.c.tags.type.dialect_impl(postgresql.dialect()), ARRAY)
    assert isinstance(table.c.tags.type.dialect_impl(sqlite.dialect()), JSON)


def test_crawl_log_model_contract() -> None:
    assert_model_contract("CrawlLog")
    table = load_model("CrawlLog").__table__

    assert {str(key.column) for key in table.c.target_id.foreign_keys} == {
        "monitor_targets.id"
    }
    assert table.c.status.default.arg == "running"
    assert table.c.data_count.default.arg == 0
    assert table.c.error_msg.nullable is True
    assert table.c.duration_ms.nullable is True
    assert table.c.finished_at.nullable is True

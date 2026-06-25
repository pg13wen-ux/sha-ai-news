import json
import os
from pathlib import Path
import subprocess
import sys


def test_init_database_creates_monitor_tables_without_prior_model_import(tmp_path: Path) -> None:
    database_path = (tmp_path / "monitor.db").as_posix()
    environment = os.environ.copy()
    environment["DATABASE_URL"] = f"sqlite:///{database_path}"
    script = """
import json
from sqlalchemy import inspect
from app import database

database.init_database()
print(json.dumps(sorted(inspect(database.engine).get_table_names())))
"""

    result = subprocess.run(
        [sys.executable, "-c", script],
        cwd=Path(__file__).parents[1],
        env=environment,
        capture_output=True,
        check=True,
        text=True,
    )
    created_tables = set(json.loads(result.stdout.strip()))

    assert {
        "monitor_targets",
        "author_snapshots",
        "hot_products",
        "crawl_logs",
    } <= created_tables

from importlib import import_module
from importlib.util import find_spec
from pathlib import Path
import tomllib


MONITOR_MODULES = (
    "__init__",
    "models",
    "schemas",
    "router",
    "collector",
    "tasks",
)
PYPROJECT_PATH = Path(__file__).parents[1] / "pyproject.toml"


def test_monitor_module_scaffold_exists_and_is_importable() -> None:
    monitor_dir = Path(__file__).parents[1] / "app" / "monitor"
    missing_files = [
        f"{module_name}.py"
        for module_name in MONITOR_MODULES
        if not (monitor_dir / f"{module_name}.py").is_file()
    ]

    assert missing_files == [], f"缺少 monitor 模块文件: {', '.join(missing_files)}"

    for module_name in MONITOR_MODULES:
        import_name = "app.monitor" if module_name == "__init__" else f"app.monitor.{module_name}"
        assert import_module(import_name) is not None


def test_api_project_declares_playwright_dependency() -> None:
    project_config = tomllib.loads(PYPROJECT_PATH.read_text(encoding="utf-8"))
    dependencies = project_config["project"]["dependencies"]

    assert any(dependency.startswith("playwright") for dependency in dependencies)


def test_playwright_is_importable_in_api_environment() -> None:
    assert find_spec("playwright") is not None

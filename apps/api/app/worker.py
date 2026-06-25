import os

from celery import Celery
from celery.schedules import crontab

celery_app = Celery(
    "douhuo_ai",
    broker=os.getenv("CELERY_BROKER_URL", "redis://redis:6379/1"),
    backend=os.getenv("CELERY_RESULT_BACKEND", "redis://redis:6379/2"),
)

celery_app.conf.task_serializer = "json"
celery_app.conf.result_serializer = "json"
celery_app.conf.accept_content = ["json"]
celery_app.conf.timezone = "Asia/Shanghai"
celery_app.conf.beat_schedule = {
    "dispatch-due-monitor-targets": {
        "task": "app.monitor.tasks.dispatch_due_targets",
        "schedule": 300.0,
    },
    "cleanup-old-monitor-data": {
        "task": "app.monitor.tasks.cleanup_old_monitor_data",
        "schedule": crontab(hour=3, minute=15),
    },
}

import app.batch_task_worker  # noqa: E402,F401
import app.monitor.tasks  # noqa: E402,F401

from app.batch_tasks import run_batch_task
from app.worker import celery_app


@celery_app.task(name="app.batch_tasks.execute")
def execute_batch_task(task_id: str) -> None:
    run_batch_task(task_id)

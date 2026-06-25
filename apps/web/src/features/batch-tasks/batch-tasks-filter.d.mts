import type { BatchTask, TaskFilter, TaskSort } from "./batch-tasks-types";

export function filterTasks(tasks: BatchTask[], filter: TaskFilter): BatchTask[];

export function sortTasks(tasks: BatchTask[], sortBy: TaskSort): BatchTask[];

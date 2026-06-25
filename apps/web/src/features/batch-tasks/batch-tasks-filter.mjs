export function filterTasks(tasks, filter) {
  if (filter === "进行中") {
    return tasks.filter((task) => ["排队中", "处理中", "已暂停"].includes(task.status));
  }

  if (filter === "已完成") {
    return tasks.filter((task) => task.status === "已完成");
  }

  if (filter === "失败") {
    return tasks.filter((task) => task.status === "失败");
  }

  return tasks;
}

export function sortTasks(tasks, sortBy) {
  return [...tasks].sort((a, b) => {
    if (sortBy === "最早") {
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    }

    if (sortBy === "进度最高") {
      return b.progress - a.progress;
    }

    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export type TaskStatus = "排队中" | "处理中" | "已完成" | "失败" | "已暂停";
export type TaskFilter = "全部" | "进行中" | "已完成" | "失败";
export type TaskSort = "最新" | "最早" | "进度最高";

export type BatchTask = {
  id: string;
  name: string;
  type: string;
  createdAt: string;
  status: TaskStatus;
  progress: number;
  successCount: number;
  failedCount: number;
  creator: string;
  inputSource: string;
  config: {
    quantity: number;
    style: string;
    industry: string;
    fashionMode: boolean;
    cta: string;
  };
  summary: string;
  expectedOutput: string;
  error?: string;
};

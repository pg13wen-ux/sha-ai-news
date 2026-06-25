import { useEffect, useState } from "react";

export const COPY_SUCCESS_MESSAGE = "已复制";
export const COPY_FAILURE_MESSAGE = "复制失败，请手动复制";
export const UPCOMING_FEATURE_MESSAGE = "该功能即将开放";

export function useActionFeedback(defaultLabel: string, duration = 1600) {
  const [label, setLabel] = useState(defaultLabel);

  useEffect(() => {
    setLabel(defaultLabel);
  }, [defaultLabel]);

  function showFeedback(message: string) {
    setLabel(message);
    window.setTimeout(() => setLabel(defaultLabel), duration);
  }

  return { label, showFeedback };
}

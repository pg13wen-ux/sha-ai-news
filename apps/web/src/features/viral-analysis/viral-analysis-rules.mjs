export function shouldShowVideoAnalysis(caseType) {
  return ["短视频", "服饰试穿", "商品测评"].includes(caseType);
}

export function shouldShowImageTextAnalysis(caseType) {
  return caseType === "图文";
}

export function shouldShowFashionAnalysis(caseType) {
  return caseType === "服饰试穿";
}

export { JSONCrack } from "./JSONCrackComponent";
export { parseGraph } from "./parser";
export type { JSONCrackProps, JSONCrackRef } from "./JSONCrackComponent";
export type { ParseGraphResult } from "./parser";
export type {
  CanvasThemeMode,
  EdgeData,
  GraphData,
  LayoutDirection,
  NodeData,
  NodeRow,
} from "./types";
// TASK-02：带 React 的 Diff 视图组件只能从主入口 "." 导出；无 React 子入口
// "./diff"（src/diff/index.ts）不包含任何 React，确保 dist/diff.js 零 React 依赖。
export { DiffGraph } from "./components/DiffGraph";
export type { DiffGraphProps } from "./components/DiffGraph";
export { DiffLimitNotice } from "./components/DiffLimitNotice";
export type { DiffLimitNoticeProps } from "./components/DiffLimitNotice";

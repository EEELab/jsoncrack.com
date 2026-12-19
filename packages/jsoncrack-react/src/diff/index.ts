/**
 * TASK-02 — 无 React 子入口 "./diff"（产物 dist/diff.js）。
 *
 * 只导出纯逻辑：TASK-01 差异模型（`./model.ts`）与 TASK-02 合并图映射 /
 * 可见集计算 / 上限判定（`./mergedGraph.ts`）。带 React 的 DiffGraph 组件
 * 只能从主入口 `src/index.ts`（"."）导出，严禁进入本子入口，确保 dist/diff.js
 * 保持零 React 依赖（scripts/check-diff.ts 对此有断言）。
 */

export { diffJson } from "./model";
export type { DiffEntry, DiffResult, DiffStatus } from "./model";
export { buildMergedGraph, computeVisibleNodeIds } from "./mergedGraph";
export type { BuildMergedGraphOptions, MergedGraphResult } from "./mergedGraph";

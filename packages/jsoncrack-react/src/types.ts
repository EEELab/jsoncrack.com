import type { JSONPath, Node } from "jsonc-parser";
import type { DiffStatus } from "./diff/model";

export interface NodeRow {
  key: string | null;
  value: string | number | null | boolean;
  type: Node["type"];
  childrenCount?: number;
  to?: string[];
  /**
   * TASK-02（可选）：差异状态（REQ-020）。仅合并差异图会填充；
   * 不传时行为与改动前完全一致（状态文字/符号样式属 TASK-04）。
   */
  diffStatus?: DiffStatus;
  /** TASK-02（可选）：派生标记（REQ-022），不是第五种直接状态。 */
  hasDiffDescendant?: boolean;
}

export interface NodeData {
  id: string;
  text: Array<NodeRow>;
  width: number;
  height: number;
  path?: JSONPath;
  parentKey?: string;
  parentType?: string;
  /**
   * TASK-02（可选）：差异状态（REQ-020）。仅合并差异图会填充；
   * 不传时行为与改动前完全一致（状态文字/符号样式属 TASK-04）。
   */
  diffStatus?: DiffStatus;
  /** TASK-02（可选）：派生标记（REQ-022），不是第五种直接状态。 */
  hasDiffDescendant?: boolean;
}

export interface EdgeData {
  id: string;
  from: string;
  to: string;
  text: string | null;
}

export interface GraphData {
  nodes: NodeData[];
  edges: EdgeData[];
}

export type LayoutDirection = "LEFT" | "RIGHT" | "DOWN" | "UP";

export type CanvasThemeMode = "light" | "dark";

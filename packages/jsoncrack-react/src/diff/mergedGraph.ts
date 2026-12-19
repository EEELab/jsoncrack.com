/**
 * TASK-02 — 合并图映射（纯逻辑，无 React）。
 *
 * 把 TASK-01 差异模型（`./model.ts`，已冻结）薄映射为现有图数据形状
 * （`NodeData` / `EdgeData`，见 `../types.ts` 与 `parser.ts` L9-L227）：
 *
 * - **节点口径**（fixtures/INDEX.md「节点数估算口径」）：每个对象键产生 1 个
 *   属性节点，扁平对象 K 个键 → 1 + K 个节点；合并图节点数 = Before 侧节点数
 *   + 仅 After 独有的 added 节点数。removed 节点保留在图上（REQ-021）并计入
 *   上限（REQ-050）。
 * - **上限判定**（REQ-050/051）：`maxNodes` 必须由调用方显式传入——共享包内
 *   不硬编码默认值、不读取环境变量；`exceeded = nodeCount > maxNodes`。
 * - **「只看变化」可见集**（REQ-030）：`computeVisibleNodeIds` 保留带直接差异
 *   状态的节点及其必要祖先（含根），隐藏未变化节点；切换筛选不改变差异数
 *   （REQ-031，计数来自模型本身，与可见集无关）。
 *
 * 值/类型信息（NodeRow.value、childrenCount、数组下标路径段）来自对两侧原始
 * 文本的同源再解析（jsonc-parser，与 `parser.ts` 同一解析器），并与差异模型
 * 应用完全相同的语义（REQ-015：对象字段值为 null 等同路径不存在）。差异状态
 * 的唯一来源仍是 `diffJson` 的模型输出；changed 路径展示 After 侧值，removed
 * 路径回退到 Before 侧值。
 */
import { parseTree, type Node as JsoncNode } from "jsonc-parser";
import type { EdgeData, GraphData, NodeData, NodeRow } from "../types";
import { calculateNodeSize, type NodeTextRow } from "../utils/calculateNodeSize";
import { diffJson } from "./model";

export interface BuildMergedGraphOptions {
  /**
   * 节点上限（REQ-050）。必须由调用方显式传入：共享包内不提供默认值，
   * 也不读取环境变量；现有上限来源（如 apps/www 的 NEXT_PUBLIC_NODE_LIMIT）
   * 由调用方注入。
   */
  maxNodes: number;
}

/**
 * TASK-04（REQ-025 / AC-12）：状态符号在节点内占用的固定宽度，必须与
 * Node.module.css 的 .diffBadge 保持一致（min-width 14px + 2x1px border
 * + 6px right margin = 22px）。合并图节点一律带 diffStatus，故统一为每个
 * 节点预留该宽度，避免加符号后文字被截断。
 */
const DIFF_BADGE_WIDTH = 22;

export interface MergedGraphResult extends GraphData {
  /** 合并图节点总数（含 removed），即上限判定所用计数。 */
  nodeCount: number;
  /** 是否超过节点上限（REQ-050/051）：nodeCount > maxNodes。 */
  exceeded: boolean;
  /** 直接差异总数（REQ-024 口径，与 DiffResult.directDiffCount 相同）。 */
  directDiffCount: number;
}

/** 单个路径的值/类型信息，供映射层填充 NodeRow（不携带差异状态）。 */
interface ValueInfo {
  type: NodeRow["type"];
  /** 标量值本身；容器为摘要字符串（`{N keys}` / `[N items]`）；null 为 null。 */
  display: string | number | boolean | null;
  childrenCount?: number;
  /** 路径段：对象键为 string，数组下标为 number（对齐 parser.ts 的 getNodePath）。 */
  segments: (string | number)[];
  parentType?: string;
}

/** 斜杠路径 → 路径段数组（根为 `/`，与差异模型的 path 写法一致）。 */
function segmentsToSlash(segments: (string | number)[]): string {
  if (segments.length === 0) return "/";
  return `/${segments.map(segment => String(segment)).join("/")}`;
}

/** 解析单侧文本，产出「斜杠路径 → 值信息」查找表；语义与 diffJson 完全一致。 */
function collectValueInfo(text: string): Map<string, ValueInfo> {
  const infos = new Map<string, ValueInfo>();
  const tree = parseTree(text, []);
  if (!tree) return infos;

  const describe = (
    node: JsoncNode,
    segments: (string | number)[],
    parentType?: string
  ): ValueInfo => {
    if (node.type === "object") {
      const count = node.children?.length ?? 0;
      return {
        type: "object",
        display: `{${count} keys}`,
        childrenCount: count,
        segments,
        parentType,
      };
    }
    if (node.type === "array") {
      const count = node.children?.length ?? 0;
      return {
        type: "array",
        display: `[${count} items]`,
        childrenCount: count,
        segments,
        parentType,
      };
    }
    if (node.type === "null") {
      return { type: "null", display: null, segments, parentType };
    }
    // string / number / boolean 标量。
    return {
      type: node.type,
      display: node.value as string | number | boolean,
      segments,
      parentType,
    };
  };

  const walk = (node: JsoncNode, segments: (string | number)[], parentType?: string) => {
    infos.set(segmentsToSlash(segments), describe(node, segments, parentType));

    if (node.type === "object") {
      for (const property of node.children ?? []) {
        const keyNode = property.children?.[0];
        const valueNode = property.children?.[1];
        if (!keyNode || !valueNode) continue;
        // REQ-015：对象字段值为 null 等同该路径不存在（与 diffJson 一致）。
        if (valueNode.type === "null") continue;
        walk(valueNode, [...segments, String(keyNode.value)], "object");
      }
    } else if (node.type === "array") {
      (node.children ?? []).forEach((child, index) => {
        walk(child, [...segments, index], "array");
      });
    }
  };

  // 根节点的 parentType 对齐 parser.ts appendParentKey：根取自身类型。
  walk(tree, [], String(tree.type));
  return infos;
}

/** 合并两侧查找表：After 侧优先（changed 路径展示 After 值），Before 侧兜底（removed 路径）。 */
function mergedValueInfo(beforeText: string, afterText: string): Map<string, ValueInfo> {
  const infos = collectValueInfo(beforeText);
  for (const [path, info] of collectValueInfo(afterText)) {
    infos.set(path, info);
  }
  return infos;
}

/** 查找表未命中时的兜底（理论上不会发生：模型与查找表同源）。 */
function fallbackValueInfo(path: string): ValueInfo {
  const segments = path === "/" ? [] : path.slice(1).split("/");
  return { type: "null", display: null, segments };
}

/**
 * 把两侧原始文本映射为合并图（节点 / 边）。
 *
 * - 每个差异模型路径产生恰好 1 个节点（先序遍历顺序 → id 从 "1" 起连续，根为 "1"）；
 *   removed 节点保留在图上（REQ-021）。
 * - 每个非根节点产生 1 条来自其父节点的边；边 text 对齐 parser.ts：对象键用键名，
 *   数组下标用空字符串。
 * - `exceeded` 为上限判定结果；`maxNodes` 必须显式传入（正整数），否则抛 TypeError。
 */
export function buildMergedGraph(
  beforeText: string,
  afterText: string,
  options: BuildMergedGraphOptions
): MergedGraphResult {
  const maxNodes = options?.maxNodes;
  if (!Number.isInteger(maxNodes) || (maxNodes as number) <= 0) {
    throw new TypeError(
      "buildMergedGraph requires an explicit positive integer maxNodes (node limit must be passed in by the caller)"
    );
  }

  const result = diffJson(beforeText, afterText);
  const infos = mergedValueInfo(beforeText, afterText);

  const nodes: NodeData[] = [];
  const edges: EdgeData[] = [];
  const idByPath = new Map<string, string>();
  let edgeId = 1;

  for (let index = 0; index < result.entries.length; index += 1) {
    const entry = result.entries[index];
    const info = infos.get(entry.path) ?? fallbackValueInfo(entry.path);
    const segments = info.segments;
    const lastSegment = segments[segments.length - 1];
    const isArrayIndex = typeof lastSegment === "number";

    const row: NodeRow = {
      key: isArrayIndex || segments.length === 0 ? null : String(lastSegment),
      value: info.display,
      type: info.type,
      diffStatus: entry.status,
      hasDiffDescendant: entry.hasDiffDescendant,
    };
    if (info.childrenCount !== undefined) row.childrenCount = info.childrenCount;

    // 尺寸计算对齐 parser.ts：有键名时用 NodeTextRow[]，否则用单行字符串。
    const valueStr = row.value === null ? "null" : `${row.value}`;
    const hasCollapseButton =
      row.key != null &&
      (row.type === "object" || row.type === "array") &&
      (row.childrenCount ?? 0) > 0;
    const displayText: NodeTextRow[] | string =
      row.key != null ? [[row.key, valueStr, hasCollapseButton]] : valueStr;
    const { width, height } = calculateNodeSize(displayText);

    const id = String(index + 1);
    nodes.push({
      id,
      text: [row],
      // TASK-04：为状态符号（.diffBadge）预留固定宽度，避免文字截断。
      width: width + DIFF_BADGE_WIDTH,
      height,
      path: segments,
      // TASK-02：节点级可选差异字段（与行级同步），供可见集计算与组件透传。
      diffStatus: entry.status,
      hasDiffDescendant: entry.hasDiffDescendant,
      ...(segments.length > 0 && { parentKey: String(lastSegment) }),
      ...(info.parentType !== undefined && { parentType: info.parentType }),
    });
    idByPath.set(entry.path, id);

    if (segments.length > 0) {
      const parentSlash = segmentsToSlash(segments.slice(0, -1));
      const from = idByPath.get(parentSlash);
      if (from !== undefined) {
        edges.push({
          id: String(edgeId++),
          from,
          to: id,
          text: isArrayIndex ? "" : String(lastSegment),
        });
      }
    }
  }

  return {
    nodes,
    edges,
    nodeCount: nodes.length,
    exceeded: nodes.length > maxNodes,
    directDiffCount: result.directDiffCount,
  };
}

/**
 * 「只看变化」可见集（REQ-030）：保留带直接差异状态（added / removed / changed）
 * 的节点，以及通向这些差异的必要祖先（含根节点）；隐藏未变化节点。
 * 返回可见节点的 id 集合；调用方据此过滤边（两端都可见才保留）。
 */
export function computeVisibleNodeIds(nodes: NodeData[]): Set<string> {
  const idByPath = new Map<string, string>();
  for (const node of nodes) {
    if (node.path) idByPath.set(JSON.stringify(node.path), node.id);
  }

  const visible = new Set<string>();
  for (const node of nodes) {
    const status = node.diffStatus;
    if (status !== "added" && status !== "removed" && status !== "changed") continue;
    visible.add(node.id);

    // 必要祖先：差异节点路径的每个真前缀对应的节点（含根）。
    const path = node.path ?? [];
    for (let len = 0; len < path.length; len += 1) {
      const ancestorId = idByPath.get(JSON.stringify(path.slice(0, len)));
      if (ancestorId !== undefined) visible.add(ancestorId);
    }
  }
  return visible;
}

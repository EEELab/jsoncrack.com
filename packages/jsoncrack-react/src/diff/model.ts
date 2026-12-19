/**
 * TASK-01 — 差异模型（纯逻辑）。
 *
 * 输入固定为两侧**原始文本**（不是已归一化的对象，依据 PLAN §5 R4 / REQ-014：
 * `1` 与 `1.0` 的字面量差异必须在文本层保留）。输出为路径级差异模型：
 *
 * - `path`：斜杠形式路径，根为 `/`，对象键与数组下标各占一段；
 * - `status`：四种直接状态 added / removed / changed / unchanged（REQ-020）；
 * - `hasDiffDescendant`：派生标记，仅用于「两侧都存在且容器类型相同」的
 *   unchanged 祖先（REQ-022），不是第五种状态；
 * - `countsTowardDiffCount`：是否计入直接差异数。整棵新增/删除只在根计 1，
 *   子节点仍逐个标记但不计数（REQ-024）；只带派生标记的祖先不计入（REQ-023）。
 *
 * 比较语义：对象按键对齐、忽略键顺序（REQ-010）；数组按索引逐项比较
 * （REQ-011，无移动检测）；同路径值/类型变化统一 changed（REQ-013）；
 * 数值同时比较字面量形态与数值（REQ-014）；对象字段值为 `null` 等同该
 * 路径不存在（REQ-015）。
 *
 * 非法输入抛出 `SyntaxError`（消息含侧别），按侧别的错误呈现属 TASK-03。
 *
 * TASK-02：本文件由 `src/diff.ts` 原样迁入 `src/diff/` 目录，模型语义不变；
 * 无 React 子入口 "./diff"（`src/diff/index.ts`）只导出纯逻辑。
 */
import { parseTree, type Node as JsoncNode, type ParseError } from "jsonc-parser";

export type DiffStatus = "added" | "removed" | "changed" | "unchanged";

export interface DiffEntry {
  /** 斜杠形式路径；根为 `/`，数组下标作为一个路径段（如 `/items/0`）。 */
  path: string;
  /** 直接状态（REQ-020）；hasDiffDescendant 是派生标记，不是第五种状态。 */
  status: DiffStatus;
  /** 派生标记：unchanged 祖先的下层存在变化时为 true（REQ-022）。 */
  hasDiffDescendant: boolean;
  /** 是否计入直接差异数（REQ-023 / REQ-024）。 */
  countsTowardDiffCount: boolean;
}

export interface DiffResult {
  /** 先序遍历顺序：父路径在前、子路径在后；对象键按 Before 侧顺序，After 独有键随后。 */
  entries: DiffEntry[];
  /** 直接差异总数（REQ-024 口径），即界面摘要应显示的数（REQ-027）。 */
  directDiffCount: number;
}

/** 内部值树：number 额外保留原始字面量，供 REQ-014 区分 int / float。 */
type InternalValue =
  | { kind: "object"; members: Map<string, InternalValue> }
  | { kind: "array"; items: InternalValue[] }
  | { kind: "string"; value: string }
  | { kind: "number"; literal: string; value: number }
  | { kind: "boolean"; value: boolean }
  | { kind: "null" };

const FLOAT_LITERAL_PATTERN = /[.eE]/;

/** 子路径拼接：根为 `/`，其直接子段是 `/key`（避免出现 `//key`）。 */
function childPath(parent: string, segment: string): string {
  return parent === "/" ? `/${segment}` : `${parent}/${segment}`;
}

function isFloatLiteral(literal: string): boolean {
  return FLOAT_LITERAL_PATTERN.test(literal);
}

function parseSide(side: "Before" | "After", text: string): InternalValue {
  const errors: ParseError[] = [];
  const tree = parseTree(text, errors);
  if (!tree || errors.length > 0) {
    throw new SyntaxError(`Invalid JSON on the ${side} side`);
  }
  return toInternal(tree, text);
}

function toInternal(node: JsoncNode, text: string): InternalValue {
  switch (node.type) {
    case "object": {
      const members = new Map<string, InternalValue>();
      for (const property of node.children ?? []) {
        const keyNode = property.children?.[0];
        const valueNode = property.children?.[1];
        if (!keyNode || !valueNode) continue;
        const value = toInternal(valueNode, text);
        // REQ-015：字段值为 null 等同该路径不存在，直接不进入成员表。
        if (value.kind !== "null") members.set(String(keyNode.value), value);
      }
      return { kind: "object", members };
    }
    case "array":
      return {
        kind: "array",
        items: (node.children ?? []).map(child => toInternal(child, text)),
      };
    case "number": {
      // 原始字面量（如 `1.0`）只能从原文切片取得；JSON.parse 会丢失它。
      const literal = text.slice(node.offset, node.offset + node.length);
      return { kind: "number", literal, value: Number(literal) };
    }
    case "string":
      return { kind: "string", value: String(node.value) };
    case "boolean":
      return { kind: "boolean", value: Boolean(node.value) };
    default:
      return { kind: "null" };
  }
}

/** REQ-013 / REQ-014：同路径标量比较；类型不同即 changed，数值需兼顾字面量形态。 */
function valuesEqual(before: InternalValue, after: InternalValue): boolean {
  if (before.kind === "number" && after.kind === "number") {
    return (
      before.value === after.value &&
      isFloatLiteral(before.literal) === isFloatLiteral(after.literal)
    );
  }
  if (before.kind === "string" && after.kind === "string") {
    return before.value === after.value;
  }
  if (before.kind === "boolean" && after.kind === "boolean") {
    return before.value === after.value;
  }
  if (before.kind === "null" && after.kind === "null") return true;
  // 类型不同（含 object vs array、容器 vs 标量）统一记 changed，不细分。
  return false;
}

/** 对象键并集：Before 侧顺序在前，After 独有键按 After 侧顺序随后（REQ-010 与键序无关）。 */
function unionKeys(
  before: Map<string, InternalValue>,
  after: Map<string, InternalValue>
): string[] {
  const keys: string[] = [];
  const seen = new Set<string>();
  for (const key of before.keys()) {
    if (!seen.has(key)) {
      seen.add(key);
      keys.push(key);
    }
  }
  for (const key of after.keys()) {
    if (!seen.has(key)) {
      seen.add(key);
      keys.push(key);
    }
  }
  return keys;
}

/**
 * REQ-024：整棵新增/删除只在根计 1 处；子节点仍逐个标记（added / removed），
 * 但不计入直接差异数。removed 子树同样逐个标记（REQ-021）。
 */
function collectSubtree(
  path: string,
  value: InternalValue,
  isRootOfSubtree: boolean,
  status: DiffStatus,
  entries: DiffEntry[]
): void {
  entries.push({
    path,
    status,
    hasDiffDescendant: false,
    countsTowardDiffCount: isRootOfSubtree,
  });
  if (value.kind === "object") {
    for (const [key, child] of value.members) {
      collectSubtree(childPath(path, key), child, false, status, entries);
    }
  } else if (value.kind === "array") {
    value.items.forEach((child, index) => {
      collectSubtree(childPath(path, String(index)), child, false, status, entries);
    });
  }
}

function compareOptional(
  path: string,
  before: InternalValue | undefined,
  after: InternalValue | undefined,
  entries: DiffEntry[]
): boolean {
  if (before === undefined || after === undefined) {
    if (before === undefined && after === undefined) return false;
    const present = (before ?? after) as InternalValue;
    collectSubtree(path, present, true, before === undefined ? "added" : "removed", entries);
    return true;
  }
  return compareValues(path, before, after, entries);
}

function compareValues(
  path: string,
  before: InternalValue,
  after: InternalValue,
  entries: DiffEntry[]
): boolean {
  if (before.kind === "object" && after.kind === "object") {
    return compareSameContainer(path, before, after, entries);
  }
  if (before.kind === "array" && after.kind === "array") {
    return compareSameContainer(path, before, after, entries);
  }
  // 标量对 scalar，或类型/容器形态不一致：REQ-013 统一记 changed。
  const equal = valuesEqual(before, after);
  entries.push({
    path,
    status: equal ? "unchanged" : "changed",
    hasDiffDescendant: false,
    countsTowardDiffCount: !equal,
  });
  return !equal;
}

/**
 * REQ-022：两侧都存在且容器类型相同的祖先保持 unchanged；其下层有变化时
 * 带 hasDiffDescendant 派生标记。该祖先本身不计入差异数（REQ-023）。
 */
function compareSameContainer(
  path: string,
  before: InternalValue,
  after: InternalValue,
  entries: DiffEntry[]
): boolean {
  const entry: DiffEntry = {
    path,
    status: "unchanged",
    hasDiffDescendant: false,
    countsTowardDiffCount: false,
  };
  entries.push(entry);

  let hasDiff = false;
  if (before.kind === "object" && after.kind === "object") {
    for (const key of unionKeys(before.members, after.members)) {
      const childHasDiff = compareOptional(
        childPath(path, key),
        before.members.get(key),
        after.members.get(key),
        entries
      );
      hasDiff = childHasDiff || hasDiff;
    }
  } else if (before.kind === "array" && after.kind === "array") {
    // REQ-011：按索引逐项比较；长度不同多出的下标按「不存在 ↔ 存在」处理。
    const length = Math.max(before.items.length, after.items.length);
    for (let index = 0; index < length; index++) {
      const childHasDiff = compareOptional(
        childPath(path, String(index)),
        before.items[index],
        after.items[index],
        entries
      );
      hasDiff = childHasDiff || hasDiff;
    }
  }

  entry.hasDiffDescendant = hasDiff;
  return hasDiff;
}

/**
 * 比较两侧原始 JSON 文本，返回路径级差异模型。非法输入抛出 `SyntaxError`
 * （消息指明 Before / After 侧别）。纯函数、无网络依赖（REQ-060）。
 */
export function diffJson(beforeText: string, afterText: string): DiffResult {
  const before = parseSide("Before", beforeText);
  const after = parseSide("After", afterText);
  const entries: DiffEntry[] = [];
  compareValues("/", before, after, entries);
  return {
    entries,
    directDiffCount: entries.filter(entry => entry.countsTowardDiffCount).length,
  };
}

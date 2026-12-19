/**
 * TASK-01 / TASK-02 验收探针（仅使用 Node 原生可运行语法，Node >= 24 默认类型剥离直接执行）。
 *
 * 运行：node packages/jsoncrack-react/scripts/check-diff.ts
 * 前置：pnpm --filter jsoncrack-react build（本脚本直接导入构建后的无 React 子入口
 * 产物 ../dist/diff.js，以实证 PLAN §5 R1「触碰三端共享包」不影响纯逻辑在 Node 下运行）。
 *
 * 预期值全部逐条抄自 docs/specs/ACCEPTANCE.md（AC-06 ~ AC-11）、
 * docs/specs/fixtures/INDEX.md（素材清单与「节点数估算口径」）及
 * docs/specs/SPEC.md（REQ-020/021/030/050/051），硬编码于本文件，
 * 不由待测比较/映射逻辑生成。
 *
 * TASK-02 新增：合并图节点/边断言（整棵增删子树保留、「只看变化」可见集）
 * 与显式传参上限 2000 的上限断言（limit-over 合并图 2401 节点必须判超限，
 * limit-under 1801 节点不超限；removed 节点计入上限）。
 */
import { readFileSync } from "node:fs";
import { buildMergedGraph, computeVisibleNodeIds, diffJson } from "../dist/diff.js";

interface Entry {
  path: string;
  status: string;
  hasDiffDescendant: boolean;
  countsTowardDiffCount: boolean;
}

interface Result {
  entries: Entry[];
  directDiffCount: number;
}

/** 合并图节点（结构形状同 src/types.ts 的 NodeData，仅取断言所需字段）。 */
interface MergedNode {
  id: string;
  text: Array<{
    key: string | null;
    value: unknown;
    type: string;
    childrenCount?: number;
    diffStatus?: string;
    hasDiffDescendant?: boolean;
  }>;
  width: number;
  height: number;
  path?: (string | number)[];
  parentKey?: string;
  parentType?: string;
  diffStatus?: string;
  hasDiffDescendant?: boolean;
}

interface MergedEdge {
  id: string;
  from: string;
  to: string;
  text: string | null;
}

interface MergedResult {
  nodes: MergedNode[];
  edges: MergedEdge[];
  nodeCount: number;
  exceeded: boolean;
  directDiffCount: number;
}

let total = 0;
let failures = 0;

function check(label: string, actual: unknown, expected: unknown): void {
  total++;
  const ok = Object.is(actual, expected);
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"} | ${label} | expected=${String(expected)} actual=${String(actual)}`);
}

function checkThrows(label: string, run: () => unknown, messagePattern: RegExp): void {
  total++;
  try {
    run();
    failures++;
    console.log(`FAIL | ${label} | expected a throw, got none`);
  } catch (error) {
    const ok = error instanceof SyntaxError && messagePattern.test(String((error as Error).message));
    if (!ok) failures++;
    console.log(`${ok ? "PASS" : "FAIL"} | ${label} | threw=${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}`);
  }
}

function entryAt(result: Result, path: string): Entry | undefined {
  return result.entries.find(entry => entry.path === path);
}

const readFixture = (name: string): string =>
  readFileSync(new URL(`../../../docs/specs/fixtures/${name}`, import.meta.url), "utf8");

function section(title: string): void {
  console.log(`\n== ${title} ==`);
}

/** 按 JSONPath（序列化形式）查找合并图节点。 */
function nodeAt(result: MergedResult, pathJson: string): MergedNode | undefined {
  return result.nodes.find(node => JSON.stringify(node.path ?? []) === pathJson);
}

/** 合并图节点的「斜杠路径」列表（排序后），用于可见集断言。 */
function slashPathsOf(nodes: MergedNode[]): string[] {
  return nodes
    .map(node => {
      const segments = node.path ?? [];
      return segments.length === 0 ? "/" : `/${segments.map(String).join("/")}`;
    })
    .sort();
}

// --- 构建产物探针（PLAN §5 R1 实证：无 React 子入口可在纯 Node 下运行） ---
section("build artifact probes");
const diffJsUrl = new URL("../dist/diff.js", import.meta.url);
const diffSource = readFileSync(diffJsUrl, "utf8");
check("dist/diff.js exists and is non-empty", diffSource.length > 0, true);
check("dist/diff.js does not reference react", /react/i.test(diffSource), false);
// TASK-02：diff 入口可能被打包器拆出哈希 chunk；沿相对导入逐链验证零 React。
const diffChunkSpecs = [...diffSource.matchAll(/from\s+"(\.\/[^"]+\.js)"/g)].map(match => match[1]);
check("dist/diff.js imports local chunk(s)", diffChunkSpecs.length > 0, true);
let importedChunksReactFree = true;
for (const spec of diffChunkSpecs) {
  const chunkSource = readFileSync(new URL(spec, diffJsUrl), "utf8");
  if (/react/i.test(chunkSource)) importedChunksReactFree = false;
}
check("all chunks imported by dist/diff.js are react-free", importedChunksReactFree, true);
const indexSource = readFileSync(new URL("../dist/index.js", import.meta.url), "utf8");
check("dist/index.js (main entry) still exists and is non-empty", indexSource.length > 0, true);

// --- AC-06：只改对象键顺序不构成差异（REQ-010） ---
section("AC-06 key-order-*");
{
  const result = diffJson(readFixture("key-order-before.json"), readFixture("key-order-after.json"));
  check("AC-06(1) directDiffCount", result.directDiffCount, 0);
  check("AC-06(1) all entries unchanged", result.entries.every(entry => entry.status === "unchanged"), true);
  for (const path of ["/id", "/name", "/active", "/tags", "/tags/0", "/tags/1"]) {
    check(`AC-06(1) ${path} unchanged`, entryAt(result, path)?.status, "unchanged");
  }
  const same = readFixture("key-order-before.json");
  const identical = diffJson(same, same);
  check("AC-06(2) directDiffCount (identical sides)", identical.directDiffCount, 0);
}

// --- AC-07：数组按索引逐项比较，不报告移动（REQ-011） ---
section("AC-07 array-insert-*");
{
  const result = diffJson(readFixture("array-insert-before.json"), readFixture("array-insert-after.json"));
  check("AC-07 directDiffCount", result.directDiffCount, 3);
  check("AC-07 /items/0 changed", entryAt(result, "/items/0")?.status, "changed");
  check("AC-07 /items/1 changed", entryAt(result, "/items/1")?.status, "changed");
  check("AC-07 /items/2 added", entryAt(result, "/items/2")?.status, "added");
  const items = entryAt(result, "/items");
  check("AC-07 /items unchanged", items?.status, "unchanged");
  check("AC-07 /items hasDiffDescendant", items?.hasDiffDescendant, true);
  check("AC-07 /items not counted", items?.countsTowardDiffCount, false);
  const allowed = ["added", "removed", "changed", "unchanged"];
  check("AC-07 no move-like status exists", result.entries.every(entry => allowed.includes(entry.status)), true);
}

// --- AC-08：类型变化统一 changed；null 等同路径不存在（REQ-013 / REQ-015） ---
section("AC-08 type-and-null-*");
{
  const result = diffJson(readFixture("type-and-null-before.json"), readFixture("type-and-null-after.json"));
  check("AC-08 directDiffCount", result.directDiffCount, 2);
  check("AC-08 /count changed", entryAt(result, "/count")?.status, "changed");
  check("AC-08 /onlyBefore removed", entryAt(result, "/onlyBefore")?.status, "removed");
  check("AC-08 /noteNull produces no entry", entryAt(result, "/noteNull"), undefined);
  check("AC-08 /extraNull produces no entry", entryAt(result, "/extraNull"), undefined);
}

// --- AC-09：数值字面量差异算变化（REQ-014） ---
section("AC-09 numeric-literal-*");
{
  const result = diffJson(readFixture("numeric-literal-before.json"), readFixture("numeric-literal-after.json"));
  check("AC-09 directDiffCount", result.directDiffCount, 1);
  check("AC-09 /price changed (1 vs 1.0)", entryAt(result, "/price")?.status, "changed");
  check("AC-09 /ratio unchanged", entryAt(result, "/ratio")?.status, "unchanged");
}

// --- AC-10：嵌套手算基准（REQ-020/021/022/023/024） ---
section("AC-10 nested-*");
{
  const result = diffJson(readFixture("nested-before.json"), readFixture("nested-after.json"));
  check("AC-10 directDiffCount", result.directDiffCount, 3);
  check("AC-10 /user/age changed", entryAt(result, "/user/age")?.status, "changed");
  check("AC-10 /active removed", entryAt(result, "/active")?.status, "removed");
  check("AC-10 /role added", entryAt(result, "/role")?.status, "added");
  const user = entryAt(result, "/user");
  check("AC-10 /user unchanged", user?.status, "unchanged");
  check("AC-10 /user hasDiffDescendant", user?.hasDiffDescendant, true);
  check("AC-10 /user not counted", user?.countsTowardDiffCount, false);
  check("AC-10 /user/name unchanged", entryAt(result, "/user/name")?.status, "unchanged");
}

// --- AC-11：整棵对象/数组的增删只在根计 1 处（REQ-024） ---
section("AC-11 root-add-remove-*");
{
  const result = diffJson(readFixture("root-add-remove-before.json"), readFixture("root-add-remove-after.json"));
  check("AC-11 directDiffCount", result.directDiffCount, 2);
  const gone = entryAt(result, "/gone");
  check("AC-11 /gone removed", gone?.status, "removed");
  check("AC-11 /gone counted at root", gone?.countsTowardDiffCount, true);
  for (const path of ["/gone/a", "/gone/b", "/gone/b/c"]) {
    check(`AC-11 ${path} marked removed`, entryAt(result, path)?.status, "removed");
    check(`AC-11 ${path} not counted`, entryAt(result, path)?.countsTowardDiffCount, false);
  }
  const fresh = entryAt(result, "/fresh");
  check("AC-11 /fresh added", fresh?.status, "added");
  check("AC-11 /fresh counted at root", fresh?.countsTowardDiffCount, true);
  check("AC-11 /fresh/x marked added", entryAt(result, "/fresh/x")?.status, "added");
  check("AC-11 /fresh/x not counted", entryAt(result, "/fresh/x")?.countsTowardDiffCount, false);
  for (const path of ["/keep", "/list", "/list/0", "/list/1", "/list/2"]) {
    check(`AC-11 ${path} unchanged`, entryAt(result, path)?.status, "unchanged");
  }
}

// --- 非法输入：模型抛出 SyntaxError 且指明侧别（呈现属 TASK-03） ---
section("invalid input contract");
checkThrows("invalid-before.json throws with Before side", () => diffJson(readFixture("invalid-before.json"), readFixture("nested-after.json")), /Before/);
checkThrows("invalid-after.json throws with After side", () => diffJson(readFixture("nested-before.json"), readFixture("invalid-after.json")), /After/);

// =====================================================================
// TASK-02 — 合并图映射（REQ-020/021/050/051）与「只看变化」可见集（REQ-030）
// =====================================================================

/** 树形不变量：边数 = 节点数 - 1，且每个非根节点恰有一条入边、边端点均存在。 */
function checkTreeInvariants(label: string, result: MergedResult): void {
  const ids = new Set(result.nodes.map(node => node.id));
  check(`${label} edges.length === nodeCount - 1`, result.edges.length, result.nodeCount - 1);
  check(`${label} nodeCount === nodes.length`, result.nodeCount, result.nodes.length);
  const incoming = new Map<string, number>();
  let endpointsValid = true;
  for (const edge of result.edges) {
    if (!ids.has(edge.from) || !ids.has(edge.to)) endpointsValid = false;
    incoming.set(edge.to, (incoming.get(edge.to) ?? 0) + 1);
  }
  check(`${label} all edge endpoints reference existing nodes`, endpointsValid, true);
  let singleIncomingPerNonRoot = true;
  for (const node of result.nodes) {
    if ((node.path ?? []).length === 0) continue;
    if (incoming.get(node.id) !== 1) singleIncomingPerNonRoot = false;
  }
  check(`${label} every non-root node has exactly one incoming edge`, singleIncomingPerNonRoot, true);
}

// --- TASK-02：合并图节点/边 — nested-*（AC-10 的图上呈现） ---
section("TASK-02 merged graph — nested-*");
{
  const result: MergedResult = buildMergedGraph(
    readFixture("nested-before.json"),
    readFixture("nested-after.json"),
    { maxNodes: 2000 }
  );
  // 节点口径（fixtures/INDEX.md「节点数估算口径」）：根 1 + 每个对象键 1 个属性节点。
  check("nested merged nodeCount (root + per-key nodes)", result.nodeCount, 6);
  check("nested merged directDiffCount", result.directDiffCount, 3);
  checkTreeInvariants("nested", result);
  // AC-10：removed 节点保留在图上（REQ-021），changed/added/unchanged+派生标记逐一核对。
  check("nested /user/age changed on graph", nodeAt(result, JSON.stringify(["user", "age"]))?.diffStatus, "changed");
  check("nested /active removed kept on graph", nodeAt(result, JSON.stringify(["active"]))?.diffStatus, "removed");
  check("nested /role added on graph", nodeAt(result, JSON.stringify(["role"]))?.diffStatus, "added");
  const userNode = nodeAt(result, JSON.stringify(["user"]));
  check("nested /user unchanged on graph", userNode?.diffStatus, "unchanged");
  check("nested /user hasDiffDescendant on graph", userNode?.hasDiffDescendant, true);
  check("nested root unchanged on graph", nodeAt(result, "[]")?.diffStatus, "unchanged");
  check("nested root hasDiffDescendant on graph", nodeAt(result, "[]")?.hasDiffDescendant, true);
}

// --- TASK-02：合并图节点/边 — root-add-remove-*（整棵增删子树保留，AC-11） ---
section("TASK-02 merged graph — root-add-remove-*");
{
  const result: MergedResult = buildMergedGraph(
    readFixture("root-add-remove-before.json"),
    readFixture("root-add-remove-after.json"),
    { maxNodes: 2000 }
  );
  check("root-add-remove merged nodeCount (root + per-key/index nodes)", result.nodeCount, 12);
  check("root-add-remove merged directDiffCount", result.directDiffCount, 2);
  checkTreeInvariants("root-add-remove", result);
  // 整棵 removed 子树保留：/gone、/gone/a、/gone/b、/gone/b/c 全部在图上且标 removed。
  for (const path of [["gone"], ["gone", "a"], ["gone", "b"], ["gone", "b", "c"]]) {
    check(`root-add-remove removed subtree kept: /${path.join("/")}`, nodeAt(result, JSON.stringify(path))?.diffStatus, "removed");
  }
  // 整棵 added 子树保留：/fresh、/fresh/x 在图上且标 added。
  for (const path of [["fresh"], ["fresh", "x"]]) {
    check(`root-add-remove added subtree kept: /${path.join("/")}`, nodeAt(result, JSON.stringify(path))?.diffStatus, "added");
  }
  // 未变化路径仍在图上（合并图不删除未变化节点；筛选属「只看变化」可见集）。
  for (const path of [["keep"], ["list"], ["list", 0], ["list", 1], ["list", 2]]) {
    check(`root-add-remove unchanged kept: /${path.join("/")}`, nodeAt(result, JSON.stringify(path))?.diffStatus, "unchanged");
  }
}

// --- TASK-02：「只看变化」可见集（REQ-030；AC-14 的纯逻辑部分） ---
section("TASK-02 visible set — show changes only");
{
  // root-add-remove：隐藏未变化的 /keep、/list、/list/0..2，保留 removed/added 子树与必要祖先（根）。
  const ar: MergedResult = buildMergedGraph(
    readFixture("root-add-remove-before.json"),
    readFixture("root-add-remove-after.json"),
    { maxNodes: 2000 }
  );
  const arVisible = computeVisibleNodeIds(ar.nodes);
  const arVisiblePaths = slashPathsOf(ar.nodes.filter(node => arVisible.has(node.id)));
  check(
    "root-add-remove visible set (diff subtrees + root ancestor)",
    JSON.stringify(arVisiblePaths),
    JSON.stringify(["/", "/fresh", "/fresh/x", "/gone", "/gone/a", "/gone/b", "/gone/b/c"].sort())
  );
  check("root-add-remove hidden count (keep/list/list-indices)", ar.nodes.length - arVisible.size, 5);
  // nested：隐藏未变化的 /user/name，保留 changed/removed/added 与必要祖先（根、/user）。
  const nested: MergedResult = buildMergedGraph(
    readFixture("nested-before.json"),
    readFixture("nested-after.json"),
    { maxNodes: 2000 }
  );
  const nestedVisible = computeVisibleNodeIds(nested.nodes);
  const nestedVisiblePaths = slashPathsOf(nested.nodes.filter(node => nestedVisible.has(node.id)));
  check(
    "nested visible set (diff nodes + necessary ancestors)",
    JSON.stringify(nestedVisiblePaths),
    JSON.stringify(["/", "/active", "/role", "/user", "/user/age"].sort())
  );
  check("nested hidden count (/user/name)", nested.nodes.length - nestedVisible.size, 1);
  // REQ-031：切换筛选不改变差异数（可见集计算不影响模型计数）。
  check("root-add-remove directDiffCount unchanged after filtering", ar.directDiffCount, 2);
  check("nested directDiffCount unchanged after filtering", nested.directDiffCount, 3);
}

// --- TASK-02：节点上限完全参数化（REQ-050/051；AC-15 / AC-16） ---
section("TASK-02 node limit — explicit maxNodes=2000");
{
  // fixtures/INDEX.md「节点数估算口径」：limit-under 单侧 901 节点，两侧合计约 1801–1802（< 2000）；
  // limit-over 单侧 1201 节点，两侧合计约 2401（> 2000）。removed 节点计入上限（REQ-050）。
  const under: MergedResult = buildMergedGraph(
    readFixture("limit-under-before.json"),
    readFixture("limit-under-after.json"),
    { maxNodes: 2000 }
  );
  check("limit-under nodeCount (INDEX.md: ~1801)", under.nodeCount, 1801);
  check("limit-under not exceeded at 2000", under.exceeded, false);
  check("limit-under directDiffCount (all keys differ across sides)", under.directDiffCount, 1800);

  const over: MergedResult = buildMergedGraph(
    readFixture("limit-over-before.json"),
    readFixture("limit-over-after.json"),
    { maxNodes: 2000 }
  );
  // 2401 = 根 1 + Before 侧 1200 个 removed 键 + After 独有 1200 个 added 键；removed 计入上限。
  check("limit-over nodeCount (INDEX.md: ~2401, removed counted)", over.nodeCount, 2401);
  check("limit-over exceeded at 2000", over.exceeded, true);
  check("limit-over directDiffCount", over.directDiffCount, 2400);
  checkTreeInvariants("limit-over", over);

  // 上限边界：exceeded = nodeCount > maxNodes（严格大于）。
  const overAtExactLimit: MergedResult = buildMergedGraph(
    readFixture("limit-over-before.json"),
    readFixture("limit-over-after.json"),
    { maxNodes: 2401 }
  );
  check("limit-over not exceeded at maxNodes=2401 (boundary)", overAtExactLimit.exceeded, false);
  const overOneBelow: MergedResult = buildMergedGraph(
    readFixture("limit-over-before.json"),
    readFixture("limit-over-after.json"),
    { maxNodes: 2400 }
  );
  check("limit-over exceeded at maxNodes=2400 (boundary)", overOneBelow.exceeded, true);

  // 上限必须显式传入：共享包内无默认值（不传 maxNodes 时抛 TypeError）。
  total++;
  try {
    buildMergedGraph(readFixture("nested-before.json"), readFixture("nested-after.json"), {} as { maxNodes: number });
    failures++;
    console.log("FAIL | missing maxNodes must throw TypeError | expected a throw, got none");
  } catch (error) {
    const ok = error instanceof TypeError;
    if (!ok) failures++;
    console.log(`${ok ? "PASS" : "FAIL"} | missing maxNodes throws TypeError | threw=${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}`);
  }
}

console.log(`\n${failures === 0 ? "ALL PASS" : "FAILURES PRESENT"} — ${total - failures}/${total} checks passed`);
process.exitCode = failures > 0 ? 1 : 0;

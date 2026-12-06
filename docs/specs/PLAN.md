# PLAN — 网页版 JSON Diff（ch04-02）

## 0. 本轮读取与依据

- 已读：[`SPEC.md`](SPEC.md)（24 条 Approved、4 条 Deferred，无 Draft）、[`ACCEPTANCE.md`](ACCEPTANCE.md)（AC-01~AC-19）、[`fixtures/INDEX.md`](fixtures/INDEX.md)、[`BRIEF.md`](BRIEF.md) 的「已核实约束」仓库事实 1–7。
- 更正一处文件名：任务描述中的 `docs/specs/fixtures/README.md` 在仓库中不存在，素材索引的实际文件是 **`docs/specs/fixtures/INDEX.md`**。本计划与 [`TASKS.md`](TASKS.md) 一律引用 `INDEX.md`。
- 本轮不重复「输入 → 解析 → 图数据 → 渲染」的源码导览；下面只列**本次实施要触碰或必须绕开**的位置，且每条都附源码依据（文件 + 行号，行号为 2026-12-05 快照）。

## 1. 影响面核对（薄）

| # | 位置 | 现状（源码依据） | 本次动作 |
|---|---|---|---|
| 1 | `apps/www/src/pages/editor.tsx` L142-L157 | Allotment 双栏：左 `TextEditor`、右 `LiveEditor`；全屏由 `useGraph.fullscreen` 控制 | **不改结构**。Diff 以新增视图模式接入右侧面板，单份 JSON 链路原样保留 |
| 2 | `apps/www/src/features/editor/LiveEditor.tsx` L30-L39 | 按 sessionStorage 的 `viewMode` 在 `GraphView` / `TreeView` 间二选一 | **新增一个分支**（additive），现有两个分支不动 |
| 3 | `apps/www/src/enums/viewMode.enum.ts` L1-L4 | `ViewMode = Graph \| Tree` | **新增值**（如 `Diff`），不改动既有值 |
| 4 | `apps/www/src/features/editor/Toolbar/ViewMenu.tsx` L24-L38 | `SegmentedControl` 的 `data` 数组列出 Graph / Tree | **新增一项**，作为 Diff 入口 |
| 5 | `apps/www/src/store/useJson.ts` L16-L25 | 单份 `json` 字符串（初值 `"{}"`），由 `useFile` 写入 | **不替换、不复用为差异输入**（见风险 R4）；Diff 另立两侧状态 |
| 6 | `apps/www/src/store/useFile.ts` L67-L69 | `debouncedUpdateJson` 用 `JSON.stringify(value, null, 2)` 写入 `useJson` | **只读参考**：数字字面量在此被归一化，直接影响 REQ-014（见风险 R4） |
| 7 | `apps/www/src/store/useFile.ts` L100-L126、L114-L118、L142-L154 | `setContents` 捕获解析错误写入全局 `error`；L114 有 `contents.length < 80_000` 等条件才写 sessionStorage；`checkEditorSession` 从 sessionStorage 恢复 | **不改现有行为**；Diff 的两侧输入与会话存储（REQ-080）另立状态，避免污染单输入链路 |
| 8 | `apps/www/src/lib/utils/jsonAdapter.ts` L4-L13 | JSON 走 `jsonc-parser`，`errors.length > 0` 时再 `JSON.parse` 抛错；空值返回 `{}` | **只读参考**：Diff 需要按侧别捕获解析错误（REQ-003），不能依赖单一全局 `error` |
| 9 | `apps/www/src/features/editor/views/GraphView/index.tsx` L87、L99-L114 | `maxVisibleNodes = SUPPORTED_LIMIT`（回退 1500）；`renderNodeLimitExceeded={() => <NotSupported />}` | **只读参考**：Diff 视图沿用同一上限来源，但**不复用** `NotSupported`（见风险 R3） |
| 10 | `apps/www/src/features/editor/views/GraphView/NotSupported.tsx` L97、L123、L136、L159-L172 | 超限页含 todiagram.com 外链、升级按钮，且把 “Compare data side by side” 列为付费特性 | **不复用**。REQ-051 要求超限提示中不出现外部产品升级链接 ⇒ Diff 的超限提示必须新写 |
| 11 | `apps/www/src/features/editor/BottomBar.tsx` L87、L112-L131 | 现有错误显示是单一全局 `error`（“Invalid” / “Valid”），无侧别归属 | **不改**；Diff 的按侧别错误提示（REQ-003）在 Diff 视图内自带 |
| 12 | `apps/www/src/constants/graph.ts` L6；`apps/www/.env.development` L1（2000）、`apps/www/.env` L1（1200）；`packages/jsoncrack-react/src/JSONCrackComponent.tsx` L125（默认 1500） | 上限来自环境变量，dev 为 2000 | **只读**：REQ-050 沿用现有设定，不新增数值、不改 env |
| 13 | `packages/jsoncrack-react/src/parser.ts` L9-L227；`src/__tests__/*.test.ts`（vitest） | 图数据形状（`NodeData` / `EdgeData`）与唯一现成测试运行器 | **只读参考**：映射层对齐其节点形状；测试约定见 [`TASKS.md`](TASKS.md) TASK-01 |
| 14 | `packages/jsoncrack-react`（BRIEF 事实 6：www / chrome / vscode 三端共享） | 改共享包会同时影响三个客户端 | **本次默认不改共享包**（见 §2 的放置决定与回退） |

## 2. 方案选择

### 两种改法

- **方案 A：界面内直接比较并生成展示**——在视图组件里就地比较两份 JSON，直接产出要渲染的节点/边。
- **方案 B：先形成独立差异模型，再映射到现有图数据**——纯函数模块：两侧原始文本 → 路径级差异模型（直接状态 + 派生标记 + 是否计入计数）→ 薄映射层转成现有 `NodeData` / `EdgeData` 形状。

### 选择：**方案 B**

依据（每条都对应上面核对到的事实）：

1. **REQ-014 决定了比较必须发生在原始文本层**。`useFile.ts` L67-L69 在写入 `useJson` 前用 `JSON.stringify` 归一化，JS number 不保留 `1.0` 的字面量；若比较直接吃 `useJson.json`（影响面 #5），AC-09 必然失败。B 把「解析 + 比较」收敛到一个以两侧原始文本为输入的纯模块，边界清楚；A 把这段逻辑埋在组件里，容易被已归一化的状态带偏，也不利于用固定素材核对。
2. **可测性**。TASK-01 要求用 `fixtures/` 的固定素材核对纯逻辑。仓库现成的测试运行器只有 `packages/jsoncrack-react`（`package.json` L43 `vitest run`；`apps/www/package.json` L6-L14 无 test 脚本）。B 的模型是纯函数，可直接进现有 vitest 约定（参照 `src/__tests__/parser.test.ts` L1-L3）；A 要测就得引入渲染/DOM 测试或给 www 新建测试设施。
3. **计数口径只应有一处**。REQ-023 / REQ-024 / REQ-027 是数据口径（直接差异、派生标记不计数、摘要=直接差异数）。B 让模型一次产出「状态 + 是否计入」，摘要（AC-10/AC-11）与筛选（AC-14）都从同一模型派生；A 容易在展示层各算一套，出现摘要与图不一致。
4. **REQ-060 的可核对性**。纯模块无网络依赖，AC-17 用网络面板核对「比较过程不产生请求」时，边界就是这一个模块，容易判定。

### 取舍（诚实写出代价）

- B 比 A 多一层映射（差异模型 → 图数据）。该层是薄函数，且形状可直接对齐 `parser.ts` 的 `NodeData` / `EdgeData`，不算额外复杂度来源。
- **放置位置仍有一个实现层面的分叉**，本计划给出默认值与切换触发条件：
  - **默认**：差异模型与映射层放 www 侧新目录（如 `apps/www/src/lib/diff/`）。理由：范围最贴合「本次只做网页版」（BRIEF 非目标、REQ-070），不触碰三端共享包（影响面 #14）。代价：www 目前没有测试脚本，TASK-01 的纯逻辑测试需要给 www 增加最小 vitest 设施（新增 devDependency + script，属实现安排，不改变任何已批准行为）。
  - **备选**：把纯模块放进 `packages/jsoncrack-react/src/`，直接复用现成 `pnpm test`。代价：该包被三端共享（BRIEF 事实 6），新模块会进入 chrome / vscode 产物。
  - **切换规则**：若评审不接受给 www 引入测试设施，就改用备选放置；此时只更新本文件 §1/§2 与 [`TASKS.md`](TASKS.md) TASK-01 的「允许改动范围」和验证命令，**不改变任何已批准的产品行为，也不改变任务拆分**。
- 不采用 A 不代表 A 不可行：若后续实现中发现映射层成为瓶颈（例如超大输入下的性能），可在**不改产品行为**的前提下把映射层内联进视图，届时按同一规则更新本文件。

## 3. 入口改造落点

默认落点（全部为新增或加分支，不删除现有路径）：

1. `apps/www/src/enums/viewMode.enum.ts` L1-L4：新增一个 `ViewMode` 值。
2. `apps/www/src/features/editor/Toolbar/ViewMenu.tsx` L32-L35：`data` 数组新增一项，作为用户可见入口。
3. `apps/www/src/features/editor/LiveEditor.tsx` L30-L39：新增分支渲染 Diff 视图；Graph / Tree 分支保持原样。
4. 新增 Diff 视图目录（与 `views/GraphView/`、`views/TreeView/` 同级）：承载两侧输入、按侧别错误提示、差异摘要、「只看变化」开关、超限提示（新写，不复用 `NotSupported.tsx`）。
5. **不改**：`apps/www/src/pages/editor.tsx` L142-L157 的双栏结构、`views/GraphView/index.tsx`、`views/TreeView/`、`store/useJson.ts`、`store/useFile.ts` 的现有行为。

备选落点（若评审更倾向独立路由页面）：在 `apps/www/src/pages/` 新增页面并加导航入口，其余同上。切换时只更新本节与 TASK-03 的「允许改动范围」。

## 4. 验证入口与命令

| 目的 | 命令 / 方式 | 依据 |
|---|---|---|
| 本地跑网页版（节点上限 2000） | `pnpm dev:www` | 根 `package.json` L15；`apps/www/.env.development` L1 |
| 静态检查 + 类型 | `pnpm lint`（turbo → www 的 `tsc --project tsconfig.json && eslint src && prettier --check src`） | 根 `package.json` L23；`apps/www/package.json` L11 |
| 纯逻辑测试（TASK-01） | 默认放置下：给 www 增加 test 脚本后用 `pnpm test`；备选放置下：`pnpm --filter jsoncrack-react test`（即根 `pnpm test` 已覆盖） | 根 `package.json` L28；`packages/jsoncrack-react/package.json` L43；`apps/www/package.json` L6-L14（当前无 test） |
| 比较语义核对（AC-06~AC-09、AC-10/11 的模型部分） | vitest 用例读取 `docs/specs/fixtures/*.json` 固定素材 | `fixtures/INDEX.md`；测试约定参照 `packages/jsoncrack-react/src/__tests__/parser.test.ts` L1-L3 |
| 界面验收（AC-01~AC-05、AC-12~AC-19） | `pnpm dev:www` 手工核对；AC-17 用浏览器网络面板；AC-13 用 360px 窗口 | [`ACCEPTANCE.md`](ACCEPTANCE.md) 各条 |
| 上限对照（AC-15 / AC-16） | `fixtures/limit-under-*` 与 `fixtures/limit-over-*`，按 `INDEX.md` 的节点数口径记录实测值 | `fixtures/INDEX.md`「节点数估算口径」 |

## 5. 风险与回退

| # | 风险 | 依据 | 回退安排 |
|---|---|---|---|
| R1 | 触碰三端共享包，影响 chrome / vscode | BRIEF 事实 6；`packages/jsoncrack-react` 被三端依赖 | 默认放置已在 www 侧；若改用备选放置后发现问题，把纯模块移回 www 目录即可（只换位置，任务拆分与验收不变） |
| R2 | 破坏现有单份 JSON 查看链路 | 影响面 #1、#2、#5、#11 | 入口只做 additive 改动；每个任务收尾都回归 Graph / Tree 视图与原输入→图渲染（TASK-04 的完成标准之一）。回退 = 移除新增枚举值、菜单项与 `LiveEditor` 分支，改动面集中且小 |
| R3 | 误用 `NotSupported.tsx` 导致超限提示带外部升级链接，违反 REQ-051 | `NotSupported.tsx` L123、L136、L159-L172 | Diff 的超限提示新写为独立组件；AC-16 明确要求核对「无外部升级链接」。回退 = 删除该组件即回到「不渲染合并图」 |
| R4 | 用已归一化的 `useJson.json` 做比较，导致 REQ-014 / AC-09 失败 | `useFile.ts` L67-L69 | 差异模型输入固定为两侧**原始文本**；TASK-01 用 `numeric-literal-*` 素材在纯逻辑层先卡住这条 |
| R5 | 节点数口径与实测不符，AC-15 / AC-16 结论翻转 | `fixtures/INDEX.md` 估算口径；上限来源见影响面 #12 | 素材两侧键名刻意不相交，两种计数口径结论一致；仍不符时按 AC 要求记录实测值并调整素材键数（只动 fixtures，不动规则） |
| R6 | 大输入下的性能与会话存储门槛 | `useFile.ts` L114 的 `contents.length < 80_000` 条件；BRIEF 约束 9（几千行） | Diff 的会话存储（REQ-080）不依赖该门槛；若实测卡顿，先记录再评估，不在本计划内改已批准行为 |
| R7 | 给 www 新增测试设施属于仓库基建改动 | `apps/www/package.json` L6-L14 | 属实现安排、不改产品行为；若不接受，按 §2 的备选放置切换，只更新本文与 TASK-01 |

## 6. 不在本次范围

- **Deferred（不纳入任务）**：REQ-012（元素对齐 / 移动检测）、REQ-070（VS Code 插件端）、REQ-071（YAML/XML/CSV 对比）、REQ-072（写回 / 导出 / 分享），以及浏览器扩展 / widget 范围（SPEC「冲突与待澄清」第 2 条，待需求方确认）。
- **待你决定（不写成实现决定）**：见 [`TASKS.md`](TASKS.md) 的「待决清单」。当前 SPEC 无 Draft 规则；本计划不新增、不改状态。

## 7. 与验收的对应

REQ-* ↔ AC-* ↔ TASK-* 的完整追踪表集中在 [`TASKS.md`](TASKS.md)，本文件不复制其内容，只按编号引用。
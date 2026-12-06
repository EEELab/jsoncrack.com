# TASKS — 网页版 JSON Diff（ch04-02）

- 依据：[`SPEC.md`](SPEC.md)（规则编号与状态）、[`ACCEPTANCE.md`](ACCEPTANCE.md)（AC-01~AC-19）、[`PLAN.md`](PLAN.md)（方案选择、影响面、验证入口）、[`fixtures/INDEX.md`](fixtures/INDEX.md)（固定素材与节点数口径）。本文件只按编号引用，不复制正文。
- 拆分原则：4 项任务按依赖串联，**后一项承接前一项已确认的结果**；每项任务收尾都要回归原有单份 JSON 查看链路（PLAN §5 R2）。
- 范围红线：Deferred（REQ-012、REQ-070、REQ-071、REQ-072）与浏览器扩展 / widget 不纳入任何任务；本文件不改变任何已批准行为，也不改动规则状态。

---

## TASK-01 — 差异模型（纯逻辑）

- **输入**：`fixtures/` 中的 `key-order-*`、`array-insert-*`、`type-and-null-*`、`numeric-literal-*`、`nested-*`、`root-add-remove-*`；两侧**原始文本**（不是已归一化的 `useJson.json`，依据 PLAN §5 R4）。
- **产出**：一个纯函数模块 + 其单元测试。模型输出至少包含：路径（斜杠形式，根为 `/`）、直接状态（added / removed / changed / unchanged）、派生标记 `hasDiffDescendant`、是否计入直接差异数；以及可直接得到的直接差异总数。
- **规则落点**：
  - REQ-010 键序忽略 → AC-06（素材 `key-order-*`）
  - REQ-011 数组按索引 → AC-07（素材 `array-insert-*`）
  - REQ-013 类型/值变化统一 changed、REQ-015 `null` 等同路径不存在 → AC-08（素材 `type-and-null-*`）
  - REQ-014 数值字面量差异算变化 → AC-09（素材 `numeric-literal-*`）
  - REQ-020 四种直接状态、REQ-022 祖先 unchanged + 派生标记、REQ-023 派生标记不计数、REQ-024 直接差异计数 → AC-10、AC-11（素材 `nested-*`、`root-add-remove-*`）
- **允许改动范围**：新增纯逻辑模块与其测试文件；按 PLAN §2 的默认放置为 www 侧新目录，并为此在 `apps/www/package.json` 增加最小 test 脚本与 vitest 配置（实现安排，不改产品行为）。若评审否决给 www 加测试设施，则改放 `packages/jsoncrack-react/src/`（该处 `package.json` L43 已有 `vitest run`），此时只更新 PLAN §1/§2 与本任务的范围说明。**不得**修改 `store/useJson.ts`、`store/useFile.ts`、`lib/utils/jsonAdapter.ts` 的现有行为。
- **依赖**：无（首项）。
- **对应**：REQ-010、REQ-011、REQ-013、REQ-014、REQ-015、REQ-020、REQ-022、REQ-023、REQ-024；AC-06、AC-07、AC-08、AC-09，以及 AC-10 / AC-11 的模型部分。
- **验证方法**：vitest 用例直接读取 `docs/specs/fixtures/*.json`（约定参照 `packages/jsoncrack-react/src/__tests__/parser.test.ts` L1-L3），逐素材断言路径、状态、派生标记与直接差异数；命令见 PLAN §4。
- **完成标准**：
  1. AC-06：键序不同 → 直接差异 0；两侧完全相同 → 直接差异 0。
  2. AC-07：`/items/0`、`/items/1` changed，`/items/2` added，共 3；无移动类输出。
  3. AC-08：`/count` changed；`noteNull`（有 null ↔ 无路径）与 `extraNull`（无路径 ↔ 有 null）都不产生差异；共 2。
  4. AC-09：`1` vs `1.0` → `/price` changed，共 1。
  5. AC-10 / AC-11 的模型部分：`nested-*` 直接差异 3、`root-add-remove-*` 直接差异 2，且整棵增删只在根计数、子节点仍逐个标记。
  6. `pnpm lint` 通过；原有单输入链路未受影响（Graph / Tree 视图仍可渲染）。

## TASK-02 — 合并图映射（含 removed 与上限）

- **输入**：TASK-01 已确认的差异模型；现有图数据形状参照 `packages/jsoncrack-react/src/parser.ts` L9-L227 与 `types.ts`。
- **产出**：薄映射层，把差异模型转成现有图数据（节点 / 边），并保证：removed 节点保留在图上、通向差异的必要祖先保留、超限判定沿用现有上限来源。
- **规则落点**：
  - REQ-020 一张合并图、REQ-021 removed 保留 → AC-10、AC-11
  - REQ-022 / REQ-023 派生标记不计数（映射后仍成立）→ AC-10、AC-11
  - REQ-050 沿用现有上限且 removed 计入 → AC-15、AC-16
  - REQ-081 节点点击弹窗沿用现有单图行为 → AC-19
- **允许改动范围**：新增映射层与 Diff 视图的图渲染接入；**不得**复用 `views/GraphView/NotSupported.tsx`（其 L123、L136、L159-L172 含外部升级链接，违反 REQ-051），超限提示新写为独立组件；**不得**修改 `views/GraphView/index.tsx`、`packages/jsoncrack-react` 的现有导出与默认值（`JSONCrackComponent.tsx` L125）。
- **依赖**：TASK-01（模型输出已冻结）。
- **对应**：REQ-020、REQ-021、REQ-022、REQ-023、REQ-050、REQ-051、REQ-081；AC-10、AC-11、AC-15、AC-16、AC-19。
- **验证方法**：`pnpm dev:www` 手工核对 AC-10 / AC-11 的图上呈现与摘要数；用 `fixtures/limit-under-*`（每侧 900 键）与 `fixtures/limit-over-*`（每侧 1200 键）做超限对照，按 `fixtures/INDEX.md` 的口径记录实测节点数；点击节点核对弹窗与现有单图一致。
- **完成标准**：
  1. AC-10：`/user/age` changed、`/active` removed 且保留、`/role` added、`/user` unchanged 带派生标记且不计数，摘要显示 3。
  2. AC-11：`/gone`、`/fresh` 各在根计 1，子节点仍逐个标记，摘要显示 2。
  3. AC-15：低于上限素材正常渲染合并图，记录实测节点数。
  4. AC-16：超限素材不渲染合并图，只提示图太大，且提示中**无**外部产品升级链接。
  5. AC-19：节点点击弹窗与现有单图行为一致。
  6. `pnpm lint` 通过；Graph / Tree 视图回归正常。

## TASK-03 — 双输入与错误状态

- **输入**：TASK-02 已可渲染的 Diff 视图；`fixtures/` 的 `nested-*`、`invalid-before.json`、`invalid-after.json`、`url-source.json`。
- **产出**：Before / After 两侧独立输入（粘贴、上传文件、URL 拉取三种方式）、按侧别归属的错误提示、保留上次有效结果、首次即错时的空状态、会话级存储，以及本地处理的核对结论。
- **规则落点**：
  - REQ-001 两侧独立 → AC-01
  - REQ-002 三种输入方式 → AC-02
  - REQ-003 指明侧别 + 保留上次有效结果 → AC-03、AC-04、AC-05（恢复部分）
  - REQ-004 首次即错 → 空状态 + 错误提示 → AC-05
  - REQ-060 本地比较不上传 → AC-17
  - REQ-080 会话级存储 → AC-18
- **允许改动范围**：新增 Diff 视图内的两侧输入与错误状态；入口按 PLAN §3 的 additive 落点（`enums/viewMode.enum.ts`、`Toolbar/ViewMenu.tsx`、`LiveEditor.tsx`）。**不得**改写 `store/useFile.ts` L100-L126 的现有错误处理与 L114-L118 的 sessionStorage 行为，也不得改写 `features/editor/BottomBar.tsx` L112-L131 的现有全局错误显示；Diff 的按侧别错误状态另立。
- **依赖**：TASK-02（已有可渲染的合并图，才能核对「保留上次有效结果」）。
- **对应**：REQ-001、REQ-002、REQ-003、REQ-004、REQ-060、REQ-080；AC-01、AC-02、AC-03、AC-04、AC-05、AC-17、AC-18。
- **验证方法**：`pnpm dev:www` 手工核对；AC-17 用浏览器网络面板（清空后执行比较并切换筛选，确认无请求携带内容）；AC-02 的 URL 拉取需验收环境提供可访问地址并记录在验收记录中；AC-03 / AC-04 交叉核对提示确实区分侧别。
- **完成标准**：
  1. AC-01：两侧内容互不覆盖，清空一侧不影响另一侧。
  2. AC-02：粘贴 / 上传 / URL 三种方式都能载入并参与比较。
  3. AC-03、AC-04：分别核对 Before 出错与 After 出错，提示能区分侧别，且保留上次有效结果。
  4. AC-05：首次即错显示空状态 + 错误提示；改回合法输入后恢复为 AC-10 的结果（差异数 3）。
  5. AC-17：比较过程与筛选切换不产生携带 JSON 内容的请求。
  6. AC-18：同一会话内刷新后两份输入仍在。
  7. `pnpm lint` 通过；原有单输入链路回归正常。

## TASK-04 — 摘要、筛选与整体验收

- **输入**：TASK-01~TASK-03 已确认的模型、映射与交互；全部 `fixtures/` 素材。
- **产出**：差异摘要（口径 = 直接差异数）、「只看变化」筛选、非纯颜色的文字/符号标识、360px 窄屏可用性，以及整体验收与回归记录。
- **规则落点**：
  - REQ-027 摘要计数口径 → AC-10、AC-11
  - REQ-030 / REQ-031 筛选隐藏未变化、保留必要祖先与 removed、不改变差异数 → AC-14（并复核 AC-10）
  - REQ-025 文字或符号可辨认 → AC-12
  - REQ-026 360px 可用 → AC-13
  - 回归：原有单份 JSON 输入与可视化查看保持可用（PLAN §5 R2）
- **允许改动范围**：Diff 视图内的摘要、筛选控件与样式；必要时补充映射层输出字段（仍不改 TASK-01 已冻结的模型语义）。**不得**为通过验收而修改任何已批准规则或素材内容。
- **依赖**：TASK-01、TASK-02、TASK-03（全部承接前序已确认结果）。
- **对应**：REQ-025、REQ-026、REQ-027、REQ-030、REQ-031；AC-12、AC-13、AC-14，并对 AC-01~AC-19 做整体验收与回归。
- **验证方法**：`pnpm dev:www` 手工核对；AC-13 用 360px 宽窗口；AC-12 在去色/灰度条件下核对四种状态；AC-14 对 `root-add-remove-*` 与 `nested-*` 各做一次开关；回归用原有单输入路径走一遍 Graph / Tree。
- **完成标准**：
  1. AC-14：筛选隐藏未变化节点、保留必要祖先与 removed，关闭后恢复，差异数不变（`root-add-remove-*` 恒为 2、`nested-*` 恒为 3）。
  2. AC-12：四种状态除颜色外都有文字或符号。
  3. AC-13：360px 下两侧输入、错误提示、结果均可操作与查看，无横向溢出导致的不可操作。
  4. 整体验收：[`ACCEPTANCE.md`](ACCEPTANCE.md) 中全部 AC 逐条勾选并记录实测值（含 AC-15 / AC-16 的节点数）。
  5. 回归：原有单份 JSON 输入与可视化查看保持可用；`pnpm lint` 通过。

---

## REQ-* ↔ AC-* ↔ TASK-* 追踪表

| REQ | SPEC 状态 | AC | 主责任务 | 协作/复核任务 | 固定素材 |
|---|---|---|---|---|---|
| REQ-001 | Approved | AC-01 | TASK-03 | TASK-04（整体验收） | `nested-*` |
| REQ-002 | Approved | AC-02 | TASK-03 | — | `nested-*`、`url-source.json` |
| REQ-003 | Approved | AC-03、AC-04、AC-05 | TASK-03 | TASK-04（整体验收） | `invalid-before.json`、`invalid-after.json`、`nested-*` |
| REQ-004 | Approved | AC-05 | TASK-03 | — | `invalid-before.json`、`invalid-after.json` |
| REQ-010 | Approved | AC-06 | TASK-01 | TASK-04（整体验收） | `key-order-before.json`、`key-order-after.json` |
| REQ-011 | Approved | AC-07 | TASK-01 | TASK-02（图上呈现） | `array-insert-before.json`、`array-insert-after.json` |
| REQ-013 | Approved | AC-08 | TASK-01 | TASK-02 | `type-and-null-*` |
| REQ-014 | Approved | AC-09 | TASK-01 | TASK-02 | `numeric-literal-*` |
| REQ-015 | Approved | AC-08 | TASK-01 | TASK-02 | `type-and-null-*` |
| REQ-020 | Approved | AC-10、AC-11、AC-12 | TASK-01（状态定义） | TASK-02（合并图）、TASK-04（可辨认） | `nested-*`、`root-add-remove-*` |
| REQ-021 | Approved | AC-10、AC-11 | TASK-02 | TASK-01（模型标记 removed） | `nested-*`、`root-add-remove-*` |
| REQ-022 | Approved | AC-10 | TASK-01 | TASK-02 | `nested-*` |
| REQ-023 | Approved | AC-10、AC-11 | TASK-01 | TASK-02、TASK-04（摘要口径） | `nested-*`、`root-add-remove-*` |
| REQ-024 | Approved | AC-10、AC-11 | TASK-01 | TASK-04（摘要显示） | `nested-*`、`root-add-remove-*` |
| REQ-025 | Approved | AC-12 | TASK-04 | TASK-02 | `nested-*`、`root-add-remove-*` |
| REQ-026 | Approved | AC-13 | TASK-04 | TASK-03（错误提示可见） | `nested-*`、`invalid-before.json` |
| REQ-027 | Approved | AC-10、AC-11 | TASK-04 | TASK-01（计数口径来源） | `nested-*`、`root-add-remove-*` |
| REQ-030 | Approved | AC-10、AC-14 | TASK-04 | TASK-02（保留祖先与 removed） | `root-add-remove-*`、`nested-*` |
| REQ-031 | Approved | AC-10、AC-14 | TASK-04 | TASK-01（计数不随筛选变化） | `root-add-remove-*`、`nested-*` |
| REQ-050 | Approved | AC-15、AC-16 | TASK-02 | TASK-04（整体验收记录） | `limit-under-*`、`limit-over-*` |
| REQ-051 | Approved | AC-16 | TASK-02 | — | `limit-over-*` |
| REQ-060 | Approved | AC-17 | TASK-03 | TASK-01（纯模块无网络依赖） | `nested-*` |
| REQ-080 | Approved | AC-18 | TASK-03 | — | `nested-*` |
| REQ-081 | Approved | AC-19 | TASK-02 | TASK-04（回归） | `nested-*` |

**一致性检查**：SPEC 中 24 条 Approved 规则全部出现在上表且各有主责任务；[`ACCEPTANCE.md`](ACCEPTANCE.md) 的 AC-01~AC-19 全部出现在上表。Deferred 的 REQ-012、REQ-070、REQ-071、REQ-072 不在表中、不纳入任何任务。

### 串联示例：REQ-010（忽略对象键顺序）

规则 REQ-010（SPEC「比较语义」，Approved）→ 验收 AC-06（`fixtures/key-order-before.json` / `key-order-after.json`，两种情形差异数都为 0）→ 实现落点 TASK-01（差异模型在纯逻辑层按键对齐，TASK-01 完成标准第 1 条）→ 复核 TASK-04（整体验收时再走一遍）。该链路不依赖任何 Deferred 规则（REQ-012 的元素对齐/移动检测不在其中）。

---

## 待决清单（交给你决定，本文件不代决）

| # | 事项 | 现状 | 需要你决定什么 |
|---|---|---|---|
| P-1 | 差异模型与测试的放置位置 | PLAN §2 给了默认（www 侧 + 给 www 加最小 vitest 设施）与备选（放 `packages/jsoncrack-react`，复用现成 `pnpm test`） | 是否接受给 `apps/www` 引入测试脚本；不接受则按备选切换（只影响 TASK-01 的允许改动范围与验证命令） |
| P-2 | Diff 入口形态 | PLAN §3 默认走现有 `ViewMode` 分段控件（additive） | 是否更倾向独立路由页面；切换只更新 PLAN §3 与 TASK-03 的范围说明 |
| P-3 | Chrome 扩展 / widget 范围 | SPEC「冲突与待澄清」第 2 条仍为「待需求方确认」 | 是否纳入本次范围（当前按不纳入处理） |
| P-4 | Draft 规则 | SPEC 当前无 Draft | 若后续新增 Draft，在此登记编号与待决内容，在决定前不设验收标准、不纳入任务 |

Deferred（REQ-012 元素对齐与移动检测、REQ-070 VS Code 插件端、REQ-071 其他数据格式、REQ-072 写回/导出/分享）与浏览器扩展**不纳入本次任务**，也不在此设实现决定。
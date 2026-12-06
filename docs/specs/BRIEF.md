# BRIEF — 网页版 JSON Diff（ch04-02）

## 来源

- 需求笔记：[`docs/specs/sources/requirement-note.md`](sources/requirement-note.md)
- 文档标题：ch04-02 JSON 对比功能需求（草稿）；提出人：数据接口组 · 小林；日期：2026 年 11 月（笔记 L1-L5）
- 读取方式：IDE 文件读取工具只读读取全文（未修改）
- 读取时间：2026-12-05 02:03 -08:00（America/Los_Angeles）

## 使用者与场景

- 使用者：数据接口组成员，日常对比接口改动前后的返回结果、配置文件改动前后的内容（笔记 L13）。
- 现状痛点：两份 JSON 只能来回切换着看，容易漏掉改动（笔记 L13）。
- 数据特征：列表很多（商品列表、用户列表等数组，笔记 L22）；文件可能比较大，几千行（笔记 L27）；数据里可能有内部配置（笔记 L26）。
- 使用端：本次只做网页版（笔记 L28）。

## 目标

仅本次网页版 JSON Diff 要做的功能（约束类要求已移至「已核实约束」第 8、9 条）：

1. 同时放入两份 JSON（改前、改后），对比后高亮不同之处（笔记 L21）。
2. 支持数组对比（笔记 L22）。
3. 能只看变化的部分（笔记 L23）。
4. 删掉的字段能被看出来，不能只显示改后的样子（笔记 L24）。
5. 类型变化（如 `1` → `"1"`）能被识别（笔记 L25）。

## 非目标

- VS Code 插件端：原文明确“以后……再”“这次先做网页版”（笔记 L28），本次不做。
- Chrome 扩展、widget 等其他客户端：**待需求方确认**——原文未提及，仅按“这次先做网页版”（笔记 L28）推断不在本次范围，无原文直接依据。

## 已核实约束

仓库事实（来自本轮只读调查，行号为调查时快照）：

1. 输入链路：Monaco 编辑器 `apps/www/src/features/editor/TextEditor.tsx` L89 → `apps/www/src/store/useFile.ts` L100-L126 `setContents`（L67-L69 400ms 防抖）→ `apps/www/src/store/useJson.ts`。
2. 格式解析在 www 侧：`apps/www/src/lib/utils/jsonAdapter.ts` L4-L45（JSON 用 jsonc-parser，另支持 YAML/XML/CSV）。
3. JSON → 图数据在共享包：`packages/jsoncrack-react/src/parser.ts` L9-L227 `parseGraph`；入口 `packages/jsoncrack-react/src/canvasHelpers.ts` L74-L90。
4. 渲染：`apps/www/src/features/editor/views/GraphView/index.tsx` L99-L114 → `packages/jsoncrack-react/src/JSONCrackComponent.tsx`（reaflow Canvas L617-L643）。
5. 节点数量上限：`apps/www/src/constants/graph.ts` L6 读环境变量；`apps/www/.env` L1 = 1200，`apps/www/.env.development` L1 = 2000；组件默认 1500（`JSONCrackComponent.tsx` L125），VS Code / Chrome 扩展未传该 prop。
6. `packages/jsoncrack-react` 为三端共享（www：`apps/www/package.json` L30；chrome：`apps/chrome-extension/package.json` L15；vscode：`apps/vscode/package.json` L115），改共享包会同时影响三个客户端。
7. 检查命令：根 `pnpm lint` / `pnpm test`（`package.json` L23-L28）；仅 jsoncrack-react 有测试（`vitest run`，`packages/jsoncrack-react/package.json` L43-L44，测试在 `src/__tests__/`）；www 只有 lint 无测试（`apps/www/package.json` L11）。

原文约束：

8. 数据不上传到别的地方（笔记 L26）→ Diff 计算须在浏览器本地完成。
9. 文件可能几千行（笔记 L27）→ 与现有节点上限（1200/2000，见第 5 条）直接相关。
10. 本次只做网页版（笔记 L28）。

## 成功信号

- 原文验收标准：“能一眼看出改了哪里，联调的时候少来回翻几次”（笔记 L41）。
- 由此可观察的信号（派生，非原文直述）：用户无需在两份 JSON 间来回切换即可完成对比；删除字段、数组变化、类型变化均能在同一视图内被定位。

## Open 问题

以下均为原文未定、且会改变实现的问题，不代需求方做决定。

1. **字段顺序变化算不算改动？**（笔记 L34，组内意见不一致）
   - 建议（仅供参考）：默认不算改动，提供可选开关；实现上意味着对比按 key 对齐而非按位置对齐。
2. **数组中间插入一条后，后续元素如何对应？**（笔记 L35）
   - 建议（仅供参考）：用 LCS/序列对齐算法把“插入”与“修改”区分开；若按索引硬对齐，插入会导致其后全部标红，体验差但实现简单。
3. **删除字段以什么形式呈现？**原文只要求“能看出来”（笔记 L24），未定展示方式（幽灵节点 / 删除色 / 仅计数）。
   - 建议（仅供参考）：与新增用同一套高亮体系、用颜色区分增/删/改，复用现有节点渲染管线改造最小。
4. **类型变化（`1` → `"1"`）如何标记？**原文只说“想知道”（笔记 L25），未定是行内徽标还是独立差异类型。
   - 建议（仅供参考）：作为差异的一种类型（type-changed）与增/删/改并列，便于“只看变化”过滤。
5. **“只看变化的部分”的交互形态**：过滤后是折叠、隐藏还是独立视图？（笔记 L23 未定）
   - 建议（仅供参考）：先做“过滤显示差异节点及其祖先路径”，与现有折叠机制（CollapseContext）方向一致。
6. **两份 JSON 的来源方式**：手动粘贴、上传文件、URL 拉取，原文均未说明（笔记通篇未提）。
   - 建议（仅供参考）：至少支持粘贴与本地文件；URL 拉取涉及网络与跨域，可后置。
7. **几千行文件是否受现有节点上限约束？**现有网页版上限为 1200（生产 env）/2000（dev env），超限直接渲染 NotSupported 升级页（调查事实第 5 条；笔记 L27 要求支撑几千行）。Diff 视图是沿用该上限、放宽还是另设，原文未定。
   - 建议（仅供参考）：Diff 视图单独设定上限并明确提示，避免静默截断。
8. **实现落点：改共享包 `jsoncrack-react` 还是只在 www 新增 Diff 视图？**改共享包会同时影响 VS Code / Chrome 扩展（调查事实第 6 条），与“这次先做网页版”（笔记 L28）存在张力，原文未定。
   - 建议（仅供参考）：Diff 逻辑放 www 侧新视图，共享包仅在必要时做向后兼容的小改动。
9. **对比结果是否需要保存 / 分享链接？**原文未提；现有 www 有 sessionStorage 暂存与 URL 分享机制（`useFile.ts` L109-L118、L142-L154），是否沿用未定。
   - 建议（仅供参考）：本次不做持久化，保持纯本地（与笔记 L26 一致）。
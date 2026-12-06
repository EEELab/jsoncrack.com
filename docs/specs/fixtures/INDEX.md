# 固定素材索引 — 网页版 JSON Diff 验收

- 用途：为 [`docs/specs/ACCEPTANCE.md`](../ACCEPTANCE.md) 中的验收案例提供**固定输入**，使每条案例的可核算预期可被重复核对。
- 建立时间：2026-12-05（America/Los_Angeles）。
- 约定：
  - 所有 JSON 路径在 ACCEPTANCE.md 中统一用**斜杠形式**书写，根路径写成 `/`，数组下标作为一个路径段（如 `/items/0`）。本目录下的素材文件本身是标准 JSON 文本，不含路径写法。
  - 素材文件名一律 `<用途>-before.json` / `<用途>-after.json` 成对出现；`invalid-*` 与 `url-source.json` 为单件。
  - 素材内容一经写入即为固定基准；若实现验收时发现基准本身有误，先改本索引与本文件中的说明，再改素材，不在案例里临时改输入。

## 素材清单

| 素材 | 内容（原文） | 用途 | 被哪些 AC 使用 |
|---|---|---|---|
| `nested-before.json` | `{"user":{"name":"Lin","age":20},"active":true}` | 已手算的嵌套基准案例 | AC-10、AC-12、AC-13、AC-14、AC-17、AC-18、AC-19 |
| `nested-after.json` | `{"user":{"name":"Lin","age":21},"role":"student"}` | 同上 | 同上 |
| `key-order-before.json` | `{"id":1,"name":"Lin","active":true,"tags":["a","b"]}` | 只改对象键顺序，内容等价 | AC-06 |
| `key-order-after.json` | `{"tags":["a","b"],"active":true,"name":"Lin","id":1}` | 同上 | AC-06 |
| `array-insert-before.json` | `{"items":[10,20]}` | 数组中间插入一项，按索引比较 | AC-07 |
| `array-insert-after.json` | `{"items":[5,10,20]}` | 同上 | AC-07 |
| `type-and-null-before.json` | `{"count":1,"noteNull":null,"onlyBefore":"x"}` | 类型变化 + `null` 等同路径不存在（两个方向） | AC-08 |
| `type-and-null-after.json` | `{"count":"1","extraNull":null}` | 同上 | AC-08 |
| `numeric-literal-before.json` | `{"price":1,"ratio":2.5}` | 数值字面量差异（int vs float） | AC-09 |
| `numeric-literal-after.json` | `{"price":1.0,"ratio":2.5}` | 同上（文件内保留 `1.0` 字面量，勿被格式化工具改写为 `1`） | AC-09 |
| `root-add-remove-before.json` | `{"keep":"same","gone":{"a":1,"b":{"c":2}},"list":[1,2,3]}` | 整棵对象/数组的增删与直接差异计数 | AC-11、AC-14 |
| `root-add-remove-after.json` | `{"keep":"same","fresh":{"x":1},"list":[1,2,3]}` | 同上 | AC-11、AC-14 |
| `invalid-before.json` | `{"user":{"name":"Lin","age":20},`（截断，括号不配对） | Before 侧非法输入 | AC-03、AC-05 |
| `invalid-after.json` | `{"count":1,"tags":[1,2,}`（括号不配对） | After 侧非法输入 | AC-04、AC-05 |
| `url-source.json` | `{"fromUrl":true,"items":[1,2]}` | URL 拉取输入方式的可拉取内容 | AC-02 |
| `limit-under-before.json` | 扁平对象，900 个键 `b0`…`b899`，值均为 `1` | 低于节点上限的对照素材 | AC-15 |
| `limit-under-after.json` | 扁平对象，900 个键 `a0`…`a899`，值均为 `1` | 同上 | AC-15 |
| `limit-over-before.json` | 扁平对象，1200 个键 `b0`…`b1199`，值均为 `1` | 超过节点上限的对照素材 | AC-16 |
| `limit-over-after.json` | 扁平对象，1200 个键 `a0`…`a1199`，值均为 `1` | 同上 | AC-16 |

## 素材设计说明（为什么这样造）

1. **非法输入素材刻意用“截断 / 括号不配对”**，不用注释或尾逗号：现有解析走 `jsonc-parser`（`apps/www/src/lib/utils/jsonAdapter.ts`），注释与尾逗号会被容忍，那样的素材无法稳定触发错误分支。
2. **`type-and-null-*` 同时覆盖 `null` 的两个方向**：Before 有 `noteNull: null` 而 After 没有该路径；After 有 `extraNull: null` 而 Before 没有该路径。按 REQ-015，这两种情况都**不产生差异**。
3. **`numeric-literal-*` 的 `1` 与 `1.0`**：数值相等但字面量/类型不同，按 REQ-014 算 changed。保存时不要经过会重写数字字面量的格式化工具。
4. **`limit-under-*` / `limit-over-*` 两侧键名刻意不相交**（`b*` vs `a*`），使合并图节点数在“两侧之和”与“路径并集”两种口径下都落在同一侧（都低于或都高于上限），避免估算口径差异翻转结论。
5. **`url-source.json` 只提供被拉取的内容**，不提供 URL 本身：URL 拉取需要验收环境提供一个可访问地址（本地静态服务或测试地址），该地址由验收时记录，不属于素材内容。

## 节点数估算口径（用于 AC-15 / AC-16）

- 上限来源：`apps/www/.env.development` L1 `NEXT_PUBLIC_NODE_LIMIT=2000`，经 `apps/www/src/constants/graph.ts` L6 读入；本组案例按 `pnpm dev:www` 环境的 **2000** 核算（生产 `.env` 为 1200，不在本组案例范围内）。
- 节点数按 **JSONCrack 图节点**计，不等于文件行数。按 `packages/jsoncrack-react/src/parser.ts` 的 `traverse`：每个对象键产生 1 个属性节点；值为对象/数组时再产生 1 个容器节点；数组本身产生 1 个节点、每个元素产生 1 个节点；标量叶子不额外产生节点。因此**扁平对象 K 个键 → 1 + K 个节点**。
- 据此：`limit-under-*` 单侧 901 个节点，两侧合计约 1801–1802（< 2000）；`limit-over-*` 单侧 1201 个节点，两侧合计约 2401（> 2000）。
- removed 节点计入上限（REQ-050），本组素材两侧键名不相交，正好把“删除侧全部计入”这一口径压到最坏情况。
- 验收时以页面实际渲染结果复核；若实际口径与上表估算不符，在 ACCEPTANCE.md 的对应案例下记录实测值，不因此改动 REQ-050 / REQ-051 的规则本身。
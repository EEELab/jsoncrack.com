# ACCEPTANCE — 网页版 JSON Diff（ch04-02）

## 来源与范围

- 依据文档：[`docs/specs/SPEC.md`](SPEC.md)（本轮已先读取全文）、[`docs/specs/BRIEF.md`](BRIEF.md)、[`docs/specs/sources/requirement-note.md`](sources/requirement-note.md)。
- 固定素材与素材索引：[`docs/specs/fixtures/INDEX.md`](fixtures/INDEX.md)。本文件中的每条案例都指向该索引中**实际存在**的文件，不引用假想素材。
- 只为 SPEC.md 中状态为 **Approved** 的规则固定验收标准。**Deferred**（REQ-012、REQ-070、REQ-071、REQ-072）与 **Draft** 一律不设标准，集中列在文末「待决清单」，留给人决定；本文件不改动任何规则状态。
- SPEC.md 当前**没有 Draft 规则**（其「原 Draft、已于 2026-12-05 确认」一节注明无剩余 Draft）。若后续新增 Draft，按同一格式补入待决清单，不提前写成标准答案。
- 编号说明：本轮任务描述中把「字段值为 `null` 等同于路径不存在」写作 REQ-003；SPEC.md 中该规则的实际编号是 **REQ-015**（REQ-003 是「某侧输入错误时指明哪一侧并保留上次有效结果」）。本文件按 SPEC.md 的实际编号关联。

## 书写约定

1. **JSON 路径统一用斜杠形式**：根路径写成 `/`，对象键作为路径段（`/user/age`、`/active`、`/role`），数组下标也作为一个路径段（`/items/0`）。全文不使用点号写法。
2. **直接差异数**：按 REQ-024 的口径统计——新增或删除一整棵对象/数组时只在它的根计 1 处；只带 `hasDiffDescendant` 派生标记的祖先不计入（REQ-023）。界面摘要显示的数就是这个数（REQ-027）。
3. **四种直接状态**：`added`、`removed`、`changed`、`unchanged`（REQ-020）。`hasDiffDescendant` 是派生标记，不是一种第五种直接状态。
4. **节点数**：按 JSONCrack 图节点计，不等于文件行数；口径见 [`fixtures/INDEX.md`](fixtures/INDEX.md) 的「节点数估算口径」。
5. 每条案例的「预期」只写用户可观察、可核对的结果；不规定文件名、组件名、函数名或接口形态——那些属于后续 Plan。

---

## A. 输入与错误

### AC-01 — 两侧输入相互独立

- **关联规则**：REQ-001
- **固定素材**：`fixtures/nested-before.json`、`fixtures/nested-after.json`
- **Given**：页面提供 Before、After 两个输入，均为空。
- **When**：在 Before 放入 `nested-before.json` 的内容，在 After 放入 `nested-after.json` 的内容，执行一次比较。
- **Then**：
  - 两份内容同时存在且互不覆盖：Before 侧仍是 `{"user":{"name":"Lin","age":20},"active":true}`，After 侧仍是 `{"user":{"name":"Lin","age":21},"role":"student"}`；
  - 比较结果基于这两份内容产生（具体差异见 AC-10）；
  - 清空其中一侧不影响另一侧已有内容。

### AC-02 — 三种输入方式都可用

- **关联规则**：REQ-002
- **固定素材**：`fixtures/nested-before.json`、`fixtures/nested-after.json`（粘贴与上传）、`fixtures/url-source.json`（URL 拉取的内容）
- **Given**：两侧输入为空；准备一个可访问的 URL，其响应体为 `url-source.json` 的内容（该 URL 由验收环境提供并在验收记录中写明，素材本身不含 URL）。
- **When**：分别用三种方式各载入一次——(a) 手动粘贴、(b) 上传本地文件、(c) URL 拉取；每次载入后都执行一次比较。
- **Then**：
  - 三种方式都能把内容送入对应的一侧，且载入后的内容与素材文件一致（URL 拉取后 `/fromUrl` 为 `true`、`/items` 有 2 项）；
  - 三种方式载入的内容都能参与比较并产生结果；
  - URL 拉取是用户主动触发的取数动作，与 AC-17 核对的「比较过程本身不上传内容」不冲突。

### AC-03 — Before 侧出错：指明是哪一侧，并保留上次有效结果

- **关联规则**：REQ-003
- **固定素材**：`fixtures/nested-before.json`、`fixtures/nested-after.json`、`fixtures/invalid-before.json`
- **Given**：已用 `nested-before.json` / `nested-after.json` 成功完成过一次比较，界面上有该次结果与差异数。
- **When**：把 Before 侧内容替换为 `invalid-before.json`（截断、括号不配对），After 侧保持合法，触发一次比较。
- **Then**：
  - 明确提示出错的是 **Before** 这一侧（提示文字能定位到侧别，而不是笼统的「输入有误」）；
  - 界面上仍保留上一次有效比较的结果与差异数，不出现空白结果区，也不把非法内容当作空对象参与比较；
  - After 侧的合法内容不被清空。

### AC-04 — After 侧出错：指明是哪一侧，并保留上次有效结果

- **关联规则**：REQ-003
- **固定素材**：`fixtures/nested-before.json`、`fixtures/nested-after.json`、`fixtures/invalid-after.json`
- **Given**：已用 `nested-before.json` / `nested-after.json` 成功完成过一次比较。
- **When**：把 After 侧内容替换为 `invalid-after.json`（括号不配对），Before 侧保持合法，触发一次比较。
- **Then**：
  - 明确提示出错的是 **After** 这一侧；
  - 保留上一次有效比较的结果与差异数；
  - 与 AC-03 对照：两次错误提示指向的侧别不同，说明提示确实区分侧别，而不是固定指向某一侧。

### AC-05 — 首次比较即出错：空状态 + 错误提示；改回合法后恢复

- **关联规则**：REQ-004、REQ-003
- **固定素材**：`fixtures/invalid-before.json`、`fixtures/invalid-after.json`、`fixtures/nested-before.json`、`fixtures/nested-after.json`
- **Given**：全新会话，尚未成功完成过任何一次比较。
- **When**：(1) 只在 Before 放入 `invalid-before.json` 并触发比较；(2) 只在 After 放入 `invalid-after.json` 并触发比较；(3) 把两侧都改回 `nested-before.json` / `nested-after.json` 的内容并再次比较。
- **Then**：
  - (1)(2) 在从未成功比较过时，结果显示为空状态（不残留旧图、不显示伪造的差异），同时出现错误提示，且提示能区分出错的是 Before 还是 After；
  - (3) 改回合法输入后恢复正常比较，得到 AC-10 规定的结果与差异数 3。

---

## B. 比较语义

### AC-06 — 只改对象键顺序不构成差异

- **关联规则**：REQ-010
- **固定素材**：`fixtures/key-order-before.json`、`fixtures/key-order-after.json`
- **Given**：Before = `{"id":1,"name":"Lin","active":true,"tags":["a","b"]}`，After = `{"tags":["a","b"],"active":true,"name":"Lin","id":1}`（同一组键，仅排列顺序不同；数组内容相同）。
- **When**：(1) 用上述两份素材执行一次比较；(2) 换成两侧完全相同的内容（两侧都放 `key-order-before.json`）再执行一次。
- **Then**：
  - 两种情形的直接差异数都为 **0**；
  - 所有路径（`/id`、`/name`、`/active`、`/tags`、`/tags/0`、`/tags/1`）均为 `unchanged`，没有任何 `added` / `removed` / `changed`；
  - 开启「只看变化」后不出现任何差异节点（无差异可看），差异数仍为 0。

### AC-07 — 数组按索引逐项比较，不报告移动

- **关联规则**：REQ-011
- **固定素材**：`fixtures/array-insert-before.json`、`fixtures/array-insert-after.json`
- **Given**：Before = `{"items":[10,20]}`，After = `{"items":[5,10,20]}`（在索引 0 处插入一项）。
- **When**：执行一次比较。
- **Then**：
  - `/items/0` 为 `changed`（10 → 5）；
  - `/items/1` 为 `changed`（20 → 10，因按索引对齐而后移）；
  - `/items/2` 为 `added`（不存在 → 20）；
  - `/items` 为 `unchanged` 且带 `hasDiffDescendant`，**不计入**差异数；
  - 直接差异数共 **3** 处；
  - 观察项：结果中不出现「移动」这类标记——这是 REQ-011（按索引比较）的直接结果；元素对齐 / 移动检测属 REQ-012（Deferred），本文件不为其设标准。

### AC-08 — 类型变化统一记 changed；`null` 等同于路径不存在

- **关联规则**：REQ-013、REQ-015
- **固定素材**：`fixtures/type-and-null-before.json`、`fixtures/type-and-null-after.json`
- **Given**：Before = `{"count":1,"noteNull":null,"onlyBefore":"x"}`，After = `{"count":"1","extraNull":null}`。
- **When**：执行一次比较。
- **Then**：
  - `/count` 为 `changed`（数字 `1` → 字符串 `"1"`），且**不**被细分成独立的「只是类型变了」类别——界面上它与值变化同属 `changed`；
  - `/noteNull`（Before 为 `null`、After 无此路径）**不产生差异**；
  - `/extraNull`（Before 无此路径、After 为 `null`）**不产生差异**；
  - `/onlyBefore` 为 `removed`，并保留在图上（REQ-021）；
  - 直接差异数共 **2** 处（`/count` changed、`/onlyBefore` removed）。

### AC-09 — 数值字面量差异算变化

- **关联规则**：REQ-014
- **固定素材**：`fixtures/numeric-literal-before.json`、`fixtures/numeric-literal-after.json`
- **Given**：Before = `{"price":1,"ratio":2.5}`，After = `{"price":1.0,"ratio":2.5}`（`/price` 数值相等但字面量/类型不同）。
- **When**：执行一次比较。
- **Then**：
  - `/price` 为 `changed`（int `1` vs float `1.0`，即使数值相等也算变化）；
  - `/ratio` 为 `unchanged`；
  - 直接差异数共 **1** 处。

---

## C. 状态与展示

### AC-10 — 嵌套手算基准（本轮已手算的核心案例）

- **关联规则**：REQ-020、REQ-021、REQ-022、REQ-023、REQ-024、REQ-027、REQ-030、REQ-031
- **固定素材**：`fixtures/nested-before.json`、`fixtures/nested-after.json`
- **Given**：Before = `{"user":{"name":"Lin","age":20},"active":true}`，After = `{"user":{"name":"Lin","age":21},"role":"student"}`。
- **When**：执行一次比较；随后开启「只看变化」。
- **Then**（未开启筛选时）：
  - `/user/age` 为 `changed`（20 → 21）；
  - `/active` 为 `removed`，且保留在图上（REQ-021）；
  - `/role` 为 `added`；
  - `/user` 为 `unchanged` 且带 `hasDiffDescendant`，**不计入**差异数（REQ-022、REQ-023）；
  - `/user/name` 为 `unchanged`；
  - 直接差异数共 **3** 处（`/user/age`、`/active`、`/role`），界面摘要显示 3（REQ-027）；
  - 四种直接状态出现在同一张合并图里（REQ-020）。
- **Then**（开启「只看变化」后）：
  - `/user` 作为通向差异的必要祖先被保留；
  - `/user/name`（未变化）被隐藏；
  - 差异数仍为 **3**，与筛选前一致（REQ-031）。

### AC-11 — 整棵对象/数组的增删只在根计 1 处

- **关联规则**：REQ-020、REQ-021、REQ-023、REQ-024、REQ-027
- **固定素材**：`fixtures/root-add-remove-before.json`、`fixtures/root-add-remove-after.json`
- **Given**：Before = `{"keep":"same","gone":{"a":1,"b":{"c":2}},"list":[1,2,3]}`，After = `{"keep":"same","fresh":{"x":1},"list":[1,2,3]}`。
- **When**：执行一次比较。
- **Then**：
  - `/gone` 整棵被删除：根节点标为 `removed` 并保留在图上，其子节点 `/gone/a`、`/gone/b`、`/gone/b/c` 仍逐个标为 `removed`（标记与计数分离）；
  - `/fresh` 整棵新增：根节点标为 `added`，其子节点 `/fresh/x` 标为 `added`；
  - `/keep`、`/list`、`/list/0`、`/list/1`、`/list/2` 均为 `unchanged`；
  - 直接差异数共 **2** 处（`/gone` 根计 1、`/fresh` 根计 1），子节点不额外计数；界面摘要显示 2。

### AC-12 — 每种状态除颜色外还有文字或符号

- **关联规则**：REQ-020、REQ-025
- **固定素材**：`fixtures/nested-before.json`、`fixtures/nested-after.json`（需要四种状态齐全时，可叠加 `fixtures/root-add-remove-*` 观察 `removed` / `added`）
- **Given**：已完成 AC-10 的比较，图上同时存在 `added`、`removed`、`changed`、`unchanged` 四种状态的节点。
- **When**：逐一查看这四种状态的节点（含在灰度/去色条件下查看）。
- **Then**：
  - 每种状态都能仅凭文字或符号区分，不依赖颜色；
  - 四种状态的标识彼此可区分，且与图例/摘要中的说法一致。
  - 说明：键盘操作未在 SPEC.md 中批准，本案例不把「可用键盘完成」写成必做项。

### AC-13 — 360px 窄屏下两侧输入、错误提示和结果都可用

- **关联规则**：REQ-026
- **固定素材**：`fixtures/nested-before.json`、`fixtures/nested-after.json`、`fixtures/invalid-before.json`
- **Given**：浏览器窗口宽度为 360px（CSS 像素）。
- **When**：(1) 查看并编辑两侧输入；(2) 触发一次比较查看结果；(3) 把 Before 换成 `invalid-before.json` 查看错误提示。
- **Then**：
  - 两侧输入都能被查看和编辑，内容不被裁切到无法辨认；
  - 比较结果可查看（能滚动/缩放到能看到节点），不出现无法关闭或无法滚动的遮挡；
  - 错误提示可见且能读出出错的是哪一侧；
  - 三种情形下页面都不出现横向溢出导致的不可操作。

---

## D. 只看变化

### AC-14 — 筛选隐藏未变化节点、保留必要祖先与 removed，且不改变差异数

- **关联规则**：REQ-030、REQ-031
- **固定素材**：`fixtures/root-add-remove-before.json`、`fixtures/root-add-remove-after.json`（另用 `fixtures/nested-*` 复核嵌套路径）
- **Given**：已完成 AC-11 的比较，「只看变化」处于关闭状态，差异数为 2。
- **When**：开启「只看变化」；再关闭；再对 `nested-*` 素材重复一次开关。
- **Then**：
  - 开启后：未变化的 `/keep`、`/list` 及其子节点被隐藏；`/gone`、`/fresh` 两棵差异子树保留（含其下逐个标记的 `removed` / `added` 子节点）；`removed` 节点不因筛选而消失；
  - 关闭后：被隐藏的未变化节点恢复显示，图内容与筛选前一致；
  - 两次开关过程中差异数始终为 **2**（`nested-*` 素材下始终为 3），与筛选状态无关。

---

## E. 规模与上限

### AC-15 — 低于上限时正常渲染合并图

- **关联规则**：REQ-050
- **固定素材**：`fixtures/limit-under-before.json`（900 个键）、`fixtures/limit-under-after.json`（900 个键）
- **Given**：`pnpm dev:www` 环境，节点上限为 2000（`apps/www/.env.development` L1）；两侧素材各为 900 个键的扁平对象，键名互不相交。
- **When**：执行一次比较。
- **Then**：
  - 合并图正常渲染，不出现「图太大」类提示；
  - 节点数按 [`fixtures/INDEX.md`](fixtures/INDEX.md) 的口径估算为单侧 901、两侧合计约 1801–1802，低于 2000；验收记录中写明实测值；
  - removed 节点计入上限的口径下仍然低于上限（本素材两侧键名不相交，删除侧全部计入也不会翻转结论）。

### AC-16 — 超过上限时只提示图太大、不渲染合并图，且无外部升级链接

- **关联规则**：REQ-050、REQ-051
- **固定素材**：`fixtures/limit-over-before.json`（1200 个键）、`fixtures/limit-over-after.json`（1200 个键）
- **Given**：同 AC-15 的环境与上限（2000）；两侧素材各为 1200 个键，键名互不相交。
- **When**：执行一次比较。
- **Then**：
  - 不渲染合并图；
  - 只提示图太大（提示中不出现指向外部产品的升级链接、不引导付费/跳转外部站点）；
  - 节点数估算为两侧合计约 2401，超过 2000；验收记录中写明实测值；
  - 与 AC-15 对照：同一环境下，低于上限的素材能渲染、超过上限的素材不渲染，说明阈值来自现有上限设定而非另定新数值。

---

## F. 数据与隐私及其他

### AC-17 — 比较在浏览器本地完成，内容不因比较功能上传

- **关联规则**：REQ-060
- **固定素材**：`fixtures/nested-before.json`、`fixtures/nested-after.json`（含可检索标记字符串 `Lin`）
- **Given**：打开浏览器的网络面板并清空记录，保留完整请求日志。
- **When**：粘贴两份素材内容，执行一次比较，再切换一次「只看变化」。
- **Then**：
  - 网络面板中没有任何请求把这两份 JSON 的内容（含标记字符串 `Lin`、字段名 `age` / `role`）作为请求体、查询参数或路径发出；
  - 页面上其他无关请求（静态资源、遥测等）不视为违反，但需确认其中不含上述内容；
  - AC-02 的 URL 拉取是用户主动触发的取数动作，不在本案例核对范围内。

### AC-18 — 两份输入采用会话级存储

- **关联规则**：REQ-080
- **固定素材**：`fixtures/nested-before.json`、`fixtures/nested-after.json`
- **Given**：同一浏览器会话中已填入两份素材内容并完成过一次比较。
- **When**：在同一会话内刷新页面或重新进入该页面。
- **Then**：
  - 两份输入内容仍在，无需重新粘贴；
  - 说明：本案例只核对「同一会话内保留」；跨会话是否保留未在 SPEC.md 中批准，不作必做要求。

### AC-19 — 节点点击弹窗沿用现有单图行为

- **关联规则**：REQ-081
- **固定素材**：`fixtures/nested-before.json`、`fixtures/nested-after.json`
- **Given**：现有单份 JSON 可视化查看中，点击节点会弹出与现在一致的信息弹窗。
- **When**：在合并差异图中点击任一节点（分别试 `/user/age`、`/active`、`/role`）。
- **Then**：
  - 弹窗的内容与交互形式与现有单图行为一致（不新增差异专用的弹窗形态）；
  - 关闭弹窗后回到合并图，图的显示状态与差异数不变。

---

## 待决清单（不设验收标准，留给人决定）

以下条目在 SPEC.md 中状态不是 Approved，本文件**不为它们编写验收标准，也不改动其状态**。

| 编号 | SPEC 状态 | 规则摘要 | 还缺什么决定 |
|---|---|---|---|
| REQ-012 | Deferred | 按元素对齐（id / 业务主键、LCS）与移动检测 | 本次明确暂缓；若将来要做，需要新的决定与素材（当前 `array-insert-*` 只覆盖按索引比较） |
| REQ-070 | Deferred | VS Code 插件端 | 本次不做 |
| REQ-071 | Deferred | 其他数据格式（YAML/XML/CSV）对比 | 本次不做 |
| REQ-072 | Deferred | 比较结果的写回、导出、分享 | 本次不做 |
| （Draft） | — | SPEC.md 当前无 Draft 规则 | 若后续出现 Draft，在此登记：编号、还缺什么决定、由谁决定 |

另有两项**范围待需求方确认**（SPEC.md「冲突与待澄清」第 2 条）：Chrome 扩展 / widget 是否在本次范围内。确认前不设验收标准。

---

## REQ-* ↔ AC-* 覆盖对应表

只列 SPEC.md 中状态为 Approved 的规则；每条 Approved 规则至少各有 1 条 AC，且该 AC 确实在核对这条行为。

| REQ | SPEC 状态 | 对应 AC | 该 AC 核对的是什么行为 |
|---|---|---|---|
| REQ-001 | Approved | AC-01 | 两侧输入独立、互不覆盖，可同时放入两份 JSON 并比较 |
| REQ-002 | Approved | AC-02 | 粘贴 / 上传文件 / URL 拉取三种方式都能载入并参与比较 |
| REQ-003 | Approved | AC-03、AC-04、AC-05 | 出错时指明是 Before 还是 After，并保留最后一次有效结果（AC-03/04 分别验证两侧，AC-05 验证改回合法后恢复） |
| REQ-004 | Approved | AC-05 | 从未成功比较过时出错 → 空状态 + 错误提示 |
| REQ-010 | Approved | AC-06 | 只改对象键顺序 → 差异数 0 |
| REQ-011 | Approved | AC-07 | 数组按索引比较，插入后后续项显示为改动 |
| REQ-013 | Approved | AC-08 | `1` → `"1"` 统一记 `changed`，不细分类型类别 |
| REQ-014 | Approved | AC-09 | `1` 与 `1.0` 数值相等仍算 changed |
| REQ-015 | Approved | AC-08 | `null` 等同路径不存在（两个方向都不产生差异） |
| REQ-020 | Approved | AC-10、AC-11、AC-12 | 四种直接状态出现在同一张合并图里，且各自可辨认 |
| REQ-021 | Approved | AC-10、AC-11 | Before 独有的节点标为 `removed` 并保留在图上（含整棵删除） |
| REQ-022 | Approved | AC-10 | 同类型祖先保持 `unchanged` 且带 `hasDiffDescendant` |
| REQ-023 | Approved | AC-10、AC-11 | 只带派生标记的祖先不计入差异数 |
| REQ-024 | Approved | AC-10、AC-11 | 直接差异计数：整棵增删只在根计 1，子节点仍逐个标记 |
| REQ-025 | Approved | AC-12 | 每种状态除颜色外有文字或符号 |
| REQ-026 | Approved | AC-13 | 360px 窗口下输入、错误提示、结果都可操作与查看 |
| REQ-027 | Approved | AC-10、AC-11 | 界面摘要的计数口径 = 直接差异数（3 / 2） |
| REQ-030 | Approved | AC-10、AC-14 | 「只看变化」隐藏未变化节点，保留必要祖先与 removed |
| REQ-031 | Approved | AC-10、AC-14 | 切换筛选不改变差异数 |
| REQ-050 | Approved | AC-15、AC-16 | 沿用现有上限（dev 2000），removed 计入；低于/超过上限的对照 |
| REQ-051 | Approved | AC-16 | 超限只提示图太大、不渲染合并图、无外部升级链接 |
| REQ-060 | Approved | AC-17 | 比较在本地完成，内容不因比较功能上传 |
| REQ-080 | Approved | AC-18 | 两份输入在同一浏览器会话内保留 |
| REQ-081 | Approved | AC-19 | 节点点击弹窗沿用现有单图行为 |

**覆盖检查结论**：SPEC.md 中共有 24 条 Approved 规则（REQ-001、002、003、004、010、011、013、014、015、020、021、022、023、024、025、026、027、030、031、050、051、060、080、081），上表逐条列出且每条至少对应 1 条 AC；Deferred 的 4 条（REQ-012、070、071、072）未设标准，已列入待决清单。
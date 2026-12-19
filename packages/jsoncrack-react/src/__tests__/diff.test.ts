import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { diffJson, type DiffResult } from "../diff";

// 素材约定参照 docs/specs/fixtures/INDEX.md：本文件直接读取固定素材的原始文本，
// 预期值逐条取自 docs/specs/ACCEPTANCE.md（AC-06 ~ AC-11），不由待测逻辑生成。
const fixture = (name: string): string =>
  readFileSync(new URL(`../../../../docs/specs/fixtures/${name}`, import.meta.url), "utf8");

const entryAt = (result: DiffResult, path: string) =>
  result.entries.find(entry => entry.path === path);

describe("diffJson — AC-06 键序忽略（REQ-010）", () => {
  it("只改对象键顺序时直接差异数为 0，所有路径 unchanged", () => {
    const result = diffJson(fixture("key-order-before.json"), fixture("key-order-after.json"));
    expect(result.directDiffCount).toBe(0);
    expect(result.entries.every(entry => entry.status === "unchanged")).toBe(true);
    for (const path of ["/id", "/name", "/active", "/tags", "/tags/0", "/tags/1"]) {
      expect(entryAt(result, path)?.status).toBe("unchanged");
    }
  });

  it("两侧完全相同时直接差异数为 0", () => {
    const text = fixture("key-order-before.json");
    const result = diffJson(text, text);
    expect(result.directDiffCount).toBe(0);
    expect(result.entries.every(entry => entry.status === "unchanged")).toBe(true);
  });
});

describe("diffJson — AC-07 数组按索引比较（REQ-011）", () => {
  it("/items/0、/items/1 changed，/items/2 added，共 3；无移动类输出", () => {
    const result = diffJson(
      fixture("array-insert-before.json"),
      fixture("array-insert-after.json")
    );
    expect(result.directDiffCount).toBe(3);
    expect(entryAt(result, "/items/0")?.status).toBe("changed");
    expect(entryAt(result, "/items/1")?.status).toBe("changed");
    expect(entryAt(result, "/items/2")?.status).toBe("added");
    const items = entryAt(result, "/items");
    expect(items?.status).toBe("unchanged");
    expect(items?.hasDiffDescendant).toBe(true);
    expect(items?.countsTowardDiffCount).toBe(false);
    // 状态只有四种直接状态，不存在「移动」类别（REQ-012 为 Deferred）。
    const allowed = ["added", "removed", "changed", "unchanged"];
    expect(result.entries.every(entry => allowed.includes(entry.status))).toBe(true);
  });
});

describe("diffJson — AC-08 类型变化与 null 等同不存在（REQ-013 / REQ-015）", () => {
  it("/count changed、/onlyBefore removed，noteNull 与 extraNull 不产生差异，共 2", () => {
    const result = diffJson(
      fixture("type-and-null-before.json"),
      fixture("type-and-null-after.json")
    );
    expect(result.directDiffCount).toBe(2);
    expect(entryAt(result, "/count")?.status).toBe("changed");
    expect(entryAt(result, "/onlyBefore")?.status).toBe("removed");
    expect(entryAt(result, "/noteNull")).toBeUndefined();
    expect(entryAt(result, "/extraNull")).toBeUndefined();
  });
});

describe("diffJson — AC-09 数值字面量差异算变化（REQ-014）", () => {
  it("1 vs 1.0 → /price changed，共 1", () => {
    const result = diffJson(
      fixture("numeric-literal-before.json"),
      fixture("numeric-literal-after.json")
    );
    expect(result.directDiffCount).toBe(1);
    expect(entryAt(result, "/price")?.status).toBe("changed");
    expect(entryAt(result, "/ratio")?.status).toBe("unchanged");
  });
});

describe("diffJson — AC-10 嵌套手算基准（REQ-020/021/022/023/024）", () => {
  it("直接差异数 3：/user/age changed、/active removed、/role added；/user unchanged 带派生标记且不计数", () => {
    const result = diffJson(fixture("nested-before.json"), fixture("nested-after.json"));
    expect(result.directDiffCount).toBe(3);
    expect(entryAt(result, "/user/age")?.status).toBe("changed");
    expect(entryAt(result, "/active")?.status).toBe("removed");
    expect(entryAt(result, "/role")?.status).toBe("added");
    const user = entryAt(result, "/user");
    expect(user?.status).toBe("unchanged");
    expect(user?.hasDiffDescendant).toBe(true);
    expect(user?.countsTowardDiffCount).toBe(false);
    expect(entryAt(result, "/user/name")?.status).toBe("unchanged");
  });
});

describe("diffJson — AC-11 整棵增删只在根计 1（REQ-024）", () => {
  it("直接差异数 2：/gone 与 /fresh 各在根计 1，子节点仍逐个标记但不计数", () => {
    const result = diffJson(
      fixture("root-add-remove-before.json"),
      fixture("root-add-remove-after.json")
    );
    expect(result.directDiffCount).toBe(2);
    const gone = entryAt(result, "/gone");
    expect(gone?.status).toBe("removed");
    expect(gone?.countsTowardDiffCount).toBe(true);
    for (const path of ["/gone/a", "/gone/b", "/gone/b/c"]) {
      expect(entryAt(result, path)?.status).toBe("removed");
      expect(entryAt(result, path)?.countsTowardDiffCount).toBe(false);
    }
    const fresh = entryAt(result, "/fresh");
    expect(fresh?.status).toBe("added");
    expect(fresh?.countsTowardDiffCount).toBe(true);
    expect(entryAt(result, "/fresh/x")?.status).toBe("added");
    expect(entryAt(result, "/fresh/x")?.countsTowardDiffCount).toBe(false);
    for (const path of ["/keep", "/list", "/list/0", "/list/1", "/list/2"]) {
      expect(entryAt(result, path)?.status).toBe("unchanged");
    }
  });
});

describe("diffJson — 非法输入抛出 SyntaxError（错误呈现属 TASK-03）", () => {
  it("Before 侧非法时抛出且消息指明侧别", () => {
    expect(() => diffJson(fixture("invalid-before.json"), fixture("nested-after.json"))).toThrow(
      /Before/
    );
  });

  it("After 侧非法时抛出且消息指明侧别", () => {
    expect(() => diffJson(fixture("nested-before.json"), fixture("invalid-after.json"))).toThrow(
      /After/
    );
  });
});

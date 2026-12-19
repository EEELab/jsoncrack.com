import { readFileSync } from "node:fs";
import { it } from "vitest";
import { parseGraph } from "../parser";

const fixture = (name: string): string =>
  readFileSync(new URL(`../../../../docs/specs/fixtures/${name}`, import.meta.url), "utf8");

it("probe node counts", () => {
  const flat5 = JSON.stringify(
    Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`b${i}`, 1]))
  );
  console.log("flat 5 keys -> nodes:", parseGraph(flat5).nodes.length);
  const nested = parseGraph(fixture("nested-before.json"));
  console.log(
    "nested-before -> nodes:",
    nested.nodes.length,
    JSON.stringify(nested.nodes.map(n => ({ id: n.id, path: n.path, rows: n.text.length })))
  );
  const rootAr = parseGraph(fixture("root-add-remove-before.json"));
  console.log(
    "root-add-remove-before -> nodes:",
    rootAr.nodes.length,
    JSON.stringify(rootAr.nodes.map(n => ({ id: n.id, path: n.path, rows: n.text.length })))
  );
  const arr = parseGraph(fixture("array-insert-before.json"));
  console.log(
    "array-insert-before -> nodes:",
    arr.nodes.length,
    JSON.stringify(arr.nodes.map(n => ({ id: n.id, path: n.path, rows: n.text.length })))
  );
});

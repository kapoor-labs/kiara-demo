import { test } from "node:test";
import assert from "node:assert/strict";
import { Store, defineSchema, textField } from "@kapoorlabs/kiara-ts";
import { displayedTrie } from "./visualizer.js";

test("keeps actual prepared trie paths for only the displayed rows", () => {
  const rows = [
    { category: "keyboard", brand: "Nordline", sku: "one" },
    { category: "keyboard", brand: "Nordline", sku: "two" },
    { category: "monitor", brand: "Orion", sku: "three" },
  ];
  const store = new Store(defineSchema([
    textField("category"), textField("brand"), textField("sku"),
  ]));
  store.loadRows(rows);
  store.prepare();
  const tree = displayedTrie(store.getPreparedData(), [rows[0], rows[1]]);
  assert.equal(tree.count, 2);
  assert.equal(tree.children.length, 1);
  const category = tree.children[0];
  assert.equal(category.node.key, "keyboard");
  assert.equal(category.count, 2);
  assert.equal(category.children[0].node.key, "Nordline");
  assert.deepEqual(category.children[0].children.map((item) => item.node.key), ["one", "two"]);
  const empty = displayedTrie(store.getPreparedData(), []);
  assert.equal(empty.count, 0);
  assert.deepEqual(empty.children, []);
});

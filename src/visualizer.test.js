import { test } from "node:test";
import assert from "node:assert/strict";
import { Store, defineSchema, textField } from "@kapoorlabs/kiara-ts";
import { Store as BrowserStore, defineSchema as browserSchema, textField as browserText } from "./vendor/kiara.js";
import { displayedTrie, layoutTrie } from "./visualizer.js";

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

test("lays out trie nodes top-down in labeled horizontal schema levels", () => {
  const rows = [{ category: "keyboard", sku: "one" }, { category: "monitor", sku: "two" }];
  const store = new Store(defineSchema([textField("category"), textField("sku")]));
  store.loadRows(rows);
  store.prepare();
  const layout = layoutTrie(displayedTrie(store.getPreparedData(), rows), store.schema.fields);
  assert.deepEqual(layout.levels.map((level) => level.label), ["Root", "category", "sku"]);
  assert.deepEqual(layout.levels.map((level) => level.y), [0, 112, 224]);
  const [root, firstCategory, firstSku, secondCategory, secondSku] = layout.points;
  assert.equal(firstCategory.y, secondCategory.y);
  assert.equal(firstSku.y, secondSku.y);
  assert.ok(root.y < firstCategory.y && firstCategory.y < firstSku.y);
  assert.ok(firstCategory.x < secondCategory.x);
  assert.equal(root.x, (firstCategory.x + secondCategory.x) / 2);
});

test("the locally served Kiara bundle exposes prepared trie paths", () => {
  const rows = [{ category: "keyboard", sku: "one" }];
  const store = new BrowserStore(browserSchema([browserText("category"), browserText("sku")]));
  store.loadRows(rows);
  store.prepare();
  const tree = displayedTrie(store.getPreparedData(), rows);
  assert.equal(tree.count, 1);
  assert.equal(tree.children[0].node.key, "keyboard");
  assert.equal(tree.children[0].children[0].node.key, "one");
});

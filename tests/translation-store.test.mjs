import test from "node:test";
import assert from "node:assert/strict";
import {
  createTranslationStore,
  documentKey,
} from "../src/translation/translation-store.js";
import { memoryBackend } from "./helpers/memory-store.mjs";

test("saves merge per document and setting and keep the finished mark", async () => {
  const store = createTranslationStore(memoryBackend());
  await store.save("doc", "a", [["One.", "一。"]]);
  await store.save("doc", "a", [["Two.", "二。"]], { complete: true });
  await store.save("doc", "a", [["One.", "いち。"]]);
  await store.save("doc", "b", [["One.", "Uno."]]);
  const loaded = await store.load("doc");
  assert.deepEqual(
    [...loaded.get("a").texts],
    [
      ["One.", "いち。"],
      ["Two.", "二。"],
    ]
  );
  assert.equal(loaded.get("a").complete, true);
  assert.equal(loaded.get("b").complete, false);
  assert.equal((await store.load("other")).size, 0);
});

test("only strings are saved, and concurrent saves do not lose entries", async () => {
  const store = createTranslationStore(memoryBackend());
  await Promise.all([
    store.save("doc", "a", [["One.", "一。"]]),
    store.save("doc", "a", [
      ["Two.", "二。"],
      ["Kept original.", null],
    ]),
  ]);
  const { texts } = (await store.load("doc")).get("a");
  assert.deepEqual([...texts.keys()].sort(), ["One.", "Two."]);
});

test("the oldest documents are dropped beyond the limit, and clear removes all", async () => {
  let time = 0;
  const store = createTranslationStore(memoryBackend(), {
    maxDocuments: 2,
    now: () => ++time,
  });
  await store.save("d1", "a", [["x", "1"]]);
  await store.save("d2", "a", [["x", "2"]]);
  await store.save("d1", "b", [["x", "3"]]); // d1 was used again
  await store.save("d3", "a", [["x", "4"]]);
  assert.equal(await store.count(), 2);
  assert.equal((await store.load("d2")).size, 0);
  assert.equal((await store.load("d1")).size, 2);
  await store.clear();
  assert.equal(await store.count(), 0);
});

test("the document key is the SHA-256 of the bytes", async () => {
  assert.equal(
    await documentKey(new TextEncoder().encode("abc")),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
  );
});

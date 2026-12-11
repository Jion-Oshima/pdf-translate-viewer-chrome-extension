import test from "node:test";
import assert from "node:assert/strict";
import { keepsSource } from "../src/translation/kept-source.js";

test("a translation equal to its source is recognised despite spacing and width differences", () => {
  const block = { text: "Attention  Is All You Need" };
  assert.equal(keepsSource(block, "Attention Is All You Need"), true);
  assert.equal(keepsSource(block, " Ａttention Is All You Need\n"), true);
  assert.equal(keepsSource(block, "注意こそがすべて"), false);
  assert.equal(keepsSource(block, null), false);
});
